"use client";

import { useState, useTransition } from "react";
import { fetchYoutubePlaylist } from "@/app/bingos/youtube-actions";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Spinner } from "@/components/ui/Loader";

// Lista de canciones: se escribe o pega, se carga de un archivo de texto o se importa de YouTube.
// Siempre se revisa en el cuadro antes de añadirla al bingo.
export function SongListInput({ action }: { action: (f: FormData) => Promise<void> }) {
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [msg, setMsg] = useState<{ tone: "ok" | "warn"; text: string } | null>(null);
  const [loading, start] = useTransition();
  const count = text.split(/\r?\n/).filter((l) => l.trim()).length;

  const importYoutube = () => start(async () => {
    setMsg(null);
    const r = await fetchYoutubePlaylist(link);
    if ("error" in r) { setMsg({ tone: "warn", text: r.error }); return; }
    setText((t) => (t.trim() ? `${t.trim()}\n${r.lines}` : r.lines));
    setMsg({ tone: "ok", text: `${r.count} canciones importadas${r.skipped ? ` (${r.skipped} vídeos no disponibles)` : ""}. Revisa los nombres y pulsa «Añadir la lista».` });
  });

  const readFile = async (f?: File) => {
    if (!f) return;
    if (f.size > 500_000) { setMsg({ tone: "warn", text: "El archivo es demasiado grande." }); return; }
    const content = (await f.text()).split(/\r?\n/).map((l) => l.replace(/^"|"$/g, "").replace(/","|;|,(?=\S)/, " – ")).join("\n");
    setText((t) => (t.trim() ? `${t.trim()}\n${content}` : content));
    setMsg({ tone: "ok", text: "Archivo cargado. Revisa la lista y pulsa «Añadir la lista»." });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 rounded-xl bg-bg p-3">
        <label htmlFor="yt" className="text-sm font-semibold">Importar una lista de YouTube o YouTube Music</label>
        <div className="flex flex-wrap gap-2">
          <input id="yt" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://www.youtube.com/playlist?list=…" inputMode="url" className="field min-w-0 flex-[1_1_220px]" />
          <button type="button" onClick={importYoutube} disabled={loading || !link.trim()} className="btn-ghost gap-2 disabled:opacity-50">{loading && <Spinner />}{loading ? "Importando…" : "Importar"}</button>
        </div>
        <span className="text-xs text-muted">La lista tiene que ser pública o no listada. Esta función usa los servicios de la API de YouTube (<a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer" className="underline">condiciones de YouTube</a>, <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer" className="underline">privacidad de Google</a>).</span>
      </div>
      {msg && <p role={msg.tone === "warn" ? "alert" : "status"} className={`animate-in rounded-xl px-3 py-2 text-sm ${msg.tone === "warn" ? "border border-primary" : "bg-bg"}`}>{msg.text}</p>}
      <form action={action} className="flex flex-col gap-3" onSubmit={() => setTimeout(() => { setText(""); setMsg(null); }, 0)}>
        <label className="flex flex-col gap-1.5 text-sm">Una canción por línea: <b>Artista – Título</b>
          <textarea name="list" value={text} onChange={(e) => setText(e.target.value)} rows={8} required className="field min-h-44 py-3 font-normal" placeholder={"Luis Fonsi – Despacito\nShakira – Waka Waka"} />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton pendingText="Añadiendo…">Añadir la lista{count ? ` (${count})` : ""}</SubmitButton>
          <label className="tap cursor-pointer rounded-xl px-2 text-sm font-semibold text-primary">
            Cargar desde un archivo .txt o .csv
            <input type="file" accept=".txt,.csv,text/plain,text/csv" className="sr-only" onChange={(e) => readFile(e.target.files?.[0])} />
          </label>
        </div>
      </form>
    </div>
  );
}
