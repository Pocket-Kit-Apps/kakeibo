import { describe, expect, it } from 'vitest';
import { buildSample } from './sample.ts';
import { emptySnapshot, parseBackup, pickNewer, sanitizeSnapshot, serializeBackup } from './snapshot.ts';
import type { Snapshot } from './types.ts';

function journal(): Snapshot {
  return {
    version: 2,
    updatedAt: '2026-11-22T00:00:00.000Z',
    categoriesSeeded: true,
    categories: [{ id: 'cat-groceries', name: 'Groceries', capCents: null, position: 0 }],
    months: [
      {
        monthId: '2026-11',
        incomeCents: 80000,
        incomeKind: 'cash',
        fixed: [{ id: 'phone', name: 'Phone', amountCents: 3500 }],
        savingsGoalCents: 10000,
        updatedAt: '2026-11-22T00:00:00.000Z',
      },
    ],
    entries: [
      {
        id: 'e1',
        date: '2026-11-22',
        amountCents: 1240,
        pillar: 'survival',
        payment: 'cash',
        note: 'Groceries',
        categoryId: 'cat-groceries',
        createdAt: '2026-11-22T00:00:00.000Z',
        updatedAt: '2026-11-22T00:00:00.000Z',
      },
    ],
    cash: [
      {
        id: 'c1',
        date: '2026-11-01',
        kind: 'withdrawal',
        amountCents: 20000,
        note: 'ATM',
        createdAt: '2026-11-01T00:00:00.000Z',
      },
    ],
    weeklyNotes: [
      {
        id: '2026-11-w3',
        monthId: '2026-11',
        weekIndex: 3,
        text: 'Quiet week',
        updatedAt: '2026-11-22T00:00:00.000Z',
      },
    ],
    reflections: [
      {
        monthId: '2026-11',
        haveCents: 14010,
        planLeftCents: 60510,
        saveGoalCents: 10000,
        spendingCents: 5990,
        keptCents: 70510,
        coveredCents: 10000,
        haveNote: '',
        saveNote: '',
        spendingNote: '',
        improveNote: 'Cook at home.',
        savedAt: '2026-11-22T00:00:00.000Z',
      },
    ],
  };
}

describe('snapshot backup', () => {
  it('round-trips a journal and drops the file marker', () => {
    const snapshot = journal();
    const restored = sanitizeSnapshot(JSON.parse(serializeBackup(snapshot)) as unknown);
    expect(restored).toEqual(snapshot);
    expect(parseBackup(serializeBackup(snapshot))).toEqual(snapshot);
  });

  it('accepts the labeled sample bundle', () => {
    const sample = buildSample(new Date(2026, 10, 22));
    const snapshot = sanitizeSnapshot({
      ...emptySnapshot(),
      updatedAt: '2026-11-22T00:00:00.000Z',
      months: [sample.month],
      entries: sample.entries,
      cash: sample.cash,
      weeklyNotes: [sample.note],
    });
    expect(snapshot.entries.every((entry) => entry.note.startsWith('Sample ·'))).toBe(true);
    expect(snapshot.months[0]?.sample).toBe(true);
  });

  it('rejects a file that is not this journal', () => {
    expect(() => parseBackup('{"app":"other","version":1}')).toThrow(/not a Kakeibo backup/);
    expect(() => parseBackup('not json')).toThrow(/not valid JSON/);
  });

  it('rejects an unknown pillar', () => {
    const snapshot = journal();
    snapshot.entries[0]!.pillar = 'food' as 'survival';
    expect(() => sanitizeSnapshot(snapshot)).toThrow(/pillar/);
  });

  it('keeps the newer copy when both stores have a journal', () => {
    const older = journal();
    const newer = { ...journal(), updatedAt: '2026-12-01T00:00:00.000Z' };
    expect(pickNewer(older, newer)?.updatedAt).toBe(newer.updatedAt);
    expect(pickNewer(newer, older)?.updatedAt).toBe(newer.updatedAt);
    expect(pickNewer(older, null)).toBe(older);
    expect(pickNewer(null, null)).toBeNull();
  });
});
