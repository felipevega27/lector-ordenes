// Servidor local para desarrollo: sirve /public y ejecuta las funciones de /api
// igual que Vercel, sin necesidad de instalar nada ni iniciar sesión.
//
// Uso:  npm run dev   (lee las variables de .env)

import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('.', import.meta.url));
const PUBLICO = join(RAIZ, 'public');
const PUERTO = Number(process.env.PORT) || 3000;
const LIMITE_CUERPO = 4.5 * 1024 * 1024; // mismo límite que Vercel

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

// Agrega a la respuesta los métodos que Vercel ofrece: res.status().json()
function adaptarRespuesta(res) {
  res.status = (codigo) => {
    res.statusCode = codigo;
    return res;
  };
  res.json = (datos) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(datos));
    return res;
  };
  return res;
}

function leerCuerpo(req) {
  return new Promise((resolve, reject) => {
    const partes = [];
    let total = 0;
    req.on('data', (c) => {
      total += c.length;
      if (total > LIMITE_CUERPO) {
        reject(new Error('cuerpo demasiado grande'));
        req.destroy();
      } else partes.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(partes).toString('utf8')));
    req.on('error', reject);
  });
}

async function atenderApi(req, res, url) {
  const nombre = url.pathname.replace(/^\/api\//, '').replace(/[^a-z0-9-]/gi, '');
  let modulo;
  try {
    modulo = await import(`./api/${nombre}.js`);
  } catch {
    return res.status(404).json({ error: 'Ruta no encontrada.' });
  }

  req.query = Object.fromEntries(url.searchParams);
  if (req.method === 'POST') {
    try {
      const texto = await leerCuerpo(req);
      req.body = texto ? JSON.parse(texto) : {};
    } catch (e) {
      const grande = e.message === 'cuerpo demasiado grande';
      return res.status(grande ? 413 : 400).json({ error: grande ? 'La solicitud es demasiado grande.' : 'JSON inválido.' });
    }
  }
  return modulo.default(req, res);
}

async function atenderArchivo(res, url) {
  const ruta = url.pathname === '/' ? '/index.html' : url.pathname;
  const archivo = normalize(join(PUBLICO, ruta));
  if (!archivo.startsWith(PUBLICO)) return res.status(403).end();
  try {
    const contenido = await readFile(archivo);
    res.setHeader('Content-Type', TIPOS[extname(archivo)] || 'application/octet-stream');
    res.end(contenido);
  } catch {
    res.status(404).end('No encontrado');
  }
}

http
  .createServer(async (req, res) => {
    adaptarRespuesta(res);
    const url = new URL(req.url, `http://${req.headers.host}`);
    try {
      if (url.pathname.startsWith('/api/')) await atenderApi(req, res, url);
      else await atenderArchivo(res, url);
    } catch (e) {
      console.error(e);
      if (!res.headersSent) res.status(500).json({ error: 'Error interno.' });
    }
  })
  .on('error', (e) => {
    if (e.code === 'EADDRINUSE') {
      console.error(`El puerto ${PUERTO} ya está en uso: probablemente el servidor ya está corriendo en otra terminal.`);
      console.error(`Abre http://localhost:${PUERTO} o cierra la otra terminal. También puedes usar otro puerto: $env:PORT=3001; npm run dev`);
      process.exit(1);
    }
    throw e;
  })
  .listen(PUERTO, () => {
    console.log(`Lector de órdenes en http://localhost:${PUERTO}`);
    if (!process.env.REPLICATE_API_TOKEN) console.warn('Aviso: falta REPLICATE_API_TOKEN en .env');
  });
