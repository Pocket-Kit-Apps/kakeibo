import type { Payment, Pillar } from './types.ts';

export const PILLARS = ['survival', 'optional', 'culture', 'extra'] as const satisfies readonly Pillar[];

export const PILLAR_META: Record<Pillar, { name: string; hint: string; jp: string }> = {
  survival: { name: 'Survival', hint: 'Needs', jp: '生存' },
  optional: { name: 'Optional', hint: 'Wants', jp: '随意' },
  culture: { name: 'Culture', hint: 'Study', jp: '文化' },
  extra: { name: 'Extra', hint: 'Unexpected', jp: '臨時' },
};

export const PAYMENTS = ['cash', 'card', 'other'] as const satisfies readonly Payment[];

export const PAYMENT_LABEL: Record<Payment, string> = {
  cash: 'Cash',
  card: 'Card',
  other: 'Other',
};
