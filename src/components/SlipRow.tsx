import type { ReactNode } from 'react';
import { cn } from '../lib/cn.ts';

export function Slip({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('rounded-2xl border border-rule bg-paper-raised px-4 py-3', className)}>{children}</div>;
}

export function SlipRow({
  label,
  value,
  strong = false,
  negative = false,
  testId,
}: {
  label: string;
  value: string;
  strong?: boolean;
  negative?: boolean;
  testId?: string;
}) {
  return (
    <div className={cn('flex items-baseline gap-2 py-1', strong && 'font-medium')}>
      <span>{label}</span>
      <span className="mb-1 flex-1 border-b border-dotted border-rule" />
      <span data-testid={testId} className={cn('font-serif tabular-nums', negative && 'text-danger')}>
        {value}
      </span>
    </div>
  );
}
