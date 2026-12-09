import type { Entry, SpendingCategory } from './types.ts';

/** Spending at or above this share of the cap, but not past it, is near the cap. */
export const NEAR_CAP_RATIO = 0.8;

export const UNCATEGORIZED_ID = null;
export const UNCATEGORIZED_NAME = 'Uncategorized';

export const DEFAULT_CATEGORIES: readonly { id: string; name: string }[] = [
  { id: 'cat-shopping', name: 'Shopping' },
  { id: 'cat-dining', name: 'Dining out' },
  { id: 'cat-hobbies', name: 'Hobbies' },
  { id: 'cat-going-out', name: 'Going out' },
  { id: 'cat-subscriptions', name: 'Subscriptions' },
  { id: 'cat-transport', name: 'Transport' },
  { id: 'cat-groceries', name: 'Groceries' },
  { id: 'cat-other', name: 'Other' },
];

export function defaultCategories(): SpendingCategory[] {
  return DEFAULT_CATEGORIES.map((category, position) => ({
    id: category.id,
    name: category.name,
    capCents: null,
    position,
  }));
}

export type CapStatus = 'none' | 'within' | 'near' | 'over';

export type CategorySpendLine = {
  categoryId: string | null;
  name: string;
  spentCents: number;
  capCents: number | null;
  remainingCents: number | null;
  status: CapStatus;
};

export function capStatus(spentCents: number, capCents: number | null): CapStatus {
  if (capCents === null) return 'none';
  if (spentCents > capCents) return 'over';
  if (capCents === 0) return 'within';
  if (spentCents / capCents >= NEAR_CAP_RATIO) return 'near';
  return 'within';
}

export function capRemaining(spentCents: number, capCents: number | null): number | null {
  if (capCents === null) return null;
  return capCents - spentCents;
}

export function capBarPercent(spentCents: number, capCents: number): number {
  if (capCents <= 0) return spentCents > 0 ? 100 : 0;
  return Math.min(100, Math.round((spentCents / capCents) * 100));
}

export function categoryName(categories: readonly SpendingCategory[], categoryId: string | null): string {
  if (!categoryId) return UNCATEGORIZED_NAME;
  return categories.find((category) => category.id === categoryId)?.name ?? UNCATEGORIZED_NAME;
}

export function sortCategories(categories: readonly SpendingCategory[]): SpendingCategory[] {
  return [...categories].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
}

/** Spent, cap, and what is left for each category, plus Uncategorized. */
export function categorySpendLines(
  categories: readonly SpendingCategory[],
  entries: readonly { categoryId: string | null; amountCents: number }[],
): CategorySpendLine[] {
  const spentById = new Map<string | null, number>();
  for (const entry of entries) {
    const key = entry.categoryId;
    spentById.set(key, (spentById.get(key) ?? 0) + entry.amountCents);
  }
  const lines: CategorySpendLine[] = sortCategories(categories).map((category) => {
    const spentCents = spentById.get(category.id) ?? 0;
    return {
      categoryId: category.id,
      name: category.name,
      spentCents,
      capCents: category.capCents,
      remainingCents: capRemaining(spentCents, category.capCents),
      status: capStatus(spentCents, category.capCents),
    };
  });
  const uncategorized = spentById.get(null) ?? 0;
  lines.push({
    categoryId: null,
    name: UNCATEGORIZED_NAME,
    spentCents: uncategorized,
    capCents: null,
    remainingCents: null,
    status: 'none',
  });
  return lines;
}

export function renameCategory(
  categories: readonly SpendingCategory[],
  id: string,
  name: string,
): SpendingCategory[] {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('A category needs a name.');
  if (!categories.some((category) => category.id === id)) throw new Error('That category is not in the journal.');
  return categories.map((category) => (category.id === id ? { ...category, name: trimmed } : category));
}

export function reorderCategory(
  categories: readonly SpendingCategory[],
  id: string,
  direction: -1 | 1,
): SpendingCategory[] {
  const sorted = sortCategories(categories);
  const index = sorted.findIndex((category) => category.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= sorted.length) return resequence(sorted);
  const next = [...sorted];
  const current = next[index];
  const neighbor = next[target];
  if (!current || !neighbor) return resequence(sorted);
  next[index] = neighbor;
  next[target] = current;
  return resequence(next);
}

export function resequence(categories: readonly SpendingCategory[]): SpendingCategory[] {
  return categories.map((category, position) => (category.position === position ? category : { ...category, position }));
}

/**
 * Remove a category and point its entries at another category, or at Uncategorized when moveTo is null.
 * Entry amounts, pillars, and notes stay put.
 */
export function deleteCategory(
  categories: readonly SpendingCategory[],
  entries: readonly Entry[],
  id: string,
  moveTo: string | null,
): { categories: SpendingCategory[]; entries: Entry[] } {
  if (!categories.some((category) => category.id === id)) throw new Error('That category is not in the journal.');
  if (moveTo === id) throw new Error('Move the entries to a different category.');
  if (moveTo !== null && !categories.some((category) => category.id === moveTo)) {
    throw new Error('Choose a category that is still in the journal.');
  }
  return {
    categories: resequence(sortCategories(categories).filter((category) => category.id !== id)),
    entries: entries.map((entry) => (entry.categoryId === id ? { ...entry, categoryId: moveTo } : entry)),
  };
}

export function addCategory(categories: readonly SpendingCategory[], name: string, id: string): SpendingCategory[] {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('A category needs a name.');
  const position = categories.reduce((max, category) => Math.max(max, category.position), -1) + 1;
  return resequence(sortCategories([...categories, { id, name: trimmed, capCents: null, position }]));
}

export function setCategoryCap(
  categories: readonly SpendingCategory[],
  id: string,
  capCents: number | null,
): SpendingCategory[] {
  if (!categories.some((category) => category.id === id)) throw new Error('That category is not in the journal.');
  return categories.map((category) => (category.id === id ? { ...category, capCents } : category));
}

const LAST_CATEGORY_KEY = 'kakeibo-last-category';

export function readLastCategory(validIds: ReadonlySet<string>): string | null {
  try {
    const value = localStorage.getItem(LAST_CATEGORY_KEY);
    if (!value || value === 'uncategorized') return null;
    if (validIds.has(value)) return value;
  } catch {
    /* Storage can be blocked. Uncategorized is a fine start. */
  }
  return null;
}

export function writeLastCategory(categoryId: string | null): void {
  try {
    localStorage.setItem(LAST_CATEGORY_KEY, categoryId ?? 'uncategorized');
  } catch {
    /* Remembering the last category is optional. */
  }
}
