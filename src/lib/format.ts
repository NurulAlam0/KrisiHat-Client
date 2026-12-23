const currencyNumberFormat = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

/** Formats a BDT amount for display: `125000` → `৳125,000`. */
export function formatBdt(value: number): string {
  return `৳${currencyNumberFormat.format(value)}`;
}
