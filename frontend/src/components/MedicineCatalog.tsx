'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, ArrowRight, AlertCircle, RotateCcw } from 'lucide-react';
import { fetchMedicines } from '@/lib/api';
import type { Medicine } from '@/lib/types';
import { StorageBadge } from './StorageBadge';

const STORAGE_FILTERS = ['All', 'Cold Chain 2–8°C', 'Ambient'] as const;
const SUPPLY_FILTERS = ['All', 'Named Patient', 'Orphan Drug', 'Standard'] as const;

export function MedicineCatalog({ initialMedicines }: { initialMedicines: Medicine[] }) {
  const [medicines, setMedicines] = useState<Medicine[]>(initialMedicines);
  const [searchQuery, setSearchQuery] = useState('');
  const [storageFilter, setStorageFilter] = useState<string>('All');
  const [supplyFilter, setSupplyFilter] = useState<string>('All');
  const [loading, setLoading] = useState(initialMedicines.length === 0);
  const [error, setError] = useState<string | null>(null);

  async function loadCatalog() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMedicines();
      setMedicines(data.medicines);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load medicine catalog.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialMedicines.length === 0) {
      loadCatalog();
    }
  }, [initialMedicines.length]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return medicines.filter((m) => {
      if (storageFilter !== 'All' && m.storage_condition !== storageFilter) return false;
      if (supplyFilter !== 'All' && m.supply_type !== supplyFilter) return false;
      if (!q) return true;
      return (
        m.brand_name.toLowerCase().includes(q) ||
        m.generic_name.toLowerCase().includes(q) ||
        m.strength_pack.toLowerCase().includes(q) ||
        m.manufacturer.toLowerCase().includes(q) ||
        m.therapeutic_area.toLowerCase().includes(q) ||
        m.sku.toLowerCase().includes(q)
      );
    });
  }, [medicines, searchQuery, storageFilter, supplyFilter]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || storageFilter !== 'All' || supplyFilter !== 'All';

  function resetFilters() {
    setSearchQuery('');
    setStorageFilter('All');
    setSupplyFilter('All');
  }

  return (
    <section className="space-y-4">
      {/* Compact Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[var(--border-hairline)] pb-3.5">
        <div className="space-y-0.5">
          <h1 className="text-[24px] sm:text-[26px] font-medium tracking-[-0.02em] leading-[1.2] text-[var(--ink-primary)]">
            Specialty Medicine Catalog
          </h1>
          <p className="text-[14px] text-[var(--ink-secondary)]">
            Browse specialty formulations and request a quote.
          </p>
        </div>
        <div className="text-[12px] font-mono-tabular text-[var(--ink-muted)] shrink-0">
          {filtered.length} of {medicines.length} formulations
        </div>
      </div>

      {/* Inline Search & Filter Controls (directly on page background) */}
      <div className="flex flex-col lg:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.5}
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search brand, generic name, or SKU..."
            aria-label="Search specialty medicines"
            className="w-full h-9 pl-9 pr-3 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="storage-filter" className="sr-only">
            Filter by storage condition
          </label>
          <select
            id="storage-filter"
            value={storageFilter}
            onChange={(e) => setStorageFilter(e.target.value)}
            className="h-9 px-3 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] text-[var(--ink-primary)]"
          >
            {STORAGE_FILTERS.map((opt) => (
              <option key={opt} value={opt}>
                Storage: {opt}
              </option>
            ))}
          </select>

          <label htmlFor="supply-filter" className="sr-only">
            Filter by supply type
          </label>
          <select
            id="supply-filter"
            value={supplyFilter}
            onChange={(e) => setSupplyFilter(e.target.value)}
            className="h-9 px-3 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] text-[var(--ink-primary)]"
          >
            {SUPPLY_FILTERS.map((opt) => (
              <option key={opt} value={opt}>
                Supply: {opt}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="interactive-surface inline-flex items-center gap-1.5 h-9 px-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[13px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* States: Error / Loading / Empty / Grid */}
      {error ? (
        <div className="bg-[var(--danger-bg)] border border-[var(--danger-border)] rounded-[12px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 text-[var(--danger-ink)]">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={1.5} />
            <div>
              <p className="text-[14px] font-medium">Could not reach the catalog service</p>
              <p className="text-[13px] opacity-90 mt-0.5">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadCatalog}
            className="interactive-surface h-9 px-3.5 rounded-[8px] border border-[var(--danger-border)] bg-[var(--bg-surface)] text-[13px] font-medium text-[var(--danger-ink)] hover:bg-[var(--bg-hover)] self-start sm:self-auto"
          >
            Retry
          </button>
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[12px] p-4 h-[196px] animate-pulse flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                <div className="h-3.5 w-32 bg-[var(--bg-subtle)] rounded" />
                <div className="h-5 w-44 bg-[var(--bg-subtle)] rounded" />
                <div className="h-4 w-32 bg-[var(--bg-subtle)] rounded" />
              </div>
              <div className="h-9 w-full bg-[var(--bg-subtle)] rounded-[8px]" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[12px] p-8 text-center space-y-3">
          <p className="text-[15px] font-medium text-[var(--ink-primary)]">
            No matching specialty medicines found
          </p>
          <p className="text-[14px] text-[var(--ink-secondary)]">
            Adjust your search query or clear the active storage and supply filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="interactive-surface inline-flex items-center gap-1.5 h-9 px-4 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((med) => (
            <article
              key={med.id}
              className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[12px] p-4 flex flex-col justify-between gap-3.5 shadow-[0_1px_2px_rgba(17,24,39,0.03)] hover:border-[var(--border-strong)] interactive-surface"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-[var(--ink-muted)]">
                  <span>
                    {med.sku} · {med.supply_type.toUpperCase()}
                  </span>
                </div>

                <div>
                  <h2 className="text-[16px] font-semibold tracking-[-0.01em] leading-snug text-[var(--ink-primary)]">
                    {med.brand_name}{' '}
                    <span className="font-normal text-[var(--ink-secondary)]">
                      {med.strength_pack}
                    </span>
                  </h2>
                  <p className="text-[13px] text-[var(--ink-secondary)] mt-0.5">
                    {med.generic_name}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <StorageBadge condition={med.storage_condition} variant="catalog" />
                  <span className="text-[12px] text-[var(--ink-muted)] truncate">
                    {med.manufacturer}
                  </span>
                </div>
              </div>

              <Link
                href={`/rfq?medicineId=${med.id}`}
                className="interactive-surface w-full py-2 px-3.5 rounded-[8px] border border-[var(--accent)] text-[var(--accent-ink)] bg-transparent hover:bg-[var(--accent)] hover:text-white text-[13px] font-medium inline-flex items-center justify-between active:scale-[0.99]"
              >
                <span>Request Quote</span>
                <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.6} />
              </Link>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
