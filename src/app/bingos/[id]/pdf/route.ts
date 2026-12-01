import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { CARD_SIZES, type CardSize } from "@/lib/bingo/config";
import { resolveDesign } from "@/lib/bingo/design";
import { renderCardsPdf, type PdfOptions } from "@/lib/bingo/pdf";
import { downloadImage } from "@/lib/bingo/assets";

// Descarga de los cartones en PDF. El bingo y los cartones se leen con la sesión del usuario,
// así que solo el dueño puede descargarlos; además se comprueba que el plan incluye el PDF.
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await getUser();
  if (!supabase || !user) return NextResponse.redirect(new URL("/entrar", request.url));
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse("No encontrado", { status: 404 });

  const { data: ent } = await supabase.rpc("get_entitlement", { p_user: user.id, p_feature: "pdf" });
  if (!(Array.isArray(ent) ? ent[0] : ent)?.allowed) return NextResponse.redirect(new URL(`/bingos/${id}/cartones?aviso=sin-pdf`, request.url));

  const { data: bingo } = await supabase.from("bingos").select("name, design").eq("id", id).maybeSingle();
  const { data: batch } = await supabase.from("card_batches").select("id, card_size, card_count").eq("bingo_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!bingo || !batch) return new NextResponse("No encontrado", { status: 404 });

  const sp = request.nextUrl.searchParams;
  const num = (k: string, d: number) => { const v = Math.round(Number(sp.get(k))); return Number.isFinite(v) && v > 0 ? v : d; };
  const from = Math.min(num("desde", 1), batch.card_count);
  const to = Math.max(from, Math.min(num("hasta", batch.card_count), batch.card_count));
  const perPage = ([1, 2, 4, 6] as const).find((n) => n === num("porhoja", 2)) ?? 2;
  const opts: PdfOptions = { paper: sp.get("papel") === "letter" ? "letter" : "a4", perPage, marginMm: [6, 10, 16].includes(num("margen", 10)) ? num("margen", 10) : 10 };

  const [{ data: cards }, { data: rows }] = await Promise.all([
    supabase.from("cards").select("number, song_ids").eq("batch_id", batch.id).gte("number", from).lte("number", to).order("number").limit(1000),
    supabase.from("bingo_songs").select("songs(id, title, artist)").eq("bingo_id", id),
  ]);
  const songs = new Map((rows ?? []).map((r) => r.songs as unknown as { id: string; title: string; artist: string }).filter(Boolean).map((s) => [s.id, s]));
  const design = resolveDesign(bingo.design, bingo.name);
  const [logo, background] = await Promise.all([downloadImage(supabase, design.logoPath), downloadImage(supabase, design.backgroundPath)]);

  const bytes = await renderCardsPdf(
    (cards ?? []).map((c) => ({ number: c.number, songs: (c.song_ids as string[]).map((s) => songs.get(s) ?? { title: "?", artist: "" }) })),
    CARD_SIZES[batch.card_size as CardSize], design, { logo, background }, opts,
  );
  const safeName = bingo.name.normalize("NFD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 40) || "bingo";
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="cartones-${safeName}-${from}-${to}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
