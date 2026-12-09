import { defaultCategories, sortCategories } from './categories.ts';
import { isIsoDate, isMonthId } from './dates.ts';
import { PAYMENTS, PILLARS } from './pillars.ts';
import type {
  CashEvent,
  CashKind,
  Entry,
  FixedExpense,
  IncomeKind,
  MonthPlan,
  Reflection,
  Snapshot,
  SpendingCategory,
  WeeklyNote,
} from './types.ts';

const MAX_CENTS = 100_000_000;
const MAX_TEXT = 4_000;
const MAX_NAME = 80;
const MAX_ITEMS = 20_000;
const ID_RE = /^[A-Za-z0-9_-]{1,80}$/;
const CASH_KINDS = ['withdrawal', 'received', 'adjustment'] as const satisfies readonly CashKind[];
const INCOME_KINDS = ['income', 'cash'] as const satisfies readonly IncomeKind[];

export const SCHEMA_VERSION = 2;

export function emptySnapshot(): Snapshot {
  return {
    version: SCHEMA_VERSION,
    updatedAt: '1970-01-01T00:00:00.000Z',
    categoriesSeeded: true,
    categories: defaultCategories(),
    months: [],
    entries: [],
    cash: [],
    weeklyNotes: [],
    reflections: [],
  };
}

/** A stored journal that already has the version 2 category fields. */
export function isCurrentSnapshot(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return record.version === SCHEMA_VERSION && Array.isArray(record.categories) && typeof record.categoriesSeeded === 'boolean';
}

export function pickNewer(primary: Snapshot | null, secondary: Snapshot | null): Snapshot | null {
  if (!primary) return secondary;
  if (!secondary) return primary;
  return primary.updatedAt >= secondary.updatedAt ? primary : secondary;
}

export function parseStoredSnapshot(raw: string): Snapshot | null {
  try {
    return sanitizeSnapshot(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

export function parseBackup(raw: string): Snapshot {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  const record = asRecord(data, 'backup');
  if (record.app !== 'kakeibo') throw new Error('This file is not a Kakeibo backup.');
  if (record.version !== 1 && record.version !== 2) throw new Error('This backup version cannot be read here.');
  return sanitizeSnapshot(record);
}

export function serializeBackup(snapshot: Snapshot): string {
  return JSON.stringify({ app: 'kakeibo' as const, ...sanitizeSnapshot(snapshot) }, null, 2);
}

export function sanitizeSnapshot(value: unknown): Snapshot {
  const record = asRecord(value, 'journal');
  if (record.version !== 1 && record.version !== 2) throw new Error('This journal version cannot be read here.');
  const categories = readCategoryList(record);
  const known = new Set(categories.map((category) => category.id));
  const months = uniqueBy(asArray(record.months, 'months').map(readMonth), (item) => item.monthId, 'month');
  const entries = uniqueBy(asArray(record.entries, 'entries').map(readEntry), (item) => item.id, 'entry').map((entry) =>
    entry.categoryId && known.has(entry.categoryId) ? entry : { ...entry, categoryId: null },
  );
  const cash = uniqueBy(asArray(record.cash, 'cash').map(readCash), (item) => item.id, 'cash event');
  const weeklyNotes = uniqueBy(
    asArray(record.weeklyNotes, 'weekly notes').map(readWeeklyNote),
    (item) => item.id,
    'weekly note',
  );
  const reflections = uniqueBy(
    asArray(record.reflections, 'reflections').map(readReflection),
    (item) => item.monthId,
    'reflection',
  );
  return {
    version: SCHEMA_VERSION,
    updatedAt: reqStamp(record.updatedAt, 'updated time'),
    categoriesSeeded: true,
    categories,
    months,
    entries,
    cash,
    weeklyNotes,
    reflections,
  };
}

function readCategoryList(record: Record<string, unknown>): SpendingCategory[] {
  const seeded = record.categoriesSeeded === true;
  if (!Array.isArray(record.categories)) {
    return seeded ? [] : defaultCategories();
  }
  const categories = sortCategories(asArray(record.categories, 'categories').map(readCategory));
  uniqueBy(categories, (item) => item.id, 'category');
  if (categories.length === 0 && !seeded && record.version === 1) return defaultCategories();
  return categories.map((category, position) => (category.position === position ? category : { ...category, position }));
}

function readMonth(value: unknown): MonthPlan {
  const record = asRecord(value, 'month');
  const monthId = reqMonth(record.monthId);
  const fixed = asArray(record.fixed, 'fixed expenses').map(readFixed);
  if (fixed.length > 40) throw new Error('A month has too many fixed expenses.');
  uniqueBy(fixed, (item) => item.id, 'fixed expense');
  return {
    monthId,
    incomeCents: reqInt(record.incomeCents, 'income', 0, MAX_CENTS),
    incomeKind: reqEnum(record.incomeKind, INCOME_KINDS, 'income kind'),
    fixed,
    savingsGoalCents: reqInt(record.savingsGoalCents, 'savings goal', 0, MAX_CENTS),
    updatedAt: reqStamp(record.updatedAt, 'month time'),
    ...optionalCents(record, 'plannedVariableCents', 'planned variable', 0, MAX_CENTS),
    ...optionalStamp(record, 'closedAt', 'closed time'),
    ...sampleFlag(record.sample),
  };
}

function readFixed(value: unknown): FixedExpense {
  const record = asRecord(value, 'fixed expense');
  return {
    id: reqId(record.id, 'fixed expense'),
    name: reqText(record.name, 'fixed expense name', MAX_NAME, false),
    amountCents: reqInt(record.amountCents, 'fixed expense', 1, MAX_CENTS),
  };
}

function readCategory(value: unknown): SpendingCategory {
  const record = asRecord(value, 'category');
  return {
    id: reqId(record.id, 'category'),
    name: reqText(record.name, 'category name', MAX_NAME, false),
    capCents: reqIntOrNull(record.capCents, 'category cap', 0, MAX_CENTS),
    position: reqInt(record.position, 'category order', 0, MAX_ITEMS),
  };
}

function readEntry(value: unknown): Entry {
  const record = asRecord(value, 'entry');
  return {
    id: reqId(record.id, 'entry'),
    date: reqDate(record.date),
    amountCents: reqInt(record.amountCents, 'amount', 1, MAX_CENTS),
    pillar: reqEnum(record.pillar, PILLARS, 'pillar'),
    payment: reqEnum(record.payment, PAYMENTS, 'payment'),
    categoryId: readCategoryPointer(record.categoryId),
    note: reqText(record.note, 'note', MAX_TEXT, true),
    createdAt: reqStamp(record.createdAt, 'entry time'),
    updatedAt: reqStamp(record.updatedAt, 'entry time'),
    ...sampleFlag(record.sample),
  };
}

function readCategoryPointer(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  return reqId(value, 'category');
}

function readCash(value: unknown): CashEvent {
  const record = asRecord(value, 'cash event');
  const kind = reqEnum(record.kind, CASH_KINDS, 'cash event');
  const amountCents =
    kind === 'adjustment'
      ? reqInt(record.amountCents, 'adjustment', -MAX_CENTS, MAX_CENTS)
      : reqInt(record.amountCents, 'cash amount', 1, MAX_CENTS);
  return {
    id: reqId(record.id, 'cash event'),
    date: reqDate(record.date),
    kind,
    amountCents,
    note: reqText(record.note, 'cash note', MAX_TEXT, true),
    createdAt: reqStamp(record.createdAt, 'cash time'),
    ...sampleFlag(record.sample),
  };
}

function readWeeklyNote(value: unknown): WeeklyNote {
  const record = asRecord(value, 'weekly note');
  const monthId = reqMonth(record.monthId);
  const weekIndex = reqInt(record.weekIndex, 'week', 0, 3);
  const id = reqId(record.id, 'weekly note');
  if (id !== `${monthId}-w${weekIndex}`) throw new Error('A weekly note is mislabeled.');
  return {
    id,
    monthId,
    weekIndex,
    text: reqText(record.text, 'weekly note', MAX_TEXT, false),
    updatedAt: reqStamp(record.updatedAt, 'note time'),
    ...sampleFlag(record.sample),
  };
}

function readReflection(value: unknown): Reflection {
  const record = asRecord(value, 'reflection');
  return {
    monthId: reqMonth(record.monthId),
    haveCents: reqInt(record.haveCents, 'balance', -MAX_CENTS, MAX_CENTS),
    planLeftCents: reqIntOrNull(record.planLeftCents, 'plan remainder', -MAX_CENTS, MAX_CENTS),
    saveGoalCents: reqIntOrNull(record.saveGoalCents, 'savings goal', 0, MAX_CENTS),
    spendingCents: reqInt(record.spendingCents, 'spending', 0, MAX_CENTS),
    keptCents: reqIntOrNull(record.keptCents, 'kept amount', -MAX_CENTS, MAX_CENTS),
    coveredCents: reqIntOrNull(record.coveredCents, 'covered savings', 0, MAX_CENTS),
    haveNote: reqText(record.haveNote, 'reflection', MAX_TEXT, true),
    saveNote: reqText(record.saveNote, 'reflection', MAX_TEXT, true),
    spendingNote: reqText(record.spendingNote, 'reflection', MAX_TEXT, true),
    improveNote: reqText(record.improveNote, 'reflection', MAX_TEXT, true),
    savedAt: reqStamp(record.savedAt, 'reflection time'),
    ...optionalCents(record, 'plannedVariableCents', 'planned variable', 0, MAX_CENTS),
    ...optionalCents(record, 'actualVariableCents', 'actual variable', 0, MAX_CENTS),
    ...optionalCents(record, 'projectedVariableCents', 'projected variable', 0, MAX_CENTS),
    ...optionalCents(record, 'projectedSavingsCents', 'projected savings', -MAX_CENTS, MAX_CENTS),
  };
}

function optionalCents(
  record: Record<string, unknown>,
  key: string,
  label: string,
  min: number,
  max: number,
): Record<string, number> {
  if (!(key in record) || record[key] == null) return {};
  return { [key]: reqInt(record[key], label, min, max) };
}

function optionalStamp(record: Record<string, unknown>, key: string, label: string): Record<string, string> {
  if (!(key in record) || record[key] == null) return {};
  return { [key]: reqStamp(record[key], label) };
}

function sampleFlag(value: unknown): { sample: true } | Record<string, never> {
  if (value === undefined || value === false) return {};
  if (value === true) return { sample: true };
  throw new Error('Backup has an unreadable sample flag.');
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`Backup has an unreadable ${label}.`);
  }
  return value as Record<string, unknown>;
}

function asArray(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`Backup has an unreadable ${label}.`);
  if (value.length > MAX_ITEMS) throw new Error('This backup is too large for this journal.');
  return value;
}

function uniqueBy<T>(items: T[], key: (item: T) => string, label: string): T[] {
  const seen = new Set<string>();
  for (const item of items) {
    const id = key(item);
    if (seen.has(id)) throw new Error(`Backup repeats a ${label}.`);
    seen.add(id);
  }
  return items;
}

function reqId(value: unknown, label: string): string {
  if (typeof value !== 'string' || !ID_RE.test(value)) {
    throw new Error(`Backup has an unreadable ${label}.`);
  }
  return value;
}

function reqText(value: unknown, label: string, max: number, allowEmpty: boolean): string {
  if (typeof value !== 'string') throw new Error(`Backup has an unreadable ${label}.`);
  const text = value.replaceAll('\r\n', '\n').trim();
  if ((!allowEmpty && text.length === 0) || text.length > max) {
    throw new Error(`Backup has an unreadable ${label}.`);
  }
  return text;
}

function reqInt(value: unknown, label: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error(`Backup has an unreadable ${label}.`);
  }
  return value;
}

function reqIntOrNull(value: unknown, label: string, min: number, max: number): number | null {
  if (value === null) return null;
  return reqInt(value, label, min, max);
}

function reqEnum<T extends string>(value: unknown, allowed: readonly T[], label: string): T {
  if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) return value as T;
  throw new Error(`Backup has an unreadable ${label}.`);
}

function reqDate(value: unknown): string {
  if (typeof value !== 'string' || !isIsoDate(value)) throw new Error('Backup has an unreadable date.');
  return value;
}

function reqMonth(value: unknown): string {
  if (typeof value !== 'string' || !isMonthId(value)) throw new Error('Backup has an unreadable month.');
  return value;
}

function reqStamp(value: unknown, label: string): string {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    throw new Error(`Backup has an unreadable ${label}.`);
  }
  return value;
}
