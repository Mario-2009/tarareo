import type { Metadata } from "next";
import { requirePerm } from "@/lib/admin";
import { brandStyle, getDraftSite, getSite } from "@/lib/site";
import { publishSite, saveDraftSite, discardDraft } from "../actions";
import { Notice } from "@/components/bingo/Notice";
import { Logo } from "@/components/Logo";
import { ConfirmButton } from "@/components/bingo/ConfirmButton";
import { SubmitButton } from "@/components/ui/SubmitButton";

export const metadata: Metadata = { title: "Identidad y contenidos" };

const COLORS = [["primary", "Principal (botones)"], ["background", "Fondo"], ["surface", "Bloques"], ["meter", "Barras y progreso"], ["text", "Texto"], ["muted", "Texto secundario"], ["border", "Bordes"]] as const;

export default async function IdentidadPage({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  await requirePerm(["identity", "content"]);
  const [{ aviso }, draft, live] = await Promise.all([searchParams, getDraftSite(), getSite()]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(live);
  const faq = [...draft.faq, { q: "", a: "" }, { q: "", a: "" }];
  const input = "field font-normal";

  return (
    <>
      <h1 className="font-display text-[32px] font-bold tracking-tight">Identidad y contenidos</h1>
      <Notice aviso={aviso} />
      <div className={`flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 ${dirty ? "border-2 border-primary" : "bg-surface"}`}>
        <b className="flex-1">{dirty ? "Hay cambios sin publicar" : "Todo publicado"}</b>
        {dirty && <ConfirmButton action={discardDraft} label="Descartar borrador" confirmLabel="Sí, descartar" className="tap rounded-xl border border-line px-3 text-sm font-semibold" />}
        {dirty && <ConfirmButton action={publishSite} label="Publicar cambios" confirmLabel="Sí, publicar en la web" className="btn-primary !min-h-11 text-[15px]" />}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <form action={saveDraftSite} className="flex flex-col gap-5">
          <fieldset className="flex flex-col gap-3 rounded-2xl bg-surface p-4">
            <legend className="px-1 font-semibold">Marca</legend>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Nombre de la plataforma <span className="font-normal text-muted">La primera letra va dentro de la bola del logo.</span>
              <input name="name" defaultValue={draft.brand.name} maxLength={40} required className={input} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Eslogan
              <input name="slogan" defaultValue={draft.brand.slogan} maxLength={120} className={input} />
            </label>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {COLORS.map(([k, l]) => (
                <label key={k} className="flex items-center gap-2 text-sm">
                  <input type="color" name={`color_${k}`} defaultValue={draft.brand.colors[k]} className="h-11 w-12 flex-none cursor-pointer rounded-lg border border-line bg-transparent" />{l}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-3 rounded-2xl bg-surface p-4">
            <legend className="px-1 font-semibold">Portada</legend>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Titular<input name="heroTitle" defaultValue={draft.home.heroTitle} maxLength={120} className={input} /></label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Texto<textarea name="heroText" defaultValue={draft.home.heroText} maxLength={400} rows={3} className={`${input} py-3`} /></label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Botón principal<input name="cta" defaultValue={draft.home.cta} maxLength={40} className={input} /></label>
          </fieldset>
          <fieldset className="flex flex-col gap-3 rounded-2xl bg-surface p-4">
            <legend className="px-1 font-semibold">Aviso y promoción</legend>
            <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="announcement_enabled" defaultChecked={draft.announcement.enabled} className="size-5 accent-[var(--c-primary)]" />Mostrar un aviso arriba en toda la web</label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Texto del aviso<input name="announcement_text" defaultValue={draft.announcement.text} maxLength={160} className={input} /></label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Mensaje en la página de precios<input name="promo" defaultValue={draft.pricing.promo} maxLength={200} className={input} /></label>
          </fieldset>
          <fieldset className="flex flex-col gap-3 rounded-2xl bg-surface p-4">
            <legend className="px-1 font-semibold">Preguntas frecuentes <span className="font-normal text-muted">(se muestran en la portada y en precios; deja vacías las que sobren)</span></legend>
            {faq.map((f, i) => (
              <div key={i} className="grid gap-2 border-b border-line pb-3 last:border-0">
                <input name="faq_q" defaultValue={f.q} maxLength={200} placeholder="Pregunta" aria-label={`Pregunta ${i + 1}`} className={input} />
                <textarea name="faq_a" defaultValue={f.a} maxLength={1000} rows={2} placeholder="Respuesta" aria-label={`Respuesta ${i + 1}`} className={`${input} py-3`} />
              </div>
            ))}
          </fieldset>
          <SubmitButton className="btn-primary self-start">Guardar borrador</SubmitButton>
        </form>

        <aside className="flex flex-col gap-2 xl:sticky xl:top-4">
          <span className="text-sm text-muted">Vista previa del borrador</span>
          <div style={brandStyle(draft)} className="overflow-hidden rounded-2xl border border-line bg-bg text-text">
            {draft.announcement.enabled && draft.announcement.text && <div className="bg-primary px-3 py-1.5 text-center text-sm font-semibold text-[#0E1116]">{draft.announcement.text}</div>}
            <div className="flex flex-col gap-3 p-5">
              <Logo name={draft.brand.name} size={28} />
              <div className="font-display text-2xl font-bold leading-tight">{draft.home.heroTitle}</div>
              <p className="text-sm text-muted">{draft.home.heroText}</p>
              <span className="btn-primary !min-h-11 self-start text-[15px]">{draft.home.cta}</span>
              <div className="flex h-8 items-end gap-1" aria-hidden="true">{[40, 70, 100, 55].map((h, i) => <span key={i} className={`w-5 rounded-t ${i === 2 ? "bg-primary" : "bg-meter"}`} style={{ height: `${h}%` }} />)}</div>
              <div className="rounded-xl bg-surface p-3 text-sm">Bloque de ejemplo <span className="text-muted">· texto secundario</span></div>
            </div>
          </div>
          <span className="text-xs text-muted">Guarda el borrador para actualizar la vista previa. Nada cambia en la web hasta que publiques.</span>
        </aside>
      </div>
    </>
  );
}
