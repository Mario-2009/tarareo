"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { controlAction } from "@/app/partidas/actions";

type Song = { position: number; title: string; artist: string; audioUrl?: string } | null;

// Reproductor del organizador: muestra la canción, cuenta el fragmento y, con MP3, la reproduce.
export function Player({ gameId, song, total, status, fragment, mode, links }: {
  gameId: string; song: Song; total: number; status: string; fragment: number; mode: "app" | "mp3";
  links: { label: string; href: string }[];
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [timer, setTimer] = useState({ pos: song?.position, left: fragment });
  // Al cambiar de canción, el contador vuelve a empezar.
  if (timer.pos !== song?.position) setTimer({ pos: song?.position, left: fragment });
  const left = timer.left;
  const setLeft = (f: number | ((n: number) => number)) => setTimer((t) => ({ ...t, left: typeof f === "function" ? f(t.left) : f }));
  const [pending, start] = useTransition();
  const playing = status === "en_juego";
  const finished = status === "terminada";
  const canNext = !finished && (song?.position ?? 0) < total;

  // Al cambiar de canción, el MP3 arranca desde el principio.
  useEffect(() => {
    const a = audio.current;
    if (a && song?.audioUrl && playing) { a.currentTime = 0; a.play().catch(() => {}); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song?.position]);

  useEffect(() => {
    const a = audio.current;
    if (!playing) a?.pause();
    if (!playing || !song) return;
    const t = setInterval(() => setLeft((s) => {
      if (s <= 1) { audio.current?.pause(); return 0; }
      return s - 1;
    }), 1000);
    return () => clearInterval(t);
  }, [playing, song]);

  const run = (action: "next" | "pause" | "resume") => start(() => controlAction(gameId, action));
  const replay = () => { setLeft(fragment); const a = audio.current; if (a) { a.currentTime = 0; a.play().catch(() => {}); } };
  const mm = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-[20px] bg-[#232836] p-5">
        <div className="flex justify-between text-[13px] text-muted">
          <span>{song ? `Canción ${song.position} de ${total}` : `${total} canciones preparadas`}</span>
          <span>Solo la ves tú</span>
        </div>
        {song ? (
          <div>
            <div className="font-display text-[32px] font-bold leading-[1.05] tracking-tight">{song.title}</div>
            <div className="mt-1 text-base text-muted">{song.artist}</div>
          </div>
        ) : <div className="font-display text-2xl font-bold">{finished ? "Partida terminada" : "Pulsa «Siguiente» para que suene la primera"}</div>}
        {song && (
          <div className="flex items-center gap-3">
            <div className="h-1.5 flex-1 rounded-full bg-[#343A48]"><div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${((fragment - left) / fragment) * 100}%` }} /></div>
            <span className="font-display text-lg font-bold tabular-nums text-primary">{mm}</span>
          </div>
        )}
        {song && mode === "mp3" && song.audioUrl && <audio ref={audio} src={song.audioUrl} preload="auto" />}
        {song && (mode === "app" || !song.audioUrl) && (
          <div className="flex flex-wrap gap-2">
            {links.map((l) => <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="tap rounded-xl border-[1.5px] border-[#4A505C] px-3 text-sm font-semibold">Abrir en {l.label}</a>)}
          </div>
        )}
      </div>
      <div className="flex items-center justify-between px-3">
        <button type="button" onClick={replay} disabled={!song || finished} aria-label="Repetir canción" className="grid size-14 place-items-center rounded-2xl bg-surface disabled:opacity-40">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
        </button>
        {status === "pausada" ? (
          <button type="button" disabled={pending} onClick={() => run("resume")} aria-label="Reanudar" className="grid size-20 place-items-center rounded-3xl bg-primary text-[#0E1116]">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5l12 7-12 7z" /></svg>
          </button>
        ) : (
          <button type="button" disabled={pending || !playing} onClick={() => run("pause")} aria-label="Pausar" className="grid size-20 place-items-center rounded-3xl bg-primary text-[#0E1116] disabled:opacity-40">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
          </button>
        )}
        <button type="button" disabled={pending || !canNext || status === "pausada"} onClick={() => run("next")} aria-label="Siguiente canción" className="grid size-14 place-items-center rounded-2xl bg-surface disabled:opacity-40">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 5l10 7-10 7z" /><path d="M19 5v14" /></svg>
        </button>
      </div>
    </div>
  );
}
