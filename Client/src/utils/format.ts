/**
 * Shared formatting helpers for INR currency, numeric decimals, and Indian dates.
 */

const inrCurrencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function toDisplayNumber(val: unknown): number {
  if (val == null) return 0;
  if (typeof val === 'number') return Number.isNaN(val) ? 0 : val;
  if (typeof val === 'object' && val !== null && '$numberDecimal' in val) {
    const num = parseFloat(String((val as { $numberDecimal: unknown }).$numberDecimal));
    return Number.isNaN(num) ? 0 : num;
  }
  const num = parseFloat(String(val));
  return Number.isNaN(num) ? 0 : num;
}

export function formatCurrency(amount: unknown): string {
  return inrCurrencyFormatter.format(toDisplayNumber(amount));
}

export function formatReceiptCurrency(amount: unknown): string {
  return `₹${toDisplayNumber(amount).toFixed(2)}`;
}

export function formatDateTime(dateStr?: string): string {
  if (!dateStr) return new Date().toLocaleString('en-IN');
  try {
    const d = new Date(dateStr);
    return Number.isNaN(d.getTime())
      ? dateStr
      : d.toLocaleString('en-IN', {
          dateStyle: 'medium',
          timeStyle: 'short',
        });
  } catch {
    return dateStr;
  }
}

export function formatShortDate(isoString: string): string {
  try {
    const d = new Date(isoString);
    return Number.isNaN(d.getTime())
      ? ''
      : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  } catch {
    return '';
  }
}
