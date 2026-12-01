import { unstable_cache } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { publicClient } from "@/lib/supabase/public";

export type SiteSettings = {
  brand: {
    name: string;
    slogan: string;
    colors: { primary: string; background: string; surface: string; meter: string; text: string; muted: string; border: string };
  };
  home: { heroTitle: string; heroText: string; cta: string };
  announcement: { enabled: boolean; text: string };
  faq: { q: string; a: string }[];
  pricing: { promo: string };
};

// Identidad por defecto: la misma que guarda la base de datos al crearse.
// Solo se usa si Supabase todavía no está conectado.
export const DEFAULT_SITE: SiteSettings = {
  brand: {
    name: "Tarareo",
    slogan: "¿La has tarareado? Márcala.",
    colors: {
      primary: "#FF6A3D", background: "#0E1116", surface: "#1A1E27", meter: "#6B78FF",
      text: "#F4F5F8", muted: "#A3AAB8", border: "#2A2F3A",
    },
  },
  home: {
    heroTitle: "Bingos musicales para cualquier fiesta",
    heroText: "Elige las canciones, genera cartones únicos y dirige la partida desde tu móvil. En papel o en la pantalla de cada invitado.",
    cta: "Crear mi bingo gratis",
  },
  announcement: { enabled: false, text: "" },
  faq: [],
  pricing: { promo: "" },
};

const HEX = /^#[0-9a-fA-F]{6}$/;

export function merge(data: unknown): SiteSettings {
  const d = (data ?? {}) as Partial<SiteSettings>;
  const colors = { ...DEFAULT_SITE.brand.colors };
  for (const [k, v] of Object.entries(d.brand?.colors ?? {})) {
    if (k in colors && typeof v === "string" && HEX.test(v)) colors[k as keyof typeof colors] = v;
  }
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  const faq = Array.isArray(d.faq)
    ? d.faq.map((f) => ({ q: str(f?.q, 200), a: str(f?.a, 1000) })).filter((f) => f.q && f.a).slice(0, 20)
    : [];
  return {
    brand: { ...DEFAULT_SITE.brand, ...d.brand, name: str(d.brand?.name, 40) || DEFAULT_SITE.brand.name, colors },
    home: { ...DEFAULT_SITE.home, ...d.home },
    announcement: { enabled: Boolean(d.announcement?.enabled), text: str(d.announcement?.text, 160) },
    faq,
    pricing: { promo: str(d.pricing?.promo, 200) },
  };
}

export async function getDraftSite() {
  const supabase = await createClient();
  if (!supabase) return DEFAULT_SITE;
  const { data } = await supabase.from("site_settings").select("data").eq("id", "draft").maybeSingle();
  return merge(data?.data);
}

// Configuración publicada de la web. Se guarda en caché y se renueva al publicar desde el panel
// (etiqueta «site»), o como mucho cada hora.
export const getSite = unstable_cache(async (): Promise<SiteSettings> => {
  const supabase = publicClient();
  if (!supabase) return DEFAULT_SITE;
  const { data } = await supabase.from("site_settings").select("data").eq("id", "published").maybeSingle();
  return merge(data?.data);
}, ["site-published"], { tags: ["site"], revalidate: 3600 });

export function brandStyle(s: SiteSettings): React.CSSProperties {
  const c = s.brand.colors;
  return {
    "--c-primary": c.primary, "--c-bg": c.background, "--c-surface": c.surface, "--c-meter": c.meter,
    "--c-text": c.text, "--c-muted": c.muted, "--c-border": c.border,
  } as React.CSSProperties;
}
