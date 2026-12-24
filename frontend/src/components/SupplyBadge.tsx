import type { SupplyType } from '@/lib/types';

export function SupplyBadge({ supplyType }: { supplyType: SupplyType }) {
  return (
    <span className="inline-flex items-center h-6 px-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] text-[12px] font-medium whitespace-nowrap">
      {supplyType}
    </span>
  );
}
