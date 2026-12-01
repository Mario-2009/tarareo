"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { can, getAdmin, type Perm } from "@/lib/admin";
import { merge } from "@/lib/site";

// Cada acción comprueba el permiso aquí y, además, la base de datos lo vuelve a comprobar
// (reglas por fila y funciones de administración). El registro de cambios es automático.

async function admin(p: Perm | Perm[], back: string) {
  const a = await getAdmin();
  if (!can(a.perms, p)) redirect(`${back}?aviso=sin-permiso`);
  return a;
}

function done(path: string, aviso: string, tag?: "site" | "plans"): never {
  if (tag) updateTag(tag);
  revalidatePath("/", "layout");
  redirect(`${path}?aviso=${aviso}`);
}

function dbError(message: string | undefined) {
  const m = message ?? "";
  if (m.includes("default_plan_active") || m.includes("need_default_plan")) return "plan-por-defecto";
  if (m.includes("profiles_plan_id_fkey") || m.includes("foreign key")) return "plan-con-usuarios";
  if (m.includes("last_superadmin")) return "ultimo-super";
  if (m.includes("self_admin") || m.includes("self_suspend")) return "propio-acceso";
  if (m.includes("reason_required")) return "motivo";
  if (m.includes("no_user")) return "no-usuario";
  if (m.includes("forbidden") || m.includes("row-level")) return "sin-permiso";
  return "error";
}

// ---------------- Identidad y contenidos ----------------
const HEX = /^#[0-9a-fA-F]{6}$/;

export async function saveDraftSite(form: FormData) {
  const { supabase } = await admin(["identity", "content"], "/admin/identidad");
  const { data: row } = await supabase.from("site_settings").select("data").eq("id", "draft").single();
  const current = merge(row?.data);
  const t = (k: string, max: number) => String(form.get(k) ?? "").trim().slice(0, max);
  const colors = { ...current.brand.colors };
  for (const k of Object.keys(colors) as (keyof typeof colors)[]) {
    const v = String(form.get(`color_${k}`) ?? "");
    if (HEX.test(v)) colors[k] = v.toUpperCase();
  }
  const qs = form.getAll("faq_q").map(String), as = form.getAll("faq_a").map(String);
  const next = {
    brand: { name: t("name", 40) || current.brand.name, slogan: t("slogan", 120), colors },
    home: { heroTitle: t("heroTitle", 120) || current.home.heroTitle, heroText: t("heroText", 400), cta: t("cta", 40) || current.home.cta },
    announcement: { enabled: form.get("announcement_enabled") === "on", text: t("announcement_text", 160) },
    faq: qs.map((q, i) => ({ q: q.trim().slice(0, 200), a: (as[i] ?? "").trim().slice(0, 1000) })).filter((f) => f.q && f.a).slice(0, 20),
    pricing: { promo: t("promo", 200) },
  };
  const { error } = await supabase.from("site_settings").update({ data: next }).eq("id", "draft");
  done("/admin/identidad", error ? dbError(error.message) : "guardado");
}

export async function publishSite() {
  const { supabase } = await admin(["identity", "content"], "/admin/identidad");
  const { error } = await supabase.rpc("admin_publish_site");
  done("/admin/identidad", error ? dbError(error.message) : "publicado", "site");
}

export async function discardDraft() {
  const { supabase } = await admin(["identity", "content"], "/admin/identidad");
  const { data } = await supabase.from("site_settings").select("data").eq("id", "published").single();
  const { error } = await supabase.from("site_settings").update({ data: data?.data }).eq("id", "draft");
  done("/admin/identidad", error ? dbError(error.message) : "descartado");
}

// ---------------- Planes ----------------
const euros = z.coerce.number().min(0).max(100000).catch(0);

function planFields(form: FormData) {
  return {
    name: String(form.get("name") ?? "").trim().slice(0, 40),
    description: String(form.get("description") ?? "").trim().slice(0, 300),
    price_monthly_cents: Math.round(euros.parse(String(form.get("monthly") ?? "0").replace(",", ".")) * 100),
    price_yearly_cents: Math.round(euros.parse(String(form.get("yearly") ?? "0").replace(",", ".")) * 100),
    trial_days: Math.min(365, Math.max(0, Math.round(Number(form.get("trial")) || 0))),
    badge: String(form.get("badge") ?? "").trim().slice(0, 30),
    sort_order: Math.round(Number(form.get("sort_order")) || 0),
    is_active: form.get("is_active") === "on",
    is_featured: form.get("is_featured") === "on",
  };
}

export async function createPlan(form: FormData) {
  const { supabase } = await admin("plans", "/admin/planes");
  const fields = planFields(form);
  if (!fields.name) done("/admin/planes", "nombre");
  const base = fields.name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "plan";
  const id = `${base}-${Date.now().toString(36).slice(-4)}`;
  // Un plan nuevo empieza inactivo y sin funciones: se activa cuando está configurado.
  const { error } = await supabase.from("plans").insert({ id, ...fields, is_active: false });
  done("/admin/planes", error ? dbError(error.message) : "plan-creado", "plans");
}

export async function updatePlan(id: string, form: FormData) {
  const { supabase } = await admin("plans", "/admin/planes");
  const fields = planFields(form);
  if (!fields.name) done("/admin/planes", "nombre");
  const { error } = await supabase.from("plans").update(fields).eq("id", id);
  done("/admin/planes", error ? dbError(error.message) : "guardado", "plans");
}

export async function makeDefaultPlan(id: string) {
  const { supabase } = await admin("plans", "/admin/planes");
  const { error } = await supabase.rpc("admin_set_default_plan", { p_plan: id });
  done("/admin/planes", error ? dbError(error.message) : "guardado", "plans");
}

export async function deletePlan(id: string) {
  const { supabase } = await admin("plans", "/admin/planes");
  const { error } = await supabase.from("plans").delete().eq("id", id);
  done("/admin/planes", error ? dbError(error.message) : "plan-borrado", "plans");
}

// ---------------- Funciones y límites ----------------
export async function saveMatrix(form: FormData) {
  const { supabase } = await admin("features", "/admin/funciones");
  const [{ data: plans }, { data: features }] = await Promise.all([
    supabase.from("plans").select("id"),
    supabase.from("features").select("key, kind, name, is_enabled, show_in_pricing"),
  ]);
  const rows: { plan_id: string; feature_key: string; enabled: boolean; limit_value: number | null }[] = [];
  for (const p of plans ?? []) for (const f of features ?? []) {
    const enabled = form.get(`e:${p.id}:${f.key}`) === "on";
    const raw = String(form.get(`l:${p.id}:${f.key}`) ?? "").trim();
    const limit = f.kind === "limit" && raw !== "" ? Math.max(0, Math.min(1_000_000, Math.round(Number(raw)) || 0)) : null;
    rows.push({ plan_id: p.id, feature_key: f.key, enabled, limit_value: limit });
  }
  const { error } = await supabase.from("plan_entitlements").upsert(rows, { onConflict: "plan_id,feature_key" });
  if (error) done("/admin/funciones", dbError(error.message));
  for (const f of features ?? []) {
    const patch = {
      name: String(form.get(`n:${f.key}`) ?? f.name).trim().slice(0, 60) || f.name,
      is_enabled: form.get(`on:${f.key}`) === "on",
      show_in_pricing: form.get(`pr:${f.key}`) === "on",
    };
    if (patch.name !== f.name || patch.is_enabled !== f.is_enabled || patch.show_in_pricing !== f.show_in_pricing) {
      const { error: e } = await supabase.from("features").update(patch).eq("key", f.key);
      if (e) done("/admin/funciones", dbError(e.message));
    }
  }
  done("/admin/funciones", "guardado", "plans");
}

// ---------------- Usuarios ----------------
export async function updateUser(userId: string, back: string, form: FormData) {
  const { supabase } = await admin("users", "/admin/usuarios");
  const safeBack = back.startsWith("/admin/usuarios") ? back : "/admin/usuarios";
  const status = form.get("status") === "suspended" ? "suspended" : "active";
  const role = ["user", "verified_creator", "moderator"].includes(String(form.get("role"))) ? String(form.get("role")) : "user";
  const { error } = await supabase.rpc("admin_update_user", {
    p_user: userId, p_plan: String(form.get("plan") ?? "") || null, p_status: status,
    p_reason: String(form.get("reason") ?? "").slice(0, 300), p_role: role,
  });
  revalidatePath("/admin/usuarios");
  redirect(`${safeBack}${safeBack.includes("?") ? "&" : "?"}aviso=${error ? dbError(error.message) : "guardado"}`);
}

// ---------------- Administradores ----------------
export async function addAdmin(form: FormData) {
  const { supabase } = await admin("roles", "/admin/administradores");
  const { error } = await supabase.rpc("admin_add_admin", { p_email: String(form.get("email") ?? ""), p_role: String(form.get("role") ?? "") });
  done("/admin/administradores", error ? dbError(error.message) : "guardado");
}

export async function changeAdminRole(userId: string, form: FormData) {
  const { supabase } = await admin("roles", "/admin/administradores");
  const { error } = await supabase.from("admins").update({ role_id: String(form.get("role") ?? "") }).eq("user_id", userId);
  done("/admin/administradores", error ? dbError(error.message) : "guardado");
}

export async function removeAdmin(userId: string) {
  const { supabase } = await admin("roles", "/admin/administradores");
  const { error } = await supabase.from("admins").delete().eq("user_id", userId);
  done("/admin/administradores", error ? dbError(error.message) : "guardado");
}

export async function saveRolePermissions(form: FormData) {
  const { supabase } = await admin("roles", "/admin/administradores");
  const { data: roles } = await supabase.from("admin_roles").select("id, locked, permissions");
  for (const r of roles ?? []) {
    if (r.locked) continue;
    const perms = form.getAll(`p:${r.id}`).map(String).sort();
    if (JSON.stringify(perms) === JSON.stringify([...(r.permissions as string[])].sort())) continue;
    const { error } = await supabase.from("admin_roles").update({ permissions: perms }).eq("id", r.id);
    if (error) done("/admin/administradores", dbError(error.message));
  }
  done("/admin/administradores", "guardado");
}
