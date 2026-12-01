import Link from "next/link";
import { getBingo, getLibrary, type Song } from "@/lib/bingo/data";
import { findDuplicates } from "@/lib/bingo/songs";
import { addManualSong, addRandom, addSong, pasteList, removeSong } from "../../actions";
import { Field, StepFooter } from "@/components/ui/Field";
import { Notice } from "@/components/bingo/Notice";
import { AudioUpload } from "@/components/bingo/AudioUpload";
import { IconSubmit, SubmitButton } from "@/components/ui/SubmitButton";

type SP = { q?: string; decada?: string; genero?: string; idioma?: string; artista?: string; orden?: string; aviso?: string; n?: string; omitidas?: string };

function FacetSelect({ name, label, value, options, format }: { name: string; label: string; value?: string; options: string[]; format?: (v: string) => string }) {
  if (!options.length) return null;
  return (
    <select name={name} defaultValue={value ?? ""} aria-label={label} className="field w-auto flex-none bg-bg text-[15px]">
      <option value="">{label}</option>
      {options.map((o) => <option key={o} value={o}>{format ? format(o) : o}</option>)}
    </select>
  );
}

export default async function CancionesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [{ bingo, songs }, { songs: library, facets }] = await Promise.all([getBingo(id), getLibrary(sp)]);
  const inBingo = new Set(songs.map((s) => s.id));
  const results = library.filter((s) => !inBingo.has(s.id)).slice(0, 40);
  const dups = findDuplicates(songs);
  const sorted: Song[] = sp.orden === "titulo" ? [...songs].sort((a, b) => a.title.localeCompare(b.title, "es"))
    : sp.orden === "artista" ? [...songs].sort((a, b) => a.artist.localeCompare(b.artist, "es")) : songs;
  const filtering = Boolean(sp.q || sp.decada || sp.genero || sp.idioma || sp.artista);
  const hidden = (["q", "decada", "genero", "idioma", "artista"] as const).map((k) => sp[k] ? <input key={k} type="hidden" name={k} value={sp[k]} /> : null);

  return (
    <>
      <div className="flex items-end justify-between gap-3">
        <h1 className="font-display text-[30px] font-bold leading-tight tracking-tight">Elige las canciones</h1>
        <span className="text-sm text-muted whitespace-nowrap"><b className="font-display text-xl text-text">{songs.length}</b> elegidas</span>
      </div>
      <Notice aviso={sp.aviso} n={sp.n} omitidas={sp.omitidas} />

      <section className="flex flex-col gap-3">
        <form className="flex flex-col gap-2" role="search">
          <label htmlFor="q" className="sr-only">Buscar en tu biblioteca</label>
          <input id="q" name="q" defaultValue={sp.q} placeholder="Busca por canción, artista o álbum" className="field" />
          <div className="flex gap-2 overflow-x-auto pb-1">
            <FacetSelect name="decada" label="Década" value={sp.decada} options={facets.decades} format={(d) => `Años ${d.slice(2)}`} />
            <FacetSelect name="genero" label="Género" value={sp.genero} options={facets.genres} />
            <FacetSelect name="idioma" label="Idioma" value={sp.idioma} options={facets.languages} />
            <FacetSelect name="artista" label="Artista" value={sp.artista} options={facets.artists} />
            <SubmitButton className="btn-ghost flex-none !min-h-12">Buscar</SubmitButton>
          </div>
        </form>
        {library.length === 0 ? (
          <p className="rounded-xl bg-surface p-4 text-[15px] text-muted">Tu biblioteca está vacía. Pega una lista o añade canciones a mano: se guardan en tu biblioteca para reutilizarlas en otros bingos.</p>
        ) : (
          <ul aria-label="Resultados de tu biblioteca">
            {results.map((s) => (
              <li key={s.id} className="flex items-center gap-3 border-b border-line py-2">
                <div className="min-w-0 flex-1"><b className="block truncate">{s.title}</b><span className="block truncate text-sm text-muted">{[s.artist, s.year].filter(Boolean).join(" · ")}</span></div>
                <form action={addSong.bind(null, bingo.id, s.id)}>
                  <IconSubmit label={`Añadir ${s.title}`} className="grid size-11 place-items-center rounded-xl bg-[#232836] text-2xl text-primary">+</IconSubmit>
                </form>
              </li>
            ))}
            {results.length === 0 && <li className="py-3 text-muted">{filtering ? "Nada nuevo con esos filtros." : "Todas las canciones de tu biblioteca ya están en este bingo."}</li>}
          </ul>
        )}
        <div className="flex flex-col gap-2 sm:flex-row">
          <details className="flex-1 rounded-xl bg-surface p-4">
            <summary className="cursor-pointer font-semibold">Pegar una lista</summary>
            <form action={pasteList.bind(null, bingo.id)} className="mt-3 flex flex-col gap-3">
              <label className="flex flex-col gap-1.5 text-sm">Una canción por línea: <b>Artista – Título</b>
                <textarea name="list" rows={6} required className="field min-h-36 py-3 font-normal" placeholder={"Luis Fonsi – Despacito\nShakira – Waka Waka"} />
              </label>
              <SubmitButton className="btn-primary">Añadir la lista</SubmitButton>
            </form>
          </details>
          <details className="flex-1 rounded-xl bg-surface p-4">
            <summary className="cursor-pointer font-semibold">Añadir a mano</summary>
            <form action={addManualSong.bind(null, bingo.id)} className="mt-3 flex flex-col gap-3">
              <Field label="Título" name="title" required maxLength={200} />
              <Field label="Artista" name="artist" maxLength={200} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Año" name="year" type="number" min={1900} max={2100} />
                <Field label="Género" name="genre" maxLength={60} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Álbum" name="album" maxLength={200} />
                <Field label="Idioma" name="language" maxLength={40} />
              </div>
              <SubmitButton className="btn-primary">Añadir canción</SubmitButton>
            </form>
          </details>
        </div>
        <details className="rounded-xl bg-surface p-4">
          <summary className="cursor-pointer font-semibold">Subir MP3</summary>
          <div className="mt-3"><AudioUpload bingoId={bingo.id} /></div>
        </details>
        {library.length > 0 && (
          <form action={addRandom.bind(null, bingo.id)} className="flex flex-wrap items-center gap-2 rounded-xl bg-surface p-4">
            {hidden}
            <label className="flex items-center gap-2 text-[15px]">Añadir al azar
              <input name="n" type="number" min={1} max={100} defaultValue={10} className="field w-20" /> canciones
            </label>
            <span className="text-sm text-muted">{filtering ? "de los resultados filtrados" : "de tu biblioteca"}</span>
            <SubmitButton className="btn-ghost ml-auto">Añadir</SubmitButton>
          </form>
        )}
        <p className="text-sm text-muted">Buscar en un catálogo musical completo llegará más adelante. De momento buscas en tu propia biblioteca.</p>
      </section>

      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">En este bingo</h2>
          <nav className="flex gap-1 text-sm" aria-label="Ordenar">
            {[["", "Añadidas"], ["titulo", "Título"], ["artista", "Artista"]].map(([v, l]) => (
              <Link key={v} href={`?orden=${v}`} className={`tap rounded-lg px-2 ${(sp.orden ?? "") === v ? "font-semibold" : "text-muted"}`}>{l}</Link>
            ))}
          </nav>
        </div>
        {sorted.length === 0 ? <p className="text-muted">Todavía no hay canciones.</p> : (
          <ul>
            {sorted.map((s) => (
              <li key={s.id} className="flex items-center gap-3 border-b border-line py-2">
                <div className="min-w-0 flex-1">
                  <b className="block truncate">{s.title}{s.audio_path && <span className="ml-2 rounded bg-[#2E3442] px-1.5 text-xs font-semibold">MP3</span>}</b>
                  <span className={`block text-sm ${dups.has(s.id) ? "text-primary" : "text-muted"}`}>
                    {s.artist}{dups.has(s.id) ? ` · posible duplicado de «${dups.get(s.id)}»` : ""}
                  </span>
                </div>
                <form action={removeSong.bind(null, bingo.id, s.id)}>
                  <IconSubmit label={`Quitar ${s.title}`} className="grid size-11 place-items-center rounded-xl text-xl text-muted">×</IconSubmit>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
      <StepFooter backHref={`/bingos/${bingo.id}/datos`} nextHref={`/bingos/${bingo.id}/cartones`} />
    </>
  );
}
