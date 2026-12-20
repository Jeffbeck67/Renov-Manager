export type QuoteLineAmounts = { quantity: number; price: number; vat: number };

/** Quantities have at most 3 decimal places and unit prices 2. Returns cents. */
export function lineCents(quantity: number, price: number): number {
  const quantityMilli = BigInt(Math.round(quantity * 1000));
  const priceCents = BigInt(Math.round(price * 100));
  return Number((quantityMilli * priceCents + 500n) / 1000n);
}

/** Preserve the detailed quote editor's policy: round HT, then VAT, per line. */
export function quoteTotals(rows: readonly QuoteLineAmounts[]) {
  let ht = 0;
  let vat = 0;
  for (const row of rows) {
    const lineHt = lineCents(row.quantity, row.price);
    const rateHundredths = BigInt(Math.round(row.vat * 100));
    ht += lineHt;
    vat += Number((BigInt(lineHt) * rateHundredths + 5000n) / 10000n);
  }
  return { ht, vat };
}
