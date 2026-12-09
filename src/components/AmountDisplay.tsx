import { displayAmount } from '../lib/money.ts';

export function AmountDisplay({
  text,
  onClear,
  testId = 'amount-display',
}: {
  text: string;
  onClear?: () => void;
  testId?: string;
}) {
  return (
    <div className="flex items-end justify-between gap-3">
      <p data-testid={testId} className="font-serif text-5xl leading-none tracking-tight">
        {displayAmount(text)}
      </p>
      {onClear && text ? (
        <button type="button" data-testid="clear-amount" className="min-h-11 px-2 text-sm text-ink-soft" onClick={onClear}>
          Clear
        </button>
      ) : (
        <span className="min-h-11" />
      )}
    </div>
  );
}
