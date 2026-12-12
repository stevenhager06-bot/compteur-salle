// Petit serveur pour tester la page web sur un ordinateur : node scripts/serveur-local.js
// Puis ouvrir http://localhost:8080 (la caméra marche sur localhost sans https).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = fileURLToPath(new URL('../www/', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.tflite': 'application/octet-stream',
};
const PORT = Number(process.env.PORT || 8080);

createServer(async (req, res) => {
  let chemin = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (chemin.endsWith('/')) chemin += 'index.html';
  const fichier = normalize(join(RACINE, chemin));
  if (!fichier.startsWith(RACINE)) return res.writeHead(403).end();
  try {
    const contenu = await readFile(fichier);
    res.writeHead(200, { 'Content-Type': TYPES[extname(fichier)] || 'application/octet-stream' }).end(contenu);
  } catch {
    res.writeHead(404).end('introuvable');
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Compteur de salle : http://localhost:${PORT}`));
