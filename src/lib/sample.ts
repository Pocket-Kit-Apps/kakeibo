import { currentMonthId, daysInMonth, parseMonthId } from './dates.ts';
import type { CashEvent, Entry, MonthPlan, Payment, Pillar, WeeklyNote } from './types.ts';

export type SampleBundle = {
  month: MonthPlan;
  entries: Entry[];
  cash: CashEvent[];
  note: WeeklyNote;
};

function dateInMonth(monthId: string, day: number, lastDay: number): string {
  return `${monthId}-${String(Math.min(day, lastDay)).padStart(2, '0')}`;
}

export function buildSample(now = new Date()): SampleBundle {
  const monthId = currentMonthId(now);
  const { year, month } = parseMonthId(monthId);
  const lastDay = daysInMonth(year, month);
  const on = (day: number) => dateInMonth(monthId, day, lastDay);
  const stamp = now.toISOString();

  const entry = (
    id: string,
    day: number,
    amountCents: number,
    pillar: Pillar,
    payment: Payment,
    note: string,
    categoryId: string | null,
  ): Entry => ({
    id,
    date: on(day),
    amountCents,
    pillar,
    payment,
    note,
    categoryId,
    sample: true,
    createdAt: stamp,
    updatedAt: stamp,
  });

  return {
    month: {
      monthId,
      incomeCents: 40_000,
      incomeKind: 'cash',
      savingsGoalCents: 5_000,
      sample: true,
      updatedAt: stamp,
      fixed: [{ id: 'sample-fixed-phone', name: 'Sample · phone', amountCents: 1_500 }],
    },
    entries: [
      entry('sample-groceries', 3, 1_840, 'survival', 'cash', 'Sample · groceries', 'cat-groceries'),
      entry('sample-coffee', 4, 475, 'optional', 'cash', 'Sample · coffee', 'cat-dining'),
      entry('sample-book', 10, 1_600, 'culture', 'cash', 'Sample · used book', 'cat-hobbies'),
      entry('sample-bus', 12, 1_100, 'survival', 'card', 'Sample · bus card', 'cat-other'),
      entry('sample-pharmacy', 16, 2_215, 'extra', 'cash', 'Sample · pharmacy', 'cat-other'),
      entry('sample-museum', 22, 800, 'culture', 'cash', 'Sample · museum', 'cat-hobbies'),
    ],
    cash: [
      {
        id: 'sample-atm',
        date: on(1),
        kind: 'withdrawal',
        amountCents: 20_000,
        note: 'Sample · ATM',
        sample: true,
        createdAt: stamp,
      },
      {
        id: 'sample-repaid',
        date: on(9),
        kind: 'received',
        amountCents: 1_500,
        note: 'Sample · repaid',
        sample: true,
        createdAt: stamp,
      },
    ],
    note: {
      id: `${monthId}-w0`,
      monthId,
      weekIndex: 0,
      text: 'Sample · a made-up week, safe to remove.',
      sample: true,
      updatedAt: stamp,
    },
  };
}
