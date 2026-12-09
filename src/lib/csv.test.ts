import { describe, expect, it } from 'vitest';
import { entriesToCsv } from './csv.ts';
import type { Entry } from './types.ts';

function entry(partial: Partial<Entry> & Pick<Entry, 'id' | 'note' | 'date'>): Entry {
  return {
    amountCents: 100,
    pillar: 'survival',
    payment: 'cash',
    categoryId: null,
    createdAt: `${partial.date}T12:00:00.000Z`,
    updatedAt: `${partial.date}T12:00:00.000Z`,
    ...partial,
  };
}

describe('entriesToCsv', () => {
  it('exports dollars and escapes notes', () => {
    const csv = entriesToCsv([
      entry({ id: 'b', date: '2026-11-02', note: 'cafe, "downtown"', amountCents: 450, pillar: 'optional' }),
      entry({ id: 'a', date: '2026-11-01', note: '=SUM(A1)', amountCents: 1250 }),
    ]);
    expect(csv.startsWith('date,amount_usd,pillar,payment,category,note,id\n')).toBe(true);
    expect(csv).toContain('2026-11-01,12.50,survival,cash,Uncategorized,\'=SUM(A1),a');
    expect(csv).toContain('"cafe, ""downtown"""');
  });
});
