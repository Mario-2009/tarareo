"use client";

import { useState } from "react";
import { CardView } from "./CardView";
import { FONTS, contrast, type Design, type FontKey } from "@/lib/bingo/design";
import { SubmitButton } from "@/components/ui/SubmitButton";

type TemplateOption = { id: string; name: string; design: Partial<Design>; locked: boolean; own: boolean };

export function DesignEditor({ initial, templates, sample, cells, urls, action, canBackground }: {
  initial: Design; templates: TemplateOption[]; sample: { title: string; artist: string }[]; cells: number;
  urls: { logoUrl?: string; backgroundUrl?: string }; action: (f: FormData) => Promise<void>; canBackground: boolean;
}) {
  const [d, setD] = useState<Design>(initial);
  const [logoUrl, setLogoUrl] = useState(urls.logoUrl);
  const [bgUrl, setBgUrl] = useState(urls.backgroundUrl);
  const set = <K extends keyof Design>(k: K, v: Design[K]) => setD((p) => ({ ...p, [k]: v }));
  const lowContrast = contrast(d.text, d.cell) < 4.5 || contrast(d.text, d.background) < 4.5;

  return (
    <form action={action} className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col gap-5">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Plantilla</legend>
          <input type="hidden" name="template" value={d.template ?? ""} />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {templates.map((t) => (
              <button key={t.id} type="button" disabled={t.locked} aria-pressed={d.template === t.id}
                onClick={() => setD((p) => ({ ...p, ...t.design, template: t.id }))}
                className={`flex min-h-16 flex-col items-start gap-1.5 rounded-xl border-[1.5px] p-3 text-left ${d.template === t.id ? "border-primary" : "border-line"} disabled:opacity-50`}>
                <span className="flex gap-1" aria-hidden="true">
                  {[t.design.primary, t.design.background, t.design.cell].map((c, i) => <span key={i} className="size-4 rounded-full border border-line" style={{ background: c }} />)}
                </span>
                <span className="text-sm font-semibold">{t.name}</span>
                {t.locked && <span className="text-xs text-muted">Plan superior</span>}
                {t.own && <span className="text-xs text-muted">Tuya</span>}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <legend className="mb-2 text-sm font-semibold">Colores</legend>
          {([["primary", "Principal"], ["background", "Fondo"], ["cell", "Casillas"], ["text", "Texto"]] as const).map(([k, l]) => (
            <label key={k} className="flex items-center gap-2 text-sm">
              <input type="color" name={k} value={d[k]} onChange={(e) => set(k, e.target.value)} className="h-11 w-12 flex-none cursor-pointer rounded-lg border border-line bg-transparent" />
              {l}
            </label>
          ))}
        </fieldset>
        {lowContrast && <p className="text-sm text-primary">El texto se lee mal sobre ese fondo. Prueba con colores más contrastados.</p>}

        <label className="flex flex-col gap-1.5 text-sm font-semibold">Tipo de letra
          <select name="font" value={d.font} onChange={(e) => set("font", e.target.value as FontKey)} className="field bg-bg font-normal">
            {Object.entries(FONTS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}
          </select>
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm font-semibold">Título
            <input name="title" value={d.title} maxLength={60} onChange={(e) => set("title", e.target.value)} className="field font-normal" />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">Subtítulo
            <input name="subtitle" value={d.subtitle} maxLength={80} placeholder="Ronda 1 · se juega a línea" onChange={(e) => set("subtitle", e.target.value)} className="field font-normal" />
          </label>
        </div>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Texto al pie
          <input name="footer" value={d.footer} maxLength={120} placeholder="¡Canta línea o bingo cuando lo tengas!" onChange={(e) => set("footer", e.target.value)} className="field font-normal" />
        </label>
        <label className="flex min-h-11 items-center gap-3 text-[15px]">
          <input type="checkbox" name="showArtist" checked={d.showArtist} onChange={(e) => set("showArtist", e.target.checked)} className="size-5 accent-[var(--c-primary)]" />
          Mostrar el artista en las casillas
        </label>

        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-2 text-sm font-semibold">Imágenes <span className="font-normal text-muted">(PNG o JPG, hasta 2 MB)</span></legend>
          <div className="flex flex-col gap-2 rounded-xl bg-surface p-3">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Logo
              <input type="file" name="logo" accept="image/png,image/jpeg" className="text-sm font-normal"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) setLogoUrl(URL.createObjectURL(f)); }} />
            </label>
            {initial.logoPath && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="removeLogo" onChange={(e) => setLogoUrl(e.target.checked ? undefined : urls.logoUrl)} className="size-4" /> Quitar el logo</label>}
          </div>
          <div className="flex flex-col gap-2 rounded-xl bg-surface p-3">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Imagen de fondo
              <input type="file" name="background_image" accept="image/png,image/jpeg" disabled={!canBackground} className="text-sm font-normal"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) setBgUrl(URL.createObjectURL(f)); }} />
            </label>
            {!canBackground && <span className="text-xs text-muted">Personalización avanzada · plan superior</span>}
            {initial.backgroundPath && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="removeBackground" onChange={(e) => setBgUrl(e.target.checked ? undefined : urls.backgroundUrl)} className="size-4" /> Quitar el fondo</label>}
          </div>
        </fieldset>
        <p className="text-xs text-muted">Sube solo imágenes que tengas derecho a usar. Las fotos de personas, solo con su permiso.</p>
        <SubmitButton className="btn-primary w-full sm:w-auto">Guardar diseño</SubmitButton>
      </div>

      <div className="order-first flex flex-col gap-2 xl:sticky xl:top-4 xl:order-last">
        <span className="text-sm text-muted">Así se verá el cartón</span>
        <CardView design={d} cells={cells} number={1} songs={Array.from({ length: cells }, (_, i) => sample[i] ?? null)} logoUrl={logoUrl} backgroundUrl={bgUrl} />
      </div>
    </form>
  );
}
