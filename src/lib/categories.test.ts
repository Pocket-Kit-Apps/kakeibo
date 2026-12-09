import { describe, expect, it } from 'vitest';
import {
  addCategory,
  capBarPercent,
  capRemaining,
  capStatus,
  categorySpendLines,
  defaultCategories,
  deleteCategory,
  renameCategory,
  reorderCategory,
  setCategoryCap,
} from './categories.ts';
import { parseBackup, sanitizeSnapshot } from './snapshot.ts';
import type { Entry, Snapshot } from './types.ts';

function entry(partial: Partial<Entry> & Pick<Entry, 'id' | 'categoryId'>): Entry {
  return {
    date: '2026-11-03',
    amountCents: 1000,
    pillar: 'survival',
    payment: 'cash',
    note: 'Market',
    createdAt: '2026-11-03T00:00:00.000Z',
    updatedAt: '2026-11-03T00:00:00.000Z',
    ...partial,
  };
}

describe('cap math', () => {
  it('leaves a category alone when it has no cap', () => {
    expect(capStatus(4_000, null)).toBe('none');
    expect(capRemaining(4_000, null)).toBeNull();
  });

  it('reports what is left, when spending is near the cap, and when it is over', () => {
    expect(capRemaining(2_000, 5_000)).toBe(3_000);
    expect(capStatus(3_999, 5_000)).toBe('within');
    expect(capStatus(4_000, 5_000)).toBe('near');
    expect(capStatus(5_000, 5_000)).toBe('near');
    expect(capStatus(5_001, 5_000)).toBe('over');
    expect(capRemaining(5_001, 5_000)).toBe(-1);
    expect(capBarPercent(5_001, 5_000)).toBe(100);
    expect(capBarPercent(2_500, 5_000)).toBe(50);
    expect(capStatus(0, 0)).toBe('within');
    expect(capStatus(1, 0)).toBe('over');
  });

  it('lists every category and keeps Uncategorized on its own line', () => {
    const categories = setCategoryCap(defaultCategories(), 'cat-groceries', 2_000);
    const lines = categorySpendLines(categories, [
      { categoryId: 'cat-groceries', amountCents: 2_500 },
      { categoryId: 'cat-dining', amountCents: 400 },
      { categoryId: null, amountCents: 300 },
      { categoryId: null, amountCents: 50 },
    ]);
    const groceries = lines.find((line) => line.categoryId === 'cat-groceries');
    const dining = lines.find((line) => line.categoryId === 'cat-dining');
    const loose = lines.find((line) => line.categoryId === null);
    expect(groceries).toMatchObject({ spentCents: 2_500, capCents: 2_000, remainingCents: -500, status: 'over' });
    expect(dining).toMatchObject({ spentCents: 400, capCents: null, remainingCents: null, status: 'none' });
    expect(loose).toMatchObject({ name: 'Uncategorized', spentCents: 350, status: 'none' });
    expect(lines.at(-1)?.categoryId).toBeNull();
  });
});

describe('rename, reorder, and delete', () => {
  it('renames by id so existing entries keep their category', () => {
    const renamed = renameCategory(defaultCategories(), 'cat-shopping', 'Market');
    expect(renamed.find((category) => category.id === 'cat-shopping')?.name).toBe('Market');
    const lines = categorySpendLines(renamed, [{ categoryId: 'cat-shopping', amountCents: 900 }]);
    expect(lines.find((line) => line.categoryId === 'cat-shopping')?.name).toBe('Market');
  });

  it('reorders without changing ids or caps', () => {
    const capped = setCategoryCap(defaultCategories(), 'cat-dining', 4_000);
    const moved = reorderCategory(capped, 'cat-dining', -1);
    expect(moved.map((category) => category.id).slice(0, 2)).toEqual(['cat-dining', 'cat-shopping']);
    expect(moved.find((category) => category.id === 'cat-dining')?.capCents).toBe(4_000);
    expect(moved.map((category) => category.position)).toEqual(moved.map((_, index) => index));
  });

  it('moves entries to another category or to Uncategorized when a category is deleted', () => {
    const categories = defaultCategories();
    const entries = [
      entry({ id: 'a', categoryId: 'cat-dining', amountCents: 1200, note: 'Lunch' }),
      entry({ id: 'b', categoryId: 'cat-dining', amountCents: 800, note: 'Dinner' }),
      entry({ id: 'c', categoryId: 'cat-groceries', amountCents: 2100, note: 'Market' }),
    ];
    const toGroceries = deleteCategory(categories, entries, 'cat-dining', 'cat-groceries');
    expect(toGroceries.categories.some((category) => category.id === 'cat-dining')).toBe(false);
    expect(toGroceries.entries.find((item) => item.id === 'a')).toMatchObject({
      categoryId: 'cat-groceries',
      amountCents: 1200,
      pillar: 'survival',
      note: 'Lunch',
    });
    expect(toGroceries.entries.find((item) => item.id === 'c')?.categoryId).toBe('cat-groceries');

    const toNone = deleteCategory(categories, entries, 'cat-dining', null);
    expect(toNone.entries.filter((item) => item.categoryId === null).map((item) => item.id)).toEqual(['a', 'b']);
    expect(toNone.entries.find((item) => item.id === 'c')?.categoryId).toBe('cat-groceries');
  });

  it('adds a category with no cap at the end', () => {
    const next = addCategory(defaultCategories(), 'Garden', 'cat-garden');
    expect(next.at(-1)).toMatchObject({ id: 'cat-garden', name: 'Garden', capCents: null });
  });
});

describe('migration and old backups', () => {
  it('turns a version 1 journal into categories without dropping entries', () => {
    const legacy = {
      version: 1,
      updatedAt: '2026-11-02T00:00:00.000Z',
      months: [
        {
          monthId: '2026-11',
          incomeCents: 50000,
          incomeKind: 'income',
          fixed: [{ id: 'rent', name: 'Rent', amountCents: 20000 }],
          savingsGoalCents: 5000,
          updatedAt: '2026-11-02T00:00:00.000Z',
        },
      ],
      entries: [
        {
          id: 'old-1',
          date: '2026-11-02',
          amountCents: 1599,
          pillar: 'optional',
          payment: 'card',
          note: 'Lunch out',
          createdAt: '2026-11-02T12:00:00.000Z',
          updatedAt: '2026-11-02T12:00:00.000Z',
        },
      ],
      cash: [],
      weeklyNotes: [],
      reflections: [],
    };
    const migrated = sanitizeSnapshot(legacy);
    expect(migrated.version).toBe(2);
    expect(migrated.categoriesSeeded).toBe(true);
    expect(migrated.categories.map((category) => category.name)).toEqual(defaultCategories().map((category) => category.name));
    expect(migrated.categories.every((category) => category.capCents === null)).toBe(true);
    expect(migrated.entries).toHaveLength(1);
    expect(migrated.entries[0]).toMatchObject({
      id: 'old-1',
      amountCents: 1599,
      pillar: 'optional',
      payment: 'card',
      note: 'Lunch out',
      categoryId: null,
    });
    expect(migrated.months[0]?.fixed).toEqual([{ id: 'rent', name: 'Rent', amountCents: 20000 }]);
    expect(sanitizeSnapshot(migrated)).toEqual(migrated);
  });

  it('imports an old export and leaves a saved empty category list alone', () => {
    const raw = JSON.stringify({
      app: 'kakeibo',
      version: 1,
      updatedAt: '2026-10-01T00:00:00.000Z',
      months: [],
      entries: [
        {
          id: 'legacy',
          date: '2026-10-01',
          amountCents: 250,
          pillar: 'extra',
          payment: 'cash',
          note: 'Stamp',
          createdAt: '2026-10-01T00:00:00.000Z',
          updatedAt: '2026-10-01T00:00:00.000Z',
        },
      ],
      cash: [],
      weeklyNotes: [],
      reflections: [],
    });
    const imported = parseBackup(raw);
    expect(imported.version).toBe(2);
    expect(imported.entries[0]?.categoryId).toBeNull();
    expect(imported.entries[0]?.pillar).toBe('extra');
    expect(imported.categories).toHaveLength(8);

    const cleared: Snapshot = {
      ...imported,
      categories: [],
      categoriesSeeded: true,
    };
    expect(sanitizeSnapshot(cleared).categories).toEqual([]);
  });
});
