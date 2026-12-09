import { useRef, useState } from 'react';
import { Textarea } from '../components/ui/input.tsx';
import { useJournal } from '../context/ledger.tsx';

export function WeekNote({ monthId, week, initial }: { monthId: string; week: number; initial: string }) {
  const { saveWeeklyNote } = useJournal();
  const [text, setText] = useState(initial);
  const [status, setStatus] = useState('');
  const timer = useRef<number | null>(null);

  function persist(next: string) {
    setStatus('Saving');
    void saveWeeklyNote(monthId, week, next)
      .then(() => setStatus(next.trim() ? 'Saved' : ''))
      .catch(() => setStatus('Not saved'));
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="week-note" className="text-sm text-ink-soft">
        This week's line
      </label>
      <Textarea
        id="week-note"
        data-testid="week-note"
        value={text}
        maxLength={1000}
        placeholder="A line about this week."
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          if (timer.current) window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => persist(next), 400);
        }}
        onBlur={() => {
          if (timer.current) window.clearTimeout(timer.current);
          if (text.trim() !== initial.trim()) persist(text);
        }}
      />
      <p role="status" className="min-h-5 text-xs text-ink-soft">
        {status}
      </p>
    </div>
  );
}
