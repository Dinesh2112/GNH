'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  FileUp,
  CheckCircle2,
  AlertCircle,
  FileText,
  X,
  ClipboardCheck,
  Search,
} from 'lucide-react';
import { fetchMedicines, submitRfq } from '@/lib/api';
import type { BuyerRole, Medicine, Rfq } from '@/lib/types';
import { StorageBadge } from './StorageBadge';
import { SupplyBadge } from './SupplyBadge';
import { TrackRfqPanel } from './TrackRfqPanel';

const ROLE_DOCUMENT_CONFIG: Record<
  BuyerRole,
  { label: string; helper: string; sampleHint: string; emailPlaceholder: string }
> = {
  Patient: {
    label: "Upload Valid Doctor's Prescription",
    helper:
      'Signed physician prescription with patient name and dosage (PDF, JPG, PNG, or TXT).',
    sampleHint: 'rx_patient_signed.pdf',
    emailPlaceholder: 'name@example.com',
  },
  'Trade / Hospital': {
    label: 'Upload Valid Drug License',
    helper:
      'Active wholesale, retail, or hospital pharmacy Drug License / import permit (e.g., Form 20B/21B).',
    sampleHint: 'hospital_drug_license_20b.pdf',
    emailPlaceholder: 'procurement@hospital.org',
  },
  Doctor: {
    label: 'Upload Medical Registration Certificate',
    helper:
      'Active Medical Council registration certificate or clinician ID for named-patient sourcing.',
    sampleHint: 'medical_council_cert.pdf',
    emailPlaceholder: 'clinician@hospital.org',
  },
};

const SUGGESTED_COUNTRIES = [
  'India',
  'United Arab Emirates',
  'United Kingdom',
  'Germany',
  'Sweden',
  'Singapore',
  'Kenya',
  'Saudi Arabia',
  'United States',
  'Australia',
];

export function RfqForm({ initialMedicines }: { initialMedicines: Medicine[] }) {
  const searchParams = useSearchParams();
  const preselectedMedicineId = searchParams.get('medicineId') || '';
  const initialTab = searchParams.get('tab') === 'track' ? 'track' : 'submit';
  const initialTrackId = searchParams.get('trackingId') || '';

  const [mode, setMode] = useState<'submit' | 'track'>(initialTab);
  const [medicines, setMedicines] = useState<Medicine[]>(initialMedicines);
  const [medicineId, setMedicineId] = useState<string>(preselectedMedicineId);
  const [buyerName, setBuyerName] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [country, setCountry] = useState('');
  const [quantity, setQuantity] = useState('2');
  const [buyerRole, setBuyerRole] = useState<BuyerRole>('Patient');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    trackingId: string;
    rfq: Rfq;
  } | null>(null);

  useEffect(() => {
    if (initialMedicines.length === 0) {
      fetchMedicines()
        .then((res) => {
          setMedicines(res.medicines);
          if (!preselectedMedicineId && res.medicines.length > 0) {
            setMedicineId(String(res.medicines[0].id));
          }
        })
        .catch(() => {
          // Handled cleanly if medicines fail to load
        });
    } else if (!preselectedMedicineId && initialMedicines.length > 0 && !medicineId) {
      setMedicineId(String(initialMedicines[0].id));
    }
  }, [initialMedicines, preselectedMedicineId, medicineId]);

  useEffect(() => {
    if (preselectedMedicineId) {
      setMedicineId(preselectedMedicineId);
      setMode('submit');
    }
  }, [preselectedMedicineId]);

  const selectedMedicine = useMemo(
    () => medicines.find((m) => String(m.id) === String(medicineId)) || null,
    [medicines, medicineId]
  );

  const roleDocConfig = ROLE_DOCUMENT_CONFIG[buyerRole];

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!medicineId) {
      setError('Please select a specialty medicine.');
      return;
    }
    if (!selectedFile) {
      setError(`${roleDocConfig.label} is required before submitting.`);
      return;
    }

    const formData = new FormData();
    formData.append('medicineId', medicineId);
    formData.append('buyerName', buyerName.trim());
    formData.append('buyerEmail', buyerEmail.trim());
    formData.append('country', country.trim());
    formData.append('quantity', quantity);
    formData.append('buyerRole', buyerRole);
    formData.append('document', selectedFile);

    setSubmitting(true);
    try {
      const result = await submitRfq(formData);
      setSubmittedResult({ trackingId: result.trackingId, rfq: result.rfq });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit RFQ.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleResetForAnother() {
    setSubmittedResult(null);
    setBuyerName('');
    setBuyerEmail('');
    setCountry('');
    setQuantity('2');
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setError(null);
  }

  return (
    <section className="max-w-[960px] mx-auto space-y-4">
      {/* Compact Header + Submit / Track Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[var(--border-hairline)] pb-3.5">
        <div className="space-y-0.5">
          <h1 className="text-[24px] sm:text-[26px] font-medium tracking-[-0.02em] leading-[1.2] text-[var(--ink-primary)]">
            {mode === 'submit' ? 'Request Specialty Quote' : 'Track & Accept Quote'}
          </h1>
          <p className="text-[14px] text-[var(--ink-secondary)]">
            {mode === 'submit'
              ? 'Enter buyer details and compliance documentation to receive a tracking ID.'
              : 'Look up your tracking ID to review pharmacist pricing or accept a quote.'}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="RFQ workflow mode"
          className="inline-flex items-center p-0.5 rounded-[8px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)] shrink-0 self-start sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'submit'}
            onClick={() => setMode('submit')}
            className={`interactive-surface h-8 px-3 rounded-[6px] text-[13px] font-medium ${
              mode === 'submit'
                ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            Submit RFQ
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'track'}
            onClick={() => setMode('track')}
            className={`interactive-surface h-8 px-3 rounded-[6px] text-[13px] font-medium inline-flex items-center gap-1.5 ${
              mode === 'track'
                ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Search className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Track RFQ</span>
          </button>
        </div>
      </div>

      {mode === 'track' ? (
        <TrackRfqPanel initialTrackingId={initialTrackId || submittedResult?.trackingId || 'RFQ-1004'} />
      ) : submittedResult ? (
        <div className="max-w-[680px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[12px] p-5 sm:p-6 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-[8px] bg-[var(--status-approved-bg)] border border-[var(--status-approved-border)] text-[var(--status-approved-ink)] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" strokeWidth={1.6} />
            </div>
            <div>
              <h2 className="text-[18px] font-semibold text-[var(--ink-primary)]">
                Quote request submitted
              </h2>
              <p className="text-[13px] text-[var(--ink-secondary)]">
                Your document has been saved and queued for pharmacist verification.
              </p>
            </div>
          </div>

          <div className="bg-[var(--bg-subtle)] border border-[var(--border-hairline)] rounded-[8px] p-3.5 flex items-center justify-between gap-3">
            <div>
              <p className="text-[12px] text-[var(--ink-muted)]">Tracking ID</p>
              <p className="font-mono-tabular text-[20px] font-semibold text-[var(--ink-primary)]">
                {submittedResult.trackingId}
              </p>
            </div>
            <span className="inline-flex items-center h-6 px-2.5 rounded-[6px] border border-[var(--status-pending-border)] bg-[var(--status-pending-bg)] text-[var(--status-pending-ink)] text-[12px] font-medium">
              {submittedResult.rfq.status}
            </span>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px] border-t border-[var(--border-hairline)] pt-4">
            <div>
              <dt className="text-[12px] text-[var(--ink-muted)]">Requested Medicine</dt>
              <dd className="font-medium text-[var(--ink-primary)] mt-0.5">
                {submittedResult.rfq.medicine_brand_name} {submittedResult.rfq.medicine_strength_pack}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-[var(--ink-muted)]">Quantity</dt>
              <dd className="font-mono-tabular text-[var(--ink-primary)] mt-0.5">
                {submittedResult.rfq.quantity} {submittedResult.rfq.medicine_unit_label}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-[var(--ink-muted)]">Buyer &amp; Country</dt>
              <dd className="text-[var(--ink-primary)] mt-0.5">
                {submittedResult.rfq.buyer_name} ({submittedResult.rfq.buyer_role}) —{' '}
                {submittedResult.rfq.country}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-[var(--ink-muted)]">
                Submitted {submittedResult.rfq.document_label}
              </dt>
              <dd className="font-mono-tabular text-[var(--ink-primary)] mt-0.5 break-all">
                {submittedResult.rfq.document_filename}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[var(--border-hairline)]">
            <Link
              href={`/rfq/${submittedResult.trackingId}`}
              className="interactive-surface inline-flex items-center gap-2 h-9 px-4 rounded-[8px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-[13px] font-medium"
            >
              <Search className="w-4 h-4" strokeWidth={1.5} />
              <span>Track {submittedResult.trackingId}</span>
            </Link>
            <Link
              href="/admin"
              className="interactive-surface inline-flex items-center gap-2 h-9 px-3.5 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[13px] font-medium text-[var(--ink-primary)]"
            >
              <ClipboardCheck className="w-4 h-4" strokeWidth={1.5} />
              <span>Open Pharmacist Desk</span>
            </Link>
            <button
              type="button"
              onClick={handleResetForAnother}
              className="interactive-surface inline-flex items-center h-9 px-3 text-[13px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              Submit another
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_290px] gap-5 items-start">
          <form
            onSubmit={handleSubmit}
            className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[12px] p-5 space-y-4"
          >
            {error && (
              <div
                role="alert"
                className="bg-[var(--danger-bg)] border border-[var(--danger-border)] rounded-[8px] p-3 flex items-start gap-2 text-[13px] text-[var(--danger-ink)]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.6} />
                <span>{error}</span>
              </div>
            )}

            {/* Medicine Selection */}
            <div className="space-y-1">
              <label
                htmlFor="rfq-medicine"
                className="block text-[13px] font-medium text-[var(--ink-primary)]"
              >
                Specialty Medicine
              </label>
              <select
                id="rfq-medicine"
                value={medicineId}
                onChange={(e) => setMedicineId(e.target.value)}
                required
                className="w-full h-9 px-3 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] text-[var(--ink-primary)]"
              >
                <option value="" disabled>
                  Select a medicine from catalog
                </option>
                {medicines.map((m) => (
                  <option key={m.id} value={String(m.id)}>
                    {m.brand_name} {m.strength_pack} — {m.generic_name} ({m.storage_condition})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label
                  htmlFor="buyer-name"
                  className="block text-[13px] font-medium text-[var(--ink-primary)]"
                >
                  Buyer Name
                </label>
                <input
                  id="buyer-name"
                  type="text"
                  required
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Full name, hospital, or clinic"
                  className="w-full h-9 px-3 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="buyer-email"
                  className="block text-[13px] font-medium text-[var(--ink-primary)]"
                >
                  Email
                </label>
                <input
                  id="buyer-email"
                  type="email"
                  required
                  value={buyerEmail}
                  onChange={(e) => setBuyerEmail(e.target.value)}
                  placeholder={roleDocConfig.emailPlaceholder}
                  className="w-full h-9 px-3 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="space-y-1">
                <label
                  htmlFor="buyer-country"
                  className="block text-[13px] font-medium text-[var(--ink-primary)]"
                >
                  Country
                </label>
                <input
                  id="buyer-country"
                  type="text"
                  list="country-suggestions"
                  required
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="Destination country"
                  className="w-full h-9 px-3 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                />
                <datalist id="country-suggestions">
                  {SUGGESTED_COUNTRIES.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="rfq-quantity"
                  className="block text-[13px] font-medium text-[var(--ink-primary)]"
                >
                  Quantity (units / packs)
                </label>
                <div className="relative">
                  <input
                    id="rfq-quantity"
                    type="number"
                    min={1}
                    step={1}
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full h-9 pl-3 pr-20 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] font-mono-tabular text-[13px] text-[var(--ink-primary)]"
                  />
                  {selectedMedicine && (
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[12px] text-[var(--ink-muted)] pointer-events-none">
                      {selectedMedicine.unit_label}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="buyer-role"
                  className="block text-[13px] font-medium text-[var(--ink-primary)]"
                >
                  Buyer Role
                </label>
                <select
                  id="buyer-role"
                  value={buyerRole}
                  onChange={(e) => setBuyerRole(e.target.value as BuyerRole)}
                  className="w-full h-9 px-3 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] text-[var(--ink-primary)]"
                >
                  <option value="Patient">Patient</option>
                  <option value="Trade / Hospital">Trade / Hospital</option>
                  <option value="Doctor">Doctor</option>
                </select>
              </div>
            </div>

            {/* Dynamic Compliance Document Upload */}
            <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1.5">
              <label
                htmlFor="compliance-doc"
                className="block text-[13px] font-medium text-[var(--ink-primary)]"
              >
                {roleDocConfig.label}
              </label>
              <p className="text-[12px] text-[var(--ink-secondary)] leading-snug">
                {roleDocConfig.helper}
              </p>

              <input
                ref={fileInputRef}
                id="compliance-doc"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.doc,.docx"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  setSelectedFile(file);
                  if (file) setError(null);
                }}
                className="sr-only"
              />

              {!selectedFile ? (
                <label
                  htmlFor="compliance-doc"
                  className="interactive-surface cursor-pointer flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[8px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-hover)] hover:bg-[var(--bg-subtle)]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileUp className="w-4 h-4 text-[var(--ink-secondary)] shrink-0" strokeWidth={1.5} />
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[var(--ink-primary)]">
                        Choose file to upload
                      </p>
                      <p className="text-[11px] text-[var(--ink-muted)] font-mono-tabular truncate">
                        e.g., {roleDocConfig.sampleHint} · Max 10 MB
                      </p>
                    </div>
                  </div>
                  <span className="h-7 px-2.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[12px] font-medium text-[var(--ink-primary)] inline-flex items-center shrink-0">
                    Browse
                  </span>
                </label>
              ) : (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-[var(--accent-ink)] shrink-0" strokeWidth={1.6} />
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[var(--ink-primary)] truncate">
                        {selectedFile.name}
                      </p>
                      <p className="text-[11px] font-mono-tabular text-[var(--ink-muted)]">
                        {Math.max(1, Math.round(selectedFile.size / 1024))} KB
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    aria-label="Remove attached file"
                    className="interactive-surface h-7 w-7 rounded-[6px] flex items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
                  >
                    <X className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                </div>
              )}
            </div>

            <div className="pt-1 flex items-center justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="interactive-surface h-9 px-5 rounded-[8px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 text-white text-[13px] font-medium active:scale-[0.99]"
              >
                {submitting ? 'Submitting RFQ...' : 'Submit Quote Request'}
              </button>
            </div>
          </form>

          {/* Side Summary Panel for Selected Formulation */}
          <aside className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[12px] p-4 space-y-3">
            <h2 className="text-[13px] font-semibold text-[var(--ink-primary)]">
              Selected Formulation
            </h2>
            {selectedMedicine ? (
              <div className="space-y-3 text-[13px]">
                <div>
                  <p className="font-mono-tabular text-[11px] text-[var(--ink-muted)]">
                    {selectedMedicine.sku}
                  </p>
                  <p className="text-[15px] font-semibold text-[var(--ink-primary)] mt-0.5">
                    {selectedMedicine.brand_name} {selectedMedicine.strength_pack}
                  </p>
                  <p className="text-[var(--ink-secondary)]">{selectedMedicine.generic_name}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <StorageBadge condition={selectedMedicine.storage_condition} variant="detail" />
                  <SupplyBadge supplyType={selectedMedicine.supply_type} />
                </div>

                <div className="pt-2.5 border-t border-[var(--border-hairline)] space-y-1 text-[12px] text-[var(--ink-secondary)]">
                  <p>
                    <span className="text-[var(--ink-muted)]">Manufacturer: </span>
                    {selectedMedicine.manufacturer}
                  </p>
                  <p>
                    <span className="text-[var(--ink-muted)]">Therapeutic area: </span>
                    {selectedMedicine.therapeutic_area}
                  </p>
                  {selectedMedicine.regulatory_note && (
                    <p className="pt-1 text-[12px] text-[var(--ink-muted)] leading-relaxed">
                      {selectedMedicine.regulatory_note}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-[13px] text-[var(--ink-muted)]">
                Choose a formulation to inspect its storage and regulatory profile.
              </p>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}
