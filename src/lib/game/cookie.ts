// Nombre de la cookie con el token secreto del participante en una partida.
export const tokenCookie = (gameId: string) => `tp_${gameId.replace(/-/g, "")}`;
