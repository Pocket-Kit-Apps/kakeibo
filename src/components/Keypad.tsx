import { Delete } from 'lucide-react';
import { cn } from '../lib/cn.ts';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'] as const;

export function Keypad({ onKey, className }: { onKey: (key: string) => void; className?: string }) {
  return (
    <div className={cn('grid grid-cols-3 gap-2', className)} data-testid="keypad">
      {KEYS.map((key) => {
        const id = key === '.' ? 'dot' : key === '⌫' ? 'back' : key;
        return (
          <button
            key={key}
            type="button"
            data-testid={`key-${id}`}
            className="min-h-12 rounded-2xl border border-rule bg-paper-raised font-serif text-2xl text-ink active:bg-wash"
            aria-label={key === '⌫' ? 'Backspace' : key === '.' ? 'Decimal point' : key}
            onClick={() => onKey(key === '⌫' ? 'back' : key)}
          >
            {key === '⌫' ? <Delete className="mx-auto size-6" aria-hidden="true" /> : key}
          </button>
        );
      })}
    </div>
  );
}
