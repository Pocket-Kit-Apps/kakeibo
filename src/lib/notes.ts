import type { Entry } from './types.ts';

export function frequentNotes(entries: readonly Entry[], limit = 8): string[] {
  const scored = new Map<string, { count: number; latest: string }>();
  for (const entry of entries) {
    const note = entry.note.trim();
    if (!note) continue;
    const current = scored.get(note);
    if (!current) {
      scored.set(note, { count: 1, latest: entry.createdAt });
      continue;
    }
    current.count += 1;
    if (entry.createdAt > current.latest) current.latest = entry.createdAt;
  }
  return [...scored.entries()]
    .sort((a, b) => b[1].count - a[1].count || (a[1].latest < b[1].latest ? 1 : -1))
    .slice(0, limit)
    .map(([note]) => note);
}
