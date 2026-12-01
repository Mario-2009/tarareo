import { can, getAdmin, PERMS } from "@/lib/admin";

type Stats = {
  users: number; active30: number; suspended: number; bingos: number; cards: number; games: number; games30: number; players: number;
  by_plan: { plan: string; users: number }[]; signups: { month: string; users: number }[]; usage: { feature: string; used: number; users: number }[];
};

const fmt = (n: number) => new Intl.NumberFormat("es-ES").format(n);
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export default async function AdminHome() {
  const admin = await getAdmin();
  if (!can(admin.perms, "stats")) {
    return (
      <>
        <h1 className="font-display text-[32px] font-bold tracking-tight">Administración</h1>
        <section className="rounded-2xl border-[1.5px] border-line p-5">
          <h2 className="mb-2 font-semibold">Tu rol: {admin.roleName}</h2>
          <ul className="grid gap-1">{Object.entries(PERMS).map(([k, l]) => <li key={k} className={admin.perms.has(k as keyof typeof PERMS) ? "" : "text-muted line-through"}>{l}</li>)}</ul>
        </section>
      </>
    );
  }
  const { data } = await admin.supabase.rpc("admin_stats");
  const s = data as Stats;
  const max = Math.max(1, ...s.signups.map((x) => x.users));
  const maxPlan = Math.max(1, ...s.by_plan.map((x) => x.users));
  const W = 600, H = 160;
  const pts = s.signups.map((x, i) => [24 + (i * (W - 48)) / 11, H - 24 - (x.users / max) * (H - 48)] as const);

  return (
    <>
      <h1 className="font-display text-[32px] font-bold tracking-tight">Estado de la plataforma</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[[s.users, "Usuarios registrados"], [s.active30, "Activos en 30 días"], [s.bingos, "Bingos creados"], [s.cards, "Cartones generados"],
          [s.games, "Partidas jugadas"], [s.games30, "Partidas en 30 días"], [s.players, "Jugadores en partidas"], [s.suspended, "Cuentas suspendidas"]].map(([v, l]) => (
          <div key={l as string} className="rounded-2xl bg-surface p-4">
            <b className="block font-display text-3xl tabular-nums">{fmt(v as number)}</b>
            <span className="text-sm text-muted">{l}</span>
          </div>
        ))}
      </div>

      <section className="rounded-2xl bg-surface p-5">
        <h2 className="mb-3 font-semibold">Usuarios registrados, últimos 12 meses</h2>
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Usuarios acumulados: ${s.signups.at(-1)?.users ?? 0} este mes`}>
          <line x1="24" x2={W - 24} y1={H - 24} y2={H - 24} stroke="var(--c-border)" />
          <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="var(--c-meter)" strokeWidth="2.5" />
          {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.5" fill="var(--c-meter)"><title>{`${s.signups[i].month}: ${s.signups[i].users}`}</title></circle>)}
          {s.signups.map((x, i) => i % 2 === 0 || i === 11 ? (
            <text key={x.month} x={pts[i][0]} y={H - 6} textAnchor="middle" fontSize="12" fill="var(--c-muted)">{MONTHS[Number(x.month.slice(5)) - 1]}</text>
          ) : null)}
          <text x={pts[11][0]} y={pts[11][1] - 10} textAnchor="end" fontSize="13" fontWeight="600" fill="var(--c-text)">{s.signups.at(-1)?.users}</text>
        </svg>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl bg-surface p-5">
          <h2 className="mb-3 font-semibold">Usuarios por plan</h2>
          <ul className="grid gap-2">
            {s.by_plan.map((p) => (
              <li key={p.plan} className="grid grid-cols-[110px_1fr_48px] items-center gap-3 text-sm">
                <span className="truncate">{p.plan}</span>
                <span className="h-3 rounded-r bg-meter" style={{ width: `${(p.users / maxPlan) * 100}%`, minWidth: p.users ? 4 : 0 }} />
                <b className="text-right tabular-nums">{fmt(p.users)}</b>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-2xl bg-surface p-5">
          <h2 className="mb-3 font-semibold">Uso este mes</h2>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-muted"><th className="pb-2 font-normal">Función</th><th className="pb-2 text-right font-normal">Total</th><th className="pb-2 text-right font-normal">Usuarios</th></tr></thead>
            <tbody>{s.usage.map((u) => <tr key={u.feature} className="border-t border-line"><td className="py-1.5">{u.feature}</td><td className="py-1.5 text-right tabular-nums">{fmt(u.used)}</td><td className="py-1.5 text-right tabular-nums">{fmt(u.users)}</td></tr>)}</tbody>
          </table>
        </section>
      </div>
    </>
  );
}
