import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const indexPath = path.join(__dirname, 'index.html');

function resolveOrigin(req) {
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  const rawHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  const rawProto = (req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim().toLowerCase();
  const proto = rawProto === 'http' ? 'http' : 'https';
  const host = /^[a-z0-9.-]+(?::\d+)?$/i.test(rawHost) ? rawHost : '';
  return host ? `${proto}://${host}` : '';
}

function sendIndexWithMeta(req, res) {
  const origin = resolveOrigin(req);
  if (!origin) {
    return res.sendFile(indexPath);
  }
  let html = fs.readFileSync(indexPath, 'utf8');
  html = html
    .replaceAll('content="/assets/og-share.jpg"', `content="${origin}/assets/og-share.jpg"`)
    .replaceAll('"image": "/assets/og-share.jpg"', `"image": "${origin}/assets/og-share.jpg"`)
    .replace('<meta property="og:url" content="/" />', `<meta property="og:url" content="${origin}/" />`)
    .replace('<link rel="canonical" href="/" />', `<link rel="canonical" href="${origin}/" />`);
  res.type('html').send(html);
}

// Root-level favicons, touch icons & landscape web app manifest
app.get('/favicon.ico', (_req, res) => {
  res.sendFile(path.join(__dirname, 'assets', 'favicon.ico'));
});
app.get('/apple-touch-icon.png', (_req, res) => {
  res.sendFile(path.join(__dirname, 'assets', 'apple-touch-icon.png'));
});
app.get('/apple-touch-icon-precomposed.png', (_req, res) => {
  res.sendFile(path.join(__dirname, 'assets', 'apple-touch-icon.png'));
});
app.get('/manifest.webmanifest', (_req, res) => {
  res.type('application/manifest+json').json({
    name: 'Gundam - DUSTIN OVERRIDE',
    short_name: 'DUSTIN OVERRIDE',
    description: 'Fast-paced 2D Gundam action side-scroller with Charge Shot, Katana Wave deflect, and Dual Override.',
    start_url: '/',
    display: 'fullscreen',
    orientation: 'landscape',
    background_color: '#0b172a',
    theme_color: '#0b172a',
    icons: [
      { src: '/assets/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
      { src: '/assets/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
    ]
  });
});

// Serve static assets referenced from the repository (index.html is self-contained)
app.use('/assets/aistudio', express.static(path.join(__dirname, 'public/assets/aistudio')));
app.use('/assets', express.static(path.join(__dirname, 'assets')));
app.use('/src', express.static(path.join(__dirname, 'src')));

// Serve the main self-contained game bundle with resolved social share URLs
app.get('/', sendIndexWithMeta);

// Fallback for unknown GET paths (compatible with both Express 4 and 5)
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api/')) {
    return sendIndexWithMeta(req, res);
  }
  return next();
});

app.listen(PORT, HOST, () => {
  console.log(`Gundam - DUSTIN OVERRIDE listening on http://${HOST}:${PORT}`);
});
