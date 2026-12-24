export function getInternalBackendUrl(): string {
  const raw = (process.env.BACKEND_INTERNAL_URL || 'http://localhost:4000')
    .trim()
    .replace(/\/+$/, '');
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
  return `http://${raw}`;
}
