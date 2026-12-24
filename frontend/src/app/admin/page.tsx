import { AdminDashboard } from '@/components/AdminDashboard';
import { getInternalBackendUrl } from '@/lib/serverApi';
import type { Rfq, RfqCounts } from '@/lib/types';

export const dynamic = 'force-dynamic';

const EMPTY_COUNTS: RfqCounts = {
  All: 0,
  'Pending Review': 0,
  'Document Rejected': 0,
  Quoted: 0,
  Approved: 0,
  Dispatched: 0,
};

async function getInitialRfqs(): Promise<{ rfqs: Rfq[]; counts: RfqCounts }> {
  const apiBase = getInternalBackendUrl();
  try {
    const res = await fetch(`${apiBase}/api/rfqs`, { cache: 'no-store' });
    if (!res.ok) return { rfqs: [], counts: EMPTY_COUNTS };
    const data = await res.json();
    return {
      rfqs: Array.isArray(data?.rfqs) ? data.rfqs : [],
      counts: data?.counts || EMPTY_COUNTS,
    };
  } catch {
    return { rfqs: [], counts: EMPTY_COUNTS };
  }
}

export default async function AdminPage() {
  const { rfqs, counts } = await getInitialRfqs();
  return <AdminDashboard initialRfqs={rfqs} initialCounts={counts} />;
}
