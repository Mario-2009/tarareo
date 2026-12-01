export function gameError(message?: string): string {
  const m = message ?? "";
  if (m.includes("limit:partidas_mes")) return "limite-partidas";
  if (m.includes("limit:participantes")) return "limite-participantes";
  if (m.includes("sin_cartones")) return "sin-cartones";
  if (m.includes("no_game")) return "sin-partida";
  if (m.includes("solo_impreso")) return "solo-impreso";
  if (m.includes("not_playing")) return "no-empezada";
  if (m.includes("no_more_songs")) return "sin-canciones";
  if (m.includes("not_valid")) return "no-valido";
  if (m.includes("no_card")) return "sin-carton";
  if (m.includes("bad_kind")) return "ronda-bingo";
  return "error";
}
