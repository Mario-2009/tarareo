import type { Metadata } from "next";
import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import { getAccount } from "@/lib/account";
import { Notice } from "@/components/bingo/Notice";
import { ConfirmButton } from "@/components/bingo/ConfirmButton";
import { deleteBingo, duplicateBingo } from "@/app/bingos/actions";
import { PLAY_MODES } from "@/lib/bingo/config";
import { SubmitButton } from "@/components/ui/SubmitButton";

export const metadata: Metadata = { title: "Mis bingos" };

type Row = { id: string; name: string; theme: string; card_size: string; play_mode: keyof typeof PLAY_MODES; status: string; updated_at: string; bingo_songs: { count: number }[] };

export default async function MisBingosPage({ searchParams }: { searchParams: Promise<{ q?: string; estado?: string; aviso?: string }> }) {
  const sp = await searchParams;
  const [{ supabase }, acc] = await Promise.all([getUser(), getAccount()]);
  if (!supabase) return <p className="mx-auto max-w-2xl px-5 py-10">La web todavía no está conectada a la base de datos.</p>;
  let query = supabase.from("bingos").select("id,name,theme,card_size,play_mode,status,updated_at,bingo_songs(count)").order("updated_at", { ascending: false });
  if (sp.estado === "borrador" || sp.estado === "listo") query = query.eq("status", sp.estado);
  const [{ data }, { data: games }] = await Promise.all([
    query,
    supabase.from("games").select("id, code, status, bingos(name)").neq("status", "terminada").order("created_at", { ascending: false }).limit(5),
  ]);
  const q = sp.q?.trim().toLowerCase() ?? "";
  const rows = ((data ?? []) as unknown as Row[]).filter((b) => !q || `${b.name} ${b.theme}`.toLowerCase().includes(q));
  const saved = acc?.entitlements.find((x) => x.feature.key === "bingos_guardados")?.e;
  const total = data?.length ?? 0;
  const full = saved?.limit != null && total >= saved.limit && !sp.estado;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5 px-5 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[32px] font-bold tracking-tight">Mis bingos</h1>
          {saved?.limit != null && <p className="text-sm text-muted">{total} de {saved.limit} bingos guardados</p>}
        </div>
        {full ? <span className="btn-primary cursor-not-allowed opacity-50" aria-disabled="true">Límite alcanzado</span>
          : <Link href="/bingos/nuevo" className="btn-primary">Nuevo bingo</Link>}
      </div>
      <Notice aviso={sp.aviso} />
      {(games ?? []).length > 0 && (
        <section className="flex flex-col gap-2 rounded-2xl border-2 border-primary p-4">
          <b>Partidas abiertas</b>
          {(games ?? []).map((g) => (
            <Link key={g.id} href={`/partidas/${g.id}`} className="tap justify-between gap-3 rounded-xl bg-surface px-3">
              <span className="truncate">{(g.bingos as unknown as { name: string } | null)?.name}</span>
              <span className="text-sm text-muted whitespace-nowrap">código {g.code} · {g.status === "preparada" ? "preparada" : g.status === "pausada" ? "en pausa" : "en juego"}</span>
            </Link>
          ))}
        </section>
      )}
      {total > 0 && (
        <form className="flex flex-wrap gap-2" role="search">
          <label className="sr-only" htmlFor="q">Buscar bingo</label>
          <input id="q" name="q" defaultValue={sp.q} placeholder="Buscar por nombre o temática" className="field min-w-0 flex-[1_1_220px]" />
          <select name="estado" defaultValue={sp.estado ?? ""} aria-label="Estado" className="field w-auto bg-bg">
            <option value="">Todos</option><option value="borrador">Borradores</option><option value="listo">Listos</option>
          </select>
          <SubmitButton className="btn-ghost">Filtrar</SubmitButton>
        </form>
      )}
      {rows.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-2xl border-[1.5px] border-dashed border-line p-6">
          <b className="text-lg">{total ? "Ningún bingo coincide con la búsqueda" : "Aún no tienes bingos"}</b>
          {!total && <p className="text-muted">Crea el primero: ponle nombre, elige las canciones y deja listo el cartón.</p>}
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((b, i) => (
            <li key={b.id} className="lift animate-in flex flex-col gap-3 rounded-2xl bg-surface p-4" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
              <Link href={`/bingos/${b.id}/datos`} className="flex flex-col gap-1">
                <div className="flex items-start justify-between gap-2">
                  <b className="font-display text-xl leading-tight">{b.name}</b>
                  <span className={`flex-none rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${b.status === "listo" ? "bg-primary text-[#0E1116]" : "bg-[#2E3442]"}`}>
                    {b.status === "listo" ? "Listo" : "Borrador"}
                  </span>
                </div>
                <span className="text-sm text-muted">
                  {b.bingo_songs?.[0]?.count ?? 0} canciones · {b.card_size} · {PLAY_MODES[b.play_mode]}{b.theme ? ` · ${b.theme}` : ""}
                </span>
              </Link>
              <div className="flex flex-wrap gap-2">
                <Link href={`/bingos/${b.id}/canciones`} className="tap rounded-xl bg-[#2E3442] px-3 text-sm font-semibold">Editar</Link>
                <Link href={`/partidas/nueva/${b.id}`} className="tap rounded-xl bg-primary px-3 text-sm font-semibold text-[#0E1116]">Jugar</Link>
                <form action={duplicateBingo.bind(null, b.id)}><SubmitButton className="tap rounded-xl bg-[#2E3442] px-3 text-sm font-semibold">Duplicar</SubmitButton></form>
                <ConfirmButton action={deleteBingo.bind(null, b.id)} label="Borrar" confirmLabel="Sí, borrar" className="tap rounded-xl border border-line px-3 text-sm font-semibold" />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
