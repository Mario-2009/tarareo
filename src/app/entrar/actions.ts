"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string; info?: string };

const schema = z.object({
  email: z.string().trim().email("Escribe un correo válido"),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres").max(72),
  name: z.string().trim().max(80).optional(),
});

function safeNext(v: FormDataEntryValue | null) {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/mis-bingos";
}

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = schema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  if (!supabase) return { error: "La web todavía no está conectada a la base de datos." };
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "Correo o contraseña incorrectos, o la cuenta aún no está confirmada." };
  redirect(safeNext(form.get("next")));
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = schema.safeParse({ email: form.get("email"), password: form.get("password"), name: form.get("name") ?? undefined });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  if (!supabase) return { error: "La web todavía no está conectada a la base de datos." };
  const h = await headers();
  const origin = h.get("origin") ?? `https://${h.get("host")}`;
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { display_name: parsed.data.name ?? "" }, emailRedirectTo: `${origin}/auth/callback` },
  });
  if (error) return { error: "No se pudo crear la cuenta. Prueba con otro correo o inténtalo más tarde." };
  return { info: "Te hemos enviado un correo para confirmar la cuenta. Ábrelo desde este dispositivo." };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase?.auth.signOut();
  redirect("/");
}
