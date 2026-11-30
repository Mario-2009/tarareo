export function SiteFooter({ name }: { name: string }) {
  return (
    <footer className="mx-auto w-full max-w-6xl border-t border-line px-5 py-8 text-sm text-muted">
      {name}
    </footer>
  );
}
