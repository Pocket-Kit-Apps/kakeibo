import { describe, expect, it } from 'vitest';
import { amountTextToCents, appendAmountKey, centsToInput, displayAmount, formatUSD, sanitizeMoneyTyping } from './money.ts';

describe('formatUSD', () => {
  it('formats cents as dollars', () => {
    expect(formatUSD(0)).toBe('$0.00');
    expect(formatUSD(1)).toBe('$0.01');
    expect(formatUSD(1250)).toBe('$12.50');
    expect(formatUSD(-250)).toBe('-$2.50');
  });
});

describe('amount keypad', () => {
  it('types dollars and cents with one decimal point', () => {
    let text = '';
    for (const key of ['1', '2', '.', '5']) text = appendAmountKey(text, key);
    expect(text).toBe('12.5');
    expect(amountTextToCents(text)).toBe(1250);
    expect(displayAmount(text)).toBe('$12.50');
  });

  it('keeps a trailing decimal visible', () => {
    expect(displayAmount('12.')).toBe('$12.');
    expect(amountTextToCents('12.')).toBe(1200);
  });

  it('blocks a second decimal and extra fraction digits', () => {
    expect(appendAmountKey('12.50', '.')).toBe('12.50');
    expect(appendAmountKey('12.50', '9')).toBe('12.50');
  });

  it('replaces a lone zero and caps the dollar digits', () => {
    expect(appendAmountKey('0', '5')).toBe('5');
    expect(appendAmountKey('', '.')).toBe('0.');
    expect(appendAmountKey('123456', '7')).toBe('123456');
  });

  it('backspaces and clears', () => {
    expect(appendAmountKey('12.5', 'back')).toBe('12.');
    expect(appendAmountKey('12', 'C')).toBe('');
    expect(amountTextToCents('')).toBeNull();
    expect(amountTextToCents('0')).toBe(0);
    expect(amountTextToCents('0.05')).toBe(5);
  });

  it('turns cents back into an input', () => {
    expect(centsToInput(3500)).toBe('35.00');
    expect(sanitizeMoneyTyping('$35.009abc')).toBe('35.00');
    expect(sanitizeMoneyTyping('800')).toBe('800');
  });
});
