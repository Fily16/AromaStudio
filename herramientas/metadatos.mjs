/**
 * Después de compilar: escribe un index.html por página con su título, descripción e imagen reales,
 * porque WhatsApp, Instagram y Facebook leen el HTML sin ejecutar la tienda.
 * También adelanta lo que esa página va a pedir (su código y la foto de la primera pantalla), para que se vea antes.
 * Se ejecuta solo con `npm run build` (postbuild). Si algo falla, avisa y no corta la publicación.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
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

/** La foto principal, con los mismos tamaños y formatos que elige `n-imagen`: si no coinciden, se descargaría dos veces. */
function adelantarFoto(img, tamanos) {
  if (!img?.anchos) return '';
  const enlace = (src, anchos, media) => `\n  <link rel="preload" as="image" type="image/avif"${media} imagesrcset="${anchos.map((a) => `${src.replace(/-\d+\.webp$/, '')}-${a}.avif ${a}w`).join(', ')}" imagesizes="${tamanos}" fetchpriority="high">`;
  return img.srcMovil && img.anchosMovil
    ? enlace(img.srcMovil, img.anchosMovil, ' media="(max-width: 700px)"') + enlace(img.src, img.anchos, ' media="(min-width: 700.1px)"')
    : enlace(img.src, img.anchos, '');
}

/** El código de la página (se busca por su selector) y lo que importa, si no está ya en el index. */
function adelantarCodigo(base) {
  const leidos = new Map(readdirSync(RAIZ).filter((f) => /^chunk-.*\.js$/.test(f)).map((f) => [f, readFileSync(join(RAIZ, f), 'utf8')]));
  return (selector) => {
    const raiz = [...leidos].find(([, js]) => js.includes(`selectors:[["${selector}"]]`))?.[0];
    const van = new Set();
    const seguir = (f) => {
      if (!f || van.has(f) || base.includes(f) || !leidos.has(f)) return;
      van.add(f);
      for (const m of leidos.get(f).matchAll(/(?:from|import)\s*"\.\/(chunk-[\w-]+\.js)"/g)) seguir(m[1]);
    };
    seguir(raiz);
    return [...van].map((f) => `\n  <link rel="modulepreload" href="${f}">`).join('');
  };
}

try {
  const leer = (f) => JSON.parse(readFileSync(join(RAIZ, 'contenido', f), 'utf8'));
  const base = readFileSync(join(RAIZ, 'index.html'), 'utf8');
  const { paginas, categorias, marcas } = leer('tienda.json');
  const productos = leer('belleza.json').productos.filter((p) => p.visible !== false);
  const general = 'marca/compartir.jpg';
  const codigo = adelantarCodigo(base);
  let n = 0;
  const pagina = (ruta, id, nombre = '', imagen = general, adelanto = '') => {
    const { seo } = paginas[id];
    const poner = (t) => t.replaceAll('{nombre}', nombre);
    const img = existsSync(join(RAIZ, imagen)) ? imagen : general;
    const html = con(base, ruta === '/' ? '/' : ruta, poner(seo.titulo), poner(seo.descripcion), img, nombre || 'Nurevia').replace('</head>', () => `${adelanto}\n</head>`);
    const carpeta = join(RAIZ, ...ruta.split('/').filter(Boolean));
    mkdirSync(carpeta, { recursive: true });
    writeFileSync(join(carpeta, 'index.html'), html);
    n++;
  };
  // Iguales a `tamanos` en ui/tarjeta-producto y en la ficha.
  const FOTO_TARJETA = '(max-width: 719px) 46vw, (max-width: 999px) 31vw, 320px', FOTO_FICHA = '(max-width: 719px) 80vw, 50vw';
  const portada = paginas.inicio.secciones.find((x) => x.id === 'portada')?.imagenes?.principal;
  const primeros = [...productos].sort((a, b) => a.orden - b.orden);
  const lista = (selector, de) => codigo(selector) + de.slice(0, 2).map((p) => adelantarFoto(p.foto, FOTO_TARJETA)).join('');
  // El index de la raíz también responde por las rutas sin página propia (/producto/…, /cart): adelanta según la dirección.
  const texto = (t) => JSON.stringify(t).replace(/<\//g, '<\\/');
  const deInicio = codigo('n-inicio') + adelantarFoto(portada, '100vw');
  pagina('/', 'inicio', '', general, `\n  <script>(function (r) { document.head.insertAdjacentHTML('beforeend', r === '/' ? ${texto(deInicio)} : /^\\/producto\\//.test(r) ? ${texto(codigo('n-perfume'))} : ''); })(location.pathname);</script>`);
  for (const [ruta, id] of Object.entries({
    catalogo: 'catalogo', mayorista: 'mayorista', nosotros: 'nosotros', ayuda: 'ayuda', contacto: 'contacto', 'mi-pedido': 'mi-pedido',
  })) pagina(`/${ruta}`, id, '', general, ruta === 'catalogo' ? lista('n-catalogo', primeros) : '');
  for (const c of categorias) pagina(`/categoria/${c.slug}`, 'categoria', c.nombre, general, lista('n-categoria', primeros.filter((p) => p.categoria === c.slug)));
  for (const m of marcas) pagina(`/marca/${m.slug}`, 'marca', m.nombre);
  for (const p of productos) pagina(`/belleza/${p.slug}`, 'producto', `${p.marca} ${p.nombreCorto}`, `compartir/${p.slug}.jpg`, codigo('n-producto-belleza') + adelantarFoto(p.foto, FOTO_FICHA));
  console.log(`Metadatos para compartir: ${n} páginas en ${SITIO}`);
} catch (e) {
  console.warn('No se escribieron los metadatos por página; queda el index general.', e.message);
}
