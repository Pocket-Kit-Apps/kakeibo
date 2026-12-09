import { categoryName } from './categories.ts';
import { currentMonthId, isMonthId } from './dates.ts';
import { formatUSD } from './money.ts';
import { PAYMENT_LABEL, PILLAR_META } from './pillars.ts';
import type { Entry, MonthPlan, Payment, Pillar, Snapshot, SpendingCategory } from './types.ts';

export function inMonth<T extends { date: string }>(items: readonly T[], monthId: string): T[] {
  return items.filter((item) => item.date.slice(0, 7) === monthId);
}

export function sortByRecent<T extends { date: string; createdAt: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

export function monthsInUse(snapshot: Snapshot): string[] {
  const ids = new Set<string>([currentMonthId()]);
  for (const month of snapshot.months) ids.add(month.monthId);
  for (const entry of snapshot.entries) ids.add(entry.date.slice(0, 7));
  for (const event of snapshot.cash) ids.add(event.date.slice(0, 7));
  for (const note of snapshot.weeklyNotes) ids.add(note.monthId);
  for (const reflection of snapshot.reflections) ids.add(reflection.monthId);
  return [...ids].filter((id) => isMonthId(id)).sort((a, b) => b.localeCompare(a));
}

export function priorPlan(months: readonly MonthPlan[], monthId: string): MonthPlan | undefined {
  return [...months]
    .filter((month) => month.monthId < monthId)
    .sort((a, b) => b.monthId.localeCompare(a.monthId))[0];
}

export function entryMatches(
  entry: Entry,
  query: string,
  pillar: Pillar | 'all',
  payment: Payment | 'all',
  categories: readonly SpendingCategory[] = [],
): boolean {
  if (pillar !== 'all' && entry.pillar !== pillar) return false;
  if (payment !== 'all' && entry.payment !== payment) return false;
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const meta = PILLAR_META[entry.pillar];
  const haystack = [
    entry.note,
    entry.date,
    entry.pillar,
    meta.name,
    meta.hint,
    meta.jp,
    entry.payment,
    PAYMENT_LABEL[entry.payment],
    categoryName(categories, entry.categoryId),
    (entry.amountCents / 100).toFixed(2),
    formatUSD(entry.amountCents),
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(needle);
}
