const WHOLE_DIGITS = 6;
const FRACTION_DIGITS = 2;

export function formatUSD(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(cents / 100);
}

/** Ledger subtraction, for a positive amount that is being taken away. */
export function formatLedgerMinus(cents: number): string {
  return `−${formatUSD(Math.abs(cents))}`;
}

export function appendAmountKey(current: string, key: string): string {
  if (key === 'C' || key === 'clear') return '';
  if (key === '⌫' || key === 'back') return current.slice(0, -1);
  if (key === '.') {
    if (current.includes('.')) return current;
    return current === '' ? '0.' : `${current}.`;
  }
  if (!/^[0-9]$/.test(key)) return current;

  const [whole, fraction] = current.split('.');
  if (fraction !== undefined) {
    if (fraction.length >= FRACTION_DIGITS) return current;
    return `${whole}.${fraction}${key}`;
  }
  const nextWhole = whole === '0' ? key : `${whole ?? ''}${key}`;
  if (nextWhole.length > WHOLE_DIGITS) return current;
  return nextWhole;
}

/** Parse a typed dollar amount into cents. Empty or incomplete-only input is null. */
export function amountTextToCents(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed || trimmed === '.') return null;
  const normalized = trimmed.endsWith('.') ? trimmed.slice(0, -1) : trimmed;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const [dollars, fraction = ''] = normalized.split('.');
  const cents = Number(dollars) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents)) return null;
  return cents;
}

export function displayAmount(text: string): string {
  if (!text) return formatUSD(0);
  const cents = amountTextToCents(text);
  if (cents === null) return formatUSD(0);
  const formatted = formatUSD(cents);
  if (text.endsWith('.')) return formatted.replace(/\.00$/, '.');
  return formatted;
}

export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

/** Keep a money field to digits, one dot, and two decimal places while typing. */
export function sanitizeMoneyTyping(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, '');
  const [wholeRaw = '', ...rest] = cleaned.split('.');
  const whole = wholeRaw.replace(/^0+(?=\d)/, '').slice(0, WHOLE_DIGITS);
  if (rest.length === 0) return whole;
  return `${whole || '0'}.${rest.join('').slice(0, FRACTION_DIGITS)}`;
}
