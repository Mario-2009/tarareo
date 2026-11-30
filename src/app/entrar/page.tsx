import type { Metadata } from "next";
import { AuthForm } from "./AuthForm";

export const metadata: Metadata = { title: "Entrar" };

export default async function EntrarPage({ searchParams }: { searchParams: Promise<{ modo?: string; next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = sp.next?.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/mis-bingos";
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 px-5 py-8">
      <h1 className="font-display text-[32px] font-bold tracking-tight">{sp.modo === "registro" ? "Crea tu cuenta" : "Hola de nuevo"}</h1>
      {sp.error && <p role="alert" className="rounded-xl border border-primary px-3 py-2 text-sm">El enlace no es válido o ha caducado. Vuelve a intentarlo.</p>}
      <AuthForm initialMode={sp.modo === "registro" ? "registro" : "entrar"} next={next} />
    </div>
  );
}
