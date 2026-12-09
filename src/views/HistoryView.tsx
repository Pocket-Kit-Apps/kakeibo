import { useMemo, useState } from 'react';
import { EntryDialog } from '../components/EntryDialog.tsx';
import { Input, Select } from '../components/ui/input.tsx';
import { useJournal } from '../context/ledger.tsx';
import { formatEntryDate, formatMonth } from '../lib/dates.ts';
import { formatUSD } from '../lib/money.ts';
import { PAYMENTS, PAYMENT_LABEL, PILLARS, PILLAR_META } from '../lib/pillars.ts';
import { categoryName } from '../lib/categories.ts';
import { entryMatches, monthsInUse, sortByRecent } from '../lib/select.ts';
import { cn } from '../lib/cn.ts';
import type { Entry, Payment, Pillar } from '../lib/types.ts';

export function HistoryView() {
  const journal = useJournal();
  const [query, setQuery] = useState('');
  const [monthId, setMonthId] = useState('all');
  const [pillar, setPillar] = useState<Pillar | 'all'>('all');
  const [payment, setPayment] = useState<Payment | 'all'>('all');
  const [editing, setEditing] = useState<Entry | null>(null);
  const months = useMemo(() => monthsInUse(journal.snapshot), [journal.snapshot]);
  const results = sortByRecent(journal.snapshot.entries).filter((entry) => {
    if (monthId !== 'all' && entry.date.slice(0, 7) !== monthId) return false;
    return entryMatches(entry, query, pillar, payment, journal.snapshot.categories);
  });

  return (
    <div className="flex flex-col gap-4 px-4 pt-1 pb-8 pl-7">
      <Input
        data-testid="search-input"
        aria-label="Search entries"
        placeholder="Search a note, place, or amount"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <Select aria-label="Month" value={monthId} onChange={(event) => setMonthId(event.target.value)}>
        <option value="all">All months</option>
        {months.map((id) => (
          <option key={id} value={id}>
            {formatMonth(id)}
          </option>
        ))}
      </Select>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Pillar">
        <FilterChip active={pillar === 'all'} onClick={() => setPillar('all')}>
          All pillars
        </FilterChip>
        {PILLARS.map((item) => (
          <FilterChip key={item} active={pillar === item} onClick={() => setPillar(item)}>
            {PILLAR_META[item].name}
          </FilterChip>
        ))}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Payment">
        <FilterChip active={payment === 'all'} onClick={() => setPayment('all')}>
          All payments
        </FilterChip>
        {PAYMENTS.map((item) => (
          <FilterChip key={item} active={payment === item} onClick={() => setPayment(item)}>
            {PAYMENT_LABEL[item]}
          </FilterChip>
        ))}
      </div>
      <p className="text-sm text-ink-soft">
        {results.length === 0 ? 'Nothing matches.' : `${results.length} ${results.length === 1 ? 'line' : 'lines'}`}
      </p>
      {journal.snapshot.entries.length === 0 ? (
        <p className="text-sm leading-6 text-ink-soft">Nothing written yet.</p>
      ) : (
        <ul>
          {results.map((entry) => (
            <li key={entry.id} className="border-b border-rule">
              <button type="button" className="flex min-h-16 w-full items-center gap-3 py-2 text-left" onClick={() => setEditing(entry)}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{entry.note || PILLAR_META[entry.pillar].name}</span>
                  <span className="text-xs text-ink-soft">
                    {formatEntryDate(entry.date)} · {categoryName(journal.snapshot.categories, entry.categoryId)} · {PILLAR_META[entry.pillar].name} · {PAYMENT_LABEL[entry.payment]}
                    {entry.sample ? ' · Sample' : ''}
                  </span>
                </span>
                <span className="font-serif tabular-nums">{formatUSD(entry.amountCents)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <EntryDialog entry={editing} onClose={() => setEditing(null)} onSave={journal.updateEntry} onDelete={journal.deleteEntry} />
    </div>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn('min-h-11 rounded-full border px-3 text-sm', active ? 'border-ink bg-ink text-paper' : 'border-rule bg-paper-raised')}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
