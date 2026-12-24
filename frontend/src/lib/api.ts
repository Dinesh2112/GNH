import type { Currency, Medicine, Rfq, RfqCounts } from './types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export async function fetchMedicines(params?: {
  q?: string;
  storage?: string;
  supplyType?: string;
}): Promise<{ medicines: Medicine[]; total: number }> {
  const query = new URLSearchParams();
  if (params?.q) query.set('q', params.q);
  if (params?.storage && params.storage !== 'All') query.set('storage', params.storage);
  if (params?.supplyType && params.supplyType !== 'All') query.set('supplyType', params.supplyType);
  const qs = query.toString();
  const res = await fetch(`${API_BASE}/api/medicines${qs ? `?${qs}` : ''}`, { cache: 'no-store' });
  return parseJson(res);
}

export async function submitRfq(formData: FormData): Promise<{
  message: string;
  trackingId: string;
  rfq: Rfq;
}> {
  const res = await fetch(`${API_BASE}/api/rfqs`, {
    method: 'POST',
    body: formData,
  });
  return parseJson(res);
}

export async function fetchRfqs(status?: string): Promise<{
  rfqs: Rfq[];
  counts: RfqCounts;
}> {
  const qs = status && status !== 'All' ? `?status=${encodeURIComponent(status)}` : '';
  const res = await fetch(`${API_BASE}/api/rfqs${qs}`, { cache: 'no-store' });
  return parseJson(res);
}

export async function fetchRfqByTracking(idOrTracking: string): Promise<{ rfq: Rfq }> {
  const res = await fetch(`${API_BASE}/api/rfqs/${encodeURIComponent(idOrTracking.trim())}`, {
    cache: 'no-store',
  });
  return parseJson(res);
}

export async function sendQuote(
  id: number | string,
  payload: {
    drugCost: number;
    shippingCost: number;
    currency: Currency;
    shippingNote: string;
  }
): Promise<{ message: string; rfq: Rfq }> {
  const res = await fetch(`${API_BASE}/api/rfqs/${encodeURIComponent(String(id))}/quote`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJson(res);
}

export async function rejectRfqDocument(
  id: number | string,
  reason: string
): Promise<{ message: string; rfq: Rfq }> {
  const res = await fetch(`${API_BASE}/api/rfqs/${encodeURIComponent(String(id))}/reject`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
  return parseJson(res);
}

export async function resubmitRfqDocument(
  id: number | string,
  formData: FormData
): Promise<{ message: string; rfq: Rfq }> {
  const res = await fetch(`${API_BASE}/api/rfqs/${encodeURIComponent(String(id))}/resubmit`, {
    method: 'PATCH',
    body: formData,
  });
  return parseJson(res);
}

export async function acceptRfqQuote(
  id: number | string
): Promise<{ message: string; rfq: Rfq }> {
  const res = await fetch(`${API_BASE}/api/rfqs/${encodeURIComponent(String(id))}/accept`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  return parseJson(res);
}

export async function dispatchRfq(
  id: number | string
): Promise<{ message: string; rfq: Rfq }> {
  const res = await fetch(`${API_BASE}/api/rfqs/${encodeURIComponent(String(id))}/dispatch`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  return parseJson(res);
}

export function getDocumentUrl(id: number | string): string {
  return `${API_BASE}/api/rfqs/${encodeURIComponent(String(id))}/document`;
}
