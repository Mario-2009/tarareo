"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { gameError } from "@/lib/game/errors";
import { tokenCookie } from "@/lib/game/cookie";

const codeSchema = z.string().regex(/^[0-9]{6}$/);

// Entrar en una partida con el código, sin cuenta. El token se guarda en una cookie que el
// navegador no puede leer desde JavaScript.
export async function joinAction(form: FormData) {
  const code = String(form.get("code") ?? "").replace(/\D/g, "");
  const name = String(form.get("name") ?? "").trim().slice(0, 40);
  if (!codeSchema.safeParse(code).success) redirect(`/jugar?aviso=sin-partida`);
  if (!name) redirect(`/jugar/${code}?aviso=nombre`);
  const supabase = await createClient();
  if (!supabase) redirect("/jugar?aviso=error");
  const { data, error } = await supabase.rpc("join_game", { p_code: code, p_name: name });
  if (error || !data) redirect(`/jugar/${code}?aviso=${gameError(error?.message)}`);
  const store = await cookies();
  store.set(tokenCookie(data.game_id), data.token, { httpOnly: true, secure: true, sameSite: "lax", path: "/jugar", maxAge: 60 * 60 * 12 });
  redirect(`/jugar/${code}`);
}

export async function claimAction(code: string, gameId: string, kind: "linea" | "bingo") {
  if (!codeSchema.safeParse(code).success || !z.string().uuid().safeParse(gameId).success) return;
  const token = (await cookies()).get(tokenCookie(gameId))?.value;
  const supabase = await createClient();
  if (!token || !supabase) redirect(`/jugar/${code}`);
  const { error } = await supabase.rpc("submit_claim", { p_token: token, p_kind: kind === "bingo" ? "bingo" : "linea" });
  redirect(`/jugar/${code}${error ? `?aviso=${gameError(error.message)}` : "?aviso=aviso-enviado"}`);
}
