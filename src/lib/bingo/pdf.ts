import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import type { Design, FontKey } from "./design";
import { toWinAnsi, wrapText } from "./pdfText";

export type PdfCard = { number: number; songs: { title: string; artist: string }[] };
export type PdfImage = { bytes: Uint8Array; type: "png" | "jpg" };
export type PdfOptions = { paper: "a4" | "letter"; perPage: 1 | 2 | 4 | 6; marginMm: number };

const PAPER = { a4: [595.28, 841.89], letter: [612, 792] } as const;
const LAYOUT = { 1: [1, 1], 2: [1, 2], 4: [2, 2], 6: [2, 3] } as const; // columnas, filas
const MM = 72 / 25.4;
const FONT_FILES: Record<FontKey, [StandardFonts, StandardFonts]> = {
  moderna: [StandardFonts.Helvetica, StandardFonts.HelveticaBold],
  clasica: [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold],
  maquina: [StandardFonts.Courier, StandardFonts.CourierBold],
};

const color = (h: string) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);

function fitImage(img: PDFImage, maxW: number, maxH: number) {
  const s = Math.min(maxW / img.width, maxH / img.height);
  return { width: img.width * s, height: img.height * s };
}

// Escribe un texto centrado en varias líneas, reduciendo el tamaño hasta que cabe.
function drawFitted(page: PDFPage, text: string, font: PDFFont, box: { x: number; y: number; w: number; h: number }, opts: { start: number; min: number; maxLines: number; color: ReturnType<typeof rgb> }) {
  const clean = toWinAnsi(text);
  const words = clean.split(/\s+/).filter(Boolean);
  for (let size = opts.start; size >= opts.min; size -= 0.5) {
    const lines = wrapText(clean, box.w, opts.maxLines, (s) => font.widthOfTextAtSize(s, size));
    const lineH = size * 1.15;
    // Antes de partir una palabra o recortar, se prueba con una letra más pequeña.
    const wordsFit = words.every((w) => font.widthOfTextAtSize(w, size) <= box.w);
    const fits = lines.length * lineH <= box.h && wordsFit && !lines.at(-1)!.endsWith("…");
    if (fits || size - 0.5 < opts.min) {
      let y = box.y + box.h / 2 + ((lines.length - 1) * lineH) / 2 - size * 0.35;
      for (const line of lines) {
        const w = font.widthOfTextAtSize(line, size);
        page.drawText(line, { x: box.x + (box.w - w) / 2, y, size, font, color: opts.color });
        y -= lineH;
      }
      return lines.length * lineH;
    }
  }
  return 0;
}

export async function renderCardsPdf(cards: PdfCard[], cells: number, design: Design, images: { logo?: PdfImage; background?: PdfImage }, opts: PdfOptions) {
  const doc = await PDFDocument.create();
  doc.setTitle(toWinAnsi(design.title));
  doc.setCreator("Tarareo");
  const [regFile, boldFile] = FONT_FILES[design.font];
  const reg = await doc.embedFont(regFile);
  const bold = await doc.embedFont(boldFile);
  const logo = images.logo ? await (images.logo.type === "png" ? doc.embedPng(images.logo.bytes) : doc.embedJpg(images.logo.bytes)) : undefined;
  const bg = images.background ? await (images.background.type === "png" ? doc.embedPng(images.background.bytes) : doc.embedJpg(images.background.bytes)) : undefined;

  const [pw, ph] = PAPER[opts.paper];
  const [cols, rows] = LAYOUT[opts.perPage];
  const margin = Math.min(Math.max(opts.marginMm, 5), 25) * MM;
  const gap = 6 * MM;
  const cw = (pw - margin * 2 - gap * (cols - 1)) / cols;
  const chh = (ph - margin * 2 - gap * (rows - 1)) / rows;
  const side = Math.sqrt(cells);
  const primary = color(design.primary), text = color(design.text), cellFill = color(design.cell);

  let page: PDFPage | null = null;
  cards.forEach((card, i) => {
    const slot = i % opts.perPage;
    if (slot === 0) page = doc.addPage([pw, ph]);
    const p = page!;
    const x = margin + (slot % cols) * (cw + gap);
    const top = ph - margin - Math.floor(slot / cols) * (chh + gap);
    const y = top - chh;

    // Guía de corte y fondo
    p.drawRectangle({ x: x - 2, y: y - 2, width: cw + 4, height: chh + 4, borderColor: rgb(0.75, 0.75, 0.75), borderWidth: 0.4, borderDashArray: [3, 3] });
    p.drawRectangle({ x, y, width: cw, height: chh, color: color(design.background) });
    if (bg) {
      const s = Math.max(cw / bg.width, chh / bg.height);
      const w = bg.width * s, h = bg.height * s;
      p.drawImage(bg, { x: x + (cw - w) / 2, y: y + (chh - h) / 2, width: w, height: h, opacity: 0.25 });
    }
    p.drawRectangle({ x, y, width: cw, height: chh, borderColor: primary, borderWidth: 1.5 });

    // Cabecera: logo, título, subtítulo y número
    const pad = Math.max(6, cw * 0.04);
    const headH = Math.max(28, chh * 0.13);
    let titleX = x + pad;
    if (logo) {
      const d = fitImage(logo, headH * 1.6, headH - 6);
      p.drawImage(logo, { x: x + pad, y: top - pad - d.height, ...d });
      titleX += d.width + pad * 0.6;
    }
    const numText = `Nº ${String(card.number).padStart(3, "0")}`;
    const numSize = Math.min(14, headH * 0.32);
    const numW = bold.widthOfTextAtSize(numText, numSize);
    p.drawText(numText, { x: x + cw - pad - numW, y: top - pad - numSize, size: numSize, font: bold, color: primary });
    const titleW = x + cw - pad - numW - pad - titleX;
    const titleSize = Math.min(20, headH * 0.42);
    const title = wrapText(toWinAnsi(design.title), titleW, 1, (s) => bold.widthOfTextAtSize(s, titleSize))[0] ?? "";
    p.drawText(title, { x: titleX, y: top - pad - titleSize, size: titleSize, font: bold, color: text });
    if (design.subtitle) {
      const subSize = titleSize * 0.55;
      const sub = wrapText(toWinAnsi(design.subtitle), titleW, 1, (s) => reg.widthOfTextAtSize(s, subSize))[0] ?? "";
      p.drawText(sub, { x: titleX, y: top - pad - titleSize - subSize * 1.5, size: subSize, font: reg, color: text });
    }

    // Pie
    const footH = design.footer ? Math.max(14, chh * 0.05) : 0;
    if (design.footer) {
      drawFitted(p, design.footer, reg, { x: x + pad, y: y + pad * 0.5, w: cw - pad * 2, h: footH }, { start: 9, min: 6, maxLines: 1, color: text });
    }

    // Casillas
    const gridTop = top - pad - headH;
    const gridBottom = y + pad + footH;
    const cellGap = Math.max(2, cw * 0.012);
    const cellW = (cw - pad * 2 - cellGap * (side - 1)) / side;
    const cellH = (gridTop - gridBottom - cellGap * (side - 1)) / side;
    const base = Math.min(cellW, cellH);
    card.songs.forEach((song, k) => {
      const cx = x + pad + (k % side) * (cellW + cellGap);
      const cy = gridTop - Math.floor(k / side) * (cellH + cellGap) - cellH;
      p.drawRectangle({ x: cx, y: cy, width: cellW, height: cellH, color: cellFill, borderColor: primary, borderWidth: 0.8 });
      const inner = { x: cx + 3, w: cellW - 6 };
      const artistH = design.showArtist && song.artist ? Math.max(6, base * 0.09) * 1.3 : 0;
      drawFitted(p, song.title, bold, { ...inner, y: cy + 3 + artistH, h: cellH - 6 - artistH }, { start: Math.min(14, base * 0.16), min: 5.5, maxLines: 3, color: text });
      if (artistH) {
        drawFitted(p, song.artist, reg, { ...inner, y: cy + 3, h: artistH }, { start: Math.max(6, base * 0.09), min: 5, maxLines: 1, color: text });
      }
    });
  });

  return doc.save();
}
