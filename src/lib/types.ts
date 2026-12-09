export type Pillar = 'survival' | 'optional' | 'culture' | 'extra';
export type Payment = 'cash' | 'card' | 'other';
export type IncomeKind = 'income' | 'cash';
export type CashKind = 'withdrawal' | 'received' | 'adjustment';

export type FixedExpense = {
  id: string;
  name: string;
  amountCents: number;
};

export type MonthPlan = {
  monthId: string;
  incomeCents: number;
  incomeKind: IncomeKind;
  fixed: FixedExpense[];
  savingsGoalCents: number;
  /** Set when the month is closed. Past months keep this instead of today's caps. */
  plannedVariableCents?: number;
  closedAt?: string;
  sample?: boolean;
  updatedAt: string;
};

export type SpendingCategory = {
  id: string;
  name: string;
  /** Null means the category has no monthly cap. */
  capCents: number | null;
  position: number;
};

export type Entry = {
  id: string;
  date: string;
  amountCents: number;
  pillar: Pillar;
  payment: Payment;
  /** Null is Uncategorized. The id stays put when the category is renamed. */
  categoryId: string | null;
  note: string;
  sample?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CashEvent = {
  id: string;
  date: string;
  kind: CashKind;
  amountCents: number;
  note: string;
  sample?: boolean;
  createdAt: string;
};

export type WeeklyNote = {
  id: string;
  monthId: string;
  weekIndex: number;
  text: string;
  sample?: boolean;
  updatedAt: string;
};

export type Reflection = {
  monthId: string;
  haveCents: number;
  planLeftCents: number | null;
  saveGoalCents: number | null;
  spendingCents: number;
  keptCents: number | null;
  coveredCents: number | null;
  /** Snapshots taken when the month is closed. Missing on older reflections. */
  plannedVariableCents?: number;
  actualVariableCents?: number;
  projectedVariableCents?: number;
  projectedSavingsCents?: number;
  haveNote: string;
  saveNote: string;
  spendingNote: string;
  improveNote: string;
  savedAt: string;
};

export type Snapshot = {
  version: 2;
  updatedAt: string;
  /** True after the default categories have been written once, even if the list is later emptied. */
  categoriesSeeded: boolean;
  categories: SpendingCategory[];
  months: MonthPlan[];
  entries: Entry[];
  cash: CashEvent[];
  weeklyNotes: WeeklyNote[];
  reflections: Reflection[];
};
