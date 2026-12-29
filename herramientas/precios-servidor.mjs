/**
 * Precios de belleza: una sola fuente, `public/contenido/belleza.json`. El servidor cobra con su propia copia
 * (`belleza-precios.json`, dentro del backend), que se GENERA con este guion y nunca se edita a mano.
 *
 *   node herramientas/precios-servidor.mjs              comprueba; termina con error si difieren
 *   node herramientas/precios-servidor.mjs --escribir   regenera la copia del servidor
 *
 * Al cambiar un precio: editar belleza.json, --escribir, y publicar PRIMERO el servidor y después la web.
 * Carpeta del backend: ../backend, o la que diga NUREVIA_BACKEND.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const backend = resolve(RAIZ, process.env.NUREVIA_BACKEND ?? '../backend');
const destino = join(backend, 'src/main/resources/belleza-precios.json');
const leer = (r) => JSON.parse(readFileSync(r, 'utf8'));

/** Lo que el servidor necesita para cobrar. Sin `precios`: no se puede pedir por la web. */
const deLaWeb = leer(join(RAIZ, 'public/contenido/belleza.json')).productos.filter((p) => p.visible).map((p) => ({
  slug: p.slug,
  nombre: `${p.marca} ${p.nombreCorto}${p.tamano ? ` (${p.tamano})` : ''}`,
  ...(p.venta === 'directa' ? { precios: { desde1: p.precios.unidad ?? p.precios.caja6, desde6: p.precios.caja6, desde12: p.precios.caja12 } } : {}),
}));

if (!existsSync(join(backend, 'src/main/resources'))) {
  console.log(`No está la carpeta del servidor (${backend}): no hay nada que comparar.`);
} else if (process.argv.includes('--escribir')) {
  writeFileSync(destino, JSON.stringify({
    _: 'GENERADO desde pagina-web/public/contenido/belleza.json con herramientas/precios-servidor.mjs. No editar a mano.',
    productos: deLaWeb,
  }, null, 2) + '\n');
  console.log(`Listo: ${deLaWeb.length} productos en ${destino}`);
} else {
  const delServidor = existsSync(destino) ? leer(destino).productos : [];
  const ver = (p) => (p ? JSON.stringify(p) : 'no está');
  const fallas = [...new Set([...deLaWeb, ...delServidor].map((p) => p.slug))].flatMap((slug) => {
    const a = ver(deLaWeb.find((p) => p.slug === slug)), b = ver(delServidor.find((p) => p.slug === slug));
    return a === b ? [] : [`${slug}\n  web:      ${a}\n  servidor: ${b}`];
  });
  if (fallas.length) {
    console.error(`Los precios de la web y del servidor no coinciden:\n${fallas.join('\n')}\nArreglo: node herramientas/precios-servidor.mjs --escribir`);
    process.exitCode = 1;
  } else console.log(`Precios iguales en la web y en el servidor (${deLaWeb.length} productos).`);
}
