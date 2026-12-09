import { describe, expect, it } from 'vitest';
import {
  monthMath,
  savingsCoveredCents,
  spendableBudget,
  sumFixed,
  weekBounds,
  weekIndexForDay,
  weeklyAllocations,
  weeklyReport,
} from './budget.ts';

describe('spendable budget', () => {
  it('subtracts fixed costs and the savings goal from income', () => {
    expect(sumFixed([{ amountCents: 3500 }, { amountCents: 1500 }])).toBe(5000);
    expect(spendableBudget(80_000, 3500, 10_000)).toBe(66_500);
    expect(spendableBudget(1000, 800, 500)).toBe(-300);
    expect(spendableBudget(0, 0, 0)).toBe(0);
  });

  it('keeps the goal covered only by money that is actually left', () => {
    const math = monthMath(80_000, 3500, 10_000, 5990);
    expect(math.spendableCents).toBe(66_500);
    expect(math.remainingCents).toBe(60_510);
    expect(math.keptCents).toBe(70_510);
    expect(savingsCoveredCents(math.keptCents, math.savingsGoalCents)).toBe(10_000);
    expect(savingsCoveredCents(5_000, 10_000)).toBe(5_000);
    expect(savingsCoveredCents(-200, 10_000)).toBe(0);
  });
});

describe('kakeibo weeks', () => {
  it('assigns each day of the month to one of four weeks', () => {
    expect(weekIndexForDay(1)).toBe(0);
    expect(weekIndexForDay(7)).toBe(0);
    expect(weekIndexForDay(8)).toBe(1);
    expect(weekIndexForDay(14)).toBe(1);
    expect(weekIndexForDay(15)).toBe(2);
    expect(weekIndexForDay(21)).toBe(2);
    expect(weekIndexForDay(22)).toBe(3);
    expect(weekIndexForDay(31)).toBe(3);
    const counts = [0, 0, 0, 0];
    for (let day = 1; day <= 31; day += 1) counts[weekIndexForDay(day)] += 1;
    expect(counts).toEqual([7, 7, 7, 10]);
  });

  it('rejects days outside a calendar month', () => {
    expect(() => weekIndexForDay(0)).toThrow();
    expect(() => weekIndexForDay(32)).toThrow();
    expect(() => weekIndexForDay(1.5)).toThrow();
  });

  it('ends the fourth week on the real last day', () => {
    expect(weekBounds(2026, 11, 0)).toEqual({ startDay: 1, endDay: 7 });
    expect(weekBounds(2026, 11, 3)).toEqual({ startDay: 22, endDay: 30 });
    expect(weekBounds(2026, 2, 3)).toEqual({ startDay: 22, endDay: 28 });
    expect(weekBounds(2024, 2, 3)).toEqual({ startDay: 22, endDay: 29 });
    expect(weekBounds(2026, 12, 3)).toEqual({ startDay: 22, endDay: 31 });
  });

  it('splits spendable cents across four weeks without losing a cent', () => {
    const samples = [0, 1, 2, 3, 4, 5, 100, 401, -1, -5, 66_500, 999_999];
    for (const total of samples) {
      const parts = weeklyAllocations(total);
      expect(parts).toHaveLength(4);
      expect(parts.reduce((sum, part) => sum + part, 0)).toBe(total);
    }
    expect(weeklyAllocations(400)).toEqual([100, 100, 100, 100]);
    expect(weeklyAllocations(401)).toEqual([100, 100, 100, 101]);
    expect(weeklyAllocations(5)).toEqual([1, 1, 1, 2]);
    expect(weeklyAllocations(-5)).toEqual([-1, -1, -1, -2]);
  });

  it('reports what remains of each week', () => {
    const report = weeklyReport(66_500, [0, 0, 0, 5990]);
    expect(report[3]).toEqual({
      allocationCents: 16_625,
      spentCents: 5990,
      remainingCents: 10_635,
    });
    expect(report.reduce((sum, week) => sum + week.allocationCents, 0)).toBe(66_500);
  });

  it('refuses to split fractional cents', () => {
    expect(() => weeklyAllocations(10.5)).toThrow(/whole cents/);
  });
});
