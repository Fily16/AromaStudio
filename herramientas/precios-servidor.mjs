/**
 * Lo que el servidor cobra sale de la web, con una sola fuente: los precios de `public/contenido/belleza.json` y el reparto
 * en Lima (pago al recibir y envío gratis) de `public/contenido/envios.json`. El servidor usa sus propias copias
 * (`belleza-precios.json` y `envios-lima.json`), que se GENERAN con este guion y nunca se editan a mano.
 *
 *   node herramientas/precios-servidor.mjs              comprueba; termina con error si difieren
 *   node herramientas/precios-servidor.mjs --escribir   regenera las copias del servidor
 *
 * Al cambiar un precio o un distrito: editar el archivo de la web, --escribir, y publicar PRIMERO el servidor y después la web.
 * Carpeta del backend: ../backend, o la que diga NUREVIA_BACKEND.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const recursos = join(resolve(RAIZ, process.env.NUREVIA_BACKEND ?? '../backend'), 'src/main/resources');
const leer = (r) => JSON.parse(readFileSync(r, 'utf8'));
const web = (n) => leer(join(RAIZ, 'public/contenido', n));
const { rangos, pagoAlRecibir = false } = web('envios.json');

/** Cada copia: qué lleva, y cómo se nombra cada fila para decir cuál difiere. */
const copias = [
  {
    archivo: 'belleza-precios.json', origen: 'belleza.json', lista: 'productos', clave: (p) => p.slug,
    // Lo que el servidor necesita para cobrar. Sin `precios`: no se puede pedir por la web.
    datos: { productos: web('belleza.json').productos.filter((p) => p.visible).map((p) => ({
      slug: p.slug,
      nombre: `${p.marca} ${p.nombreCorto}${p.tamano ? ` (${p.tamano})` : ''}`,
      ...(p.venta === 'directa' ? { precios: { desde1: p.precios.unidad ?? p.precios.caja6, desde6: p.precios.caja6, desde12: p.precios.caja12 } } : {}),
    })) },
  },
  {
    archivo: 'envios-lima.json', origen: 'envios.json', lista: 'rangos', clave: (r) => r.distritos[0],
    datos: { pagoAlRecibir, rangos: rangos.map(({ gratisDesde, distritos }) => ({ gratisDesde, distritos })) },
  },
];

if (!existsSync(recursos)) {
  console.log(`No está la carpeta del servidor (${recursos}): no hay nada que comparar.`);
} else if (rangos.some((r) => !(r.gratisDesde > 0))) {
  console.error('Falta `gratisDesde` en algún rango de public/contenido/envios.json.');
  process.exitCode = 1;
} else if (process.argv.includes('--escribir')) {
  for (const { archivo, origen, datos } of copias) {
    writeFileSync(join(recursos, archivo), JSON.stringify({ _: `GENERADO desde pagina-web/public/contenido/${origen} con herramientas/precios-servidor.mjs. No editar a mano.`, ...datos }, null, 2) + '\n');
    console.log(`Listo: ${join(recursos, archivo)}`);
  }
} else {
  const fallas = copias.flatMap(({ archivo, lista, clave, datos }) => {
    const ruta = join(recursos, archivo), suyo = existsSync(ruta) ? leer(ruta) : {};
    const filas = (d) => new Map((d[lista] ?? []).map((x) => [clave(x), JSON.stringify(x)])), a = filas(datos), b = filas(suyo);
    const general = datos.pagoAlRecibir === suyo.pagoAlRecibir ? [] : [`pagoAlRecibir\n  web:      ${datos.pagoAlRecibir}\n  servidor: ${suyo.pagoAlRecibir}`];
    return [...general, ...[...new Set([...a.keys(), ...b.keys()])].filter((k) => a.get(k) !== b.get(k))
      .map((k) => `${k}\n  web:      ${a.get(k) ?? 'no está'}\n  servidor: ${b.get(k) ?? 'no está'}`)];
  });
  if (fallas.length) {
    console.error(`La web y el servidor no coinciden:\n${fallas.join('\n')}\nArreglo: node herramientas/precios-servidor.mjs --escribir`);
    process.exitCode = 1;
  } else console.log(`Precios y reparto iguales en la web y en el servidor (${copias[0].datos.productos.length} productos).`);
}
