import type { RfqStatus } from '@/lib/types';

const STATUS_STYLES: Record<RfqStatus, string> = {
  'Pending Review':
    'bg-[var(--status-pending-bg)] text-[var(--status-pending-ink)] border-[var(--status-pending-border)]',
  'Document Rejected':
    'bg-[var(--danger-bg)] text-[var(--danger-ink)] border-[var(--danger-border)]',
  Quoted:
    'bg-[var(--status-quoted-bg)] text-[var(--status-quoted-ink)] border-[var(--status-quoted-border)]',
  Approved:
    'bg-[var(--status-approved-bg)] text-[var(--status-approved-ink)] border-[var(--status-approved-border)]',
  Dispatched:
    'bg-[var(--status-dispatched-bg)] text-[var(--status-dispatched-ink)] border-[var(--status-dispatched-border)]',
};

export function StatusBadge({ status }: { status: RfqStatus }) {
  return (
    <span
      className={`inline-flex items-center h-6 px-2.5 rounded-[6px] border text-[12px] font-medium whitespace-nowrap ${STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}
