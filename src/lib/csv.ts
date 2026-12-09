import { categoryName } from './categories.ts';
import type { Entry, SpendingCategory } from './types.ts';

function neutralize(value: string): string {
  if (/^[=+@\t\r]/.test(value) || /^-\d/.test(value)) return `'${value}`;
  return value;
}

function csvCell(value: string): string {
  const safe = neutralize(value);
  if (/[",\n\r]/.test(safe)) return `"${safe.replaceAll('"', '""')}"`;
  return safe;
}

export function entriesToCsv(entries: readonly Entry[], categories: readonly SpendingCategory[] = []): string {
  const header = ['date', 'amount_usd', 'pillar', 'payment', 'category', 'note', 'id'];
  const rows = [...entries]
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
    .map((entry) =>
      [
        entry.date,
        (entry.amountCents / 100).toFixed(2),
        entry.pillar,
        entry.payment,
        csvCell(categoryName(categories, entry.categoryId)),
        csvCell(entry.note),
        entry.id,
      ].join(','),
    );
  return [header.join(','), ...rows].join('\n') + '\n';
}
