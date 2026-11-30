"use client";

import { useActionState, useState } from "react";
import { signIn, signUp, type AuthState } from "./actions";

export function AuthForm({ initialMode, next }: { initialMode: "entrar" | "registro"; next: string }) {
  const [mode, setMode] = useState(initialMode);
  const [state, action, pending] = useActionState<AuthState, FormData>(mode === "entrar" ? signIn : signUp, {});
  const isSignup = mode === "registro";

  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label="Tipo de acceso" className="grid grid-cols-2 rounded-xl bg-surface p-1">
        {(["entrar", "registro"] as const).map((m) => (
          <button key={m} role="tab" type="button" aria-selected={mode === m} onClick={() => setMode(m)}
            className={`min-h-11 rounded-[9px] text-sm font-semibold ${mode === m ? "bg-[#2E3442]" : "text-muted"}`}>
            {m === "entrar" ? "Entrar" : "Crear cuenta"}
          </button>
        ))}
      </div>
      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next} />
        {isSignup && (
          <label className="flex flex-col gap-1.5 text-sm font-semibold">Tu nombre
            <input name="name" autoComplete="name" className="field font-normal" maxLength={80} />
          </label>
        )}
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Correo
          <input name="email" type="email" required autoComplete="email" className="field font-normal" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Contraseña
          <input name="password" type="password" required minLength={8} autoComplete={isSignup ? "new-password" : "current-password"} className="field font-normal" />
          {isSignup && <span className="font-normal text-muted">Mínimo 8 caracteres.</span>}
        </label>
        {state.error && <p role="alert" className="rounded-xl border border-primary px-3 py-2 text-sm">{state.error}</p>}
        {state.info && <p role="status" className="rounded-xl bg-surface px-3 py-2 text-sm">{state.info}</p>}
        <button disabled={pending} className="btn-primary disabled:opacity-60">
          {pending ? "Un momento…" : isSignup ? "Crear cuenta gratis" : "Entrar"}
        </button>
      </form>
    </div>
  );
}
