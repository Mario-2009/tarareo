"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getUser } from "@/lib/supabase/server";
import { limitMessage } from "@/lib/bingo/config";

const MAX = 25 * 1024 * 1024;

// Paso 1: el servidor comprueba el espacio del plan y prepara una subida firmada a la carpeta del usuario.
export async function prepareAudioUpload(size: number): Promise<{ path: string; token: string } | { error: string }> {
  const { supabase, user } = await getUser();
  if (!supabase || !user) return { error: "Inicia sesión de nuevo." };
  if (!(size > 0 && size <= MAX)) return { error: "Cada MP3 puede pesar como mucho 25 MB." };
  const { data: left } = await supabase.rpc("audio_space_left");
  if (typeof left === "number" && left < size) return { error: "No te queda espacio para MP3 en tu plan." };
  const path = `${user.id}/audio-${Date.now()}${Math.floor(Math.random() * 1000)}.mp3`;
  const { data, error } = await supabase.storage.from("audios").createSignedUploadUrl(path);
  if (error || !data) return { error: "No se pudo preparar la subida." };
  return { path, token: data.token };
}

// Paso 2: tras subir, se comprueba el archivo real y se crea la canción en el bingo.
export async function registerAudio(bingoId: string, path: string, title: string, artist: string): Promise<{ ok: true } | { error: string }> {
  const { supabase, user } = await getUser();
  if (!supabase || !user) return { error: "Inicia sesión de nuevo." };
  if (!z.string().uuid().safeParse(bingoId).success || !path.startsWith(`${user.id}/audio-`) || !/^[0-9a-f-]{36}\/audio-[0-9]+\.mp3$/.test(path)) return { error: "Archivo no válido." };
  const name = path.split("/")[1];
  const { data: files } = await supabase.storage.from("audios").list(user.id, { search: name, limit: 1 });
  const size = (files?.[0]?.metadata as { size?: number } | undefined)?.size;
  if (!size) return { error: "No se encuentra el archivo subido." };
  const clean = (s: string, n: number) => s.trim().slice(0, n);
  const { data: song, error } = await supabase.from("songs")
    .insert({ owner_id: user.id, title: clean(title, 200) || "Sin título", artist: clean(artist, 200), audio_path: path, audio_bytes: size })
    .select("id").single();
  if (error || !song) {
    await supabase.storage.from("audios").remove([path]);
    return { error: error?.message.includes("limit:almacen_mp3_mb") ? "No te queda espacio para MP3 en tu plan." : "Ya tienes una canción con ese título y artista." };
  }
  const { error: e2 } = await supabase.from("bingo_songs").insert({ bingo_id: bingoId, song_id: song.id });
  revalidatePath(`/bingos/${bingoId}`, "layout");
  if (e2) return { error: limitMessage(e2) ?? "No se pudo añadir al bingo." };
  return { ok: true };
}
