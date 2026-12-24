# GNH Pharma RFQ Portal

A clean, modular full-stack web application for specialty pharmaceutical sourcing, role-based compliance document intake, and pharmacist quote review.

## Architecture

- **Frontend (`frontend/`)**: Next.js 15 (App Router), TypeScript, Tailwind CSS, Lucide icons, `IBM Plex Sans` + `IBM Plex Mono`.
  - `/` — **Specialty Medicine Catalog**: Searchable list of 12 specialty medicines (Cold Chain `2–8°C` and `Ambient`), filterable by storage condition and supply type (`Named Patient`, `Orphan Drug`, `Standard`), with direct `"Request Quote"` pre-fill links.
  - `/rfq` — **Submit RFQ Form**: Pre-fills selected medicine, collects buyer details and quantity, dynamically adapts the compliance document upload label and helper text by Buyer Role (`Patient`, `Trade / Hospital`, `Doctor`), persists the uploaded file and RFQ in SQLite, and returns a generated tracking ID (e.g., `RFQ-1005`).
  - `/admin` — **Pharmacist Review Desk**: Filter tabs (`All`, `Pending Review`, `Quoted`, `Approved`), live counts, split-pane review drawer with buyer details, downloadable compliance document, currency/price estimator (`USD` / `INR`), cold-chain shipping note templates, `"Send Quote"`, and `"Mark as Approved"`.
- **Backend (`backend/`)**: Node.js + Express REST API using Node's built-in `node:sqlite` (`DatabaseSync`) and `multer` for multipart document uploads.
  - `GET /api/health`
  - `GET /api/medicines` (`?q=&storage=&supplyType=`)
  - `GET /api/medicines/:id`
  - `GET /api/rfqs` (`?status=`)
  - `GET /api/rfqs/:id`
  - `GET /api/rfqs/:id/document`
  - `POST /api/rfqs`
  - `PATCH /api/rfqs/:id/quote`
  - `PATCH /api/rfqs/:id/approve`

## Quick Start

1. **Install dependencies** (requires Node.js 22.5+ / 24+):
   ```bash
   npm run install:all
   ```

2. **Seed the SQLite database** (12 specialty medicines + 4 sample RFQs):
   ```bash
   npm run seed
   ```

3. **Run both backend (`:4000`) and frontend (`:3000`)**:
   ```bash
   npm run dev
   ```

   Or run them individually:
   - Backend: `npm run dev:backend`
   - Frontend: `npm run dev:frontend`

4. **Demo flow**:
   - Open `http://localhost:3000` to browse and search the 12 specialty medicines.
   - Click **Request Quote** on any medicine (e.g., `Keytruda 100mg/4ml`) and switch **Buyer Role** between `Patient`, `Trade / Hospital`, and `Doctor` to see the dynamic compliance document prompt.
   - Submit an RFQ to receive a tracking ID (e.g., `RFQ-1005`), then switch to **Pharmacist Desk** (`/admin`) to review the document, enter an estimated price and shipping note, send the quote, and accept/dispatch via `/rfq/[trackingCode]`.

## Deploying for Free (Vercel + Render)

1. **Backend (`backend/`) on Render Free Web Service** (no Blueprint required):
   - In Render → **New +** → **Web Service** → connect `Dinesh2112/GNH`.
   - **Root Directory**: `backend`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Instance Type**: `Free`
   - **Env Var**: `NODE_VERSION` = `24.13.0`
2. **Frontend (`frontend/`) on Vercel Hobby (Free)**:
   - In Vercel → **Add New Project** → import `Dinesh2112/GNH`.
   - **Root Directory**: `frontend`
   - **Env Var**: `BACKEND_INTERNAL_URL` = `https://<your-backend-service>.onrender.com`

