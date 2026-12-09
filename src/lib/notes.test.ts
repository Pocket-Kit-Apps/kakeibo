import { describe, expect, it } from 'vitest';
import { frequentNotes } from './notes.ts';
import type { Entry } from './types.ts';

function entry(note: string, createdAt: string): Entry {
  return {
    id: createdAt,
    date: '2026-11-02',
    amountCents: 100,
    pillar: 'optional',
    payment: 'cash',
    categoryId: null,
    note,
    createdAt,
    updatedAt: createdAt,
  };
}

describe('frequentNotes', () => {
  it('ranks repeated notes ahead of newer one-offs and skips blanks', () => {
    const notes = frequentNotes(
      [
        entry('coffee', '2026-11-02T00:00:00.000Z'),
        entry('  ', '2026-11-03T00:00:00.000Z'),
        entry('coffee', '2026-11-04T00:00:00.000Z'),
        entry('book', '2026-11-20T00:00:00.000Z'),
      ],
      2,
    );
    expect(notes).toEqual(['coffee', 'book']);
  });
});
