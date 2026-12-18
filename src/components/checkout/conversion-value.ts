// Only the server can authorize a live conversion and determine the final net
// amount. Missing or invalid measurement data must never block the payment.
export function readConversionValue(
  cents: unknown,
  totalCents: number,
  taxCents: number | null,
): number | null {
  return typeof cents === "number" &&
    Number.isSafeInteger(cents) &&
    cents > 0 &&
    taxCents !== null &&
    cents + taxCents === totalCents
    ? cents / 100
    : null;
}
