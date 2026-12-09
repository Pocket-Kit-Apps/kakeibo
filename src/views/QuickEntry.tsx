import { useEffect, useState } from 'react';
import { AmountDisplay } from '../components/AmountDisplay.tsx';
import { CategoryPicker } from '../components/CategoryPicker.tsx';
import { Keypad } from '../components/Keypad.tsx';
import { useJournal } from '../context/ledger.tsx';
import { categoryName, readLastCategory, writeLastCategory } from '../lib/categories.ts';
import { isIsoDate, todayISO } from '../lib/dates.ts';
import { amountTextToCents, appendAmountKey, formatUSD } from '../lib/money.ts';
import { frequentNotes } from '../lib/notes.ts';
import { PAYMENTS, PAYMENT_LABEL, PILLARS, PILLAR_META } from '../lib/pillars.ts';
import { cn } from '../lib/cn.ts';
import type { Payment, Pillar } from '../lib/types.ts';
import { Input } from '../components/ui/input.tsx';

export function QuickEntry() {
  const journal = useJournal();
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(todayISO);
  const [payment, setPayment] = useState<Payment>('cash');
  const [categoryId, setCategoryId] = useState<string | null>(() =>
    readLastCategory(new Set(journal.snapshot.categories.map((category) => category.id))),
  );
  const [hint, setHint] = useState('');
  const [toast, setToast] = useState<{ id: string; label: string } | null>(null);
  const cents = amountTextToCents(amount) ?? 0;
  const recent = frequentNotes(journal.snapshot.entries);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 8000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function keep(pillar: Pillar) {
    if (cents <= 0) {
      setHint('Enter an amount first.');
      return;
    }
    if (!isIsoDate(date)) {
      setHint('Check the date.');
      return;
    }
    setHint('');
    try {
      const chosen =
        categoryId !== null && journal.snapshot.categories.some((category) => category.id === categoryId)
          ? categoryId
          : null;
      const entry = await journal.addEntry({
        date,
        amountCents: cents,
        pillar,
        payment,
        categoryId: chosen,
        note: note.trim(),
      });
      writeLastCategory(chosen);
      const filed = categoryName(journal.snapshot.categories, chosen);
      setToast({ id: entry.id, label: `${formatUSD(cents)} · ${PILLAR_META[pillar].name} · ${filed}` });
      setAmount('');
      setNote('');
      setPayment('cash');
      setDate(todayISO());
      navigator.vibrate?.(10);
    } catch (err) {
      setHint(err instanceof Error ? err.message : 'Could not save.');
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto px-4 pt-1 pb-3 pl-7">
      <AmountDisplay text={amount} onClear={() => setAmount('')} />
      <p data-testid="entry-status" role="status" className="min-h-6 text-sm text-ink-soft">
        {toast ? (
          <>
            Noted {toast.label}.{' '}
            <button
              type="button"
              data-testid="undo-entry"
              className="min-h-11 px-1 font-medium text-ink underline"
              onClick={() => {
                void journal.deleteEntry(toast.id);
                setToast(null);
              }}
            >
              Undo
            </button>
          </>
        ) : (
          hint || (cents > 0 ? 'Tap a pillar to keep it.' : 'Amount first, then a pillar.')
        )}
      </p>
      <div className="flex items-center gap-2">
        <label htmlFor="entry-date" className="text-sm text-ink-soft">
          Date
        </label>
        <Input
          id="entry-date"
          data-testid="date-input"
          type="date"
          value={date}
          className="min-w-0"
          onChange={(event) => setDate(event.target.value)}
        />
      </div>
      <div role="group" aria-label="Payment" className="grid grid-cols-3 gap-1 rounded-full bg-wash p-1">
        {PAYMENTS.map((item) => (
          <button
            key={item}
            type="button"
            data-testid={`payment-${item}`}
            aria-pressed={payment === item}
            className={cn('min-h-11 rounded-full text-sm', payment === item ? 'bg-ink text-paper' : 'text-ink')}
            onClick={() => setPayment(item)}
          >
            {PAYMENT_LABEL[item]}
          </button>
        ))}
      </div>
      <Input
        data-testid="note-input"
        aria-label="Note or place"
        placeholder="Note or place"
        maxLength={300}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      <CategoryPicker categories={journal.snapshot.categories} value={categoryId} onChange={setCategoryId} />
      {recent.length > 0 ? (
        <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Recent notes">
          {recent.map((item) => (
            <button
              key={item}
              type="button"
              className={cn(
                'max-w-48 min-h-11 shrink-0 truncate rounded-full border px-3 text-sm',
                note === item ? 'border-ink bg-ink text-paper' : 'border-rule bg-paper-raised',
              )}
              onClick={() => setNote(note === item ? '' : item)}
            >
              {item}
            </button>
          ))}
        </div>
      ) : null}
      <div className="min-h-48 flex-1">
        <Keypad className="h-full" onKey={(key) => setAmount((current) => appendAmountKey(current, key))} />
      </div>
      <div className="grid grid-cols-4 gap-2">
        {PILLARS.map((pillar) => (
          <button
            key={pillar}
            type="button"
            data-testid={`pillar-${pillar}`}
            className="min-h-16 rounded-2xl border border-rule bg-paper-raised px-1 py-2"
            style={{ borderTopColor: `var(--${pillar})`, borderTopWidth: 3 }}
            onClick={() => void keep(pillar)}
          >
            <span className="block font-serif text-sm leading-tight">{PILLAR_META[pillar].name}</span>
            <span className="mt-0.5 block text-[11px] leading-tight text-ink-soft">{PILLAR_META[pillar].hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
