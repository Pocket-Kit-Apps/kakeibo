import type { View } from '../hooks/useView.ts';

const LINKS: { view: View; testId: string; title: string; body: string }[] = [
  { view: 'setup', testId: 'open-setup', title: "This month's plan", body: 'Income, fixed costs, and what you mean to save.' },
  { view: 'reflect', testId: 'open-reflect', title: 'End of month', body: 'The four questions, with the numbers filled in.' },
  { view: 'history', testId: 'open-history', title: 'History and search', body: 'Find a line, change it, or let it go.' },
  { view: 'categories', testId: 'open-categories', title: 'Categories & caps', body: 'Spending categories and monthly limits.' },
  { view: 'settings', testId: 'open-settings', title: 'Backup and display', body: 'Export, restore, theme, and a labeled sample.' },
];

export function MoreView({ go }: { go: (view: View) => void }) {
  return (
    <div className="flex flex-col px-4 pt-1 pb-8 pl-7">
      <ul>
        {LINKS.map((link) => (
          <li key={link.view} className="border-b border-rule">
            <button
              type="button"
              data-testid={link.testId}
              className="flex min-h-20 w-full flex-col items-start justify-center py-3 text-left"
              onClick={() => go(link.view)}
            >
              <span className="font-serif text-xl">{link.title}</span>
              <span className="text-sm text-ink-soft">{link.body}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
