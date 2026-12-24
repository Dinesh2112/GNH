import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, initSchema, UPLOADS_DIR } from './db.js';

const MEDICINES = [
  {
    sku: 'GNH-ONC-101',
    brand_name: 'Keytruda',
    generic_name: 'Pembrolizumab',
    strength_pack: '100mg/4ml',
    manufacturer: 'MSD (Merck Sharp & Dohme)',
    therapeutic_area: 'Oncology · PD-1 Inhibitor',
    storage_condition: 'Cold Chain 2–8°C',
    supply_type: 'Named Patient',
    unit_label: 'vials',
    regulatory_note: 'Single-dose vial; keep refrigerated and protect from light. Do not freeze.',
  },
  {
    sku: 'GNH-END-102',
    brand_name: 'Saxenda',
    generic_name: 'Liraglutide',
    strength_pack: '6mg/3ml',
    manufacturer: 'Novo Nordisk',
    therapeutic_area: 'Endocrinology · GLP-1 Agonist',
    storage_condition: 'Cold Chain 2–8°C',
    supply_type: 'Standard',
    unit_label: 'pens',
    regulatory_note: 'Store unused pens at 2°C–8°C. Do not store with needle attached.',
  },
  {
    sku: 'GNH-IMM-103',
    brand_name: 'Stelara',
    generic_name: 'Ustekinumab',
    strength_pack: '90mg',
    manufacturer: 'Janssen Biotech',
    therapeutic_area: 'Immunology · IL-12/23 Inhibitor',
    storage_condition: 'Cold Chain 2–8°C',
    supply_type: 'Named Patient',
    unit_label: 'syringes',
    regulatory_note: 'Requires validated cold-chain lane with continuous temperature logging.',
  },
  {
    sku: 'GNH-OPH-104',
    brand_name: 'Vyzulta',
    generic_name: 'Latanoprostene bunod',
    strength_pack: '2.5ml',
    manufacturer: 'Bausch + Lomb',
    therapeutic_area: 'Ophthalmology · Glaucoma',
    storage_condition: 'Cold Chain 2–8°C',
    supply_type: 'Named Patient',
    unit_label: 'bottles',
    regulatory_note: 'Unopened bottle stored refrigerated 2°C–8°C prior to dispensing.',
  },
  {
    sku: 'GNH-HEM-105',
    brand_name: 'Wilate',
    generic_name: 'Von Willebrand Factor / Coagulation Factor VIII',
    strength_pack: '500IU+500IU',
    manufacturer: 'Octapharma',
    therapeutic_area: 'Hematology · Coagulation Factor',
    storage_condition: 'Cold Chain 2–8°C',
    supply_type: 'Orphan Drug',
    unit_label: 'vials',
    regulatory_note: 'Plasma-derived biologic; cold-chain GDP packaging with diluent included.',
  },
  {
    sku: 'GNH-END-106',
    brand_name: 'Mounjaro KwikPen',
    generic_name: 'Tirzepatide',
    strength_pack: '5mg',
    manufacturer: 'Eli Lilly',
    therapeutic_area: 'Endocrinology · GIP/GLP-1 Agonist',
    storage_condition: 'Cold Chain 2–8°C',
    supply_type: 'Standard',
    unit_label: 'KwikPens',
    regulatory_note: 'Ship in insulated 2–8°C gel-pack shipper; avoid freezing.',
  },
  {
    sku: 'GNH-NEU-107',
    brand_name: 'Ocrevus',
    generic_name: 'Ocrelizumab',
    strength_pack: '300mg/10ml',
    manufacturer: 'Roche / Genentech',
    therapeutic_area: 'Neurology · Multiple Sclerosis',
    storage_condition: 'Cold Chain 2–8°C',
    supply_type: 'Named Patient',
    unit_label: 'vials',
    regulatory_note: 'Hospital infusion center coordination and active thermal data logger required.',
  },
  {
    sku: 'GNH-IMM-108',
    brand_name: 'Thymogam',
    generic_name: 'Equine Anti-Thymocyte Globulin',
    strength_pack: '250mg/5ml',
    manufacturer: 'Bharat Serums and Vaccines',
    therapeutic_area: 'Transplant & Hematology · Immunosuppressant',
    storage_condition: 'Cold Chain 2–8°C',
    supply_type: 'Orphan Drug',
    unit_label: 'vials',
    regulatory_note: 'Critical-care biologic; verify batch CoA and cold-chain transit duration.',
  },
  {
    sku: 'GNH-ONC-109',
    brand_name: 'Tagrisso',
    generic_name: 'Osimertinib',
    strength_pack: '80mg (30 Tablets)',
    manufacturer: 'AstraZeneca',
    therapeutic_area: 'Oncology · EGFR TKI',
    storage_condition: 'Ambient',
    supply_type: 'Standard',
    unit_label: 'packs',
    regulatory_note: 'Store at controlled room temperature 20°C–25°C in original blister pack.',
  },
  {
    sku: 'GNH-HEM-110',
    brand_name: 'Revlimid',
    generic_name: 'Lenalidomide',
    strength_pack: '25mg (21 Capsules)',
    manufacturer: 'Bristol Myers Squibb',
    therapeutic_area: 'Hematology · Multiple Myeloma',
    storage_condition: 'Ambient',
    supply_type: 'Orphan Drug',
    unit_label: 'packs',
    regulatory_note: 'Controlled REMS/named-patient dispensing documentation required.',
  },
  {
    sku: 'GNH-HEM-111',
    brand_name: 'Jakavi',
    generic_name: 'Ruxolitinib',
    strength_pack: '15mg (56 Tablets)',
    manufacturer: 'Novartis',
    therapeutic_area: 'Hematology · Myelofibrosis',
    storage_condition: 'Ambient',
    supply_type: 'Named Patient',
    unit_label: 'packs',
    regulatory_note: 'Ambient GDP transit; keep dry below 30°C.',
  },
  {
    sku: 'GNH-NEU-112',
    brand_name: 'Spinraza',
    generic_name: 'Nusinersen',
    strength_pack: '12mg/5ml',
    manufacturer: 'Biogen',
    therapeutic_area: 'Neurology · Spinal Muscular Atrophy',
    storage_condition: 'Cold Chain 2–8°C',
    supply_type: 'Orphan Drug',
    unit_label: 'vials',
    regulatory_note: 'Intrathecal orphan therapy; priority air cold-chain + dual data logger.',
  },
];

function writeSampleDocument(filename, lines) {
  const target = path.join(UPLOADS_DIR, filename);
  fs.writeFileSync(target, lines.join('\n'), 'utf8');
  return filename;
}

export function seedDatabase({ reset = false } = {}) {
  initSchema({ resetRfqs: reset });

  if (reset) {
    db.exec('DELETE FROM rfqs;');
    db.exec('DELETE FROM medicines;');
    db.exec("DELETE FROM sqlite_sequence WHERE name IN ('medicines', 'rfqs');");
  }

  const existingMeds = db.prepare('SELECT COUNT(*) AS count FROM medicines').get();
  if (Number(existingMeds?.count || 0) > 0 && !reset) {
    return { seeded: false };
  }

  const insertMed = db.prepare(`
    INSERT INTO medicines (
      sku, brand_name, generic_name, strength_pack, manufacturer,
      therapeutic_area, storage_condition, supply_type, unit_label, regulatory_note
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const skuToId = new Map();
  for (const med of MEDICINES) {
    const res = insertMed.run(
      med.sku,
      med.brand_name,
      med.generic_name,
      med.strength_pack,
      med.manufacturer,
      med.therapeutic_area,
      med.storage_condition,
      med.supply_type,
      med.unit_label,
      med.regulatory_note
    );
    skuToId.set(med.sku, Number(res.lastInsertRowid));
  }

  const sampleRfqs = [
    {
      tracking_id: 'RFQ-1001',
      sku: 'GNH-NEU-107',
      buyer_name: 'Dr. Helena Lindqvist',
      buyer_email: 'h.lindqvist@nordicneuro-demo.se',
      country: 'Sweden',
      quantity: 2,
      buyer_role: 'Doctor',
      document_label: 'Medical Registration Certificate',
      document_filename: 'medical_reg_cert_lindqvist_se.txt',
      status: 'Approved',
      drug_cost: 10850,
      shipping_cost: 550,
      estimated_price: 11400,
      currency: 'USD',
      shipping_note:
        'Validated Cold Chain Box + Data Logger required; named-patient export invoice and CoA enclosed.',
      quote_version: 1,
      rejection_reason: null,
      created_at: '2026-12-20 11:05:00',
      quoted_at: '2026-12-20 16:25:00',
      approved_at: '2026-12-21 10:00:00',
      dispatched_at: null,
    },
    {
      tracking_id: 'RFQ-1002',
      sku: 'GNH-HEM-105',
      buyer_name: 'Apollo Specialty Procurement Desk',
      buyer_email: 'procurement@apollohosp-demo.org',
      country: 'India',
      quantity: 12,
      buyer_role: 'Trade / Hospital',
      document_label: 'Drug License',
      document_filename: 'form_20b_21b_drug_license_apollo.txt',
      status: 'Quoted',
      drug_cost: 452000,
      shipping_cost: 16000,
      estimated_price: 468000,
      currency: 'INR',
      shipping_note:
        'Validated Cold Chain Box + Data Logger required (2–8°C 72h passive shipper, Mumbai hub dispatch).',
      quote_version: 1,
      rejection_reason: null,
      created_at: '2026-12-21 14:40:00',
      quoted_at: '2026-12-21 17:10:00',
      approved_at: null,
      dispatched_at: null,
    },
    {
      tracking_id: 'RFQ-1003',
      sku: 'GNH-ONC-101',
      buyer_name: 'Aarav Kulkarni',
      buyer_email: 'aarav.kulkarni@example.org',
      country: 'United Arab Emirates',
      quantity: 4,
      buyer_role: 'Patient',
      document_label: "Doctor's Prescription",
      document_filename: 'prescription_keytruda_kulkarni.txt',
      status: 'Pending Review',
      drug_cost: null,
      shipping_cost: null,
      estimated_price: null,
      currency: 'USD',
      shipping_note: null,
      quote_version: 0,
      rejection_reason: null,
      created_at: '2026-12-22 09:15:00',
      quoted_at: null,
      approved_at: null,
      dispatched_at: null,
    },
    {
      tracking_id: 'RFQ-1004',
      sku: 'GNH-ONC-109',
      buyer_name: 'Nairobi Oncology Centre Pharmacy',
      buyer_email: 'rx-import@nairobioncology-demo.ke',
      country: 'Kenya',
      quantity: 6,
      buyer_role: 'Trade / Hospital',
      document_label: 'Drug License',
      document_filename: 'ppb_import_drug_license_kenya.txt',
      status: 'Quoted',
      drug_cost: 7650,
      shipping_cost: 350,
      estimated_price: 8000,
      currency: 'USD',
      shipping_note:
        'Insulated ambient tamper-evident export pack (15–25°C) with batch CoA and priority air courier.',
      quote_version: 1,
      rejection_reason: null,
      created_at: '2026-12-24 08:30:00',
      quoted_at: '2026-12-24 11:45:00',
      approved_at: null,
      dispatched_at: null,
    },
  ];

  const insertRfq = db.prepare(`
    INSERT INTO rfqs (
      tracking_id, medicine_id, buyer_name, buyer_email, country, quantity,
      buyer_role, document_label, document_filename, document_stored_name,
      status, drug_cost, shipping_cost, estimated_price, currency, shipping_note,
      quote_version, rejection_reason, created_at, quoted_at, approved_at, dispatched_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const r of sampleRfqs) {
    const storedName = writeSampleDocument(`seed-${r.document_filename}`, [
      'GNH Pharma RFQ Portal — Sample Supporting Compliance Document',
      `Tracking ID: ${r.tracking_id}`,
      `Buyer: ${r.buyer_name} (${r.buyer_role})`,
      `Country: ${r.country}`,
      `Document Type: ${r.document_label}`,
      `Original Filename: ${r.document_filename}`,
      'Note: Seeded demonstration file for interview walkthrough.',
    ]);

    insertRfq.run(
      r.tracking_id,
      skuToId.get(r.sku),
      r.buyer_name,
      r.buyer_email,
      r.country,
      r.quantity,
      r.buyer_role,
      r.document_label,
      r.document_filename,
      storedName,
      r.status,
      r.drug_cost,
      r.shipping_cost,
      r.estimated_price,
      r.currency,
      r.shipping_note,
      r.quote_version,
      r.rejection_reason,
      r.created_at,
      r.quoted_at,
      r.approved_at,
      r.dispatched_at
    );
  }

  return { seeded: true, medicines: MEDICINES.length, rfqs: sampleRfqs.length };
}

// Run when invoked directly via `node src/seed.js`
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = seedDatabase({ reset: true });
  console.log(`Seeded ${result.medicines} specialty medicines and ${result.rfqs} sample RFQs.`);
}
