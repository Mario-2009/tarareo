import Link from "next/link";
import { Logo } from "./Logo";

export function SiteHeader({ name, signedIn }: { name: string; signedIn: boolean }) {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-3">
      <Link href="/" className="rounded-lg" aria-label={`${name}, inicio`}>
        <Logo name={name} size={30} />
      </Link>
      <nav className="flex items-center gap-1 text-[15px] font-semibold">
        <Link href="/precios" className="tap rounded-xl px-3 text-muted hover:text-text">Precios</Link>
        {signedIn ? (
          <Link href="/mis-bingos" className="tap rounded-xl px-3">Mis bingos</Link>
        ) : (
          <Link href="/entrar" className="tap rounded-xl px-3">Entrar</Link>
        )}
      </nav>
    </header>
  );
}
