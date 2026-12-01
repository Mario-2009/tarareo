export function SiteAnnouncement({ text }: { text: string }) {
  return <div role="status" className="bg-primary px-4 py-2 text-center text-[15px] font-semibold text-[#0E1116]">{text}</div>;
}
