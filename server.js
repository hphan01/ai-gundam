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

function isLocalHost(host) {
  return /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::\d+)?$/i.test(host);
}

function resolveOrigin(req) {
  const rawHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  const host = /^[a-z0-9.-]+(?::\d+)?$/i.test(rawHost) ? rawHost : '';
  if (host && !isLocalHost(host)) {
    const rawProto = (req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim().toLowerCase();
    const proto = rawProto === 'http' && !/run\.app$/i.test(host) ? 'http' : 'https';
    return `${proto}://${host}`;
  }
  const envUrl = process.env.SHARED_APP_URL || process.env.APP_URL || '';
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }
  return host ? `http://${host}` : '';
}

function sendIndexWithMeta(req, res) {
  const origin = resolveOrigin(req);
  if (!origin) {
    return res.sendFile(indexPath);
  }
  let html = fs.readFileSync(indexPath, 'utf8');
  html = html
    .replaceAll('https://hphan01.github.io/ai-gundam/assets/share-thumbnail.jpg', `${origin}/assets/share-thumbnail.jpg`)
    .replaceAll('https://hphan01.github.io/ai-gundam/assets/og-share.jpg', `${origin}/assets/share-thumbnail.jpg`)
    .replaceAll('https://hphan01.github.io/ai-gundam/', `${origin}/`)
    .replaceAll('https://hphan01.github.io/ai-gundam', origin)
    .replaceAll('content="/assets/share-thumbnail.jpg"', `content="${origin}/assets/share-thumbnail.jpg"`)
    .replaceAll('href="/assets/share-thumbnail.jpg"', `href="${origin}/assets/share-thumbnail.jpg"`)
    .replaceAll('"image": "/assets/share-thumbnail.jpg"', `"image": "${origin}/assets/share-thumbnail.jpg"`)
    .replaceAll('content="/assets/og-share.jpg"', `content="${origin}/assets/share-thumbnail.jpg"`)
    .replaceAll('"image": "/assets/og-share.jpg"', `"image": "${origin}/assets/share-thumbnail.jpg"`)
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

// Explicit social share thumbnail routes with public caching & CORS headers
app.get(['/assets/share-thumbnail.jpg', '/assets/og-share.jpg', '/share-thumbnail.jpg'], (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.type('image/jpeg').sendFile(path.join(__dirname, 'assets', 'share-thumbnail.jpg'));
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
