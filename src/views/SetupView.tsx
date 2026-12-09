import { useState } from 'react';
import { MonthSwitcher } from '../components/MonthSwitcher.tsx';
import { Slip, SlipRow } from '../components/SlipRow.tsx';
import { Button } from '../components/ui/button.tsx';
import { Input } from '../components/ui/input.tsx';
import { Label } from '../components/ui/label.tsx';
import { useJournal } from '../context/ledger.tsx';
import { monthMath, sumFixed } from '../lib/budget.ts';
import { currentMonthId, formatMonth } from '../lib/dates.ts';
import { leftAfterPlan, planFitMessage, plannedVariableForMonth } from '../lib/plan-caps.ts';
import { amountTextToCents, centsToInput, formatLedgerMinus, formatUSD, sanitizeMoneyTyping } from '../lib/money.ts';
import { priorPlan } from '../lib/select.ts';
import { cn } from '../lib/cn.ts';
import type { IncomeKind, MonthPlan } from '../lib/types.ts';

export function SetupView() {
  const journal = useJournal();
  const [monthId, setMonthId] = useState(currentMonthId);
  const plan = journal.snapshot.months.find((item) => item.monthId === monthId);
  const earlier = priorPlan(journal.snapshot.months, monthId);
  const closed = journal.snapshot.reflections.find((item) => item.monthId === monthId);
  const plannedVariableCents = plannedVariableForMonth({
    monthId,
    categories: journal.snapshot.categories,
    snapshotCents: plan?.plannedVariableCents ?? closed?.plannedVariableCents,
  });

  return (
    <div className="flex flex-col gap-4 px-4 pt-1 pb-8 pl-7">
      <MonthSwitcher monthId={monthId} onChange={setMonthId} />
      <SetupForm
        key={`${monthId}:${plan?.updatedAt ?? 'new'}`}
        monthId={monthId}
        plan={plan}
        earlier={earlier}
        plannedVariableCents={plannedVariableCents}
        closed={monthId < currentMonthId() && (plan?.plannedVariableCents !== undefined || closed?.plannedVariableCents !== undefined)}
        onSave={journal.saveMonth}
      />
    </div>
  );
}

function SetupForm({
  monthId,
  plan,
  earlier,
  plannedVariableCents,
  closed,
  onSave,
}: {
  monthId: string;
  plan: MonthPlan | undefined;
  earlier: MonthPlan | undefined;
  plannedVariableCents: number;
  closed: boolean;
  onSave: (plan: Omit<MonthPlan, 'updatedAt' | 'sample'>) => Promise<void>;
}) {
  const [kind, setKind] = useState<IncomeKind>(plan?.incomeKind ?? 'income');
  const [income, setIncome] = useState(plan ? centsToInput(plan.incomeCents) : '');
  const [savings, setSavings] = useState(plan ? centsToInput(plan.savingsGoalCents) : '');
  const [rows, setRows] = useState(() =>
    (plan?.fixed ?? []).map((item) => ({ id: item.id, name: item.name, amount: centsToInput(item.amountCents) })),
  );
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const incomeCents = amountTextToCents(income);
  const savingsCents = savings.trim() === '' ? 0 : amountTextToCents(savings);
  const fixedPreview = rows.reduce((sum, row) => {
    const cents = amountTextToCents(row.amount);
    return cents && cents > 0 ? sum + cents : sum;
  }, 0);
  const preview = incomeCents !== null && savingsCents !== null ? monthMath(incomeCents, fixedPreview, savingsCents, 0) : null;
  const afterPlan =
    incomeCents !== null && savingsCents !== null
      ? leftAfterPlan(incomeCents, fixedPreview, plannedVariableCents, savingsCents)
      : null;

  function carry() {
    if (!earlier) return;
    setKind(earlier.incomeKind);
    setIncome(centsToInput(earlier.incomeCents));
    setSavings(centsToInput(earlier.savingsGoalCents));
    setRows(
      earlier.fixed.map((item) => ({
        id: crypto.randomUUID(),
        name: item.name.replace(/^Sample · /, ''),
        amount: centsToInput(item.amountCents),
      })),
    );
    setStatus('');
  }

  async function save() {
    if (incomeCents === null) {
      setError('Enter the money available this month. Use 0 if none came in.');
      return;
    }
    if (savingsCents === null) {
      setError('Check the savings goal.');
      return;
    }
    const fixed: MonthPlan['fixed'] = [];
    for (const row of rows) {
      const name = row.name.trim();
      const amount = row.amount.trim();
      if (!name && !amount) continue;
      const cents = amountTextToCents(amount);
      if (!name || cents === null || cents <= 0) {
        setError('Each fixed expense needs a name and an amount.');
        return;
      }
      fixed.push({ id: row.id, name, amountCents: cents });
    }
    setError('');
    try {
      await onSave({
        monthId,
        incomeCents,
        incomeKind: kind,
        fixed,
        savingsGoalCents: savingsCents,
      });
      setStatus('Saved');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    }
  }

  return (
    <>
      <p className="text-sm leading-6 text-ink-soft">
        Set aside fixed costs and what you mean to save. Category caps are the planned variable expenses, and they update when you change a cap.
        {closed ? ' This month is closed, so that planned amount stays as it was.' : ''}
      </p>
      {earlier ? (
        <Button variant="outline" data-testid="carry-plan" onClick={carry}>
          Carry {formatMonth(earlier.monthId)}
          {earlier.sample ? ' (sample)' : ''}
        </Button>
      ) : (
        <p className="text-sm text-ink-soft">No earlier month to carry.</p>
      )}
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="What this number is">
        <button
          type="button"
          data-testid="income-kind-income"
          aria-pressed={kind === 'income'}
          className={cn('min-h-12 rounded-full border text-sm', kind === 'income' ? 'border-ink bg-ink text-paper' : 'border-rule')}
          onClick={() => setKind('income')}
        >
          Income
        </button>
        <button
          type="button"
          data-testid="income-kind-cash"
          aria-pressed={kind === 'cash'}
          className={cn('min-h-12 rounded-full border text-sm', kind === 'cash' ? 'border-ink bg-ink text-paper' : 'border-rule')}
          onClick={() => setKind('cash')}
        >
          Cash on hand
        </button>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="income-input">{kind === 'cash' ? 'Cash withdrawn or already on hand' : 'Income this month'}</Label>
        <Input
          id="income-input"
          data-testid="income-input"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={income}
          onChange={(event) => setIncome(sanitizeMoneyTyping(event.target.value))}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="savings-input">Savings goal</Label>
        <Input
          id="savings-input"
          data-testid="savings-input"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={savings}
          onChange={(event) => setSavings(sanitizeMoneyTyping(event.target.value))}
        />
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-lg">Fixed expenses</h3>
          <Button
            variant="outline"
            size="sm"
            data-testid="add-fixed"
            onClick={() => setRows((current) => [...current, { id: crypto.randomUUID(), name: '', amount: '' }])}
          >
            Add
          </Button>
        </div>
        {rows.length === 0 ? <p className="text-sm text-ink-soft">None yet. Rent, a transit pass, the phone bill.</p> : null}
        {rows.map((row, index) => (
          <div key={row.id} className="grid grid-cols-[1fr_7rem_auto] items-center gap-2">
            <Input
              aria-label={`Fixed expense ${index + 1} name`}
              data-testid={`fixed-name-${index}`}
              value={row.name}
              maxLength={80}
              placeholder="Name"
              onChange={(event) =>
                setRows((current) => current.map((item) => (item.id === row.id ? { ...item, name: event.target.value } : item)))
              }
            />
            <Input
              aria-label={`Fixed expense ${index + 1} amount`}
              data-testid={`fixed-amount-${index}`}
              inputMode="decimal"
              value={row.amount}
              placeholder="0.00"
              onChange={(event) =>
                setRows((current) =>
                  current.map((item) => (item.id === row.id ? { ...item, amount: sanitizeMoneyTyping(event.target.value) } : item)),
                )
              }
            />
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Remove ${row.name || 'expense'}`}
              onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))}
            >
              Remove
            </Button>
          </div>
        ))}
      </div>
      <Slip>
        <div data-testid="plan-summary">
          <SlipRow label={kind === 'cash' ? 'Cash set aside' : 'Income'} value={incomeCents === null ? '—' : formatUSD(incomeCents)} />
          <SlipRow label="Fixed expenses" value={formatLedgerMinus(sumFixed(rows.flatMap((row) => {
            const cents = amountTextToCents(row.amount);
            return cents && cents > 0 ? [{ amountCents: cents }] : [];
          })))} />
          <SlipRow label="Planned variable expenses" value={formatLedgerMinus(plannedVariableCents)} testId="planned-variable" />
          <SlipRow label="Savings goal" value={savingsCents === null ? '—' : formatLedgerMinus(savingsCents)} />
          <SlipRow label="To spend" value={preview ? formatUSD(preview.spendableCents) : '—'} strong testId="spendable-preview" />
          <SlipRow
            label="Left after plan"
            value={afterPlan === null ? '—' : formatUSD(afterPlan)}
            strong
            negative={afterPlan !== null && afterPlan < 0}
            testId="left-after-plan"
          />
        </div>
        <p data-testid="plan-fit" className="pt-2 text-sm">
          {afterPlan === null ? 'Enter income and a savings goal to see if the goal fits.' : planFitMessage(afterPlan)}
        </p>
        <p className="text-sm leading-6 text-ink-soft">
          To spend is income minus fixed costs and the savings goal. {formatUSD(plannedVariableCents)} of that is reserved by category caps.
        </p>
      </Slip>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex items-center gap-3">
        <Button data-testid="save-month" onClick={() => void save()}>
          {plan ? 'Update this month' : 'Save this month'}
        </Button>
        <p role="status" data-testid="save-month-status" className="text-sm text-ink-soft">
          {status}
        </p>
      </div>
    </>
  );
}
