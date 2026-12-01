import { getBingo } from "@/lib/bingo/data";
import { Stepper } from "@/components/bingo/Stepper";
import { BingoPreview } from "@/components/bingo/BingoPreview";

export default async function BingoLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { bingo, songs } = await getBingo(id);
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 py-6">
      <Stepper id={bingo.id} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-5">{children}</div>
        <div className="lg:sticky lg:top-4"><BingoPreview bingo={bingo} songs={songs} /></div>
      </div>
    </div>
  );
}
