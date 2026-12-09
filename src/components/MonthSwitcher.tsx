import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatMonth, shiftMonth } from '../lib/dates.ts';
import { Button } from './ui/button.tsx';

export function MonthSwitcher({ monthId, onChange }: { monthId: string; onChange: (monthId: string) => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Button
        variant="ghost"
        size="icon"
        aria-label="Previous month"
        data-testid="month-prev"
        onClick={() => onChange(shiftMonth(monthId, -1))}
      >
        <ChevronLeft className="size-5" aria-hidden="true" />
      </Button>
      <h2 data-testid="month-label" className="font-serif text-xl">
        {formatMonth(monthId)}
      </h2>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Next month"
        data-testid="month-next"
        onClick={() => onChange(shiftMonth(monthId, 1))}
      >
        <ChevronRight className="size-5" aria-hidden="true" />
      </Button>
    </div>
  );
}
