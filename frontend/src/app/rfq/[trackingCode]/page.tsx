import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { TrackRfqPanel } from '@/components/TrackRfqPanel';

export const dynamic = 'force-dynamic';

export default async function TrackRfqPage({
  params,
}: {
  params: Promise<{ trackingCode: string }>;
}) {
  const { trackingCode } = await params;

  return (
    <section className="max-w-[820px] mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[var(--border-hairline)] pb-3.5">
        <div className="space-y-0.5">
          <h1 className="text-[24px] sm:text-[26px] font-medium tracking-[-0.02em] leading-[1.2] text-[var(--ink-primary)]">
            Track &amp; Accept Quote
          </h1>
          <p className="text-[14px] text-[var(--ink-secondary)]">
            Review pharmacist pricing, re-upload rejected compliance documents, or accept a quote.
          </p>
        </div>
        <Link
          href="/rfq"
          className="interactive-surface inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>New RFQ</span>
        </Link>
      </div>

      <TrackRfqPanel initialTrackingId={decodeURIComponent(trackingCode)} />
    </section>
  );
}
