"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getUser } from "@/lib/supabase/server";
import { CARD_SIZES, type CardSize } from "@/lib/bingo/config";
import { CardGenerationError, generateCards } from "@/lib/bingo/cards";
import { designSchema, resolveDesign } from "@/lib/bingo/design";
import { getEntitlement } from "@/lib/bingo/data";
import { removeImage, uploadImage } from "@/lib/bingo/assets";

const uuid = z.string().uuid();

async function session() {
  const { supabase, user } = await getUser();
  if (!supabase || !user) redirect("/entrar");
  return { supabase, user };
}

function back(id: string, step: string, aviso: string, extra = ""): never {
  revalidatePath(`/bingos/${id}`, "layout");
  redirect(`/bingos/${id}/${step}?aviso=${aviso}${extra}`);
}

export async function generateCardsAction(id: string) {
  if (!uuid.safeParse(id).success) return;
  const { supabase } = await session();
  const [{ data: bingo }, { data: rows }] = await Promise.all([
    supabase.from("bingos").select("card_size, card_count").eq("id", id).single(),
    supabase.from("bingo_songs").select("song_id").eq("bingo_id", id),
  ]);
  if (!bingo) back(id, "cartones", "error");
  const cells = CARD_SIZES[bingo.card_size as CardSize];
  let cards;
  try {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    cards = generateCards((rows ?? []).map((r) => r.song_id as string), cells, bingo.card_count, seed);
  } catch (e) {
    if (e instanceof CardGenerationError) back(id, "cartones", "pocas-canciones");
    throw e;
  }
  const { error } = await supabase.rpc("save_card_batch", { p_bingo: id, p_cards: cards });
  if (error) back(id, "cartones", error.message.includes("limit:cartones_mes") ? "limite-cartones" : "error");
  back(id, "cartones", "generados", `&n=${cards.length}`);
}

export async function deleteCardsAction(id: string) {
  if (!uuid.safeParse(id).success) return;
  const { supabase } = await session();
  await supabase.from("card_batches").delete().eq("bingo_id", id);
  back(id, "cartones", "cartones-borrados");
}

export async function saveDesign(id: string, form: FormData) {
  if (!uuid.safeParse(id).success) return;
  const { supabase, user } = await session();
  const { data: bingo } = await supabase.from("bingos").select("name, design").eq("id", id).single();
  if (!bingo) back(id, "diseno", "error");
  const current = resolveDesign(bingo.design, bingo.name);

  const next = designSchema.parse({
    template: String(form.get("template") ?? "") || undefined,
    primary: form.get("primary"), background: form.get("background"), text: form.get("text"), cell: form.get("cell"),
    font: form.get("font"), title: form.get("title") ?? "", subtitle: form.get("subtitle") ?? "", footer: form.get("footer") ?? "",
    showArtist: form.get("showArtist") === "on",
    logoPath: current.logoPath, backgroundPath: current.backgroundPath,
  });

  // Plantillas premium y fondo con imagen: se comprueba el plan en el servidor.
  if (next.template && uuid.safeParse(next.template).success) {
    const { data: t } = await supabase.from("design_templates").select("is_premium").eq("id", next.template).maybeSingle();
    if (t?.is_premium && !(await getEntitlement("plantillas_premium")).allowed) back(id, "diseno", "plantilla-premium");
  }

  const logo = form.get("logo");
  if (form.get("removeLogo") === "on") { await removeImage(supabase, current.logoPath); next.logoPath = undefined; }
  else if (logo instanceof File && logo.size > 0) {
    const up = await uploadImage(supabase, user.id, id, "logo", logo);
    if (up.error) back(id, "diseno", up.error);
    await removeImage(supabase, current.logoPath);
    next.logoPath = up.path;
  }

  const bg = form.get("background_image");
  if (form.get("removeBackground") === "on") { await removeImage(supabase, current.backgroundPath); next.backgroundPath = undefined; }
  else if (bg instanceof File && bg.size > 0) {
    if (!(await getEntitlement("personalizacion")).allowed) back(id, "diseno", "fondo-premium");
    const up = await uploadImage(supabase, user.id, id, "fondo", bg);
    if (up.error) back(id, "diseno", up.error);
    await removeImage(supabase, current.backgroundPath);
    next.backgroundPath = up.path;
  }

  const { error } = await supabase.from("bingos").update({ design: next }).eq("id", id);
  if (error) back(id, "diseno", "error");
  back(id, "diseno", "diseno-guardado");
}

export async function saveTemplate(id: string, form: FormData) {
  if (!uuid.safeParse(id).success) return;
  const { supabase, user } = await session();
  const name = z.string().trim().min(1).max(60).safeParse(form.get("template_name"));
  if (!name.success) back(id, "diseno", "error");
  const { data: bingo } = await supabase.from("bingos").select("name, design").eq("id", id).single();
  const d = resolveDesign(bingo?.design, bingo?.name ?? "");
  const design = { primary: d.primary, background: d.background, text: d.text, cell: d.cell, font: d.font, showArtist: d.showArtist };
  const { error } = await supabase.from("design_templates").insert({ owner_id: user.id, name: name.data, design });
  if (error) back(id, "diseno", error.message.includes("feature:personalizacion") ? "plantilla-propia-premium" : "error");
  back(id, "diseno", "plantilla-guardada");
}
