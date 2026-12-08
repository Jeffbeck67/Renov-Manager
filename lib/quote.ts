export type Line = { quantity: number | string; unit_price: number | string; vat_rate: number | string };

const cents = (n: number) => Math.round((n + Number.EPSILON) * 100);

/** Totaux calculés en centimes ; la TVA est arrondie une fois par taux. */
export function quoteTotals(lines: Line[]) {
  const bases = new Map<number, number>();
  for (const l of lines) {
    const rate = Number(l.vat_rate);
    bases.set(rate, (bases.get(rate) ?? 0) + cents(Number(l.quantity) * Number(l.unit_price)));
  }
  const vat = [...bases].sort((a, b) => a[0] - b[0])
    .map(([rate, base]) => ({ rate, base: base / 100, amount: Math.round((base * rate) / 100) / 100 }));
  const ht = [...bases.values()].reduce((a, b) => a + b, 0) / 100;
  const ttc = (cents(ht) + vat.reduce((a, v) => a + cents(v.amount), 0)) / 100;
  return { ht, vat, ttc };
}
export const lineTotal = (l: Line) => cents(Number(l.quantity) * Number(l.unit_price)) / 100;
