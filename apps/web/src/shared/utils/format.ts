const currencyFormatter = new Intl.NumberFormat('en-AU', {
  style: 'currency',
  currency: 'AUD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const percentFormatter = new Intl.NumberFormat('en-AU', {
  style: 'percent',
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});

/** 2625 -> "$2,625.00" */
export const formatCurrency = (amount: number): string => currencyFormatter.format(amount);

/** 0.0075 -> "0.75%" */
export const formatPercent = (rate: number): string => percentFormatter.format(rate);

/**
 * Turns what a person types into a number for validation: allows "350,000" and surrounding
 * spaces; anything else that isn't a plain number becomes NaN so validation can reject it.
 */
export const parseNumberInput = (raw: unknown): number => {
  if (typeof raw === 'number') return raw;
  if (typeof raw !== 'string') return Number.NaN;
  const cleaned = raw.trim().replace(/,/g, '');
  if (cleaned === '' || !/^-?\d*\.?\d+$/.test(cleaned)) return Number.NaN;
  return Number(cleaned);
};
