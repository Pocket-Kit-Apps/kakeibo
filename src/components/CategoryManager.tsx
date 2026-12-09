import { useState } from 'react';
import { sortCategories } from '../lib/categories.ts';
import { useJournal } from '../context/ledger.tsx';
import { amountTextToCents, centsToInput, sanitizeMoneyTyping } from '../lib/money.ts';
import type { SpendingCategory } from '../lib/types.ts';
import { Button } from './ui/button.tsx';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog.tsx';
import { Input, Select } from './ui/input.tsx';
import { Label } from './ui/label.tsx';

export function CategoryManager() {
  const journal = useJournal();
  const categories = sortCategories(journal.snapshot.categories);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [moveTo, setMoveTo] = useState('uncategorized');
  const pending = categories.find((category) => category.id === pendingId) ?? null;
  const pendingCount = pending ? journal.snapshot.entries.filter((entry) => entry.categoryId === pending.id).length : 0;

  async function add() {
    const name = draft.trim();
    if (!name) {
      setError('Name the category first.');
      return;
    }
    try {
      await journal.addCategory(name);
      setDraft('');
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add that category.');
    }
  }

  return (
    <section data-testid="category-manager" className="flex flex-col gap-3">
      <p className="text-sm leading-6 text-ink-soft">
        A category sits on top of the four pillars. Caps are optional and start empty. Renaming keeps every entry that already uses it.
      </p>
      <ul className="flex flex-col gap-3">
        {categories.map((category, index) => (
          <CategoryRow
            key={category.id}
            category={category}
            first={index === 0}
            last={index === categories.length - 1}
            onDelete={() => {
              setPendingId(category.id);
              setMoveTo('uncategorized');
            }}
          />
        ))}
      </ul>
      {categories.length === 0 ? <p className="text-sm text-ink-soft">No categories yet. New entries stay Uncategorized until you add one.</p> : null}
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Label htmlFor="new-category-name">New category</Label>
          <Input
            id="new-category-name"
            data-testid="new-category-name"
            value={draft}
            maxLength={80}
            placeholder="Name"
            onChange={(event) => setDraft(event.target.value)}
          />
        </div>
        <Button data-testid="add-category" onClick={() => void add()}>
          Add
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <Dialog open={pending !== null} onOpenChange={(open) => { if (!open) setPendingId(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove {pending?.name}?</DialogTitle>
            <DialogDescription>
              {pendingCount > 0
                ? `${pendingCount} ${pendingCount === 1 ? 'entry uses' : 'entries use'} this category. Move them, then delete it.`
                : 'Nothing is filed here.'}
            </DialogDescription>
          </DialogHeader>
          {pendingCount > 0 ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="move-category">Move entries to</Label>
              <Select
                id="move-category"
                data-testid="move-category"
                value={moveTo}
                onChange={(event) => setMoveTo(event.target.value)}
              >
                <option value="uncategorized">Uncategorized</option>
                {categories
                  .filter((category) => category.id !== pending?.id)
                  .map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
              </Select>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingId(null)}>
              Keep it
            </Button>
            <Button
              variant="danger"
              data-testid="confirm-delete-category"
              onClick={() => {
                if (!pending) return;
                const target = pendingCount > 0 && moveTo !== 'uncategorized' ? moveTo : null;
                void journal.deleteCategory(pending.id, target).then(() => setPendingId(null));
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function CategoryRow({
  category,
  first,
  last,
  onDelete,
}: {
  category: SpendingCategory;
  first: boolean;
  last: boolean;
  onDelete: () => void;
}) {
  const journal = useJournal();
  const [name, setName] = useState(category.name);
  const [cap, setCap] = useState(category.capCents === null ? '' : centsToInput(category.capCents));
  const [error, setError] = useState('');

  async function saveName() {
    const trimmed = name.trim();
    if (trimmed === category.name) return;
    try {
      await journal.renameCategory(category.id, trimmed);
      setError('');
    } catch (err) {
      setName(category.name);
      setError(err instanceof Error ? err.message : 'Could not rename.');
    }
  }

  async function saveCap() {
    const next = cap.trim() === '' ? null : amountTextToCents(cap);
    if (cap.trim() !== '' && (next === null || next < 0)) {
      setError('Enter a cap, or clear it.');
      setCap(category.capCents === null ? '' : centsToInput(category.capCents));
      return;
    }
    if (next === category.capCents) return;
    try {
      await journal.setCategoryCap(category.id, next);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the cap.');
    }
  }

  return (
    <li data-testid={`category-row-${category.id}`} className="rounded-2xl border border-rule bg-paper-raised p-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <Label htmlFor={`category-name-${category.id}`}>Name</Label>
          <Input
            id={`category-name-${category.id}`}
            data-testid={`category-name-${category.id}`}
            value={name}
            maxLength={80}
            onChange={(event) => setName(event.target.value)}
            onBlur={() => void saveName()}
          />
        </div>
        <div className="w-28 shrink-0">
          <Label htmlFor={`category-cap-${category.id}`}>Monthly cap</Label>
          <Input
            id={`category-cap-${category.id}`}
            data-testid={`category-cap-${category.id}`}
            inputMode="decimal"
            placeholder="No cap"
            value={cap}
            onChange={(event) => setCap(sanitizeMoneyTyping(event.target.value))}
            onBlur={() => void saveCap()}
          />
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          aria-label={`Move ${category.name} up`}
          disabled={first}
          onClick={() => void journal.moveCategory(category.id, -1)}
        >
          Up
        </Button>
        <Button
          variant="outline"
          size="sm"
          aria-label={`Move ${category.name} down`}
          disabled={last}
          onClick={() => void journal.moveCategory(category.id, 1)}
        >
          Down
        </Button>
        <Button variant="danger" size="sm" data-testid={`delete-category-${category.id}`} onClick={onDelete}>
          Delete
        </Button>
      </div>
      {error ? <p className="mt-2 text-sm text-danger">{error}</p> : null}
    </li>
  );
}
