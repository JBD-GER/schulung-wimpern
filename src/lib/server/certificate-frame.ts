import { rgb, type PDFPage } from "pdf-lib";

export const ink = rgb(0.1, 0.155, 0.218);
export const brass = rgb(0.57, 0.395, 0.19);
const gold = rgb(0.715, 0.555, 0.325);
const champagne = rgb(0.84, 0.725, 0.552);
const pearl = rgb(0.996, 0.989, 0.968);

/** All ornaments are vector paths, sized in points from the top of an A4 sheet. */
export function drawCertificateFrame(page: PDFPage) {
  const { width, height } = page.getSize();
  const center = width / 2;
  page.drawRectangle({ x: 0, y: 0, width, height, color: pearl });
  const line = (
    x: number,
    y: number,
    x2: number,
    y2: number,
    thickness = 0.5,
    color = gold,
  ) => {
    page.drawLine({
      start: { x, y: height - y },
      end: { x: x2, y: height - y2 },
      thickness,
      color,
    });
  };
  const diamond = (x: number, y: number, r: number) => {
    page.drawSvgPath(`M0 ${-r} L${r * 0.75} 0 L0 ${r} L${-r * 0.75} 0 Z`, {
      x,
      y: height - y,
      color: gold,
    });
  };

  // Each corner carries a fan of fine lash-like arcs. The two overlapping
  // paths touch the surrounding rules at different angles, like engraving.
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const x = sx === 1 ? 0 : width;
      const y = sy === 1 ? height : 0;
      const p = (u: number, v: number) => `${sx * u} ${sy * v}`;
      const path = (d: string, stroke = 0.45, color = gold) => {
        page.drawSvgPath(d, { x, y, borderColor: color, borderWidth: stroke });
      };
      for (let i = 0; i < 32; i++) {
        const t = i / 31;
        path(
          `M${p(16, 190 - 90 * t)} C${p(25 + t * 24, 55 + t * 40)} ${p(82 - t * 40, 30 + t * 7)} ${p(226 - 112 * t, 16)}`,
          0.34,
          t < 0.5 ? champagne : gold,
        );
      }
      path(`M${p(16, 232)} C${p(38, 57)} ${p(45, 28)} ${p(286, 16)}`, 0.9);
      path(`M${p(38, 134)} C${p(46, 45)} ${p(112, 38)} ${p(178, 38)}`, 0.55);
      path(`M${p(33, 151)} C${p(45, 41)} ${p(90, 35)} ${p(208, 33)}`, 0.9);
      // A small engraved petal at the diagonal.
      for (const [a, b] of [
        [43, 43],
        [34, 58],
        [58, 34],
      ]) {
        const px = 26,
          py = 26;
        path(
          `M${p(px, py)} Q${p(a - 8, b + 1)} ${p(a, b)} Q${p(a + 1, b - 8)} ${p(px, py)}Z`,
          0.6,
        );
      }
      diamond(x + sx * 27, height - y + sy * 27, 3);
    }
  page.drawRectangle({
    x: 16,
    y: 16,
    width: width - 32,
    height: height - 32,
    borderWidth: 0.85,
    borderColor: gold,
  });
  for (const s of [-1, 1]) {
    for (const [inset, end, d] of [
      [33, 208, 0.88],
      [38, 178, 0.5],
    ]) {
      const y = s === 1 ? inset : height - inset;
      const x = s === 1 ? inset : width - inset;
      line(end, y, width - end, y, d);
      line(
        x,
        inset === 33 ? 151 : 134,
        x,
        height - (inset === 33 ? 151 : 134),
        d,
      );
    }
    const midX = s === 1 ? 35.5 : width - 35.5;
    page.drawCircle({ x: midX, y: height / 2, size: 13, color: pearl });
    diamond(midX, height / 2, 6);
    for (const i of [-1, 1]) diamond(midX, height / 2 + i * 11, 1.3);
    const y = height / 2;
    line(midX, y - 22, midX, y - 15);
    line(midX, y + 15, midX, y + 22);
  }

  function flourish(y: number, gap: number, length: number) {
    for (const s of [-1, 1]) {
      const x = center + s * gap;
      line(x, y, center + s * length, y, 0.48);
      diamond(center + s * (length + 6), y, 1.7);
      page.drawSvgPath(`M0 0 Q${s * 14} -5 ${s * 48} 0 Q${s * 14} 5 0 0`, {
        x,
        y: height - y,
        borderColor: champagne,
        borderWidth: 0.55,
      });
    }
  }
  flourish(61, 33, 125);
  flourish(263, 12, 100);
  diamond(center, 263, 4.2);

  // The brand's original lash paths, retained as curves at any print size.
  const logoSweepSegments =
    "M7.6 41.8C12.8 34.2 18.7 34.6 25.2 36.8C33.5 39.6 39 40.9 45.1 38.6C51.1 36.2 54.8 29.8 56.2 20.6C56.4 29.7 53 36.4 46 40C39.7 43.3 32.1 42.3 23.8 39.5C16.4 37 12 36.5 7.6 41.8Z";
  const logoOuterLashSegments =
    "M44.7 39.2C50.4 35.8 54.9 30.8 58.2 25.5C56.5 32 52.4 37.3 46.7 40.2Z M46.1 39.7C52.6 39.2 57.4 36.3 60.6 31.1C58.2 36.7 53.5 40.2 47.1 40.8Z";
  const logo = (top: number, k: number, color = gold) => {
    for (const path of [logoSweepSegments, logoOuterLashSegments]) {
      page.drawSvgPath(path, {
        x: center - 34 * k,
        y: height - top + 32 * k,
        scale: k,
        color,
      });
    }
  };
  logo(60, 0.85);

  // Decorative product medallion. It identifies the course provider only.
  const cy = height - 472;
  const point = (angle: number, r: number) => ({
    x: center + Math.cos(angle) * r,
    y: cy + Math.sin(angle) * r,
  });
  for (let i = 0; i < 144; i++) {
    const a = (2 * Math.PI * i) / 144;
    page.drawLine({
      start: point(a - 0.07, 39),
      end: point(a, 42 + 2.6 * Math.cos(a * 24)),
      color: gold,
      thickness: 0.66,
    });
  }
  for (const [r, thickness] of [
    [40, 0.7],
    [37.8, 1.1],
    [34, 0.5],
  ]) {
    page.drawCircle({
      x: center,
      y: cy,
      size: r,
      color: r === 37.8 ? ink : undefined,
      borderColor: r === 34 ? champagne : gold,
      borderWidth: thickness,
    });
  }
  logo(465, 0.74, champagne);
  return { line, diamond };
}
