import type { Metadata } from "next";
import { unstable_cache } from "next/cache";
import { publicClient } from "@/lib/supabase/public";
import { getSite } from "@/lib/site";
import { Faq } from "@/components/Faq";

export const metadata: Metadata = { title: "Precios" };

type Plan = { id: string; name: string; description: string; price_monthly_cents: number; price_yearly_cents: number; trial_days: number; badge: string; is_featured: boolean };
type Ent = { plan_id: string; feature_key: string; enabled: boolean; limit_value: number | null };
type Feat = { key: string; name: string; kind: "bool" | "limit" };

const eur = (c: number) => new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(c / 100);

// Planes, funciones y límites en caché; el panel la renueva al guardar (etiqueta «plans»).
const getPricing = unstable_cache(async () => {
  const supabase = publicClient();
  if (!supabase) return null;
  const [{ data: plans }, { data: feats }, { data: ents }] = await Promise.all([
    supabase.from("plans").select("id,name,description,price_monthly_cents,price_yearly_cents,trial_days,badge,is_featured").eq("is_active", true).order("sort_order"),
    supabase.from("features").select("key,name,kind").eq("is_enabled", true).eq("show_in_pricing", true).order("sort_order"),
    supabase.from("plan_entitlements").select("plan_id,feature_key,enabled,limit_value"),
  ]);
  return { plans, feats, ents };
}, ["pricing"], { tags: ["plans"], revalidate: 3600 });

export default async function PreciosPage() {
  const [pricing, site] = await Promise.all([getPricing(), getSite()]);
  if (!pricing) return <p className="mx-auto max-w-2xl px-5 py-10">La web todavía no está conectada a la base de datos.</p>;
  const { plans, feats, ents } = pricing;
  const ent = (p: string, f: string) => (ents as Ent[] | null)?.find((e) => e.plan_id === p && e.feature_key === f);
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-8">
      <h1 className="font-display text-[32px] font-bold tracking-tight md:text-5xl">Planes</h1>
      {site.pricing.promo && <p className="text-lg text-muted">{site.pricing.promo}</p>}
      <div className="grid gap-4 md:grid-cols-3">
        {(plans as Plan[] | null ?? []).map((p) => (
          <article key={p.id} className={`flex flex-col gap-3 rounded-2xl border-2 p-5 ${p.is_featured ? "border-primary" : "border-line"}`}>
            {p.badge && <span className="self-start rounded-full bg-primary px-2.5 py-0.5 text-[13px] font-bold text-[#0E1116]">{p.badge}</span>}
            <h2 className="font-display text-2xl font-bold">{p.name}</h2>
            <p className="text-muted">{p.description}</p>
            <div className="font-display text-4xl font-bold">
              {p.price_monthly_cents || p.price_yearly_cents ? (p.price_monthly_cents ? `${eur(p.price_monthly_cents)}/mes` : `${eur(p.price_yearly_cents)}/año`) : "Gratis"}
            </div>
            {p.price_monthly_cents > 0 && p.price_yearly_cents > 0 && <span className="text-sm text-muted">o {eur(p.price_yearly_cents)} al año</span>}
            {p.trial_days > 0 && <span className="text-sm font-semibold">{p.trial_days} días de prueba gratis</span>}
            <ul className="grid gap-1.5 text-[15px]">
              {(feats as Feat[] | null ?? []).map((f) => {
                const e = ent(p.id, f.key);
                const on = Boolean(e?.enabled);
                return (
                  <li key={f.key} className={on ? "" : "text-muted line-through"}>
                    {f.kind === "limit" && on ? <b>{e?.limit_value ?? "Sin límite"} </b> : null}{f.name}
                  </li>
                );
              })}
            </ul>
          </article>
        ))}
      </div>
      <p className="text-sm text-muted">El pago online todavía no está disponible: llegará en una próxima versión.</p>
      <Faq items={site.faq} />
    </div>
  );
}
