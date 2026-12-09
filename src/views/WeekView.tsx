import { useState } from 'react';
import { EntryDialog } from '../components/EntryDialog.tsx';
import { MonthSwitcher } from '../components/MonthSwitcher.tsx';
import { Slip, SlipRow } from '../components/SlipRow.tsx';
import { useJournal } from '../context/ledger.tsx';
import { formatWeekRange, monthMath, spentByPillar, sumCents, sumFixed, weekIndexForISO, weeklyReport } from '../lib/budget.ts';
import { categoryName } from '../lib/categories.ts';
import { currentMonthId, formatEntryDate, todayISO, weeklyNoteId } from '../lib/dates.ts';
import { formatUSD } from '../lib/money.ts';
import { PILLARS, PILLAR_META } from '../lib/pillars.ts';
import { inMonth } from '../lib/select.ts';
import { cn } from '../lib/cn.ts';
import type { Entry } from '../lib/types.ts';
import { WeekNote } from './WeekNote.tsx';

export function WeekView() {
  const journal = useJournal();
  const [monthId, setMonthId] = useState(currentMonthId);
  const [week, setWeek] = useState(() => weekIndexForISO(todayISO()));
  const [editing, setEditing] = useState<Entry | null>(null);
  const plan = journal.snapshot.months.find((item) => item.monthId === monthId);
  const monthEntries = inMonth(journal.snapshot.entries, monthId);
  const weekEntries = monthEntries.filter((entry) => weekIndexForISO(entry.date) === week);
  const totals = spentByPillar(weekEntries);
  const spent = sumCents(weekEntries);
  const math = plan ? monthMath(plan.incomeCents, sumFixed(plan.fixed), plan.savingsGoalCents, sumCents(monthEntries)) : null;
  const spentByWeek = [0, 1, 2, 3].map((index) =>
    sumCents(monthEntries.filter((entry) => weekIndexForISO(entry.date) === index)),
  );
  const report = math ? weeklyReport(math.spendableCents, spentByWeek) : null;
  const slice = report?.[week];
  const note = journal.snapshot.weeklyNotes.find((item) => item.id === weeklyNoteId(monthId, week));

  function changeMonth(next: string) {
    setMonthId(next);
    setWeek(next === currentMonthId() ? weekIndexForISO(todayISO()) : 0);
  }

  return (
    <div className="flex flex-col gap-4 px-4 pt-1 pb-8 pl-7">
      <MonthSwitcher monthId={monthId} onChange={changeMonth} />
      <div className="grid grid-cols-4 gap-2" role="tablist" aria-label="Weeks">
        {([0, 1, 2, 3] as const).map((index) => (
          <button
            key={index}
            type="button"
            role="tab"
            aria-selected={week === index}
            data-testid={`week-tab-${index}`}
            className={cn(
              'min-h-14 rounded-2xl border px-1 text-sm',
              week === index ? 'border-ink bg-ink text-paper' : 'border-rule bg-paper-raised',
            )}
            onClick={() => setWeek(index)}
          >
            <span className="block font-serif">Week {index + 1}</span>
            <span className={cn('block text-[10px]', week === index ? 'text-paper/80' : 'text-ink-soft')}>
              {formatWeekRange(monthId, index).replace(/^[A-Za-z]+ /, '')}
            </span>
          </button>
        ))}
      </div>
      <p className="font-serif text-lg">{formatWeekRange(monthId, week)}</p>
      <Slip>
        {PILLARS.map((pillar) => (
          <SlipRow key={pillar} label={`${PILLAR_META[pillar].name} · ${PILLAR_META[pillar].hint}`} value={formatUSD(totals[pillar])} />
        ))}
        <SlipRow label="Spent this week" value={formatUSD(spent)} strong testId="week-spent" />
        {slice ? (
          <>
            <SlipRow label="This week's share" value={formatUSD(slice.allocationCents)} />
            <SlipRow
              label="Still this week"
              value={formatUSD(slice.remainingCents)}
              strong
              negative={slice.remainingCents < 0}
              testId="week-remaining"
            />
          </>
        ) : (
          <p className="pt-2 text-sm text-ink-soft">Set a monthly plan to see what remains.</p>
        )}
      </Slip>
      <WeekNote key={`${monthId}-${week}-${note?.updatedAt ?? 'new'}`} monthId={monthId} week={week} initial={note?.text ?? ''} />
      <section>
        <h3 className="mb-2 font-serif text-lg">Purchases</h3>
        {weekEntries.length === 0 ? (
          <p className="text-sm text-ink-soft">No purchases in this week.</p>
        ) : (
          <ul className="flex flex-col">
            {[...weekEntries]
              .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
              .map((entry) => (
                <li key={entry.id}>
                  <button type="button" className="flex min-h-14 w-full items-center justify-between gap-3 border-b border-rule py-2 text-left" onClick={() => setEditing(entry)}>
                    <span className="min-w-0">
                      <span className="block truncate">{entry.note || PILLAR_META[entry.pillar].name}</span>
                      <span className="text-xs text-ink-soft">
                        {formatEntryDate(entry.date)} · {categoryName(journal.snapshot.categories, entry.categoryId)} · {PILLAR_META[entry.pillar].name}
                        {entry.payment === 'cash' ? '' : ` · ${entry.payment}`}
                        {entry.sample ? ' · Sample' : ''}
                      </span>
                    </span>
                    <span className="font-serif tabular-nums">{formatUSD(entry.amountCents)}</span>
                  </button>
                </li>
              ))}
          </ul>
        )}
      </section>
      <EntryDialog
        entry={editing}
        onClose={() => setEditing(null)}
        onSave={journal.updateEntry}
        onDelete={journal.deleteEntry}
      />
    </div>
  );
}
