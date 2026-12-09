import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  addCategory as appendCategory,
  deleteCategory as removeCategory,
  renameCategory as retitleCategory,
  reorderCategory,
  setCategoryCap as writeCategoryCap,
} from '../lib/categories.ts';
import { weeklyNoteId } from '../lib/dates.ts';
import { buildSample } from '../lib/sample.ts';
import { parseStoredSnapshot, sanitizeSnapshot } from '../lib/snapshot.ts';
import { loadSnapshot, LOCAL_SNAPSHOT_KEY, saveSnapshot } from '../lib/storage.ts';
import type { CashEvent, Entry, MonthPlan, Reflection, Snapshot, WeeklyNote } from '../lib/types.ts';

function newId(): string {
  return crypto.randomUUID();
}

export type Journal = {
  warning: string | null;
  snapshot: Snapshot;
  hasSample: boolean;
  addEntry: (input: Omit<Entry, 'id' | 'createdAt' | 'updatedAt' | 'sample'>) => Promise<Entry>;
  updateEntry: (entry: Omit<Entry, 'sample'>) => Promise<void>;
  deleteEntry: (id: string) => Promise<void>;
  saveMonth: (plan: Omit<MonthPlan, 'updatedAt' | 'sample'>) => Promise<void>;
  addCash: (input: Omit<CashEvent, 'id' | 'createdAt' | 'sample'>) => Promise<void>;
  updateCash: (event: Omit<CashEvent, 'sample'>) => Promise<void>;
  deleteCash: (id: string) => Promise<void>;
  saveWeeklyNote: (monthId: string, weekIndex: number, text: string) => Promise<void>;
  saveReflection: (reflection: Reflection) => Promise<void>;
  replaceAll: (snapshot: Snapshot) => Promise<void>;
  clearAll: () => Promise<void>;
  loadSample: () => Promise<void>;
  clearSample: () => Promise<void>;
  addCategory: (name: string) => Promise<void>;
  renameCategory: (id: string, name: string) => Promise<void>;
  setCategoryCap: (id: string, capCents: number | null) => Promise<void>;
  moveCategory: (id: string, direction: -1 | 1) => Promise<void>;
  deleteCategory: (id: string, moveTo: string | null) => Promise<void>;
};

type LedgerValue = {
  error: string | null;
  warning: string | null;
  snapshot: Snapshot | null;
  journal: Journal | null;
};

const LedgerContext = createContext<LedgerValue | null>(null);

export function LedgerProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const ref = useRef<Snapshot | null>(null);

  const commit = useCallback(async (updater: (prev: Snapshot) => Snapshot) => {
    const prev = ref.current;
    if (!prev) throw new Error('The journal is still opening.');
    const next = sanitizeSnapshot({ ...updater(prev), updatedAt: new Date().toISOString() });
    ref.current = next;
    setSnapshot(next);
    try {
      await saveSnapshot(next);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save on this device.';
      setWarning(`${message} The last change is still open, but a refresh may lose it.`);
      throw err;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadSnapshot()
      .then((result) => {
        if (cancelled) return;
        ref.current = result.snapshot;
        setSnapshot(result.snapshot);
        setWarning(result.warning ?? null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'The journal did not open.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== LOCAL_SNAPSHOT_KEY || !event.newValue) return;
      const parsed = parseStoredSnapshot(event.newValue);
      if (!parsed || (ref.current && parsed.updatedAt <= ref.current.updatedAt)) return;
      ref.current = parsed;
      setSnapshot(parsed);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const journal = useMemo<Journal | null>(() => {
    if (!snapshot) return null;
    const hasSample =
      snapshot.entries.some((entry) => entry.sample) ||
      snapshot.cash.some((event) => event.sample) ||
      snapshot.months.some((month) => month.sample) ||
      snapshot.weeklyNotes.some((note) => note.sample);

    return {
      warning,
      snapshot,
      hasSample,
      async addEntry(input) {
        const now = new Date().toISOString();
        const entry: Entry = { ...input, id: newId(), createdAt: now, updatedAt: now };
        await commit((prev) => ({ ...prev, entries: [...prev.entries, entry] }));
        return entry;
      },
      async updateEntry(entry) {
        const now = new Date().toISOString();
        await commit((prev) => ({
          ...prev,
          entries: prev.entries.map((item) => (item.id === entry.id ? { ...entry, updatedAt: now } : item)),
        }));
      },
      async deleteEntry(id) {
        await commit((prev) => ({ ...prev, entries: prev.entries.filter((item) => item.id !== id) }));
      },
      async saveMonth(plan) {
        const now = new Date().toISOString();
        await commit((prev) => {
          const existing = prev.months.find((item) => item.monthId === plan.monthId);
          const next: MonthPlan = {
            ...plan,
            updatedAt: now,
            ...(existing?.closedAt ? { closedAt: existing.closedAt } : {}),
            ...(existing?.plannedVariableCents !== undefined ? { plannedVariableCents: existing.plannedVariableCents } : {}),
          };
          return {
            ...prev,
            months: [...prev.months.filter((item) => item.monthId !== plan.monthId), next],
          };
        });
      },
      async addCash(input) {
        const event: CashEvent = { ...input, id: newId(), createdAt: new Date().toISOString() };
        await commit((prev) => ({ ...prev, cash: [...prev.cash, event] }));
      },
      async updateCash(event) {
        await commit((prev) => ({
          ...prev,
          cash: prev.cash.map((item) => (item.id === event.id ? { ...event } : item)),
        }));
      },
      async deleteCash(id) {
        await commit((prev) => ({ ...prev, cash: prev.cash.filter((item) => item.id !== id) }));
      },
      async saveWeeklyNote(monthId, weekIndex, text) {
        const id = weeklyNoteId(monthId, weekIndex);
        const trimmed = text.trim();
        const now = new Date().toISOString();
        await commit((prev) => {
          const others = prev.weeklyNotes.filter((note) => note.id !== id);
          if (!trimmed) return { ...prev, weeklyNotes: others };
          const note: WeeklyNote = { id, monthId, weekIndex, text: trimmed, updatedAt: now };
          return { ...prev, weeklyNotes: [...others, note] };
        });
      },
      async saveReflection(reflection) {
        await commit((prev) => ({
          ...prev,
          months: prev.months.map((month) =>
            month.monthId === reflection.monthId && reflection.plannedVariableCents !== undefined
              ? { ...month, closedAt: reflection.savedAt, plannedVariableCents: reflection.plannedVariableCents }
              : month,
          ),
          reflections: [...prev.reflections.filter((item) => item.monthId !== reflection.monthId), reflection],
        }));
      },
      async replaceAll(next) {
        const stamped = sanitizeSnapshot({ ...next, updatedAt: new Date().toISOString() });
        ref.current = stamped;
        setSnapshot(stamped);
        await saveSnapshot(stamped);
      },
      async clearAll() {
        await commit((prev) => ({
          ...prev,
          months: [],
          entries: [],
          cash: [],
          weeklyNotes: [],
          reflections: [],
        }));
      },
      async loadSample() {
        const sample = buildSample();
        await commit((prev) => {
          const realMonths = prev.months.filter((month) => !month.sample);
          const hasRealPlan = realMonths.some((month) => month.monthId === sample.month.monthId);
          const realNotes = prev.weeklyNotes.filter((note) => !note.sample);
          const hasRealNote = realNotes.some((note) => note.id === sample.note.id);
          const realEntries = prev.entries.filter((entry) => !entry.sample);
          const entryIds = new Set(realEntries.map((entry) => entry.id));
          const realCash = prev.cash.filter((event) => !event.sample);
          const cashIds = new Set(realCash.map((event) => event.id));
          return {
            ...prev,
            months: hasRealPlan ? realMonths : [...realMonths, sample.month],
            entries: [...realEntries, ...sample.entries.filter((entry) => !entryIds.has(entry.id))],
            cash: [...realCash, ...sample.cash.filter((event) => !cashIds.has(event.id))],
            weeklyNotes: hasRealNote ? realNotes : [...realNotes, sample.note],
          };
        });
      },
      async clearSample() {
        await commit((prev) => ({
          ...prev,
          months: prev.months.filter((month) => !month.sample),
          entries: prev.entries.filter((entry) => !entry.sample),
          cash: prev.cash.filter((event) => !event.sample),
          weeklyNotes: prev.weeklyNotes.filter((note) => !note.sample),
        }));
      },
      async addCategory(name) {
        await commit((prev) => ({
          ...prev,
          categoriesSeeded: true,
          categories: appendCategory(prev.categories, name, newId()),
        }));
      },
      async renameCategory(id, name) {
        await commit((prev) => ({ ...prev, categories: retitleCategory(prev.categories, id, name) }));
      },
      async setCategoryCap(id, capCents) {
        await commit((prev) => ({ ...prev, categories: writeCategoryCap(prev.categories, id, capCents) }));
      },
      async moveCategory(id, direction) {
        await commit((prev) => ({ ...prev, categories: reorderCategory(prev.categories, id, direction) }));
      },
      async deleteCategory(id, moveTo) {
        await commit((prev) => {
          const next = removeCategory(prev.categories, prev.entries, id, moveTo);
          return { ...prev, categories: next.categories, entries: next.entries, categoriesSeeded: true };
        });
      },
    };
  }, [commit, snapshot, warning]);

  const value = useMemo<LedgerValue>(
    () => ({ error, warning, snapshot, journal }),
    [error, warning, snapshot, journal],
  );

  return <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>;
}

export function useLedger(): LedgerValue {
  const value = useContext(LedgerContext);
  if (!value) throw new Error('Journal is not open.');
  return value;
}

export function useJournal(): Journal {
  const { journal } = useLedger();
  if (!journal) throw new Error('Journal is not open.');
  return journal;
}
