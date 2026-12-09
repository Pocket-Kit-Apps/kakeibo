import { sortCategories, UNCATEGORIZED_NAME } from '../lib/categories.ts';
import { cn } from '../lib/cn.ts';
import type { SpendingCategory } from '../lib/types.ts';

export function CategoryPicker({
  categories,
  value,
  onChange,
}: {
  categories: readonly SpendingCategory[];
  value: string | null;
  onChange: (categoryId: string | null) => void;
}) {
  const selected = value !== null && categories.some((category) => category.id === value) ? value : null;
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-sm text-ink-soft">Category</p>
      <div role="group" aria-label="Category" data-testid="category-picker" className="flex gap-2 overflow-x-auto pb-1">
        {sortCategories(categories).map((category) => (
          <button
            key={category.id}
            type="button"
            data-testid={`category-${category.id}`}
            aria-pressed={selected === category.id}
            className={cn(
              'min-h-12 max-w-64 shrink-0 truncate rounded-full border px-3 text-sm',
              selected === category.id ? 'border-ink bg-ink text-paper' : 'border-rule bg-paper-raised text-ink',
            )}
            onClick={() => onChange(category.id)}
          >
            {category.name}
          </button>
        ))}
        <button
          type="button"
          data-testid="category-uncategorized"
          aria-pressed={selected === null}
          className={cn(
            'min-h-12 shrink-0 rounded-full border px-3 text-sm',
            selected === null ? 'border-ink bg-ink text-paper' : 'border-rule bg-paper-raised text-ink',
          )}
          onClick={() => onChange(null)}
        >
          {UNCATEGORIZED_NAME}
        </button>
      </div>
    </div>
  );
}
