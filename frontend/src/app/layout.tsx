import type { Metadata } from 'next';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './globals.css';
import { Navbar } from '@/components/Navbar';

export const metadata: Metadata = {
  title: 'GNH Pharma RFQ Portal',
  description:
    'Specialty medicine catalog, quote requests, and pharmacist review desk.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-5">
          {children}
        </main>
        <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-3 text-[12px] text-[var(--ink-muted)]">
            GNH Pharma RFQ Prototype · Demo Environment
          </div>
        </footer>
      </body>
    </html>
  );
}
