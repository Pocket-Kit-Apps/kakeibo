import { describe, expect, it } from 'vitest';
import { cashOnHand, cashPosition, reconcileAdjustment } from './cash.ts';

describe('cash on hand', () => {
  it('is withdrawals minus cash spending', () => {
    expect(cashOnHand([{ kind: 'withdrawal', amountCents: 5000 }], 2000)).toBe(3000);
  });

  it('adds cash received and signed adjustments, and ignores card spending', () => {
    const position = cashPosition(
      [
        { kind: 'withdrawal', amountCents: 10_000 },
        { kind: 'received', amountCents: 500 },
        { kind: 'adjustment', amountCents: -200 },
      ],
      [
        { amountCents: 3000, payment: 'cash' },
        { amountCents: 8000, payment: 'card' },
        { amountCents: 100, payment: 'other' },
      ],
    );
    expect(position).toEqual({
      withdrawalsCents: 10_000,
      receivedCents: 500,
      adjustmentsCents: -200,
      cashSpentCents: 3000,
      onHandCents: 7300,
    });
  });

  it('treats a negative withdrawal amount as money that came in', () => {
    expect(cashOnHand([{ kind: 'withdrawal', amountCents: -4000 }], 0)).toBe(4000);
  });
});

describe('reconcile wallet', () => {
  it('records the difference between the count and the journal', () => {
    const events = [{ kind: 'withdrawal' as const, amountCents: 5000 }];
    const spent = 1250;
    const computed = cashOnHand(events, spent);
    expect(computed).toBe(3750);
    const counted = 3500;
    const delta = reconcileAdjustment(computed, counted);
    expect(delta).toBe(-250);
    const after = cashOnHand([...events, { kind: 'adjustment', amountCents: delta }], spent);
    expect(after).toBe(counted);
  });

  it('adds cash when the wallet count is higher', () => {
    const computed = cashOnHand([{ kind: 'withdrawal', amountCents: 2000 }], 500);
    const delta = reconcileAdjustment(computed, 1800);
    expect(delta).toBe(300);
    expect(cashOnHand([{ kind: 'withdrawal', amountCents: 2000 }, { kind: 'adjustment', amountCents: delta }], 500)).toBe(1800);
  });

  it('records nothing when the count already matches', () => {
    expect(reconcileAdjustment(14010, 14010)).toBe(0);
  });
});
