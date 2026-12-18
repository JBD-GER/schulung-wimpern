import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import fontkit from "@pdf-lib/fontkit";

// Keep font files as runtime assets instead of module imports: Turbopack does
// not transform raw TTF modules. next.config.ts explicitly includes the same
// directory in server output tracing for production deployments.
const fontDirectory = join(
  process.cwd(),
  "node_modules",
  "dejavu-fonts-ttf",
  "ttf",
);
export const regularFontPath = join(fontDirectory, "DejaVuSans.ttf");
const serifDirectory = join(process.cwd(), "public", "brand", "certificate");
export const headingFontPath = join(
  serifDirectory,
  "CormorantGaramond-SemiBold.ttf",
);

export function fitCertificateName(
  name: string,
  measure: (text: string, size: number) => number,
  maxWidth: number,
): { lines: string[]; size: number; lineHeight: number } {
  const graphemes = (value: string) =>
    [
      ...new Intl.Segmenter("de", { granularity: "grapheme" }).segment(value),
    ].map((item) => item.segment);
  const wrap = (size: number) => {
    const lines: string[] = [];
    let current = "";
    const pushWord = (word: string) => {
      const candidate = current ? `${current} ${word}` : word;
      if (measure(candidate, size) <= maxWidth) {
        current = candidate;
        return;
      }
      if (current) {
        lines.push(current);
        current = "";
      }
      if (measure(word, size) <= maxWidth) {
        current = word;
        return;
      }
      let segment = "";
      for (const grapheme of graphemes(word)) {
        const next = `${segment}${grapheme}`;
        if (segment && measure(next, size) > maxWidth) {
          lines.push(segment);
          segment = grapheme;
        } else {
          segment = next;
        }
      }
      current = segment;
    };
    for (const word of name.trim().split(/\s+/u)) pushWord(word);
    if (current) lines.push(current);
    return lines;
  };

  // Keep the entire name inside the fixed band between the dedication
  // and ornament, including descenders and unbroken compound names.
  const normalized = name.trim().replace(/\s+/gu, " ");
  for (let size = 50; size >= 32; size -= 1) {
    if (measure(normalized, size) <= maxWidth)
      return { lines: [normalized], size, lineHeight: size };
  }
  for (let size = 30; size >= 10; size -= 0.5) {
    const lines = wrap(size);
    const lineHeight = size * 1.08;
    if (lines.length > 5 || lines.length * lineHeight > 66) continue;
    // A long compound name should not leave a single initial on the last line.
    if (!normalized.includes(" ") && lines.length > 1) {
      const parts = graphemes(normalized);
      const step = Math.ceil(parts.length / lines.length);
      const balanced = lines.map((_, i) =>
        parts.slice(i * step, (i + 1) * step).join(""),
      );
      if (balanced.every((line) => line && measure(line, size) <= maxWidth))
        return { lines: balanced, size, lineHeight };
    }
    // Balance ordinary two-line names at a word boundary.
    if (lines.length === 2) {
      const words = normalized.split(" ");
      let longest = Math.max(...lines.map((line) => measure(line, size)));
      for (let i = 1; i < words.length; i++) {
        const pair = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
        const width = Math.max(...pair.map((line) => measure(line, size)));
        if (width < longest) {
          lines.splice(0, 2, ...pair);
          longest = width;
        }
      }
    }
    return { lines, size, lineHeight };
  }
  return { lines: wrap(10), size: 10, lineHeight: 10.8 };
}

// The authenticated preview and PDF use the same glyphs, widths and baselines.
export async function certificateNameLayout(value: string) {
  const name = value.normalize("NFC");
  let bytes = new Uint8Array(
    await readFile(join(serifDirectory, "CormorantGaramond-MediumItalic.ttf")),
  );
  let font = fontkit.create(bytes);
  const supported = new Set(font.characterSet);
  if (Array.from(name).some((c) => !supported.has(c.codePointAt(0)!))) {
    bytes = new Uint8Array(
      await readFile(join(fontDirectory, "DejaVuSerif-Italic.ttf")),
    );
    font = fontkit.create(bytes);
  }

  const width = (text: string, size: number) =>
    (font
      .layout(text)
      .glyphs.reduce((sum, glyph) => sum + glyph.advanceWidth, 0) *
      size) /
    font.unitsPerEm;
  const { size, lines, lineHeight } = fitCertificateName(
    name,
    width,
    841.89 - 174,
  );
  return {
    bytes,
    font,
    size,
    lines: lines.map((text, i) => ({
      text,
      baseline: 222 + 0.28 * size + (i - (lines.length - 1) / 2) * lineHeight,
    })),
  };
}
