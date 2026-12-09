import { useState } from 'react';
import { useJournal } from '../context/ledger.tsx';
import { isIsoDate } from '../lib/dates.ts';
import { amountTextToCents, centsToInput, sanitizeMoneyTyping } from '../lib/money.ts';
import { PAYMENTS, PAYMENT_LABEL, PILLARS, PILLAR_META } from '../lib/pillars.ts';
import type { Entry, Payment, Pillar } from '../lib/types.ts';
import { CategoryPicker } from './CategoryPicker.tsx';
import { Button } from './ui/button.tsx';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog.tsx';
import { Input } from './ui/input.tsx';
import { Label } from './ui/label.tsx';

export function EntryDialog({
  entry,
  onClose,
  onSave,
  onDelete,
}: {
  entry: Entry | null;
  onClose: () => void;
  onSave: (entry: Omit<Entry, 'sample'>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  return (
    <Dialog open={entry !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent>
        {entry ? (
          <EntryForm key={`${entry.id}-${entry.updatedAt}`} entry={entry} onClose={onClose} onSave={onSave} onDelete={onDelete} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function EntryForm({
  entry,
  onClose,
  onSave,
  onDelete,
}: {
  entry: Entry;
  onClose: () => void;
  onSave: (entry: Omit<Entry, 'sample'>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [amount, setAmount] = useState(centsToInput(entry.amountCents));
  const [date, setDate] = useState(entry.date);
  const [pillar, setPillar] = useState<Pillar>(entry.pillar);
  const [payment, setPayment] = useState<Payment>(entry.payment);
  const [note, setNote] = useState(entry.note);
  const [categoryId, setCategoryId] = useState<string | null>(entry.categoryId);
  const journal = useJournal();
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save() {
    const cents = amountTextToCents(amount);
    if (cents === null || cents <= 0) {
      setError('Enter an amount.');
      return;
    }
    if (!isIsoDate(date)) {
      setError('Check the date.');
      return;
    }
    setBusy(true);
    try {
      await onSave({
        id: entry.id,
        createdAt: entry.createdAt,
        updatedAt: entry.updatedAt,
        amountCents: cents,
        date,
        pillar,
        payment,
        categoryId:
          categoryId !== null && journal.snapshot.categories.some((category) => category.id === categoryId)
            ? categoryId
            : null,
        note: note.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await onDelete(entry.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete.');
      setBusy(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Edit this line</DialogTitle>
        <DialogDescription>Change the amount, the pillar, or the note. Cash is what the wallet counts.</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="edit-amount">Amount</Label>
          <Input
            id="edit-amount"
            data-testid="edit-amount"
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            onChange={(event) => setAmount(sanitizeMoneyTyping(event.target.value))}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="edit-date">Date</Label>
          <Input id="edit-date" data-testid="edit-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Pillar">
          {PILLARS.map((item) => (
            <button
              key={item}
              type="button"
              className={`min-h-12 rounded-xl border px-2 text-sm ${pillar === item ? 'border-ink bg-ink text-paper' : 'border-rule bg-paper-raised'}`}
              onClick={() => setPillar(item)}
            >
              {PILLAR_META[item].name}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Payment">
          {PAYMENTS.map((item) => (
            <button
              key={item}
              type="button"
              className={`min-h-11 rounded-full border text-sm ${payment === item ? 'border-ink bg-ink text-paper' : 'border-rule'}`}
              onClick={() => setPayment(item)}
            >
              {PAYMENT_LABEL[item]}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="edit-note">Note or place</Label>
          <Input id="edit-note" data-testid="edit-note" value={note} maxLength={300} onChange={(event) => setNote(event.target.value)} />
        </div>
        <CategoryPicker categories={journal.snapshot.categories} value={categoryId} onChange={setCategoryId} />
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
      </div>
      <DialogFooter>
        {confirming ? (
          <Button variant="danger" data-testid="confirm-delete" disabled={busy} onClick={() => void remove()}>
            Delete this line
          </Button>
        ) : (
          <Button variant="danger" data-testid="delete-entry" disabled={busy} onClick={() => setConfirming(true)}>
            Delete
          </Button>
        )}
        <Button data-testid="save-edit" disabled={busy} onClick={() => void save()}>
          Save
        </Button>
      </DialogFooter>
    </>
  );
}
