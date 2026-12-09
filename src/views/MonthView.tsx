import { useState } from 'react';
import { Donut } from '../components/Donut.tsx';
import { MonthSwitcher } from '../components/MonthSwitcher.tsx';
import { Slip, SlipRow } from '../components/SlipRow.tsx';
import { Button } from '../components/ui/button.tsx';
import { useJournal } from '../context/ledger.tsx';
import { monthMath, savingsCoveredCents, spentByPillar, sumCents, sumFixed } from '../lib/budget.ts';
import { capBarPercent, categorySpendLines, type CategorySpendLine } from '../lib/categories.ts';
import { currentMonthId, formatMonth } from '../lib/dates.ts';
import {
  PROJECTION_EXPLANATION,
  outlookMessage,
  plannedVariableForMonth,
  projectedSavingsCents,
  projectedVariableCents,
  savingsOutlook,
} from '../lib/plan-caps.ts';
import { formatLedgerMinus, formatUSD } from '../lib/money.ts';
import { PILLARS, PILLAR_META } from '../lib/pillars.ts';
import { inMonth } from '../lib/select.ts';
import type { View } from '../hooks/useView.ts';

export function MonthView({ go }: { go: (view: View) => void }) {
  const journal = useJournal();
  const [monthId, setMonthId] = useState(currentMonthId);
  const plan = journal.snapshot.months.find((item) => item.monthId === monthId);
  const entries = inMonth(journal.snapshot.entries, monthId);
  const spent = sumCents(entries);
  const totals = spentByPillar(entries);
  const math = plan ? monthMath(plan.incomeCents, sumFixed(plan.fixed), plan.savingsGoalCents, spent) : null;
  const covered = math ? savingsCoveredCents(math.keptCents, math.savingsGoalCents) : 0;
  const slices = PILLARS.map((pillar) => ({ id: pillar, value: totals[pillar], color: `var(--${pillar})` }));
  const categoryLines = categorySpendLines(journal.snapshot.categories, entries);
  const closedReflection = journal.snapshot.reflections.find((item) => item.monthId === monthId);
  const plannedVariable = plannedVariableForMonth({
    monthId,
    categories: journal.snapshot.categories,
    snapshotCents: plan?.plannedVariableCents ?? closedReflection?.plannedVariableCents,
  });
  let projectedVariable = projectedVariableCents(journal.snapshot.categories, entries);
  let projectedSavings = math ? projectedSavingsCents(math.incomeCents, math.fixedCents, projectedVariable) : null;
  if (
    math &&
    monthId < currentMonthId() &&
    closedReflection?.projectedVariableCents !== undefined &&
    closedReflection.projectedSavingsCents !== undefined
  ) {
    projectedVariable = closedReflection.projectedVariableCents;
    projectedSavings = closedReflection.projectedSavingsCents;
  }
  const outlook = projectedSavings !== null && math ? savingsOutlook(projectedSavings, math.savingsGoalCents) : null;

  return (
    <div className="flex flex-col gap-4 px-4 pt-1 pb-8 pl-7">
      <MonthSwitcher monthId={monthId} onChange={setMonthId} />
      <div>
        <p className="text-sm text-ink-soft">{math ? 'Still in the plan' : 'Spent this month'}</p>
        <p data-testid="month-remaining" className={`font-serif text-5xl leading-none tracking-tight ${math && math.remainingCents < 0 ? 'text-danger' : ''}`}>
          {formatUSD(math ? math.remainingCents : spent)}
        </p>
      </div>
      {math && outlook && projectedSavings !== null ? (
        <section data-testid="tracking-section" className="flex flex-col gap-2">
          <h3 className="font-serif text-lg">Tracking</h3>
          <Slip>
            <SlipRow label="Actual variable" value={formatUSD(spent)} testId="actual-variable" />
            <SlipRow label="Planned variable" value={formatUSD(plannedVariable)} testId="tracking-planned" />
            <SlipRow label="Projected savings" value={formatUSD(projectedSavings)} testId="projected-savings" />
            <SlipRow label="Savings goal" value={formatUSD(math.savingsGoalCents)} />
          </Slip>
          <p data-testid="savings-outlook" className="text-sm">
            {outlookMessage(outlook)}
          </p>
          <p className="text-sm leading-6 text-ink-soft">{PROJECTION_EXPLANATION}</p>
        </section>
      ) : null}
      <div data-testid="month-chart" className="flex items-center gap-4">
        <Donut
          slices={slices}
          label={
            spent === 0
              ? 'No purchases this month'
              : PILLARS.map((pillar) => `${PILLAR_META[pillar].name} ${formatUSD(totals[pillar])}`).join(', ')
          }
        />
        <ul className="min-w-0 flex-1">
          {PILLARS.map((pillar) => {
            const width = spent === 0 ? 0 : Math.round((totals[pillar] / spent) * 100);
            return (
              <li key={pillar} className="mb-2">
                <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                  <span>{PILLAR_META[pillar].name}</span>
                  <span className="font-serif tabular-nums">{formatUSD(totals[pillar])}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-wash">
                  <div className="h-full rounded-full" style={{ width: `${width}%`, background: `var(--${pillar})` }} />
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      {spent === 0 ? <p className="text-sm text-ink-soft">No purchases yet this month.</p> : null}
      <section data-testid="category-lines" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-serif text-lg">Categories</h3>
          <button type="button" data-testid="edit-caps" className="min-h-11 px-1 text-sm underline" onClick={() => go('categories')}>
            Edit caps
          </button>
        </div>
        <ul className="flex flex-col gap-3">
          {categoryLines.map((line) => (
            <li key={line.categoryId ?? 'uncategorized'} data-testid={line.categoryId ? `month-category-${line.categoryId}` : 'month-category-uncategorized'}>
              <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">{line.name}</span>
                <span className="shrink-0 font-serif tabular-nums">
                  {formatUSD(line.spentCents)}
                  {line.capCents !== null ? ` / ${formatUSD(line.capCents)}` : ''}
                </span>
              </div>
              {line.capCents !== null ? (
                <div className="h-2 overflow-hidden rounded-full bg-wash">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${capBarPercent(line.spentCents, line.capCents)}%`,
                      background: line.status === 'over' ? 'var(--danger)' : line.status === 'near' ? 'var(--warn)' : 'var(--ink)',
                    }}
                  />
                </div>
              ) : null}
              <p className={`mt-1 text-xs ${line.status === 'over' ? 'text-danger' : line.status === 'near' ? 'text-warn' : 'text-ink-soft'}`}>
                {capCaption(line)}
              </p>
            </li>
          ))}
        </ul>
      </section>
      {math ? (
        <Slip>
          <SlipRow label={plan?.incomeKind === 'cash' ? 'Cash set aside' : 'Income'} value={formatUSD(math.incomeCents)} />
          <SlipRow label="Fixed expenses" value={formatLedgerMinus(math.fixedCents)} />
          <SlipRow label="Planned variable expenses" value={formatLedgerMinus(plannedVariable)} />
          <SlipRow label="Savings goal" value={formatLedgerMinus(math.savingsGoalCents)} />
          <SlipRow label="To spend" value={formatUSD(math.spendableCents)} strong />
          <SlipRow
            label="Left after plan"
            value={formatUSD(math.spendableCents - plannedVariable)}
            strong
            negative={math.spendableCents - plannedVariable < 0}
          />
          <SlipRow label="Spent" value={formatLedgerMinus(math.spentCents)} />
          <SlipRow label="Still in the plan" value={formatUSD(math.remainingCents)} strong negative={math.remainingCents < 0} />
        </Slip>
      ) : (
        <Slip>
          <p>Write the plan for {formatMonth(monthId)} before the spending gets ahead of it.</p>
          <Button className="mt-3" data-testid="month-open-setup" onClick={() => go('setup')}>
            Set up this month
          </Button>
        </Slip>
      )}
      {math && math.savingsGoalCents > 0 ? (
        <Slip>
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <span>Savings covered</span>
            <span className="font-serif tabular-nums">
              {formatUSD(covered)} of {formatUSD(math.savingsGoalCents)}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-wash">
            <div
              className="h-full rounded-full bg-ink"
              style={{ width: `${Math.min(100, (covered / math.savingsGoalCents) * 100)}%` }}
            />
          </div>
          <p className="mt-3 text-sm leading-6 text-ink-soft">{savingsSentence(math.remainingCents, math.keptCents, math.savingsGoalCents)}</p>
        </Slip>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" data-testid="month-open-setup-edit" onClick={() => go('setup')}>
          {plan ? 'Edit the plan' : 'Write the plan'}
        </Button>
        <Button variant="outline" data-testid="month-open-reflect" onClick={() => go('reflect')}>
          Close the month
        </Button>
      </div>
    </div>
  );
}

function capCaption(line: CategorySpendLine): string {
  if (line.capCents === null || line.remainingCents === null) return 'No cap';
  if (line.remainingCents < 0) return `Over by ${formatUSD(-line.remainingCents)}`;
  return `Left ${formatUSD(line.remainingCents)}`;
}

function savingsSentence(remainingCents: number, keptCents: number, goalCents: number): string {
  if (remainingCents >= 0) {
    return `The ${formatUSD(goalCents)} goal is covered. ${formatUSD(remainingCents)} of the spending plan is still unused.`;
  }
  if (keptCents >= 0) {
    return `Spending has used part of the goal. ${formatUSD(keptCents)} of ${formatUSD(goalCents)} is still covered.`;
  }
  return `Spending is ${formatUSD(Math.abs(keptCents))} past what came in.`;
}
