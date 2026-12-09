import { useEffect, useRef, useState } from 'react';
import { Button } from '../components/ui/button.tsx';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog.tsx';
import { useJournal } from '../context/ledger.tsx';
import { useTheme, type ThemeMode } from '../hooks/useTheme.ts';
import { entriesToCsv } from '../lib/csv.ts';
import { todayISO } from '../lib/dates.ts';
import { downloadText } from '../lib/download.ts';
import { parseBackup, serializeBackup } from '../lib/snapshot.ts';
import { cn } from '../lib/cn.ts';
import type { Snapshot } from '../lib/types.ts';

type InstallEvent = Event & { prompt: () => Promise<void> };

const THEMES: { id: ThemeMode; label: string }[] = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

export function SettingsView() {
  const journal = useJournal();
  const { mode, setMode } = useTheme();
  const fileRef = useRef<HTMLInputElement>(null);
  const [incoming, setIncoming] = useState<Snapshot | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  function exportJson() {
    downloadText(`kakeibo-backup-${todayISO()}.json`, serializeBackup(journal.snapshot), 'application/json');
    setMessage('Backup downloaded.');
    setError('');
  }

  function exportCsv() {
    downloadText(
      `kakeibo-entries-${todayISO()}.csv`,
      entriesToCsv(journal.snapshot.entries, journal.snapshot.categories),
      'text/csv',
    );
    setMessage('Entries downloaded.');
    setError('');
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 5_000_000) {
      setError('That file is too large.');
      return;
    }
    try {
      setIncoming(parseBackup(await file.text()));
      setError('');
    } catch (err) {
      setIncoming(null);
      setError(err instanceof Error ? err.message : 'Could not read that file.');
    }
  }

  return (
    <div className="flex flex-col gap-6 px-4 pt-1 pb-10 pl-7">
      <section>
        <h2 className="font-serif text-lg">Display</h2>
        <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="Theme">
          {THEMES.map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={`theme-${item.id}`}
              aria-pressed={mode === item.id}
              className={cn('min-h-12 rounded-full border text-sm', mode === item.id ? 'border-ink bg-ink text-paper' : 'border-rule')}
              onClick={() => setMode(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="font-serif text-lg">Backup</h2>
        <p className="text-sm leading-6 text-ink-soft">JSON keeps the whole journal. CSV is the purchases only, for a spreadsheet.</p>
        <Button variant="outline" data-testid="export-json" onClick={exportJson}>
          Export JSON
        </Button>
        <Button variant="outline" data-testid="export-csv" onClick={exportCsv}>
          Export CSV
        </Button>
        <Button variant="outline" data-testid="import-json" onClick={() => fileRef.current?.click()}>
          Import JSON
        </Button>
        <input
          ref={fileRef}
          className="sr-only"
          type="file"
          accept="application/json,.json"
          aria-label="Backup file"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            void onFile(file);
          }}
        />
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="font-serif text-lg">Sample</h2>
        <p className="text-sm leading-6 text-ink-soft">
          A made-up month, labeled Sample on every line. It does not replace a plan you already saved. Remove it without touching your own entries.
        </p>
        <Button
          variant="outline"
          data-testid="load-sample"
          onClick={() => {
            void journal.loadSample().then(() => {
              setMessage('Sample lines added.');
              setError('');
            });
          }}
        >
          Load sample month
        </Button>
        {journal.hasSample ? (
          <Button variant="outline" data-testid="clear-sample" onClick={() => void journal.clearSample()}>
            Remove sample
          </Button>
        ) : null}
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="font-serif text-lg">On this device</h2>
        <p className="text-sm leading-6 text-ink-soft">
          Amounts are shown in US dollars. Kakeibo keeps a quiet record of cash. The four pillars — survival, optional, culture, and extra — are the classic categories. Numbers stay in this browser. Nothing is sent anywhere.
        </p>
        {installEvent ? (
          <Button
            onClick={() => {
              void installEvent.prompt().then(() => setInstallEvent(null));
            }}
          >
            Install Kakeibo
          </Button>
        ) : (
          <p className="text-sm leading-6 text-ink-soft">
            In your browser menu, choose Install app or Add to Home screen. After that, Kakeibo opens from the home screen with no network.
          </p>
        )}
        <Button variant="danger" data-testid="clear-all" onClick={() => setConfirmClear(true)}>
          Erase this journal
        </Button>
      </section>
      {message ? (
        <p role="status" data-testid="settings-status" className="text-sm">
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" data-testid="backup-error" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <Dialog open={incoming !== null} onOpenChange={(open) => { if (!open) setIncoming(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Replace this journal?</DialogTitle>
            <DialogDescription>
              The backup has {incoming?.entries.length ?? 0} entries and {incoming?.months.length ?? 0} month plans. Everything on this device will be overwritten.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIncoming(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!incoming) return;
                void journal
                  .replaceAll(incoming)
                  .then(() => {
                    setIncoming(null);
                    setMessage('Backup restored.');
                  })
                  .catch((err: unknown) => {
                    setError(err instanceof Error ? err.message : 'Could not restore.');
                    setIncoming(null);
                  });
              }}
            >
              Replace
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={confirmClear} onOpenChange={setConfirmClear}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Erase the journal on this device?</DialogTitle>
            <DialogDescription>This cannot be undone. Export a backup first if you might want it later.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmClear(false)}>
              Keep it
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                void journal.clearAll().then(() => {
                  setConfirmClear(false);
                  setMessage('The journal is empty.');
                });
              }}
            >
              Erase everything
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
