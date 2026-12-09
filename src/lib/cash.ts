import type { CashKind, Payment } from './types.ts';

export type CashLike = { kind: CashKind; amountCents: number };
export type SpendLike = { amountCents: number; payment: Payment };

export type CashPosition = {
  withdrawalsCents: number;
  receivedCents: number;
  adjustmentsCents: number;
  cashSpentCents: number;
  onHandCents: number;
};

export function cashSpendingCents(entries: readonly SpendLike[]): number {
  return entries.reduce((sum, entry) => (entry.payment === 'cash' ? sum + entry.amountCents : sum), 0);
}

/**
 * Cash on hand = withdrawals + cash received + adjustments − cash purchases.
 * Card and other payments stay in the spending plan and do not touch the wallet.
 */
export function cashPosition(events: readonly CashLike[], entries: readonly SpendLike[]): CashPosition {
  let withdrawalsCents = 0;
  let receivedCents = 0;
  let adjustmentsCents = 0;
  for (const event of events) {
    if (event.kind === 'withdrawal') withdrawalsCents += Math.abs(event.amountCents);
    else if (event.kind === 'received') receivedCents += Math.abs(event.amountCents);
    else adjustmentsCents += event.amountCents;
  }
  const cashSpentCents = cashSpendingCents(entries);
  return {
    withdrawalsCents,
    receivedCents,
    adjustmentsCents,
    cashSpentCents,
    onHandCents: withdrawalsCents + receivedCents + adjustmentsCents - cashSpentCents,
  };
}

export function cashOnHand(events: readonly CashLike[], cashSpentCents: number): number {
  return cashPosition(events, []).onHandCents - cashSpentCents;
}

/** Difference to record so the journal matches a physical count. */
export function reconcileAdjustment(computedCents: number, countedCents: number): number {
  return countedCents - computedCents;
}
