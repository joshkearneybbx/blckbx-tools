'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** Copies each column heading onto its cells, and keeps table roles once CSS stacks the rows. */
function label(root: HTMLElement) {
  const table = root.querySelector('table');
  if (!table) return;
  const heads = [...table.querySelectorAll('thead tr:last-child th')].map((h) => (h.textContent ?? '').replace(/[↑↓]/g, '').trim());
  table.setAttribute('role', 'table');
  table.querySelectorAll('thead, tbody').forEach((g) => g.setAttribute('role', 'rowgroup'));
  table.querySelectorAll('tr').forEach((tr) => tr.setAttribute('role', 'row'));
  table.querySelectorAll('thead th').forEach((th) => th.setAttribute('role', 'columnheader'));
  table.querySelectorAll('tbody tr').forEach((tr) => {
    [...tr.children].forEach((cell, i) => {
      cell.setAttribute('role', cell.tagName === 'TH' ? 'rowheader' : 'cell');
      if (cell.tagName === 'TD' && cell.getAttribute('data-label') !== (heads[i] ?? '')) cell.setAttribute('data-label', heads[i] ?? '');
    });
  });
}

/**
 * Wrap a table so it scrolls sideways on tablets and turns into stacked cards on phones, each
 * figure labelled with its column heading. Works with any table that has a <thead>.
 */
export function StackedTable({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    label(root);
    // Rows change when people sort, filter or load more.
    const obs = new MutationObserver(() => label(root));
    obs.observe(root, { childList: true, subtree: true, characterData: true });
    return () => obs.disconnect();
  }, []);
  return (
    <div ref={ref} className={`stacked-table overflow-x-auto ${className}`}>
      {children}
    </div>
  );
}
