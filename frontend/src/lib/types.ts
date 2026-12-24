export type StorageCondition = 'Cold Chain 2–8°C' | 'Ambient';
export type SupplyType = 'Named Patient' | 'Orphan Drug' | 'Standard';
export type BuyerRole = 'Patient' | 'Trade / Hospital' | 'Doctor';
export type RfqStatus =
  | 'Pending Review'
  | 'Document Rejected'
  | 'Quoted'
  | 'Approved'
  | 'Dispatched';
export type Currency = 'USD' | 'INR';

export interface Medicine {
  id: number;
  sku: string;
  brand_name: string;
  generic_name: string;
  strength_pack: string;
  manufacturer: string;
  therapeutic_area: string;
  storage_condition: StorageCondition;
  supply_type: SupplyType;
  unit_label: string;
  regulatory_note: string | null;
}

export interface Rfq {
  id: number;
  tracking_id: string;
  medicine_id: number;
  buyer_name: string;
  buyer_email: string;
  country: string;
  quantity: number;
  buyer_role: BuyerRole;
  document_label: string;
  document_filename: string;
  document_stored_name: string | null;
  status: RfqStatus;
  drug_cost: number | null;
  shipping_cost: number | null;
  estimated_price: number | null;
  currency: Currency;
  shipping_note: string | null;
  quote_version: number;
  rejection_reason: string | null;
  created_at: string;
  quoted_at: string | null;
  approved_at: string | null;
  dispatched_at: string | null;
  medicine_sku: string;
  medicine_brand_name: string;
  medicine_generic_name: string;
  medicine_strength_pack: string;
  medicine_manufacturer: string;
  medicine_storage_condition: StorageCondition;
  medicine_supply_type: SupplyType;
  medicine_unit_label: string;
}

export interface RfqCounts {
  All: number;
  'Pending Review': number;
  'Document Rejected': number;
  Quoted: number;
  Approved: number;
  Dispatched: number;
}
