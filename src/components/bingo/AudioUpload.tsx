"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { browserClient } from "@/lib/supabase/client";
import { parseSongList } from "@/lib/bingo/songs";
import { prepareAudioUpload, registerAudio } from "@/app/bingos/audio-actions";

type Item = { name: string; state: "esperando" | "subiendo" | "hecho" | "error"; message?: string };

// Sube MP3 directamente a la carpeta privada del usuario. El nombre del archivo
// («Artista - Título.mp3») se usa como título y artista; se puede corregir después.
export function AudioUpload({ bingoId }: { bingoId: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const busy = items.some((i) => i.state === "subiendo" || i.state === "esperando");

  async function upload(files: FileList) {
    const supabase = browserClient();
    if (!supabase) return;
    const list = [...files].slice(0, 30);
    setItems(list.map((f) => ({ name: f.name, state: "esperando" })));
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      const set = (patch: Partial<Item>) => setItems((prev) => prev.map((it, k) => (k === i ? { ...it, ...patch } : it)));
      set({ state: "subiendo" });
      if (!/\.mp3$/i.test(f.name) && f.type !== "audio/mpeg") { set({ state: "error", message: "No es un MP3." }); continue; }
      const prep = await prepareAudioUpload(f.size);
      if ("error" in prep) { set({ state: "error", message: prep.error }); continue; }
      const { error } = await supabase.storage.from("audios").uploadToSignedUrl(prep.path, prep.token, f, { contentType: "audio/mpeg" });
      if (error) { set({ state: "error", message: "La subida ha fallado." }); continue; }
      const parsed = parseSongList(f.name.replace(/\.mp3$/i, "").replace(/_/g, " ")).songs[0] ?? { title: f.name, artist: "" };
      const res = await registerAudio(bingoId, prep.path, parsed.title, parsed.artist);
      set("error" in res ? { state: "error", message: res.error } : { state: "hecho" });
    }
    router.refresh();
    if (input.current) input.current.value = "";
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-sm">
        Elige uno o varios MP3 (hasta 25 MB cada uno). Si el archivo se llama «Artista - Título.mp3», se rellenan solos.
        <input ref={input} type="file" accept="audio/mpeg,.mp3" multiple disabled={busy} onChange={(e) => e.target.files?.length && upload(e.target.files)} className="text-sm" />
      </label>
      {items.length > 0 && (
        <ul className="grid gap-1 text-sm" aria-live="polite">
          {items.map((it, i) => (
            <li key={i} className="flex justify-between gap-2">
              <span className="truncate">{it.name}</span>
              <span className={it.state === "error" ? "text-primary" : "text-muted"}>{it.state === "error" ? it.message : it.state === "hecho" ? "Añadido ✓" : it.state === "subiendo" ? "Subiendo…" : "En cola"}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted">Sube solo música que tengas derecho a usar. Ponerla en un evento público puede requerir licencia de las entidades de derechos de autor.</p>
    </div>
  );
}
