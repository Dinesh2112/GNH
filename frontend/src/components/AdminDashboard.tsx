'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  FileText,
  Download,
  CheckCircle2,
  AlertCircle,
  Send,
  FileCheck,
  XCircle,
  Truck,
  ExternalLink,
} from 'lucide-react';
import {
  dispatchRfq,
  fetchRfqs,
  getDocumentUrl,
  rejectRfqDocument,
  sendQuote,
} from '@/lib/api';
import type { Currency, Rfq, RfqCounts, RfqStatus } from '@/lib/types';
import { StatusBadge } from './StatusBadge';
import { StorageBadge } from './StorageBadge';
import { SupplyBadge } from './SupplyBadge';

const STATUS_TABS: Array<'All' | RfqStatus> = [
  'All',
  'Pending Review',
  'Quoted',
  'Approved',
  'Dispatched',
  'Document Rejected',
];

function formatPrice(amount: number | null, currency: Currency) {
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

export function AdminDashboard({
  initialRfqs,
  initialCounts,
}: {
  initialRfqs: Rfq[];
  initialCounts: RfqCounts;
}) {
  const [rfqs, setRfqs] = useState<Rfq[]>(initialRfqs);
  const [counts, setCounts] = useState<RfqCounts>(initialCounts);
  const [activeTab, setActiveTab] = useState<'All' | RfqStatus>('All');
  const [selectedId, setSelectedId] = useState<number | null>(
    initialRfqs.length > 0 ? initialRfqs[0].id : null
  );

  const [loading, setLoading] = useState(initialRfqs.length === 0);
  const [error, setError] = useState<string | null>(null);

  // Quote inputs (separated into drug cost + freight/packaging)
  const [drugCost, setDrugCost] = useState('');
  const [shippingCost, setShippingCost] = useState('');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [shippingNote, setShippingNote] = useState('');

  // Reject document disclosure
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  const [savingAction, setSavingAction] = useState<'quote' | 'reject' | 'dispatch' | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const selectedRfq = rfqs.find((r) => r.id === selectedId) || rfqs[0] || null;

  const computedTotal =
    (Number.isFinite(Number(drugCost)) ? Number(drugCost) : 0) +
    (Number.isFinite(Number(shippingCost)) ? Number(shippingCost) : 0);

  async function loadRfqs(statusTab: 'All' | RfqStatus = activeTab, keepSelectedId?: number) {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchRfqs(statusTab);
      setRfqs(data.rfqs);
      setCounts(data.counts);
      if (keepSelectedId && data.rfqs.some((r) => r.id === keepSelectedId)) {
        setSelectedId(keepSelectedId);
      } else if (data.rfqs.length > 0) {
        setSelectedId(data.rfqs[0].id);
      } else {
        setSelectedId(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load RFQ queue.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialRfqs.length === 0) {
      loadRfqs('All');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedRfq) return;
    setDrugCost(selectedRfq.drug_cost !== null ? String(selectedRfq.drug_cost) : '');
    setShippingCost(selectedRfq.shipping_cost !== null ? String(selectedRfq.shipping_cost) : '');
    setCurrency(selectedRfq.currency || 'USD');
    setShippingNote(selectedRfq.shipping_note || '');
    setShowRejectBox(false);
    setRejectionReason('');
    setActionFeedback(null);
  }, [selectedRfq?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleTabChange(tab: 'All' | RfqStatus) {
    setActiveTab(tab);
    setActionFeedback(null);
    loadRfqs(tab);
  }

  function applyShippingTemplate() {
    if (!selectedRfq) return;
    if (selectedRfq.medicine_storage_condition === 'Cold Chain 2–8°C') {
      setShippingNote(
        'Validated Cold Chain Box + Data Logger required (2–8°C passive GDP shipper with batch CoA).'
      );
    } else {
      setShippingNote(
        'Insulated ambient tamper-evident export pack (15–25°C) with batch CoA and air courier.'
      );
    }
  }

  async function handleSendOrUpdateQuote(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedRfq) return;
    setActionFeedback(null);

    const parsedDrug = Number(drugCost);
    const parsedShip = Number(shippingCost === '' ? 0 : shippingCost);
    if (!Number.isFinite(parsedDrug) || parsedDrug <= 0) {
      setActionFeedback({ type: 'error', message: 'Enter a valid positive Medicine Cost.' });
      return;
    }
    if (!Number.isFinite(parsedShip) || parsedShip < 0) {
      setActionFeedback({
        type: 'error',
        message: 'Freight & Packaging Cost must be 0 or greater.',
      });
      return;
    }

    const trimmedNote = shippingNote.trim();
    const wordCount = trimmedNote.split(/\s+/).filter(Boolean).length;
    if (trimmedNote.length < 15 || wordCount < 3) {
      setActionFeedback({
        type: 'error',
        message:
          'Shipping & Packaging Note must be descriptive (at least 15 characters and 3 words).',
      });
      return;
    }

    setSavingAction('quote');
    try {
      const res = await sendQuote(selectedRfq.id, {
        drugCost: parsedDrug,
        shippingCost: parsedShip,
        currency,
        shippingNote: trimmedNote,
      });
      await loadRfqs(activeTab, res.rfq.id);
      setActionFeedback({
        type: 'success',
        message: res.message,
      });
    } catch (err) {
      setActionFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to send quote.',
      });
    } finally {
      setSavingAction(null);
    }
  }

  async function handleRejectSubmit() {
    if (!selectedRfq) return;
    setActionFeedback(null);
    const cleanReason = rejectionReason.trim();
    if (cleanReason.length < 10) {
      setActionFeedback({
        type: 'error',
        message: 'Enter a clear reason (at least 10 characters) for document rejection.',
      });
      return;
    }

    setSavingAction('reject');
    try {
      const res = await rejectRfqDocument(selectedRfq.id, cleanReason);
      await loadRfqs(activeTab, res.rfq.id);
      setShowRejectBox(false);
      setRejectionReason('');
      setActionFeedback({ type: 'success', message: res.message });
    } catch (err) {
      setActionFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to reject document.',
      });
    } finally {
      setSavingAction(null);
    }
  }

  async function handleDispatch() {
    if (!selectedRfq) return;
    setActionFeedback(null);
    setSavingAction('dispatch');
    try {
      const res = await dispatchRfq(selectedRfq.id);
      await loadRfqs(activeTab, res.rfq.id);
      setActionFeedback({ type: 'success', message: res.message });
    } catch (err) {
      setActionFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to mark as dispatched.',
      });
    } finally {
      setSavingAction(null);
    }
  }

  const isLockedAfterApproval =
    selectedRfq?.status === 'Approved' || selectedRfq?.status === 'Dispatched';

  return (
    <section className="space-y-4">
      {/* Compact Header */}
      <div className="border-b border-[var(--border-hairline)] pb-3.5">
        <h1 className="text-[24px] sm:text-[26px] font-medium tracking-[-0.02em] leading-[1.2] text-[var(--ink-primary)]">
          Pharmacist Review Desk
        </h1>
        <p className="text-[14px] text-[var(--ink-secondary)] mt-0.5">
          Verify submitted compliance documents, issue itemized quotes, and dispatch buyer-accepted orders.
        </p>
      </div>

      {/* Compact Filter Tabs (no big KPI cards) */}
      <div className="flex flex-wrap items-center gap-2">
        {STATUS_TABS.map((tab) => {
          const active = activeTab === tab;
          const count = counts[tab] ?? 0;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => handleTabChange(tab)}
              className={`interactive-surface h-8 px-3 rounded-[8px] border text-[13px] font-medium inline-flex items-center gap-1.5 ${
                active
                  ? 'bg-[var(--ink-primary)] border-[var(--ink-primary)] text-white'
                  : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <span>{tab}</span>
              <span
                className={`font-mono-tabular text-[12px] ${
                  active ? 'text-white/80' : 'text-[var(--ink-muted)]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="bg-[var(--danger-bg)] border border-[var(--danger-border)] rounded-[12px] p-4 flex items-center justify-between gap-4 text-[13px] text-[var(--danger-ink)]">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.6} />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => loadRfqs(activeTab)}
            className="h-8 px-3 rounded-[6px] border border-[var(--danger-border)] bg-[var(--bg-surface)] text-[12px] font-medium"
          >
            Retry
          </button>
        </div>
      )}

      {/* Split-Pane Queue (3-column table) + Review Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(380px,1fr)] gap-5 items-start">
        {/* 3-Column Compact Queue Table */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[12px] overflow-hidden">
          {loading ? (
            <div className="p-5 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-12 bg-[var(--bg-subtle)] rounded-[8px] animate-pulse" />
              ))}
            </div>
          ) : rfqs.length === 0 ? (
            <div className="p-8 text-center space-y-1.5">
              <p className="text-[14px] font-medium text-[var(--ink-primary)]">
                No RFQs in &ldquo;{activeTab}&rdquo;
              </p>
              <p className="text-[13px] text-[var(--ink-secondary)]">
                Select another status filter or submit a new quote request.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-hover)] text-[12px] font-medium text-[var(--ink-secondary)]">
                  <th className="py-2.5 px-4">Tracking ID &amp; Medicine</th>
                  <th className="py-2.5 px-3">Buyer</th>
                  <th className="py-2.5 px-4 text-right">Quote &amp; Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] text-[13px]">
                {rfqs.map((rfq) => {
                  const isSelected = selectedRfq?.id === rfq.id;
                  return (
                    <tr
                      key={rfq.id}
                      onClick={() => setSelectedId(rfq.id)}
                      className={`interactive-surface cursor-pointer ${
                        isSelected ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <td className="py-3 px-4 align-top">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tabular font-medium text-[var(--ink-primary)]">
                            {rfq.tracking_id}
                          </span>
                          <span className="text-[11px] text-[var(--ink-muted)]">
                            {formatDate(rfq.created_at)}
                          </span>
                        </div>
                        <div className="font-medium text-[var(--ink-primary)] mt-1">
                          {rfq.medicine_brand_name} {rfq.medicine_strength_pack}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2">
                          <StorageBadge
                            condition={rfq.medicine_storage_condition}
                            variant="table"
                          />
                          <span className="text-[12px] font-mono-tabular text-[var(--ink-muted)]">
                            · {rfq.quantity} {rfq.medicine_unit_label}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-3 align-top">
                        <div className="font-medium text-[var(--ink-primary)]">
                          {rfq.buyer_name}
                        </div>
                        <div className="text-[12px] text-[var(--ink-secondary)] mt-0.5">
                          {rfq.buyer_role}
                        </div>
                        <div className="text-[12px] text-[var(--ink-muted)]">{rfq.country}</div>
                      </td>

                      <td className="py-3 px-4 align-top text-right">
                        <div className="font-mono-tabular font-medium text-[var(--ink-primary)]">
                          {formatPrice(rfq.estimated_price, rfq.currency)}
                        </div>
                        <div className="mt-1.5 flex items-center justify-end gap-1.5">
                          {rfq.quote_version > 1 && (
                            <span className="font-mono-tabular text-[11px] text-[var(--ink-muted)]">
                              Rev {rfq.quote_version}
                            </span>
                          )}
                          <StatusBadge status={rfq.status} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Review Panel */}
        <aside className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[12px] p-5 space-y-4 lg:sticky lg:top-16">
          {!selectedRfq ? (
            <div className="py-8 text-center text-[13px] text-[var(--ink-muted)]">
              Select an RFQ row to inspect buyer compliance documents and issue pricing.
            </div>
          ) : (
            <>
              {/* Panel Header */}
              <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-3.5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-[18px] font-semibold text-[var(--ink-primary)]">
                      {selectedRfq.tracking_id}
                    </span>
                    {selectedRfq.quote_version > 0 && (
                      <span className="font-mono-tabular text-[11px] text-[var(--ink-muted)]">
                        Rev {selectedRfq.quote_version}
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] text-[var(--ink-muted)] mt-0.5">
                    Submitted {formatDate(selectedRfq.created_at)}
                  </p>
                </div>
                <StatusBadge status={selectedRfq.status} />
              </div>

              {/* Medicine & Storage Tag (bordered pill kept in detail panel) */}
              <div className="space-y-1.5">
                <div className="text-[15px] font-semibold text-[var(--ink-primary)]">
                  {selectedRfq.medicine_brand_name} {selectedRfq.medicine_strength_pack}
                </div>
                <div className="text-[13px] text-[var(--ink-secondary)]">
                  {selectedRfq.medicine_generic_name} ({selectedRfq.medicine_manufacturer})
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <StorageBadge condition={selectedRfq.medicine_storage_condition} variant="detail" />
                  <SupplyBadge supplyType={selectedRfq.medicine_supply_type} />
                </div>
              </div>

              {/* Buyer Details */}
              <dl className="grid grid-cols-2 gap-2.5 text-[13px] bg-[var(--bg-hover)] border border-[var(--border-hairline)] rounded-[8px] p-3">
                <div className="col-span-2">
                  <dt className="text-[11px] text-[var(--ink-muted)]">Buyer</dt>
                  <dd className="font-medium text-[var(--ink-primary)] mt-0.5">
                    {selectedRfq.buyer_name}
                  </dd>
                  <dd className="text-[12px] text-[var(--ink-secondary)]">
                    {selectedRfq.buyer_email}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[var(--ink-muted)]">Buyer Role</dt>
                  <dd className="font-medium text-[var(--ink-primary)] mt-0.5">
                    {selectedRfq.buyer_role}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[var(--ink-muted)]">Country &amp; Qty</dt>
                  <dd className="font-medium text-[var(--ink-primary)] mt-0.5">
                    {selectedRfq.country} ·{' '}
                    <span className="font-mono-tabular">
                      {selectedRfq.quantity} {selectedRfq.medicine_unit_label}
                    </span>
                  </dd>
                </div>
              </dl>

              {/* Submitted Document (fixed label) */}
              <div className="space-y-1.5">
                <p className="text-[12px] font-medium text-[var(--ink-secondary)]">
                  Submitted Document ({selectedRfq.document_label})
                </p>
                <div className="flex items-center justify-between gap-2 p-2.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-[var(--accent-ink)] shrink-0" strokeWidth={1.6} />
                    <span className="font-mono-tabular text-[12px] text-[var(--ink-primary)] truncate">
                      {selectedRfq.document_filename}
                    </span>
                  </div>
                  {selectedRfq.document_stored_name && (
                    <a
                      href={getDocumentUrl(selectedRfq.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="interactive-surface inline-flex items-center gap-1 h-7 px-2.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[12px] font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>File</span>
                    </a>
                  )}
                </div>
              </div>

              {actionFeedback && (
                <div
                  role="status"
                  className={`rounded-[8px] border p-3 flex items-start gap-2 text-[13px] ${
                    actionFeedback.type === 'success'
                      ? 'bg-[var(--status-approved-bg)] border-[var(--status-approved-border)] text-[var(--status-approved-ink)]'
                      : 'bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger-ink)]'
                  }`}
                >
                  {actionFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.6} />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.6} />
                  )}
                  <span>{actionFeedback.message}</span>
                </div>
              )}

              {/* Status Banner for Quoted / Approved / Dispatched / Rejected */}
              {selectedRfq.status === 'Quoted' && (
                <div className="rounded-[8px] border border-[var(--status-quoted-border)] bg-[var(--status-quoted-bg)] p-3 flex items-center justify-between gap-2 text-[12px] text-[var(--status-quoted-ink)]">
                  <span>Awaiting buyer acceptance on tracking portal.</span>
                  <Link
                    href={`/rfq/${selectedRfq.tracking_id}`}
                    className="inline-flex items-center gap-1 font-medium underline underline-offset-2 shrink-0"
                  >
                    <span>Buyer view</span>
                    <ExternalLink className="w-3 h-3" strokeWidth={1.6} />
                  </Link>
                </div>
              )}

              {selectedRfq.status === 'Document Rejected' && selectedRfq.rejection_reason && (
                <div className="rounded-[8px] border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-[12px] text-[var(--danger-ink)] space-y-1">
                  <div className="font-semibold">Document rejected — awaiting buyer re-upload</div>
                  <div>{selectedRfq.rejection_reason}</div>
                </div>
              )}

              {selectedRfq.status === 'Approved' && (
                <div className="rounded-[8px] border border-[var(--status-approved-border)] bg-[var(--status-approved-bg)] p-3 space-y-2.5">
                  <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--status-approved-ink)]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                    <span>Buyer Accepted — Ready for Dispatch</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleDispatch}
                    disabled={savingAction !== null}
                    className="interactive-surface w-full h-9 px-4 rounded-[8px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 text-white text-[13px] font-medium inline-flex items-center justify-center gap-2"
                  >
                    <Truck className="w-4 h-4" strokeWidth={1.5} />
                    <span>
                      {savingAction === 'dispatch' ? 'Updating...' : 'Mark as Dispatched'}
                    </span>
                  </button>
                </div>
              )}

              {selectedRfq.status === 'Dispatched' && (
                <div className="rounded-[8px] border border-[var(--status-dispatched-border)] bg-[var(--status-dispatched-bg)] p-3 flex items-center gap-2 text-[13px] text-[var(--status-dispatched-ink)]">
                  <Truck className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                  <span>Dispatched on {formatDate(selectedRfq.dispatched_at)}.</span>
                </div>
              )}

              {/* Itemized Pricing & Shipping Form */}
              <form
                onSubmit={handleSendOrUpdateQuote}
                className="space-y-3 pt-3 border-t border-[var(--border-hairline)]"
              >
                <div className="grid grid-cols-[88px_1fr_1fr] gap-2.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="quote-currency"
                      className="block text-[12px] font-medium text-[var(--ink-primary)]"
                    >
                      Currency
                    </label>
                    <select
                      id="quote-currency"
                      disabled={isLockedAfterApproval}
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value as Currency)}
                      className="w-full h-9 px-2 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] disabled:bg-[var(--bg-subtle)] font-mono-tabular text-[13px] text-[var(--ink-primary)]"
                    >
                      <option value="USD">USD</option>
                      <option value="INR">INR</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="drug-cost"
                      className="block text-[12px] font-medium text-[var(--ink-primary)]"
                    >
                      Medicine Cost
                    </label>
                    <input
                      id="drug-cost"
                      type="number"
                      min={1}
                      step="any"
                      disabled={isLockedAfterApproval}
                      value={drugCost}
                      onChange={(e) => setDrugCost(e.target.value)}
                      placeholder={currency === 'USD' ? '7650' : '452000'}
                      className="w-full h-9 px-2.5 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] disabled:bg-[var(--bg-subtle)] font-mono-tabular text-[13px] text-[var(--ink-primary)]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="shipping-cost"
                      className="block text-[12px] font-medium text-[var(--ink-primary)]"
                    >
                      Freight &amp; Pack
                    </label>
                    <input
                      id="shipping-cost"
                      type="number"
                      min={0}
                      step="any"
                      disabled={isLockedAfterApproval}
                      value={shippingCost}
                      onChange={(e) => setShippingCost(e.target.value)}
                      placeholder={currency === 'USD' ? '350' : '16000'}
                      className="w-full h-9 px-2.5 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] disabled:bg-[var(--bg-subtle)] font-mono-tabular text-[13px] text-[var(--ink-primary)]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between px-3 py-2 rounded-[8px] bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[12px]">
                  <span className="text-[var(--ink-secondary)]">Total Landed Quote</span>
                  <span className="font-mono-tabular font-semibold text-[14px] text-[var(--ink-primary)]">
                    {computedTotal > 0 ? formatPrice(computedTotal, currency) : '—'}
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="shipping-note"
                      className="block text-[12px] font-medium text-[var(--ink-primary)]"
                    >
                      Shipping &amp; Packaging Note
                    </label>
                    {!isLockedAfterApproval && (
                      <button
                        type="button"
                        onClick={applyShippingTemplate}
                        className="interactive-surface inline-flex items-center gap-1 text-[12px] font-medium text-[var(--accent-ink)] hover:underline"
                      >
                        <FileCheck className="w-3 h-3" strokeWidth={1.6} />
                        <span>Use standard note</span>
                      </button>
                    )}
                  </div>
                  <textarea
                    id="shipping-note"
                    rows={2}
                    disabled={isLockedAfterApproval}
                    value={shippingNote}
                    onChange={(e) => setShippingNote(e.target.value)}
                    placeholder="Validated Cold Chain Box + Data Logger required (describe lane & packaging)"
                    className="w-full p-2.5 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] disabled:bg-[var(--bg-subtle)] text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                  />
                </div>

                {!isLockedAfterApproval && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={savingAction !== null}
                      className="interactive-surface flex-1 h-9 px-4 rounded-[8px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 text-white text-[13px] font-medium inline-flex items-center justify-center gap-2"
                    >
                      <Send className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                      <span>
                        {savingAction === 'quote'
                          ? 'Saving...'
                          : selectedRfq.status === 'Quoted'
                            ? 'Update Quote'
                            : 'Send Quote'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowRejectBox((v) => !v)}
                      disabled={savingAction !== null}
                      className="interactive-surface h-9 px-3.5 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--danger-bg)] hover:border-[var(--danger-border)] hover:text-[var(--danger-ink)] text-[13px] font-medium text-[var(--ink-secondary)] inline-flex items-center justify-center gap-1.5"
                    >
                      <XCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                      <span>Reject Document</span>
                    </button>
                  </div>
                )}
              </form>

              {/* Inline Document Rejection Form */}
              {showRejectBox && !isLockedAfterApproval && (
                <div className="p-3 rounded-[8px] border border-[var(--danger-border)] bg-[var(--danger-bg)] space-y-2.5">
                  <label
                    htmlFor="reject-reason"
                    className="block text-[12px] font-medium text-[var(--danger-ink)]"
                  >
                    Reason for document rejection (buyer will be prompted to re-upload)
                  </label>
                  <textarea
                    id="reject-reason"
                    rows={2}
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="e.g., Prescription scan is illegible or expired; upload a signed copy dated within 90 days."
                    className="w-full p-2 rounded-[6px] border border-[var(--danger-border)] bg-[var(--bg-surface)] text-[12px] text-[var(--ink-primary)]"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowRejectBox(false)}
                      className="h-8 px-3 rounded-[6px] text-[12px] font-medium text-[var(--ink-secondary)]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleRejectSubmit}
                      disabled={savingAction !== null}
                      className="h-8 px-3 rounded-[6px] bg-[var(--danger-ink)] text-white text-[12px] font-medium disabled:opacity-60"
                    >
                      {savingAction === 'reject' ? 'Rejecting...' : 'Confirm Rejection'}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </aside>
      </div>
    </section>
  );
}
