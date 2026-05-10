import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getBootstrap,
  getDeveloperMonths,
  getDeveloperProfile,
  getManagerSummaries
} from '../src/shared/analysis.js';

const app = express();
const port = process.env.PORT || 3001;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.resolve(__dirname, '..', 'dist');

app.get('/api/health', (_request, response) => {
  response.json({ ok: true });
});

app.get('/api/bootstrap', (_request, response) => {
  response.json(getBootstrap());
});

app.get('/api/profile', (request, response) => {
  const { developerId, month } = request.query;

  if (typeof developerId !== 'string' || typeof month !== 'string') {
    response.status(400).json({ error: 'developerId and month are required.' });
    return;
  }

  try {
    response.json({
      ...getDeveloperProfile(developerId, month),
      months: getDeveloperMonths(developerId)
    });
  } catch (error) {
    response.status(404).json({ error: error.message });
  }
});

app.get('/api/managers', (request, response) => {
  const { month } = request.query;

  if (typeof month !== 'string') {
    response.status(400).json({ error: 'month is required.' });
    return;
  }

  response.json({ month, summaries: getManagerSummaries(month) });
});

if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (_request, response) => {
    response.sendFile(path.join(distPath, 'index.html'));
  });
}

app.listen(port, () => {
  console.log(`DevPulse Compass API running on http://localhost:${port}`);
});