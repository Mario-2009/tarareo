"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getUser } from "@/lib/supabase/server";
import { CARD_SIZES, limitMessage, songAdvice, type CardSize } from "@/lib/bingo/config";
import { parseSongList, pickRandom } from "@/lib/bingo/songs";
import { getLibrary } from "@/lib/bingo/data";

// Todas las acciones pasan por la sesión del usuario: la base de datos (reglas por fila y
// triggers de límites) decide qué se puede hacer. Aquí solo se valida la forma de los datos.

const uuid = z.string().uuid();
const text = (max: number) => z.string().trim().max(max).default("");

async function session() {
  const { supabase, user } = await getUser();
  if (!supabase || !user) redirect("/entrar");
  return { supabase, user };
}

function back(id: string, step: string, aviso?: string, extra = ""): never {
  revalidatePath(`/bingos/${id}`, "layout");
  redirect(`/bingos/${id}/${step}${aviso ? `?aviso=${aviso}${extra}` : ""}`);
}

const datosSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: text(1000), theme: text(80), category: text(80), language: text(40), audience: text(80),
});
const datosFrom = (f: FormData) =>
  datosSchema.safeParse(Object.fromEntries(["name", "description", "theme", "category", "language", "audience"].map((k) => [k, f.get(k) ?? ""])));

export async function createBingo(form: FormData) {
  const { supabase } = await session();
  const parsed = datosFrom(form);
  if (!parsed.success) redirect("/bingos/nuevo?aviso=nombre");
  const { data, error } = await supabase.from("bingos").insert(parsed.data).select("id").single();
  if (error || !data) redirect(`/bingos/nuevo?aviso=${limitMessage(error) ? "limite-bingos" : "error"}`);
  redirect(`/bingos/${data.id}/canciones`);
}

export async function updateDatos(id: string, form: FormData) {
  const { supabase } = await session();
  const parsed = datosFrom(form);
  if (!uuid.safeParse(id).success || !parsed.success) back(id, "datos", "nombre");
  const { error } = await supabase.from("bingos").update(parsed.data).eq("id", id);
  if (error) back(id, "datos", "error");
  back(id, "canciones");
}

export async function addSong(id: string, songId: string) {
  const { supabase } = await session();
  if (!uuid.safeParse(id).success || !uuid.safeParse(songId).success) return;
  const { error } = await supabase.from("bingo_songs").insert({ bingo_id: id, song_id: songId });
  if (error && limitMessage(error)) back(id, "canciones", "limite-canciones");
  revalidatePath(`/bingos/${id}`, "layout");
}

export async function removeSong(id: string, songId: string) {
  const { supabase } = await session();
  if (!uuid.safeParse(id).success || !uuid.safeParse(songId).success) return;
  const { error } = await supabase.from("bingo_songs").delete().eq("bingo_id", id).eq("song_id", songId);
  if (error?.message.includes("locked:cartones")) back(id, "canciones", "canciones-bloqueadas");
  revalidatePath(`/bingos/${id}`, "layout");
}

type NewSong = { title: string; artist: string; album?: string; year?: number | null; genre?: string; language?: string };
const likeExact = (v: string) => v.replace(/[%_\\]/g, "\\$&");

// Guarda las canciones en la biblioteca del usuario (sin repetirlas) y las añade al bingo,
// parando si se alcanza el límite del plan.
async function addToBingo(id: string, songs: NewSong[]) {
  const { supabase, user } = await session();
  let added = 0;
  let limited = false;
  for (const s of songs) {
    const { data: existing } = await supabase.from("songs").select("id")
      .eq("owner_id", user.id).ilike("title", likeExact(s.title)).ilike("artist", likeExact(s.artist)).maybeSingle();
    let songId = existing?.id as string | undefined;
    if (!songId) {
      const { data, error } = await supabase.from("songs").insert({ owner_id: user.id, ...s }).select("id").single();
      if (error || !data) continue;
      songId = data.id as string;
    }
    const { error } = await supabase.from("bingo_songs").insert({ bingo_id: id, song_id: songId });
    if (error && limitMessage(error)) { limited = true; break; }
    if (!error) added++;
  }
  return { added, limited };
}

export async function pasteList(id: string, form: FormData) {
  if (!uuid.safeParse(id).success) return;
  const { songs, skipped } = parseSongList(String(form.get("list") ?? "").slice(0, 50000));
  if (!songs.length) back(id, "canciones", "lista-vacia");
  const { added, limited } = await addToBingo(id, songs);
  back(id, "canciones", limited ? "limite-canciones" : "anadidas", `&n=${added}&omitidas=${skipped}`);
}

const manualSchema = z.object({
  title: z.string().trim().min(1).max(200), artist: text(200), album: text(200),
  year: z.coerce.number().int().min(1900).max(2100).nullable().catch(null), genre: text(60), language: text(40),
});

export async function addManualSong(id: string, form: FormData) {
  if (!uuid.safeParse(id).success) return;
  const parsed = manualSchema.safeParse({
    title: form.get("title"), artist: form.get("artist") ?? "", album: form.get("album") ?? "",
    year: form.get("year") || null, genre: form.get("genre") ?? "", language: form.get("language") ?? "",
  });
  if (!parsed.success) back(id, "canciones", "titulo");
  const { added, limited } = await addToBingo(id, [parsed.data]);
  back(id, "canciones", limited ? "limite-canciones" : "anadidas", `&n=${added}`);
}

export async function addRandom(id: string, form: FormData) {
  if (!uuid.safeParse(id).success) return;
  const { supabase } = await session();
  const n = Math.min(100, Math.max(1, Number(form.get("n")) || 10));
  const filters = Object.fromEntries(["q", "decada", "genero", "idioma", "artista"].map((k) => [k, String(form.get(k) ?? "") || undefined]));
  const [{ songs }, { data: current }] = await Promise.all([
    getLibrary(filters),
    supabase.from("bingo_songs").select("song_id").eq("bingo_id", id),
  ]);
  const inBingo = new Set((current ?? []).map((r) => r.song_id as string));
  const picked = pickRandom(songs.filter((s) => !inBingo.has(s.id)), n);
  let added = 0;
  for (const s of picked) {
    const { error } = await supabase.from("bingo_songs").insert({ bingo_id: id, song_id: s.id });
    if (error && limitMessage(error)) back(id, "canciones", "limite-canciones", `&n=${added}`);
    if (!error) added++;
  }
  back(id, "canciones", picked.length ? "anadidas" : "sin-candidatas", `&n=${added}`);
}

export async function updateCartones(id: string, form: FormData) {
  const { supabase } = await session();
  const size = String(form.get("card_size"));
  const count = Math.round(Number(form.get("card_count")));
  if (!uuid.safeParse(id).success || !(size in CARD_SIZES) || !(count >= 1 && count <= 1000)) back(id, "cartones", "error");
  const [{ data: current }, { count: generated }] = await Promise.all([
    supabase.from("bingos").select("card_size").eq("id", id).single(),
    supabase.from("cards").select("*", { count: "exact", head: true }).eq("bingo_id", id),
  ]);
  if (generated && current?.card_size !== size) back(id, "cartones", "cartones-existentes");
  await supabase.from("bingos").update({ card_size: size as CardSize, card_count: count }).eq("id", id);
  back(id, "cartones", "guardado");
}

const roundSchema = z.object({ name: z.string().trim().min(1).max(60), rule: z.enum(["linea", "bingo"]), prize: text(120) });

export async function updatePartida(id: string, form: FormData) {
  const { supabase } = await session();
  const play_mode = z.enum(["digital", "impreso", "ambos"]).safeParse(form.get("play_mode"));
  const game_type = z.enum(["clasico", "lineas", "completo", "rondas"]).safeParse(form.get("game_type"));
  if (!uuid.safeParse(id).success || !play_mode.success || !game_type.success) back(id, "partida", "error");
  const names = form.getAll("round_name"), rules = form.getAll("round_rule"), prizes = form.getAll("round_prize");
  const rounds = names
    .map((n, i) => roundSchema.safeParse({ name: n, rule: rules[i], prize: prizes[i] ?? "" }))
    .flatMap((r) => (r.success ? [r.data] : []))
    .slice(0, 20);
  await supabase.from("bingos").update({ play_mode: play_mode.data, game_type: game_type.data, rounds }).eq("id", id);
  back(id, "revisar");
}

export async function markReady(id: string) {
  const { supabase } = await session();
  if (!uuid.safeParse(id).success) return;
  const [{ data: b }, { count }] = await Promise.all([
    supabase.from("bingos").select("card_size").eq("id", id).single(),
    supabase.from("bingo_songs").select("*", { count: "exact", head: true }).eq("bingo_id", id),
  ]);
  if (!b || !songAdvice(b.card_size as CardSize, count ?? 0).ok) back(id, "revisar", "faltan-canciones");
  await supabase.from("bingos").update({ status: "listo" }).eq("id", id);
  revalidatePath("/mis-bingos");
  redirect("/mis-bingos?aviso=listo");
}

export async function duplicateBingo(id: string) {
  const { supabase } = await session();
  if (!uuid.safeParse(id).success) return;
  const { error } = await supabase.rpc("duplicate_bingo", { p_bingo: id });
  revalidatePath("/mis-bingos");
  redirect(`/mis-bingos?aviso=${error ? (limitMessage(error) ? "limite-bingos" : "error") : "duplicado"}`);
}

export async function deleteBingo(id: string) {
  const { supabase } = await session();
  if (!uuid.safeParse(id).success) return;
  await supabase.from("bingos").delete().eq("id", id);
  revalidatePath("/mis-bingos");
  redirect("/mis-bingos?aviso=borrado");
}
