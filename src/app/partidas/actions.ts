"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getUser } from "@/lib/supabase/server";
import { gameError } from "@/lib/game/errors";

const uuid = z.string().uuid();

async function session() {
  const { supabase, user } = await getUser();
  if (!supabase || !user) redirect("/entrar");
  return supabase;
}

function back(id: string, aviso?: string): never {
  revalidatePath(`/partidas/${id}`);
  redirect(`/partidas/${id}${aviso ? `?aviso=${aviso}` : ""}`);
}

export async function createGameAction(bingoId: string, form: FormData) {
  const supabase = await session();
  if (!uuid.safeParse(bingoId).success) return;
  const fragment = Math.round(Number(form.get("fragment")) || 30);
  const { data, error } = await supabase.rpc("create_game", {
    p_bingo: bingoId, p_music: form.get("music") === "mp3" ? "mp3" : "app",
    p_show_title: form.get("show_title") === "on", p_fragment: fragment,
  });
  if (error || !data) redirect(`/partidas/nueva/${bingoId}?aviso=${gameError(error?.message)}`);
  redirect(`/partidas/${data}`);
}

const ACTIONS = ["next", "pause", "resume", "finish", "show_title", "fragment"] as const;

export async function controlAction(id: string, action: (typeof ACTIONS)[number], value?: number) {
  const supabase = await session();
  if (!uuid.safeParse(id).success || !ACTIONS.includes(action)) return;
  const { error } = await supabase.rpc("game_control", { p_game: id, p_action: action, p_value: value ?? null });
  if (error) back(id, gameError(error.message));
  revalidatePath(`/partidas/${id}`);
}

export async function organizerClaimAction(id: string, form: FormData) {
  const supabase = await session();
  const n = Math.round(Number(form.get("card")));
  const kind = form.get("kind") === "bingo" ? "bingo" : "linea";
  if (!uuid.safeParse(id).success || !(n >= 1)) back(id, "sin-carton");
  const { error } = await supabase.rpc("organizer_claim", { p_game: id, p_card_number: n, p_kind: kind });
  if (error) back(id, gameError(error.message));
  revalidatePath(`/partidas/${id}`);
}

export async function resolveClaimAction(id: string, claimId: string, confirm: boolean) {
  const supabase = await session();
  if (!uuid.safeParse(id).success || !uuid.safeParse(claimId).success) return;
  const { error } = await supabase.rpc("resolve_claim", { p_claim: claimId, p_confirm: confirm });
  if (error) back(id, gameError(error.message));
  revalidatePath(`/partidas/${id}`);
}
