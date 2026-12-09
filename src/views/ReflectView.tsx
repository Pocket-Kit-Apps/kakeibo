import { useEffect, useState } from 'react';
import { MonthSwitcher } from '../components/MonthSwitcher.tsx';
import { Button } from '../components/ui/button.tsx';
import { Textarea } from '../components/ui/input.tsx';
import { useJournal } from '../context/ledger.tsx';
import { monthMath, savingsCoveredCents, spentByPillar, sumCents, sumFixed } from '../lib/budget.ts';
import { cashPosition } from '../lib/cash.ts';
import { currentMonthId, formatMonth, formatSavedOn } from '../lib/dates.ts';
import { plannedVariableForMonth, projectedSavingsCents, projectedVariableCents } from '../lib/plan-caps.ts';
import { formatUSD } from '../lib/money.ts';
import { PILLARS, PILLAR_META } from '../lib/pillars.ts';
import { inMonth } from '../lib/select.ts';

export function ReflectView() {
  const journal = useJournal();
  const [monthId, setMonthId] = useState(currentMonthId);
  const saved = journal.snapshot.reflections.find((item) => item.monthId === monthId);
  const [haveNote, setHaveNote] = useState(saved?.haveNote ?? '');
  const [saveNote, setSaveNote] = useState(saved?.saveNote ?? '');
  const [spendingNote, setSpendingNote] = useState(saved?.spendingNote ?? '');
  const [improveNote, setImproveNote] = useState(saved?.improveNote ?? '');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const current = journal.snapshot.reflections.find((item) => item.monthId === monthId);
    setHaveNote(current?.haveNote ?? '');
    setSaveNote(current?.saveNote ?? '');
    setSpendingNote(current?.spendingNote ?? '');
    setImproveNote(current?.improveNote ?? '');
    setStatus(current ? `Kept on ${formatSavedOn(current.savedAt)}` : '');
    setError('');
  }, [journal.snapshot.reflections, monthId]);

  const plan = journal.snapshot.months.find((item) => item.monthId === monthId);
  const entries = inMonth(journal.snapshot.entries, monthId);
  const spent = sumCents(entries);
  const totals = spentByPillar(entries);
  const onHand = cashPosition(journal.snapshot.cash, journal.snapshot.entries).onHandCents;
  const math = plan ? monthMath(plan.incomeCents, sumFixed(plan.fixed), plan.savingsGoalCents, spent) : null;
  const plannedVariable = plannedVariableForMonth({
    monthId,
    categories: journal.snapshot.categories,
    snapshotCents: plan?.plannedVariableCents ?? saved?.plannedVariableCents,
  });
  const projectedVariable = projectedVariableCents(journal.snapshot.categories, entries);
  const projectedSavings = math ? projectedSavingsCents(math.incomeCents, math.fixedCents, projectedVariable) : null;
  const covered = math ? savingsCoveredCents(math.keptCents, math.savingsGoalCents) : null;
  const drifted =
    saved !== undefined &&
    (saved.haveCents !== onHand ||
      saved.spendingCents !== spent ||
      saved.planLeftCents !== (math?.remainingCents ?? null) ||
      saved.keptCents !== (math?.keptCents ?? null));

  async function save() {
    setError('');
    try {
      await journal.saveReflection({
        monthId,
        haveCents: onHand,
        planLeftCents: math ? math.remainingCents : null,
        saveGoalCents: math ? math.savingsGoalCents : null,
        spendingCents: spent,
        keptCents: math ? math.keptCents : null,
        coveredCents: covered,
        plannedVariableCents: plannedVariable,
        actualVariableCents: spent,
        projectedVariableCents: projectedVariable,
        ...(projectedSavings !== null ? { projectedSavingsCents: projectedSavings } : {}),
        haveNote: haveNote.trim(),
        saveNote: saveNote.trim(),
        spendingNote: spendingNote.trim(),
        improveNote: improveNote.trim(),
        savedAt: new Date().toISOString(),
      });
      setStatus('Kept just now');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    }
  }

  return (
    <div className="flex flex-col gap-5 px-4 pt-1 pb-8 pl-7">
      <MonthSwitcher monthId={monthId} onChange={setMonthId} />
      <p className="text-sm leading-6 text-ink-soft">
        The four questions, with {formatMonth(monthId)} filled in. The words are yours.
      </p>
      {math ? (
        <section data-testid="reflect-plan-compare" className="rounded-2xl border border-rule bg-paper-raised px-4 py-3 text-sm leading-6">
          <p>
            Planned to save {formatUSD(math.savingsGoalCents)}. Actually kept {formatUSD(math.keptCents)}.
          </p>
          <p data-testid="reflect-savings-compare">
            {math.keptCents >= math.savingsGoalCents
              ? `Ahead of the goal by ${formatUSD(math.keptCents - math.savingsGoalCents)}.`
              : `Short of the goal by ${formatUSD(math.savingsGoalCents - math.keptCents)}.`}
          </p>
          <p data-testid="reflect-variable">
            Planned variable {formatUSD(plannedVariable)}. Actual variable {formatUSD(spent)}.
          </p>
        </section>
      ) : null}
      {drifted && saved ? (
        <p className="text-sm leading-6 text-ink-soft">
          Kept on {formatSavedOn(saved.savedAt)} with {formatUSD(saved.haveCents)} on hand and {formatUSD(saved.spendingCents)} spent.
          The figures below are from the journal now. Saving stores today's numbers.
        </p>
      ) : null}

      <Question
        n="1"
        testId="reflect-have"
        prompt="How much money do you have?"
        figure={formatUSD(onHand)}
        detail={math ? `If spending stopped, this month would keep ${formatUSD(math.keptCents)}.` : 'Cash on hand, from the wallet.'}
        note={haveNote}
        noteId="reflect-have-note"
        onNote={setHaveNote}
        placeholder="What this balance means."
      />
      <Question
        n="2"
        testId="reflect-save"
        prompt="How much would you like to save?"
        figure={math ? formatUSD(math.savingsGoalCents) : 'No goal yet'}
        detail={
          math && covered !== null
            ? `${formatUSD(covered)} of the goal is covered.`
            : 'Set a savings goal in the month plan.'
        }
        note={saveNote}
        noteId="reflect-save-note"
        onNote={setSaveNote}
        placeholder="Is the goal still the right one?"
      />
      <Question
        n="3"
        testId="reflect-spend"
        prompt="How much are you spending?"
        figure={formatUSD(spent)}
        detail={PILLARS.map((pillar) => `${PILLAR_META[pillar].name} ${formatUSD(totals[pillar])}`).join(' · ')}
        note={spendingNote}
        noteId="reflect-spend-note"
        onNote={setSpendingNote}
        placeholder="Where it went, in a sentence."
      />
      <Question
        n="4"
        testId="reflect-improve"
        prompt="How can you improve?"
        figure=""
        detail="One change is enough."
        note={improveNote}
        noteId="reflect-improve-note"
        onNote={setImproveNote}
        placeholder="One change for next month."
      />
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex items-center gap-3">
        <Button data-testid="save-reflection" onClick={() => void save()}>
          Keep this reflection
        </Button>
        <p role="status" className="text-sm text-ink-soft">
          {status}
        </p>
      </div>
    </div>
  );
}

function Question({
  n,
  testId,
  prompt,
  figure,
  detail,
  note,
  noteId,
  onNote,
  placeholder,
}: {
  n: string;
  testId: string;
  prompt: string;
  figure: string;
  detail: string;
  note: string;
  noteId: string;
  onNote: (value: string) => void;
  placeholder: string;
}) {
  return (
    <section data-testid={testId} className="border-t border-rule pt-4">
      <p className="font-serif text-lg italic leading-snug">
        <span className="mr-2 text-ink-soft not-italic">{n}</span>
        {prompt}
      </p>
      {figure ? <p className="mt-2 font-serif text-3xl leading-none">{figure}</p> : null}
      <p className="mt-2 text-sm leading-6 text-ink-soft">{detail}</p>
      <Textarea
        className="mt-3"
        data-testid={noteId}
        aria-label={prompt}
        value={note}
        maxLength={2000}
        placeholder={placeholder}
        onChange={(event) => onNote(event.target.value)}
      />
    </section>
  );
}
