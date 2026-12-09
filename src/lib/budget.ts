import { daysInMonth, parseMonthId } from './dates.ts';
import type { Pillar } from './types.ts';

export type MonthMath = {
  incomeCents: number;
  fixedCents: number;
  savingsGoalCents: number;
  spendableCents: number;
  spentCents: number;
  remainingCents: number;
  keptCents: number;
};

export type WeekSlice = {
  allocationCents: number;
  spentCents: number;
  remainingCents: number;
};

export function sumFixed(fixed: readonly { amountCents: number }[]): number {
  return fixed.reduce((sum, item) => sum + item.amountCents, 0);
}

export function sumCents(items: readonly { amountCents: number }[]): number {
  return items.reduce((sum, item) => sum + item.amountCents, 0);
}

/** Spendable budget after fixed costs and the savings goal are set aside. */
export function spendableBudget(incomeCents: number, fixedCents: number, savingsGoalCents: number): number {
  return incomeCents - fixedCents - savingsGoalCents;
}

export function monthMath(
  incomeCents: number,
  fixedCents: number,
  savingsGoalCents: number,
  spentCents: number,
): MonthMath {
  const spendableCents = spendableBudget(incomeCents, fixedCents, savingsGoalCents);
  return {
    incomeCents,
    fixedCents,
    savingsGoalCents,
    spendableCents,
    spentCents,
    remainingCents: spendableCents - spentCents,
    keptCents: incomeCents - fixedCents - spentCents,
  };
}

/**
 * How much of the savings goal is already covered by what remains.
 * Unspent plan money counts, because the goal was set aside first.
 */
export function savingsCoveredCents(keptCents: number, goalCents: number): number {
  const kept = Math.max(0, keptCents);
  if (goalCents <= 0) return kept;
  return Math.min(goalCents, kept);
}

/**
 * Split a month's spendable cents across the four kakeibo weeks.
 * Leftover cents go to the later weeks, because the fourth week is the longest.
 */
export function weeklyAllocations(totalCents: number): [number, number, number, number] {
  if (!Number.isSafeInteger(totalCents)) {
    throw new Error('Weekly split expects whole cents.');
  }
  const sign = totalCents < 0 ? -1 : 1;
  const absolute = Math.abs(totalCents);
  const base = Math.floor(absolute / 4);
  const extra = absolute - base * 4;
  const parts = [0, 1, 2, 3].map((index) => base + (index >= 4 - extra ? 1 : 0));
  return parts.map((part) => part * sign) as [number, number, number, number];
}

/** Kakeibo weeks: 1–7, 8–14, 15–21, 22–end. */
export function weekIndexForDay(day: number): 0 | 1 | 2 | 3 {
  if (!Number.isInteger(day) || day < 1 || day > 31) {
    throw new Error('Day must be an integer from 1 to 31.');
  }
  if (day <= 7) return 0;
  if (day <= 14) return 1;
  if (day <= 21) return 2;
  return 3;
}

export function weekIndexForISO(isoDate: string): 0 | 1 | 2 | 3 {
  return weekIndexForDay(Number(isoDate.slice(8, 10)));
}

export function formatWeekRange(monthId: string, weekIndex: number): string {
  const { year, month } = parseMonthId(monthId);
  const { startDay, endDay } = weekBounds(year, month, weekIndex);
  const monthName = new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'short' });
  return `${monthName} ${startDay}–${endDay}`;
}

export function weekBounds(year: number, month: number, weekIndex: number): { startDay: number; endDay: number } {
  if (!Number.isInteger(weekIndex) || weekIndex < 0 || weekIndex > 3) {
    throw new Error('Week must be 1 to 4.');
  }
  const lastDay = daysInMonth(year, month);
  const startDay = weekIndex * 7 + 1;
  const endDay = weekIndex === 3 ? lastDay : startDay + 6;
  return { startDay, endDay };
}

export function weeklyReport(spendableCents: number, spentByWeek: readonly number[]): WeekSlice[] {
  return weeklyAllocations(spendableCents).map((allocationCents, index) => {
    const spentCents = spentByWeek[index] ?? 0;
    return {
      allocationCents,
      spentCents,
      remainingCents: allocationCents - spentCents,
    };
  });
}

export function spentByPillar(entries: readonly { amountCents: number; pillar: Pillar }[]): Record<Pillar, number> {
  const totals: Record<Pillar, number> = { survival: 0, optional: 0, culture: 0, extra: 0 };
  for (const entry of entries) totals[entry.pillar] += entry.amountCents;
  return totals;
}
