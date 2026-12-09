import { useEffect, useState } from 'react';
import { entryEyebrow, Shell } from './components/Shell.tsx';
import { Button } from './components/ui/button.tsx';
import { LedgerProvider, useLedger } from './context/ledger.tsx';
import { currentMonthId, formatMonth } from './lib/dates.ts';
import { useView, type View } from './hooks/useView.ts';
import { CategoriesView } from './views/CategoriesView.tsx';
import { HistoryView } from './views/HistoryView.tsx';
import { MonthView } from './views/MonthView.tsx';
import { MoreView } from './views/MoreView.tsx';
import { QuickEntry } from './views/QuickEntry.tsx';
import { ReflectView } from './views/ReflectView.tsx';
import { SettingsView } from './views/SettingsView.tsx';
import { SetupView } from './views/SetupView.tsx';
import { WalletView } from './views/WalletView.tsx';
import { WeekView } from './views/WeekView.tsx';

const BACK: Partial<Record<View, View>> = {
  history: 'more',
  reflect: 'month',
  setup: 'month',
  categories: 'more',
  settings: 'more',
};

const TITLES: Record<View, string> = {
  entry: 'Kakeibo',
  week: 'Week',
  month: 'Month',
  wallet: 'Cash',
  more: 'More',
  history: 'History',
  reflect: 'Reflection',
  setup: 'Month plan',
  categories: 'Categories & caps',
  settings: 'Settings',
};

export default function App() {
  return (
    <LedgerProvider>
      <Journal />
    </LedgerProvider>
  );
}

function Journal() {
  const ledger = useLedger();
  const { view, go } = useView();
  const back = BACK[view];

  if (ledger.error) {
    return (
      <div className="grid min-h-dvh place-items-center bg-paper px-6 text-center text-ink">
        <div>
          <h1 className="font-serif text-3xl">The journal did not open</h1>
          <p className="mt-2 text-ink-soft">{ledger.error}</p>
          <Button className="mt-4" onClick={() => window.location.reload()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  if (!ledger.journal) return <Opening />;

  const eyebrow = view === 'entry' ? entryEyebrow() : formatMonth(currentMonthId());

  return (
    <Shell view={view} title={TITLES[view]} eyebrow={eyebrow} onBack={back ? () => go(back) : undefined} go={go}>
      {view === 'entry' ? <QuickEntry /> : null}
      {view === 'week' ? <WeekView /> : null}
      {view === 'month' ? <MonthView go={go} /> : null}
      {view === 'wallet' ? <WalletView /> : null}
      {view === 'more' ? <MoreView go={go} /> : null}
      {view === 'history' ? <HistoryView /> : null}
      {view === 'reflect' ? <ReflectView /> : null}
      {view === 'setup' ? <SetupView /> : null}
      {view === 'categories' ? <CategoriesView /> : null}
      {view === 'settings' ? <SettingsView /> : null}
    </Shell>
  );
}

function Opening() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setShow(true), 200);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div className="grid min-h-dvh place-items-center bg-paper text-ink">
      {show ? <p className="text-ink-soft">Opening the journal…</p> : null}
    </div>
  );
}
