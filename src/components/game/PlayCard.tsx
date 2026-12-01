"use client";

import { useSyncExternalStore } from "react";

const memory = new Map<string, string>();
function read(key: string) {
  if (!memory.has(key)) {
    let v = "[]";
    try { v = localStorage.getItem(key) ?? "[]"; JSON.parse(v); } catch { v = "[]"; }
    memory.set(key, v);
  }
  return memory.get(key)!;
}
function subscribe(cb: () => void) {
  window.addEventListener("marcas", cb);
  return () => window.removeEventListener("marcas", cb);
}

// Cartón del participante. Marcar es solo una ayuda visual: quien decide si hay línea o bingo es el servidor.
export function PlayCard({ id, songs }: { id: string; songs: { title: string; artist: string }[] }) {
  const key = `marcas-${id}`;
  // Las marcas se guardan en este dispositivo para no perderlas si se recarga la página.
  const raw = useSyncExternalStore(subscribe, () => read(key), () => "[]");
  const marked: number[] = JSON.parse(raw);
  const toggle = (i: number) => {
    const next = marked.includes(i) ? marked.filter((x) => x !== i) : [...marked, i];
    memory.set(key, JSON.stringify(next));
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* sin almacenamiento */ }
    window.dispatchEvent(new Event("marcas"));
  };
  const side = Math.round(Math.sqrt(songs.length));
  const bars = Array.from({ length: side }, (_, c) => Array.from({ length: side }, (_, r) => r * side + c).filter((i) => marked.includes(i)).length);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid h-11 items-end gap-1.5" style={{ gridTemplateColumns: `repeat(${side}, minmax(0, 1fr))` }} aria-hidden="true">
        {bars.map((n, c) => (
          <div key={c} className={`rounded-t-md rounded-b-sm transition-[height] ${n >= side - 1 ? "bg-primary" : "bg-meter"}`} style={{ height: `${Math.max(8, (n / side) * 100)}%` }} />
        ))}
      </div>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${side}, minmax(0, 1fr))` }}>
        {songs.map((s, i) => {
          const on = marked.includes(i);
          return (
            <button key={i} type="button" onClick={() => toggle(i)} aria-pressed={on}
              className={`flex min-w-0 flex-col justify-between rounded-xl p-2 text-left ${side === 5 ? "min-h-20" : "min-h-24"} ${on ? "pop bg-primary text-[#0E1116]" : "bg-surface"} transition-colors`}>
              <b className={`${side === 5 ? "text-[11.5px]" : "text-[13px]"} leading-tight hyphens-auto [overflow-wrap:anywhere]`}>{s.title}</b>
              <span className="text-[11.5px] leading-tight opacity-80">{s.artist}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
