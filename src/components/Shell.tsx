import { BookOpen, CalendarRange, ChevronLeft, Menu, PenLine, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { useJournal } from '../context/ledger.tsx';
import { currentMonthId, formatMonth, todayISO } from '../lib/dates.ts';
import { weekIndexForISO } from '../lib/budget.ts';
import { cn } from '../lib/cn.ts';
import { useOnline } from '../hooks/useOnline.ts';
import type { View } from '../hooks/useView.ts';
import { Button } from './ui/button.tsx';

const NAV: { view: View; label: string; icon: typeof PenLine }[] = [
  { view: 'entry', label: 'Write', icon: PenLine },
  { view: 'week', label: 'Week', icon: BookOpen },
  { view: 'month', label: 'Month', icon: CalendarRange },
  { view: 'wallet', label: 'Cash', icon: Wallet },
  { view: 'more', label: 'More', icon: Menu },
];

export function Shell({
  view,
  title,
  eyebrow,
  onBack,
  go,
  children,
}: {
  view: View;
  title: string;
  eyebrow: string;
  onBack?: () => void;
  go: (view: View) => void;
  children: ReactNode;
}) {
  const journal = useJournal();
  const online = useOnline();
  const navView = view === 'history' || view === 'reflect' || view === 'setup' || view === 'categories' || view === 'settings' ? 'more' : view;

  return (
    <div data-testid="app-root" className="relative mx-auto flex h-dvh w-full max-w-md flex-col bg-paper text-ink">
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 w-px bg-margin/80" />
      <a href="#journal" className="skip-link">
        Skip to the journal
      </a>
      <header className="relative z-10 flex items-center gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pr-4 pb-2 pl-7">
        {onBack ? (
          <Button variant="ghost" size="icon" aria-label="Back" onClick={onBack}>
            <ChevronLeft className="size-5" aria-hidden="true" />
          </Button>
        ) : null}
        <div className="min-w-0">
          <p className="text-xs tracking-wide text-ink-soft">{eyebrow}</p>
          <h1 className="truncate font-serif text-[1.7rem] leading-none">{title}</h1>
        </div>
      </header>
      {!online ? (
        <p data-testid="offline-flag" className="px-7 pb-1 text-xs text-ink-soft">
          Offline · the journal stays on this device
        </p>
      ) : null}
      {journal.warning ? (
        <p role="status" className="mx-7 mb-2 rounded-xl border border-rule bg-paper-raised px-3 py-2 text-sm">
          {journal.warning}
        </p>
      ) : null}
      {journal.hasSample ? (
        <div data-testid="sample-banner" className="mx-7 mb-2 flex items-center justify-between gap-3 rounded-xl border border-rule bg-paper-raised px-3 py-2 text-sm">
          <p>Sample lines are in this journal. They are marked Sample.</p>
          <Button variant="outline" size="sm" data-testid="dismiss-sample" onClick={() => void journal.clearSample()}>
            Remove
          </Button>
        </div>
      ) : null}
      <main
        id="journal"
        className={cn('relative z-10 min-h-0 flex-1', view === 'entry' ? 'overflow-hidden' : 'overflow-y-auto')}
      >
        {children}
      </main>
      <nav
        className="relative z-10 grid grid-cols-5 border-t border-rule bg-paper px-1 pt-1"
        style={{ paddingBottom: 'max(0.35rem, env(safe-area-inset-bottom))' }}
        aria-label="Sections"
      >
        {NAV.map((item) => {
          const active = navView === item.view;
          const Icon = item.icon;
          return (
            <button
              key={item.view}
              type="button"
              data-testid={`nav-${item.view}`}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px]',
                active ? 'font-medium text-ink' : 'text-ink-soft',
              )}
              onClick={() => go(item.view)}
            >
              <Icon className="size-5" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export function entryEyebrow(now = new Date()): string {
  return `家計簿 · ${formatMonth(currentMonthId(now))} · Week ${weekIndexForISO(todayISO(now)) + 1}`;
}
