export function formatMoney(value) {
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  if (abs >= 1_000_000) {
    return new Intl.NumberFormat('en-US', {
      notation: 'compact',
      maximumFractionDigits: 2,
    }).format(num);
  }
  return num.toLocaleString();
}
// Whole amounts stay short ($1,200); anything with cents shows exactly two decimals.
function withCents(value) {
  const num = Math.round((Number(value) || 0) * 100) / 100;
  const digits = Number.isInteger(num) ? 0 : 2;
  return num.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
export const exactMoney = (value) => `$${withCents(value)}`;
export const exactBDT = (value) => `৳${withCents(value)}`;
