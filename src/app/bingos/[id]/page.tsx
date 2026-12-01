import { redirect } from "next/navigation";

export default async function BingoIndex({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/bingos/${id}/datos`);
}
