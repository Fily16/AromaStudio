/**
 * Después de compilar: escribe un index.html por página con su título, descripción e imagen reales,
 * porque WhatsApp, Instagram y Facebook leen el HTML sin ejecutar la tienda.
 * Se ejecuta solo con `npm run build` (postbuild). Si algo falla, avisa y no corta la publicación.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = process.argv[2] ?? 'dist/paginaweb/browser';
const SITIO = 'https://' + (process.env.VERCEL_PROJECT_PRODUCTION_URL || 'aromastudiope.com');

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function con(base, ruta, titulo, descripcion, imagen, alt) {
  const quitar = /\s*<(?:meta (?:name="description"|property="og:(?:title|description|url|image[^"]*)"|name="twitter:[^"]*")|link rel="canonical")[^>]*>/g;
  const url = SITIO + ruta;
  const img = `${SITIO}/${imagen}`;
  const etiquetas = `
  <meta name="description" content="${esc(descripcion)}">
  <link rel="canonical" href="${url}">
  <meta property="og:title" content="${esc(titulo)}">
  <meta property="og:description" content="${esc(descripcion)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${img}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(alt)}">
  <meta name="twitter:card" content="summary_large_image">`;
  return base.replace(quitar, '').replace(/<title>[^<]*<\/title>/, () => `<title>${esc(titulo)}</title>${etiquetas}`);
}

try {
  const leer = (f) => JSON.parse(readFileSync(join(RAIZ, 'contenido', f), 'utf8'));
  const base = readFileSync(join(RAIZ, 'index.html'), 'utf8');
  const { paginas, categorias, marcas } = leer('tienda.json');
  const productos = leer('belleza.json').productos.filter((p) => p.visible !== false);
  const general = 'marca/compartir.jpg';
  let n = 0;
  const pagina = (ruta, id, nombre = '', imagen = general) => {
    const { seo } = paginas[id];
    const poner = (t) => t.replaceAll('{nombre}', nombre);
    const img = existsSync(join(RAIZ, imagen)) ? imagen : general;
    const html = con(base, ruta === '/' ? '/' : ruta, poner(seo.titulo), poner(seo.descripcion), img, nombre || 'Nurevia');
    const carpeta = join(RAIZ, ...ruta.split('/').filter(Boolean));
    mkdirSync(carpeta, { recursive: true });
    writeFileSync(join(carpeta, 'index.html'), html);
    n++;
  };
  pagina('/', 'inicio');
  for (const [ruta, id] of Object.entries({
    catalogo: 'catalogo', mayorista: 'mayorista', nosotros: 'nosotros', ayuda: 'ayuda', contacto: 'contacto', 'mi-pedido': 'mi-pedido',
  })) pagina(`/${ruta}`, id);
  for (const c of categorias) pagina(`/categoria/${c.slug}`, 'categoria', c.nombre);
  for (const m of marcas) pagina(`/marca/${m.slug}`, 'marca', m.nombre);
  for (const p of productos) pagina(`/belleza/${p.slug}`, 'producto', `${p.marca} ${p.nombreCorto}`, `compartir/${p.slug}.jpg`);
  console.log(`Metadatos para compartir: ${n} páginas en ${SITIO}`);
} catch (e) {
  console.warn('No se escribieron los metadatos por página; queda el index general.', e.message);
}
