'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PackageSearch, FilePlus2, ClipboardCheck } from 'lucide-react';

const NAV_ITEMS = [
  { href: '/', label: 'Medicine Catalog', icon: PackageSearch },
  { href: '/rfq', label: 'Submit RFQ', icon: FilePlus2 },
  { href: '/admin', label: 'Pharmacist Desk', icon: ClipboardCheck },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 h-13 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)]">
      <div className="max-w-[1360px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
        <div className="flex items-center gap-6 min-w-0">
          <Link
            href="/"
            className="inline-flex items-baseline gap-2 text-[var(--ink-primary)] shrink-0 rounded-md py-1"
          >
            <span className="text-[16px] font-semibold tracking-[-0.02em] whitespace-nowrap">
              GNH
            </span>
            <span className="text-[14px] font-normal text-[var(--ink-muted)] whitespace-nowrap">
              RFQ Desk
            </span>
          </Link>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`interactive-surface inline-flex items-center gap-2 h-8 px-3 rounded-[8px] text-[13px] font-medium whitespace-nowrap ${
                    active
                      ? 'bg-[var(--bg-subtle)] text-[var(--ink-primary)]'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Mobile navigation strip */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden flex items-center gap-1 px-4 py-1.5 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] overflow-x-auto"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`interactive-surface inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[6px] text-[13px] font-medium whitespace-nowrap ${
                active
                  ? 'bg-[var(--bg-subtle)] text-[var(--ink-primary)]'
                  : 'text-[var(--ink-secondary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
