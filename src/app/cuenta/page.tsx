import type { Metadata } from "next";
import Link from "next/link";
import { getAccount } from "@/lib/account";
import { formatLimit, limitStatus, usagePercent } from "@/lib/entitlements";
import { signOut } from "@/app/entrar/actions";
import { SubmitButton } from "@/components/ui/SubmitButton";

export const metadata: Metadata = { title: "Mi cuenta" };

export default async function CuentaPage() {
  const acc = await getAccount();
  if (!acc) return <p className="mx-auto max-w-2xl px-5 py-10">La web todavía no está conectada a la base de datos.</p>;
  const limits = acc.entitlements.filter((x) => x.feature.kind === "limit");
  const extras = acc.entitlements.filter((x) => x.feature.kind === "bool");
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-5 py-8">
      <div>
        <h1 className="font-display text-[32px] font-bold tracking-tight">Mi cuenta</h1>
        <p className="text-muted">{acc.profile?.display_name || acc.user.email}</p>
      </div>
      {acc.profile?.status === "suspended" && (
        <p role="alert" className="rounded-xl border border-primary px-3 py-2">Tu cuenta está suspendida. Escríbenos si crees que es un error.</p>
      )}
      <section className="flex flex-col gap-1 rounded-2xl bg-surface p-5">
        <div className="flex items-center justify-between gap-3">
          <div><span className="text-sm text-muted">Tu plan</span><div className="font-display text-2xl font-bold">{acc.planName}</div></div>
          <Link href="/precios" className="tap rounded-xl px-2 font-semibold text-primary">Ver planes</Link>
        </div>
        <h2 className="mt-4 mb-1 font-semibold">Tu uso</h2>
        <ul>
          {limits.map(({ feature, e }) => {
            const st = limitStatus(e);
            return (
              <li key={feature.key} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 border-b border-line py-3 last:border-0">
                <span>{feature.name}{feature.period === "month" && <span className="text-muted"> · este mes</span>}</span>
                <b className="whitespace-nowrap">{formatLimit(e)}</b>
                {e.allowed && e.limit !== null && (
                  <div className="col-span-2 h-2 overflow-hidden rounded-full bg-[#2E3442]" role="progressbar" aria-valuenow={usagePercent(e)} aria-valuemin={0} aria-valuemax={100} aria-label={feature.name}>
                    <div className={`h-full rounded-full ${st === "reached" || st === "near" ? "bg-primary" : "bg-meter"}`} style={{ width: `${usagePercent(e)}%` }} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <h2 className="mt-4 mb-1 font-semibold">Incluido en tu plan</h2>
        <ul className="grid gap-1.5 text-[15px]">
          {extras.map(({ feature, e }) => (
            <li key={feature.key} className={e.allowed ? "" : "text-muted"}>{e.allowed ? "✓" : "—"} {feature.name}</li>
          ))}
        </ul>
      </section>
      <form action={signOut}><SubmitButton className="btn-ghost w-full sm:w-auto">Cerrar sesión</SubmitButton></form>
    </div>
  );
}
