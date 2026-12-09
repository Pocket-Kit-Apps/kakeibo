import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn.ts';

function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'min-h-12 w-full rounded-xl border border-rule bg-paper-raised px-3 text-base text-ink',
        className,
      )}
      {...props}
    />
  );
}

function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(
        'min-h-24 w-full resize-y rounded-xl border border-rule bg-paper-raised px-3 py-3 text-base leading-6 text-ink',
        className,
      )}
      {...props}
    />
  );
}

function Select({ className, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn('min-h-12 w-full rounded-xl border border-rule bg-paper-raised px-3 text-base', className)}
      {...props}
    />
  );
}

export { Input, Select, Textarea };
