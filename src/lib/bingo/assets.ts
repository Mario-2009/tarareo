import type { SupabaseClient } from "@supabase/supabase-js";
import type { Design } from "./design";

const BUCKET = "disenos";

// Enlaces temporales (1 hora) para ver el logo y el fondo, que se guardan en una carpeta privada.
export async function designUrls(supabase: SupabaseClient, design: Design) {
  const paths = [design.logoPath, design.backgroundPath].filter((p): p is string => Boolean(p));
  if (!paths.length) return {};
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
  const url = (p?: string) => data?.find((d) => d.path === p)?.signedUrl ?? undefined;
  return { logoUrl: url(design.logoPath), backgroundUrl: url(design.backgroundPath) };
}

export async function downloadImage(supabase: SupabaseClient, path?: string) {
  if (!path) return undefined;
  const { data } = await supabase.storage.from(BUCKET).download(path);
  if (!data) return undefined;
  return { bytes: new Uint8Array(await data.arrayBuffer()), type: path.endsWith(".png") ? ("png" as const) : ("jpg" as const) };
}

// Comprueba que el archivo es de verdad PNG o JPEG mirando sus primeros bytes.
export function imageType(bytes: Uint8Array): "png" | "jpg" | null {
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  return null;
}

export async function uploadImage(supabase: SupabaseClient, userId: string, bingoId: string, kind: "logo" | "fondo", file: File) {
  if (file.size === 0) return { path: undefined };
  if (file.size > 2 * 1024 * 1024) return { error: "imagen-grande" as const };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = imageType(bytes);
  if (!type) return { error: "imagen-no-valida" as const };
  const path = `${userId}/${bingoId}/${kind}-${Date.now()}.${type}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: type === "png" ? "image/png" : "image/jpeg" });
  if (error) return { error: "imagen-no-valida" as const };
  return { path };
}

export async function removeImage(supabase: SupabaseClient, path?: string) {
  if (path) await supabase.storage.from(BUCKET).remove([path]);
}
