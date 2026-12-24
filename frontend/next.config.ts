import path from 'node:path';
import type { NextConfig } from 'next';

function normalizeBackendUrl(raw?: string): string {
  const val = (raw || 'http://localhost:4000').trim().replace(/\/+$/, '');
  if (val.startsWith('http://') || val.startsWith('https://')) return val;
  return `http://${val}`;
}

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  async rewrites() {
    const apiBase = normalizeBackendUrl(process.env.BACKEND_INTERNAL_URL);
    return [
      {
        source: '/api/:path*',
        destination: `${apiBase}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
