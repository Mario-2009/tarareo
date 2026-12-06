import Link from "next/link";
import { getSite } from "@/lib/site";
import { getUser } from "@/lib/supabase/server";
import { Faq } from "@/components/Faq";

const EXAMPLE = [
  ["Despacito", "Luis Fonsi", true], ["Rosas", "La Oreja de Van Gogh", false],
  ["La flaca", "Jarabe de Palo", true], ["Gasolina", "Daddy Yankee", false],
  ["Waka Waka", "Shakira", false], ["Bailando", "Enrique Iglesias", true],
  ["Mediterráneo", "Serrat", true], ["Tusa", "Karol G", false],
] as const;
const BARS = [50, 25, 75, 25];

const STEPS = [
  ["Elige las canciones", "Pega tu lista o impórtala desde una lista de YouTube."],
  ["Genera los cartones", "Todos distintos. Imprímelos en PDF o compártelos con un QR."],
  ["Dirige la partida", "Pasa canciones, valida líneas y bingos y proyecta la pantalla en la tele."],
];

export default async function Home() {
  const [site, { user }] = await Promise.all([getSite(), getUser()]);
  return (
    <>
      <section className="mx-auto grid max-w-6xl gap-8 px-5 pb-12 pt-4 md:grid-cols-2 md:items-center md:pt-12">
        <div className="flex flex-col gap-4">
          <h1 className="animate-in font-display text-[38px] font-bold leading-[1.04] tracking-tight text-balance md:text-6xl">{site.home.heroTitle}</h1>
          <p className="animate-in max-w-xl text-base leading-relaxed text-muted md:text-lg" style={{ animationDelay: "80ms" }}>{site.home.heroText}</p>
          <div className="animate-in flex flex-wrap gap-3" style={{ animationDelay: "160ms" }}>
            <Link href={user ? "/mis-bingos" : "/entrar?modo=registro"} className="btn-primary w-full sm:w-auto">{site.home.cta}</Link>
            <Link href="/jugar" className="btn-ghost w-full sm:w-auto">Unirme a una partida</Link>
          </div>
        </div>
        <figure className="animate-in rounded-3xl bg-surface p-4 md:p-6" style={{ animationDelay: "220ms" }}>
          <figcaption className="mb-2 flex justify-between text-[13px] text-muted">
            <span>Cartón de ejemplo</span><span className="font-semibold text-primary">¡A una de línea!</span>
          </figcaption>
          <div className="mb-2 grid h-10 grid-cols-4 items-end gap-1.5" aria-hidden="true">
            {BARS.map((h, i) => (
              <div key={i} style={{ height: `${h}%`, animationDelay: `${i * 0.2}s`, animationDuration: "2.4s" }} className={`loader-bar rounded-t-md rounded-b-sm ${h >= 75 ? "bg-primary" : "bg-meter"}`} />
            ))}
          </div>
          <ul className="grid grid-cols-4 gap-1.5 text-[11.5px] leading-tight">
            {EXAMPLE.map(([t, a, on]) => (
              <li key={t} className={`min-h-14 rounded-lg p-2 ${on ? "bg-primary text-[#0E1116]" : "bg-[#232836]"}`}>
                <b className="block text-[12.5px]">{t}</b>{a}
              </li>
            ))}
          </ul>
        </figure>
      </section>

      <section className="bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 py-10">
          <h2 className="font-display text-[26px] font-bold tracking-tight">Así funciona</h2>
          <ol className="grid gap-5 md:grid-cols-3">
            {STEPS.map(([t, d], i) => (
              <li key={t} className="flex items-start gap-3.5">
                <span className="grid size-9 flex-none place-items-center rounded-[10px] bg-primary font-display font-bold text-[#0E1116]">{i + 1}</span>
                <div><b>{t}</b><p className="mt-0.5 text-sm leading-snug text-muted">{d}</p></div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-10">
        <h2 className="font-display text-[26px] font-bold tracking-tight">Dos formas de jugar</h2>
        <div className="grid grid-cols-2 gap-3 md:max-w-2xl">
          <div className="rounded-2xl border-[1.5px] border-line p-4"><b>Digital</b><p className="mt-1 text-sm text-muted">Cada invitado juega en su móvil, sin instalar nada.</p></div>
          <div className="rounded-2xl border-[1.5px] border-line p-4"><b>Imprimible</b><p className="mt-1 text-sm text-muted">Cartones en PDF listos para repartir en papel.</p></div>
        </div>
      </section>
      <Faq items={site.faq} />
    </>
  );
}
