import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const indexPath = path.join(__dirname, 'index.html');

// Serve static assets referenced from the repository (index.html is self-contained)
app.use('/assets/aistudio', express.static(path.join(__dirname, 'public/assets/aistudio')));
app.use('/assets', express.static(path.join(__dirname, 'assets')));
app.use('/src', express.static(path.join(__dirname, 'src')));

// Serve the main self-contained game bundle
app.get('/', (_req, res) => {
  res.sendFile(indexPath);
});

// Fallback for unknown GET paths (compatible with both Express 4 and 5)
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api/')) {
    return res.sendFile(indexPath);
  }
  return next();
});

app.listen(PORT, HOST, () => {
  console.log(`Gundam - DUSTIN OVERRIDE listening on http://${HOST}:${PORT}`);
});
