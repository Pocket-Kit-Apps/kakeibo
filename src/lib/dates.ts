const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_ID = /^(\d{4})-(\d{2})$/;

export function isIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function isMonthId(value: string): boolean {
  const match = MONTH_ID.exec(value);
  if (!match) return false;
  const month = Number(match[2]);
  return month >= 1 && month <= 12;
}

export function parseMonthId(monthId: string): { year: number; month: number } {
  if (!isMonthId(monthId)) throw new Error('That month is not valid.');
  const [year, month] = monthId.split('-').map(Number);
  return { year: year ?? 0, month: month ?? 0 };
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function todayISO(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function currentMonthId(now = new Date()): string {
  return todayISO(now).slice(0, 7);
}

export function shiftMonth(monthId: string, delta: number): string {
  const { year, month } = parseMonthId(monthId);
  const date = new Date(year, month - 1 + delta, 1);
  const nextYear = date.getFullYear();
  if (nextYear < 2000 || nextYear > 2100) return monthId;
  return `${nextYear}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonth(monthId: string): string {
  const { year, month } = parseMonthId(monthId);
  return new Date(year, month - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatEntryDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year ?? 2000, (month ?? 1) - 1, day ?? 1).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function weeklyNoteId(monthId: string, weekIndex: number): string {
  return `${monthId}-w${weekIndex}`;
}

export function formatSavedOn(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
