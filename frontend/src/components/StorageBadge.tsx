import { Snowflake, Sun } from 'lucide-react';
import type { StorageCondition } from '@/lib/types';

export function StorageBadge({
  condition,
  variant = 'catalog',
}: {
  condition: StorageCondition;
  variant?: 'catalog' | 'detail' | 'table';
}) {
  const isCold = condition === 'Cold Chain 2–8°C';

  if (variant === 'table') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-[12px] whitespace-nowrap ${
          isCold ? 'text-[var(--cold-ink)] font-medium' : 'text-[var(--ink-muted)]'
        }`}
      >
        <span
          aria-hidden="true"
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
            isCold ? 'bg-[var(--cold-ink)]' : 'bg-[var(--ink-muted)]'
          }`}
        />
        <span>{isCold ? 'Cold Chain' : 'Ambient'}</span>
      </span>
    );
  }

  if (!isCold && variant === 'catalog') {
    return (
      <span className="inline-flex items-center gap-1.5 h-6 text-[12px] text-[var(--ink-muted)] font-mono-tabular whitespace-nowrap">
        <Sun className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
        <span>Ambient</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 h-6 px-2 rounded-[6px] border text-[12px] font-medium font-mono-tabular whitespace-nowrap ${
        isCold
          ? 'bg-[var(--cold-bg)] text-[var(--cold-ink)] border-[var(--cold-border)]'
          : 'bg-[var(--ambient-bg)] text-[var(--ambient-ink)] border-[var(--ambient-border)]'
      }`}
    >
      {isCold ? (
        <Snowflake className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
      ) : (
        <Sun className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
      )}
      <span>{condition}</span>
    </span>
  );
}
