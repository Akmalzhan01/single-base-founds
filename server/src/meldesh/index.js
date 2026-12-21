// Мелдеш: meldesh-test.karavan-ihlas.com (сыноо), кийин meldesh.karavan-ihlas.com
//  - API: /api/meldesh/...  (катышуучулар) жана /api/meldesh/admin/... (админ)
//  - Сайт: репонун meldesh/ папкасындагы React колдонмосу (meldesh/dist), домен боюнча ажыратылат.
// Жергиликтүү текшерүү: http://meldesh-test.localhost:5000 (адегенде `npm run build --prefix meldesh`)
const fs = require('fs');
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const coins = require('./coins');

const DIST = path.join(__dirname, '../../../meldesh/dist');
const HOSTS = (process.env.MELDESH_HOSTS
  || 'meldesh-test.karavan-ihlas.com,meldesh.karavan-ihlas.com,meldesh-test.localhost,meldesh.localhost')
  .split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);

// Тыйын системасына чейин бүткөн аракеттерге тыйын берүү (сервер ачылганда бир жолу)
const backfillCoins = () => coins.backfill()
  .then((n) => { if (n) console.log(`[meldesh] coins backfill: ${n} attempts`); })
  .catch((err) => console.error('[meldesh] coins backfill failed:', err.message));
if (mongoose.connection.readyState === 1) backfillCoins();
else mongoose.connection.once('open', backfillCoins);

const api = express.Router();
api.use('/zukko', require('./zukko/routes')); // «Зукко» журналы (өзүнүн /admin бөлүгү менен)
api.use('/admin', require('./adminRoutes'));
api.use('/', require('./publicRoutes'));
api.use((req, res) => res.status(404).json({ success: false, message: 'not_found' }));

const site = express.Router();
site.use('/assets', express.static(path.join(DIST, 'assets'), { maxAge: '365d', immutable: true }));
site.get('/robots.txt', (req, res) => {
  res.type('text/plain').send('User-agent: *\nDisallow: /admin\nDisallow: /cabinet\nDisallow: /stage/\n');
});
site.use(express.static(DIST, { index: false, maxAge: '1d' }));
site.use((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.sendStatus(404);
  const index = path.join(DIST, 'index.html');
  if (!fs.existsSync(index)) return res.status(503).type('text').send('Meldesh build not found: npm run build --prefix meldesh');
  res.setHeader('Cache-Control', 'no-cache');
  return res.sendFile(index);
});

const hostRouter = (req, res, next) => {
  const host = (req.hostname || '').toLowerCase();
  if (!HOSTS.includes(host) || req.path.startsWith('/api/')) return next();
  return site(req, res, next);
};

module.exports = { api, hostRouter };
