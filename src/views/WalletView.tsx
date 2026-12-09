import { useState } from 'react';
import { AmountDisplay } from '../components/AmountDisplay.tsx';
import { Keypad } from '../components/Keypad.tsx';
import { Slip, SlipRow } from '../components/SlipRow.tsx';
import { Button } from '../components/ui/button.tsx';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog.tsx';
import { Input } from '../components/ui/input.tsx';
import { Label } from '../components/ui/label.tsx';
import { useJournal } from '../context/ledger.tsx';
import { cashPosition, reconcileAdjustment } from '../lib/cash.ts';
import { formatEntryDate, isIsoDate, todayISO } from '../lib/dates.ts';
import { amountTextToCents, appendAmountKey, formatUSD } from '../lib/money.ts';
import { cn } from '../lib/cn.ts';
import type { CashEvent, CashKind } from '../lib/types.ts';

const KIND_LABEL: Record<CashKind, string> = {
  withdrawal: 'Withdrawal',
  received: 'Received',
  adjustment: 'Adjustment',
};

export function WalletView() {
  const journal = useJournal();
  const position = cashPosition(journal.snapshot.cash, journal.snapshot.entries);
  const [mode, setMode] = useState<null | 'withdrawal' | 'received'>(null);
  const [reconcileOpen, setReconcileOpen] = useState(false);
  const [editing, setEditing] = useState<CashEvent | null>(null);

  return (
    <div className="flex flex-col gap-4 px-4 pt-1 pb-8 pl-7">
      <div>
        <p className="text-sm text-ink-soft">Cash on hand</p>
        <p data-testid="cash-on-hand" className={`font-serif text-5xl leading-none tracking-tight ${position.onHandCents < 0 ? 'text-danger' : ''}`}>
          {formatUSD(position.onHandCents)}
        </p>
        <p className="mt-2 text-sm leading-6 text-ink-soft">Withdrawals and cash received, minus cash purchases, plus any count you reconcile.</p>
      </div>
      <Slip>
        <SlipRow label="Withdrawals" value={formatUSD(position.withdrawalsCents)} />
        <SlipRow label="Cash received" value={formatUSD(position.receivedCents)} />
        <SlipRow label="Adjustments" value={formatUSD(position.adjustmentsCents)} negative={position.adjustmentsCents < 0} />
        <SlipRow label="Cash purchases" value={formatUSD(position.cashSpentCents)} />
      </Slip>
      <div className="grid grid-cols-2 gap-2">
        <Button data-testid="add-withdrawal" variant={mode === 'withdrawal' ? 'default' : 'outline'} onClick={() => setMode(mode === 'withdrawal' ? null : 'withdrawal')}>
          Withdrawal
        </Button>
        <Button data-testid="add-received" variant={mode === 'received' ? 'default' : 'outline'} onClick={() => setMode(mode === 'received' ? null : 'received')}>
          Cash received
        </Button>
      </div>
      <Button
        variant="outline"
        data-testid="open-reconcile"
        onClick={() => {
          setMode(null);
          setReconcileOpen(true);
        }}
      >
        Reconcile wallet
      </Button>
      {mode ? (
        <CashForm
          kind={mode}
          onCancel={() => setMode(null)}
          onSave={async (input) => {
            await journal.addCash(input);
            setMode(null);
          }}
        />
      ) : null}
      <section>
        <h2 className="mb-2 font-serif text-lg">Movement</h2>
        {journal.snapshot.cash.length === 0 ? (
          <p className="text-sm text-ink-soft">Nothing in the wallet yet. Log a withdrawal when cash leaves the ATM.</p>
        ) : (
          <ul>
            {[...journal.snapshot.cash]
              .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
              .map((event) => (
                <li key={event.id} className="border-b border-rule">
                  <button type="button" className="flex min-h-14 w-full items-center gap-3 py-2 text-left" onClick={() => setEditing(event)}>
                    <span className="min-w-0 flex-1">
                      <span className="block">{event.note || KIND_LABEL[event.kind]}</span>
                      <span className="text-xs text-ink-soft">
                        {formatEntryDate(event.date)} · {KIND_LABEL[event.kind]}
                        {event.sample ? ' · Sample' : ''}
                      </span>
                    </span>
                    <span className={cn('font-serif tabular-nums', event.kind === 'adjustment' && event.amountCents < 0 && 'text-danger')}>
                      {event.kind === 'adjustment' ? formatUSD(event.amountCents) : formatUSD(event.amountCents)}
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        )}
      </section>
      <ReconcileDialog
        open={reconcileOpen}
        computed={position.onHandCents}
        onClose={() => setReconcileOpen(false)}
        onSave={async (amountCents) => {
          await journal.addCash({
            date: todayISO(),
            kind: 'adjustment',
            amountCents,
            note: 'Wallet count',
          });
          setReconcileOpen(false);
        }}
      />
      <CashEditDialog event={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function CashForm({
  kind,
  onCancel,
  onSave,
}: {
  kind: 'withdrawal' | 'received';
  onCancel: () => void;
  onSave: (input: { date: string; kind: 'withdrawal' | 'received'; amountCents: number; note: string }) => Promise<void>;
}) {
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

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
    try {
      await onSave({ date, kind, amountCents: cents, note: note.trim() });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-rule bg-paper-raised p-3">
      <h3 className="font-serif text-lg">{kind === 'withdrawal' ? 'Cash taken out' : 'Cash received'}</h3>
      <AmountDisplay text={amount} onClear={() => setAmount('')} />
      <Input data-testid="cash-date" type="date" aria-label="Date" value={date} onChange={(event) => setDate(event.target.value)} />
      <Input data-testid="cash-note" aria-label="Note" placeholder="ATM, repaid, a gift" maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} />
      <Keypad onKey={(key) => setAmount((current) => appendAmountKey(current, key))} />
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      <div className="flex gap-2">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button data-testid="save-cash" onClick={() => void save()}>
          Save
        </Button>
      </div>
    </div>
  );
}

function ReconcileDialog({
  open,
  computed,
  onClose,
  onSave,
}: {
  open: boolean;
  computed: number;
  onClose: () => void;
  onSave: (delta: number) => Promise<void>;
}) {
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const counted = amountTextToCents(amount);
  const delta = counted === null ? null : reconcileAdjustment(computed, counted);
  let status = 'Enter the bills and coins you count.';
  if (delta === 0) status = 'That matches the journal.';
  if (delta !== null && delta > 0) status = `The wallet is over the journal by ${formatUSD(delta)}. Saving adds an adjustment.`;
  if (delta !== null && delta < 0) status = `The wallet is short by ${formatUSD(Math.abs(delta))}. Saving subtracts an adjustment.`;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setAmount('');
          setError('');
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reconcile wallet</DialogTitle>
          <DialogDescription>The journal has {formatUSD(computed)} in cash. Count what is actually there.</DialogDescription>
        </DialogHeader>
        <AmountDisplay text={amount} testId="counted-display" onClear={() => setAmount('')} />
        <div className="mt-3">
          <Keypad onKey={(key) => setAmount((current) => appendAmountKey(current, key))} />
        </div>
        <p data-testid="reconcile-status" className="mt-3 text-sm leading-6 text-ink-soft">
          {status}
        </p>
        {error ? <p role="alert" className="mt-2 text-sm text-danger">{error}</p> : null}
        <DialogFooter>
          <Button
            data-testid="save-reconcile"
            disabled={delta === null || delta === 0}
            onClick={() => {
              if (delta === null || delta === 0) return;
              void onSave(delta).catch((err: unknown) => {
                setError(err instanceof Error ? err.message : 'Could not save.');
              });
            }}
          >
            Record adjustment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CashEditDialog({ event, onClose }: { event: CashEvent | null; onClose: () => void }) {
  return (
    <Dialog open={event !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent>
        {event ? <CashEditor key={event.id} event={event} onClose={onClose} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function CashEditor({ event, onClose }: { event: CashEvent; onClose: () => void }) {
  const journal = useJournal();
  const [date, setDate] = useState(event.date);
  const [note, setNote] = useState(event.note);
  const [amount, setAmount] = useState(event.kind === 'adjustment' ? formatUSD(event.amountCents) : (event.amountCents / 100).toFixed(2));
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const signed = event.kind === 'adjustment';

  async function save() {
    const parsed = Number(amount.replace(/[$,\s]/g, ''));
    if (!Number.isFinite(parsed)) {
      setError('Enter an amount.');
      return;
    }
    const cents = Math.round(parsed * 100);
    if (!signed && cents <= 0) {
      setError('Enter an amount.');
      return;
    }
    if (signed && cents === 0) {
      setError('An adjustment of zero is not kept.');
      return;
    }
    if (!isIsoDate(date)) {
      setError('Check the date.');
      return;
    }
    try {
      await journal.updateCash({
        id: event.id,
        createdAt: event.createdAt,
        date,
        kind: event.kind,
        amountCents: cents,
        note: note.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{KIND_LABEL[event.kind]}</DialogTitle>
        <DialogDescription>Change the date, the note, or remove it.</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-3">
        <div>
          <Label htmlFor="cash-edit-amount">Amount</Label>
          <Input id="cash-edit-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="cash-edit-date">Date</Label>
          <Input id="cash-edit-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="cash-edit-note">Note</Label>
          <Input id="cash-edit-note" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
        </div>
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      </div>
      <DialogFooter>
        {confirming ? (
          <Button
            variant="danger"
            onClick={() => {
              void journal.deleteCash(event.id).then(onClose).catch((err: unknown) => {
                setError(err instanceof Error ? err.message : 'Could not delete.');
              });
            }}
          >
            Delete this line
          </Button>
        ) : (
          <Button variant="danger" onClick={() => setConfirming(true)}>
            Delete
          </Button>
        )}
        <Button onClick={() => void save()}>Save</Button>
      </DialogFooter>
    </>
  );
}
