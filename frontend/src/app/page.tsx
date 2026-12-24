import { MedicineCatalog } from '@/components/MedicineCatalog';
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
    // Client component handles retry if backend is started slightly later
    return [];
  }
}

export default async function HomePage() {
  const initialMedicines = await getInitialMedicines();
  return <MedicineCatalog initialMedicines={initialMedicines} />;
}
