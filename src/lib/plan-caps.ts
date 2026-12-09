import { currentMonthId } from './dates.ts';
import { formatUSD } from './money.ts';

export function sumCategoryCaps(categories: readonly { capCents: number | null }[]): number {
  return categories.reduce((sum, category) => sum + (category.capCents ?? 0), 0);
}

/** Income − fixed − planned variable − savings goal. */
export function leftAfterPlan(
  incomeCents: number,
  fixedCents: number,
  plannedVariableCents: number,
  savingsGoalCents: number,
): number {
  return incomeCents - fixedCents - plannedVariableCents - savingsGoalCents;
}

export function planFitMessage(leftAfterPlanCents: number): string {
  if (leftAfterPlanCents >= 0) return `Goal fits, ${formatUSD(leftAfterPlanCents)} to spare`;
  return `Short by ${formatUSD(Math.abs(leftAfterPlanCents))}`;
}

/**
 * Open months, including this one, follow the caps as they are now.
 * A closed earlier month keeps the planned amount stored when it was closed.
 */
export function plannedVariableForMonth(input: {
  monthId: string;
  categories: readonly { capCents: number | null }[];
  snapshotCents?: number | null;
  now?: Date;
}): number {
  const live = sumCategoryCaps(input.categories);
  if (input.monthId >= currentMonthId(input.now)) return live;
  if (input.snapshotCents != null) return input.snapshotCents;
  return live;
}

/**
 * Projected variable spending: each capped category counts as the cap, or what is already
 * spent when that is higher. Uncapped categories and Uncategorized count only what was spent.
 */
export function projectedVariableCents(
  categories: readonly { id: string; capCents: number | null }[],
  entries: readonly { categoryId: string | null; amountCents: number }[],
): number {
  const known = new Set(categories.map((category) => category.id));
  const spent = new Map<string, number>();
  let uncategorized = 0;
  for (const entry of entries) {
    if (!entry.categoryId || !known.has(entry.categoryId)) {
      uncategorized += entry.amountCents;
      continue;
    }
    spent.set(entry.categoryId, (spent.get(entry.categoryId) ?? 0) + entry.amountCents);
  }
  let total = uncategorized;
  for (const category of categories) {
    const amount = spent.get(category.id) ?? 0;
    total += category.capCents === null ? amount : Math.max(category.capCents, amount);
  }
  return total;
}

export function projectedSavingsCents(incomeCents: number, fixedCents: number, projectedVariableCents: number): number {
  return incomeCents - fixedCents - projectedVariableCents;
}

export type SavingsOutlook = {
  status: 'on-track' | 'at-risk';
  /** Spare above the goal, or the amount the projection falls short. */
  gapCents: number;
};

export function savingsOutlook(projectedSavingsCents: number, savingsGoalCents: number): SavingsOutlook {
  const spare = projectedSavingsCents - savingsGoalCents;
  if (spare >= 0) return { status: 'on-track', gapCents: spare };
  return { status: 'at-risk', gapCents: -spare };
}

export function outlookMessage(outlook: SavingsOutlook): string {
  if (outlook.status === 'on-track') {
    return outlook.gapCents === 0 ? 'On track' : `On track, ${formatUSD(outlook.gapCents)} to spare`;
  }
  return `At risk by ${formatUSD(outlook.gapCents)}`;
}

export const PROJECTION_EXPLANATION =
  'Projection counts each cap, or spending already above that cap, then adds spending in uncapped categories and Uncategorized.';
