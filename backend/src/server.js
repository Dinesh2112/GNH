import express from 'express';
import cors from 'cors';
import './db.js';
import { seedDatabase } from './seed.js';
import medicinesRouter from './routes/medicines.js';
import rfqsRouter from './routes/rfqs.js';

// Automatically populate catalog & sample RFQs on a fresh cloud deployment
const seedResult = seedDatabase({ reset: false });
if (seedResult.seeded) {
  console.log(`Auto-seeded ${seedResult.medicines} medicines and ${seedResult.rfqs} sample RFQs.`);
}

const app = express();
const PORT = Number(process.env.PORT || 4000);

const corsOrigin = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim())
  : true;

app.use(
  cors({
    origin: corsOrigin,
    methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
  })
);
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'gnh-rfq-backend', timestamp: new Date().toISOString() });
});

app.use('/api/medicines', medicinesRouter);
app.use('/api/rfqs', rfqsRouter);

app.use((err, _req, res, _next) => {
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Uploaded document exceeds the 10 MB size limit.' });
  }
  console.error(err);
  return res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, () => {
  console.log(`GNH Pharma RFQ API listening on http://localhost:${PORT}`);
});
