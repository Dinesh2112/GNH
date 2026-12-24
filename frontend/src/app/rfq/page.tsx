import { Suspense } from 'react';
import { RfqForm } from '@/components/RfqForm';
import { getInternalBackendUrl } from '@/lib/serverApi';
import type { Medicine } from '@/lib/types';

export const dynamic = 'force-dynamic';

async function getInitialMedicines(): Promise<Medicine[]> {
  const apiBase = getInternalBackendUrl();
  try {
    const res = await fetch(`${apiBase}/api/medicines`, { cache: 'no-store' });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.medicines) ? data.medicines : [];
  } catch {
    return [];
  }
}

export default async function RfqPage() {
  const initialMedicines = await getInitialMedicines();

  return (
    <Suspense
      fallback={
        <div className="max-w-[920px] mx-auto h-64 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[12px] animate-pulse" />
      }
    >
      <RfqForm initialMedicines={initialMedicines} />
    </Suspense>
  );
}
