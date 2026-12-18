import { certificateNameLayout } from "@/lib/server/certificate-name";

export async function CertificatePreview({
  fullName,
  number,
  issuedAt,
  courseVersion,
}: {
  fullName: string | null;
  number?: string | null;
  issuedAt?: string | null;
  courseVersion?: string | null;
}) {
  const name = fullName?.trim() || "Dein Name";
  const { font, lines, size } = await certificateNameLayout(name);
  const scale = size / font.unitsPerEm;
  return (
    <svg
      viewBox="0 0 841.89 595.28"
      className="block h-auto w-full bg-[#fefcf7] shadow-[0_12px_28px_rgba(29,39,51,.16)]"
      fill="#192838"
      textAnchor="middle"
      role="img"
      aria-label={`Vorschau des Abschlusszertifikats für ${name}. Keine Urkunde.`}
    >
      <image
        href="/brand/certificate/vorschau.webp"
        width="841.89"
        height="595.28"
        preserveAspectRatio="none"
      />
      {lines.map(({ text, baseline }, i) => {
        // Keep the name out of asset URLs and avoid downloading fonts on mobile.
        const { glyphs } = font.layout(text);
        const length = glyphs.reduce(
          (sum, glyph) => sum + glyph.advanceWidth,
          0,
        );
        let x = -length / 2;
        return (
          <g
            key={i}
            transform={`translate(420.945 ${baseline}) scale(${scale} ${-scale})`}
          >
            {glyphs.map((glyph, index) => {
              const offset = x;
              x += glyph.advanceWidth;
              return (
                <path
                  key={index}
                  transform={`translate(${offset} 0)`}
                  d={glyph.path.toSVG()}
                />
              );
            })}
          </g>
        );
      })}
      <g fontSize="10" letterSpacing="1.8" fill="#916530">
        <text x="212" y="458">
          ZERTIFIKATSNUMMER
        </text>
        <text x="630" y="458">
          AUSSTELLUNGSDATUM
        </text>
      </g>
      <g className="font-serif" fontSize="17">
        <text x="212" y="488">
          {number || "Nach Abschluss"}
        </text>
        <text x="630" y="488">
          {issuedAt || "Nach Abschluss"}
        </text>
      </g>
      <text x="421" y="544" fontSize="9" letterSpacing="1.6" fill="#5a4833">
        VORSCHAU{courseVersion ? ` · KURSVERSION ${courseVersion}` : ""}
      </text>
    </svg>
  );
}
