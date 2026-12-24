'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  CheckCircle2,
  AlertCircle,
  FileText,
  Download,
  FileUp,
  Truck,
  X,
} from 'lucide-react';
import {
  acceptRfqQuote,
  fetchRfqByTracking,
  getDocumentUrl,
  resubmitRfqDocument,
} from '@/lib/api';
import type { Currency, Rfq } from '@/lib/types';
import { StatusBadge } from './StatusBadge';
import { StorageBadge } from './StorageBadge';
import { SupplyBadge } from './SupplyBadge';

const SAMPLE_IDS = ['RFQ-1001', 'RFQ-1002', 'RFQ-1003', 'RFQ-1004'];

function formatMoney(amount: number | null, currency: Currency) {
  if (amount === null || amount === undefined) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(isoDate: string | null) {
  if (!isoDate) return '—';
  const normalized = isoDate.includes('T') ? isoDate : `${isoDate.replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function TrackRfqPanel({ initialTrackingId = '' }: { initialTrackingId?: string }) {
  const [queryId, setQueryId] = useState(initialTrackingId || 'RFQ-1004');
  const [rfq, setRfq] = useState<Rfq | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const [replacementFile, setReplacementFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function lookupTracking(idToFind: string) {
    const clean = idToFind.trim().toUpperCase();
    if (!clean) {
      setError('Enter a Tracking ID (e.g., RFQ-1004).');
      return;
    }
    setLoading(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetchRfqByTracking(clean);
      setRfq(res.rfq);
      setQueryId(res.rfq.tracking_id);
    } catch (err) {
      setRfq(null);
      setError(err instanceof Error ? err.message : 'Unable to locate Tracking ID.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    lookupTracking(initialTrackingId || 'RFQ-1004');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTrackingId]);

  async function handleAcceptQuote() {
    if (!rfq) return;
    setActionBusy(true);
    setFeedback(null);
    try {
      const res = await acceptRfqQuote(rfq.tracking_id);
      setRfq(res.rfq);
      setFeedback({ type: 'success', message: res.message });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to accept quote.',
      });
    } finally {
      setActionBusy(false);
    }
  }

  async function handleResubmitDocument(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!rfq || !replacementFile) {
      setFeedback({ type: 'error', message: 'Select a replacement document file first.' });
      return;
    }
    setActionBusy(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append('document', replacementFile);
      const res = await resubmitRfqDocument(rfq.tracking_id, fd);
      setRfq(res.rfq);
      setReplacementFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setFeedback({ type: 'success', message: res.message });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to upload replacement document.',
      });
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Tracking Lookup Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          lookupTracking(queryId);
        }}
        className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[12px] p-4 space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.5}
            />
            <input
              type="text"
              value={queryId}
              onChange={(e) => setQueryId(e.target.value)}
              placeholder="Enter Tracking ID (e.g., RFQ-1004)"
              aria-label="Tracking ID"
              className="w-full h-9 pl-9 pr-3 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] font-mono-tabular text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="interactive-surface h-9 px-4 rounded-[8px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 text-white text-[13px] font-medium shrink-0"
          >
            {loading ? 'Looking up...' : 'Check Status'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--ink-muted)]">
          <span>Quick lookup:</span>
          {SAMPLE_IDS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setQueryId(sample);
                lookupTracking(sample);
              }}
              className={`interactive-surface h-6 px-2 rounded-[6px] border font-mono-tabular ${
                rfq?.tracking_id === sample
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-hover)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]'
              }`}
            >
              {sample}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <div className="bg-[var(--danger-bg)] border border-[var(--danger-border)] rounded-[12px] p-4 flex items-center gap-2.5 text-[13px] text-[var(--danger-ink)]">
          <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.6} />
          <span>{error}</span>
        </div>
      )}

      {rfq && (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[12px] p-5 space-y-5">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="font-mono-tabular text-[20px] font-semibold text-[var(--ink-primary)]">
                  {rfq.tracking_id}
                </span>
                <StatusBadge status={rfq.status} />
              </div>
              <p className="text-[12px] text-[var(--ink-muted)] mt-0.5">
                Submitted {formatDate(rfq.created_at)}
              </p>
            </div>
            <Link
              href={`/rfq/${rfq.tracking_id}`}
              className="text-[12px] font-mono-tabular text-[var(--ink-muted)] hover:text-[var(--ink-primary)] underline underline-offset-2"
            >
              Direct link: /rfq/{rfq.tracking_id}
            </Link>
          </div>

          {feedback && (
            <div
              role="status"
              className={`rounded-[8px] border p-3.5 flex items-start gap-2.5 text-[13px] ${
                feedback.type === 'success'
                  ? 'bg-[var(--status-approved-bg)] border-[var(--status-approved-border)] text-[var(--status-approved-ink)]'
                  : 'bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger-ink)]'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.6} />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.6} />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {/* Medicine & Buyer Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[13px]">
            <div className="bg-[var(--bg-hover)] border border-[var(--border-hairline)] rounded-[8px] p-3.5 space-y-2">
              <div className="text-[12px] text-[var(--ink-muted)]">Requested Formulation</div>
              <div className="text-[15px] font-semibold text-[var(--ink-primary)]">
                {rfq.medicine_brand_name} {rfq.medicine_strength_pack}
              </div>
              <div className="text-[var(--ink-secondary)]">{rfq.medicine_generic_name}</div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <StorageBadge condition={rfq.medicine_storage_condition} variant="detail" />
                <SupplyBadge supplyType={rfq.medicine_supply_type} />
              </div>
            </div>

            <div className="bg-[var(--bg-hover)] border border-[var(--border-hairline)] rounded-[8px] p-3.5 space-y-2">
              <div className="text-[12px] text-[var(--ink-muted)]">Buyer &amp; Submitted Document</div>
              <div className="font-medium text-[var(--ink-primary)]">
                {rfq.buyer_name} ({rfq.buyer_role})
              </div>
              <div className="text-[var(--ink-secondary)]">
                {rfq.country} ·{' '}
                <span className="font-mono-tabular">
                  {rfq.quantity} {rfq.medicine_unit_label}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1.5 min-w-0 text-[12px] font-mono-tabular text-[var(--ink-secondary)]">
                  <FileText className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                  <span className="truncate">{rfq.document_filename}</span>
                </div>
                {rfq.document_stored_name && (
                  <a
                    href={getDocumentUrl(rfq.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--accent-ink)] hover:underline shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>File</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Status-specific Actions */}
          {rfq.status === 'Pending Review' && (
            <div className="rounded-[8px] border border-[var(--status-pending-border)] bg-[var(--status-pending-bg)] p-4 text-[13px] text-[var(--status-pending-ink)]">
              A licensed pharmacist is reviewing your compliance document and cold-chain lane pricing. Check back here or on the Pharmacist Desk to issue a quote.
            </div>
          )}

          {rfq.status === 'Document Rejected' && (
            <form
              onSubmit={handleResubmitDocument}
              className="rounded-[8px] border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 space-y-3"
            >
              <div className="space-y-1">
                <p className="text-[14px] font-semibold text-[var(--danger-ink)]">
                  Compliance document requires re-upload
                </p>
                <p className="text-[13px] text-[var(--danger-ink)]">
                  Pharmacist note: {rfq.rejection_reason}
                </p>
              </div>

              <input
                ref={fileInputRef}
                id="resubmit-doc"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.doc,.docx"
                onChange={(e) => setReplacementFile(e.target.files?.[0] || null)}
                className="sr-only"
              />

              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                {!replacementFile ? (
                  <label
                    htmlFor="resubmit-doc"
                    className="interactive-surface cursor-pointer h-9 px-3.5 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] font-medium text-[var(--ink-primary)] inline-flex items-center gap-2"
                  >
                    <FileUp className="w-4 h-4" strokeWidth={1.5} />
                    <span>Select corrected {rfq.document_label}</span>
                  </label>
                ) : (
                  <div className="h-9 px-3 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] inline-flex items-center gap-2 text-[13px]">
                    <span className="font-mono-tabular truncate max-w-[240px]">
                      {replacementFile.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setReplacementFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      aria-label="Clear selected replacement file"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={actionBusy || !replacementFile}
                  className="interactive-surface h-9 px-4 rounded-[8px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-white text-[13px] font-medium"
                >
                  {actionBusy ? 'Uploading...' : 'Re-submit for Review'}
                </button>
              </div>
            </form>
          )}

          {(rfq.status === 'Quoted' || rfq.status === 'Approved' || rfq.status === 'Dispatched') && (
            <div className="border border-[var(--border-hairline)] rounded-[8px] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[14px] font-semibold text-[var(--ink-primary)]">
                  Pharmacist Quote Breakdown
                </h3>
                <span className="font-mono-tabular text-[12px] text-[var(--ink-muted)]">
                  Quote Rev {rfq.quote_version || 1} · Issued {formatDate(rfq.quoted_at)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[13px]">
                <div className="p-3 rounded-[8px] bg-[var(--bg-hover)] border border-[var(--border-hairline)]">
                  <div className="text-[12px] text-[var(--ink-muted)]">Medicine Cost</div>
                  <div className="font-mono-tabular text-[16px] font-medium text-[var(--ink-primary)] mt-0.5">
                    {formatMoney(rfq.drug_cost, rfq.currency)}
                  </div>
                </div>
                <div className="p-3 rounded-[8px] bg-[var(--bg-hover)] border border-[var(--border-hairline)]">
                  <div className="text-[12px] text-[var(--ink-muted)]">
                    Freight &amp; Cold-Chain Packaging
                  </div>
                  <div className="font-mono-tabular text-[16px] font-medium text-[var(--ink-primary)] mt-0.5">
                    {formatMoney(rfq.shipping_cost, rfq.currency)}
                  </div>
                </div>
                <div className="p-3 rounded-[8px] bg-[var(--accent-soft)] border border-[var(--status-dispatched-border)]">
                  <div className="text-[12px] text-[var(--accent-ink)]">
                    Total Landed Quote ({rfq.currency})
                  </div>
                  <div className="font-mono-tabular text-[18px] font-semibold text-[var(--accent-ink)] mt-0.5">
                    {formatMoney(rfq.estimated_price, rfq.currency)}
                  </div>
                </div>
              </div>

              {rfq.shipping_note && (
                <div className="text-[13px] bg-[var(--bg-hover)] rounded-[8px] p-3 border border-[var(--border-hairline)]">
                  <span className="font-medium text-[var(--ink-primary)]">
                    Packaging &amp; Logistics Note:{' '}
                  </span>
                  <span className="text-[var(--ink-secondary)]">{rfq.shipping_note}</span>
                </div>
              )}

              {rfq.status === 'Quoted' && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <p className="text-[13px] text-[var(--ink-secondary)]">
                    Confirm the landed price and cold-chain terms to authorize dispatch preparation.
                  </p>
                  <button
                    type="button"
                    onClick={handleAcceptQuote}
                    disabled={actionBusy}
                    className="interactive-surface h-9 px-4 rounded-[8px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 text-white text-[13px] font-medium inline-flex items-center justify-center gap-2 shrink-0"
                  >
                    <CheckCircle2 className="w-4 h-4" strokeWidth={1.6} />
                    <span>{actionBusy ? 'Accepting...' : 'Accept Quote'}</span>
                  </button>
                </div>
              )}

              {rfq.status === 'Approved' && (
                <div className="rounded-[8px] border border-[var(--status-approved-border)] bg-[var(--status-approved-bg)] p-3 text-[13px] text-[var(--status-approved-ink)] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                  <span>
                    Buyer Accepted ({formatDate(rfq.approved_at)}) — Ready for Dispatch by GNH Pharmacist Desk.
                  </span>
                </div>
              )}

              {rfq.status === 'Dispatched' && (
                <div className="rounded-[8px] border border-[var(--status-dispatched-border)] bg-[var(--status-dispatched-bg)] p-3 text-[13px] text-[var(--status-dispatched-ink)] flex items-center gap-2">
                  <Truck className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                  <span>
                    Dispatched ({formatDate(rfq.dispatched_at)}) under validated GDP packaging.
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
