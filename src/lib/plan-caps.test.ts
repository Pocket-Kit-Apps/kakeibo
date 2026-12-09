import { describe, expect, it } from 'vitest';
import {
  leftAfterPlan,
  outlookMessage,
  planFitMessage,
  plannedVariableForMonth,
  projectedSavingsCents,
  projectedVariableCents,
  savingsOutlook,
  sumCategoryCaps,
} from './plan-caps.ts';

const categories = [
  { id: 'groceries', capCents: 5_000 },
  { id: 'dining', capCents: 2_000 },
  { id: 'hobbies', capCents: null },
];

describe('planned variable expenses', () => {
  it('treats a missing cap as zero', () => {
    expect(sumCategoryCaps([{ capCents: null }, { capCents: null }])).toBe(0);
    expect(sumCategoryCaps(categories)).toBe(7_000);
    expect(leftAfterPlan(80_000, 3_500, 0, 10_000)).toBe(66_500);
    expect(planFitMessage(66_500)).toBe('Goal fits, $665.00 to spare');
  });

  it('subtracts the caps from what is left after fixed costs and the savings goal', () => {
    const left = leftAfterPlan(80_000, 3_500, 7_000, 10_000);
    expect(left).toBe(59_500);
    expect(planFitMessage(left)).toBe('Goal fits, $595.00 to spare');
    expect(planFitMessage(-1_250)).toBe('Short by $12.50');
  });
});

describe('projected variable spending', () => {
  it('uses the cap when spending is under it', () => {
    const projected = projectedVariableCents(categories, [{ categoryId: 'groceries', amountCents: 1_000 }]);
    expect(projected).toBe(5_000 + 2_000);
  });

  it('uses spending when a capped category is already over', () => {
    const projected = projectedVariableCents(categories, [
      { categoryId: 'groceries', amountCents: 8_000 },
      { categoryId: 'dining', amountCents: 500 },
    ]);
    expect(projected).toBe(8_000 + 2_000);
  });

  it('adds uncapped spending and Uncategorized on top of the caps', () => {
    const projected = projectedVariableCents(categories, [
      { categoryId: 'groceries', amountCents: 1_000 },
      { categoryId: 'hobbies', amountCents: 750 },
      { categoryId: null, amountCents: 400 },
      { categoryId: 'missing', amountCents: 50 },
    ]);
    expect(projected).toBe(5_000 + 2_000 + 750 + 400 + 50);
    const savings = projectedSavingsCents(80_000, 3_500, projected);
    expect(savings).toBe(80_000 - 3_500 - projected);
    expect(savingsOutlook(savings, 10_000)).toEqual({ status: 'on-track', gapCents: savings - 10_000 });
  });

  it('marks the goal at risk when the projection cannot cover it', () => {
    const outlook = savingsOutlook(4_000, 10_000);
    expect(outlook).toEqual({ status: 'at-risk', gapCents: 6_000 });
    expect(outlookMessage(outlook)).toBe('At risk by $60.00');
    expect(outlookMessage({ status: 'on-track', gapCents: 0 })).toBe('On track');
  });
});

describe('live caps and closed months', () => {
  const now = new Date(2026, 10, 22);

  it('updates the open month when a cap changes', () => {
    const before = plannedVariableForMonth({ monthId: '2026-11', categories, now });
    const raised = plannedVariableForMonth({
      monthId: '2026-11',
      categories: categories.map((category) =>
        category.id === 'dining' ? { ...category, capCents: 4_000 } : category,
      ),
      snapshotCents: 7_000,
      now,
    });
    expect(before).toBe(7_000);
    expect(raised).toBe(9_000);
  });

  it('keeps a closed earlier month on the snapshot after caps change', () => {
    const closed = plannedVariableForMonth({
      monthId: '2026-10',
      categories: categories.map((category) => ({ ...category, capCents: category.capCents === null ? null : 99_000 })),
      snapshotCents: 7_000,
      now,
    });
    expect(closed).toBe(7_000);
    const neverClosed = plannedVariableForMonth({
      monthId: '2026-10',
      categories,
      snapshotCents: null,
      now,
    });
    expect(neverClosed).toBe(7_000);
  });
});
