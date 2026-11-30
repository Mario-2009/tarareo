import type { Metadata } from "next";
import Link from "next/link";
import { getAccount } from "@/lib/account";

export const metadata: Metadata = { title: "Mis bingos" };

export default async function MisBingosPage() {
  const acc = await getAccount();
  const saved = acc?.entitlements.find((x) => x.feature.key === "bingos_guardados")?.e;
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-5 py-8">
      <div className="flex items-end justify-between gap-3">
        <h1 className="font-display text-[32px] font-bold tracking-tight">Mis bingos</h1>
        <Link href="/cuenta" className="tap rounded-xl px-2 font-semibold text-primary">Mi cuenta</Link>
      </div>
      <div className="flex flex-col items-start gap-3 rounded-2xl border-[1.5px] border-dashed border-line p-6">
        <b className="text-lg">Aún no tienes bingos</b>
        <p className="text-muted">El constructor de bingos está en desarrollo (fase 2). Cuando esté listo, tus bingos aparecerán aquí.</p>
        {saved?.limit != null && <p className="text-sm text-muted">Tu plan permite guardar {saved.limit} bingos.</p>}
        <span className="btn-primary cursor-not-allowed opacity-50" aria-disabled="true">Crear un bingo · próximamente</span>
      </div>
    </div>
  );
}
