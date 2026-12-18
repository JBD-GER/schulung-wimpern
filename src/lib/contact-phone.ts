/** Public German support number, formatted for international click-to-call. */
export function contactPhone(value = process.env.NEXT_PUBLIC_LEGAL_PHONE) {
  const display = value?.trim();
  if (!display) return null;
  const number = display
    .replace(/[\s()/-]/g, "")
    .replace(/^00/, "+")
    .replace(/^0/, "+49");
  if (!/^\+[1-9]\d{6,14}$/.test(number)) return null;
  return { display, number, href: `tel:${number}` };
}
