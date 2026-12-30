/**
 * Primera pantalla ya pintada dentro del HTML, para ver la página sin esperar a que arranque la tienda.
 * No hay una copia del diseño que mantener: se ejecuta la propia tienda ya compilada (dentro de jsdom, sin red) y se
 * guarda lo que ella dibuja, con sus mismos estilos. La página real la reemplaza en cuanto está lista:
 * `quitarPrevia()` en src/app/tienda/movimiento/previa.ts.
 *   node herramientas/previas.mjs [raíz de la compilación]     (lo corre `npm run build`, después de metadatos.mjs)
 *   PREVIAS=false npm run build                                (apagado: todo sigue funcionando, solo se ve más tarde)
 * Si algo falla, esa página queda sin previa y la compilación sigue.
 */
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFile } from 'node:child_process';

const ESTE = fileURLToPath(import.meta.url);

/* ── Una página: se pinta en un proceso aparte, porque la tienda usa las variables globales del navegador ── */

async function pintar(codigo, ruta, principal) {
  const { JSDOM } = await import('jsdom');
  const { window: w } = new JSDOM('<!doctype html><html lang="es"><head><base href="/"></head><body><app-root></app-root></body></html>', {
    url: `http://localhost${ruta}`, pretendToBeVisual: true,
  });
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  w.scrollTo = () => {};
  // Sin red: los perfumes y el consolidado quedan «cargando», igual que en la tienda antes de que responda el servidor.
  w.XMLHttpRequest = class extends w.XMLHttpRequest { send() {} };
  const propias = ['window', 'self', 'document', 'location', 'history', 'navigator', 'localStorage', 'sessionStorage', 'Event', 'CustomEvent', 'EventTarget', 'AbortController', 'AbortSignal'];
  for (const k of new Set([...propias, ...Object.getOwnPropertyNames(w)])) {
    if (!propias.includes(k) && k in globalThis) continue;
    const v = k === 'window' || k === 'self' ? w : w[k];
    Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  }
  for (const k of ['requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle']) globalThis[k] = w[k].bind(w);
  const callar = console.log; console.log = console.warn = () => {};
  await import(pathToFileURL(join(codigo, principal)).href);
  const raiz = w.document.querySelector('app-root');
  let antes = '';
  for (let i = 0, iguales = 0; i < 100 && iguales < 4; i++) {
    await new Promise((r) => setTimeout(r, 40));
    iguales = raiz.innerHTML === antes && raiz.querySelector('#contenido :is(h1, .cargando)') ? iguales + 1 : 0;
    antes = raiz.innerHTML;
  }
  if (!raiz.querySelector('#contenido :is(h1, .cargando)')) throw new Error('la tienda no llegó a pintar la página');
  // Lo que está cerrado o fuera de la vista no hace falta.
  raiz.querySelectorAll('n-buscador, n-whatsapp, n-avisos, dialog, .saltar').forEach((x) => x.remove());
  // Lo que se escriba antes de tiempo se perdería: los campos esperan a la página real.
  raiz.querySelectorAll('input, textarea').forEach((x) => x.setAttribute('readonly', ''));
  raiz.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
  const estilos = [...w.document.head.querySelectorAll('style')].map((s) => s.textContent).join('');
  const html = raiz.outerHTML.replace(/<!--[\s\S]*?-->/g, '').replace(/ (ng-version|ng-reflect-[\w-]+)="[^"]*"/g, '')
    .replace(/^<app-root/, '<div class="raiz"').replace(/<\/app-root>$/, '</div>');
  callar(JSON.stringify({ html, estilos }));
  process.exit(0);
}

/* ── Todas las páginas ── */

/** Se decide antes de pintar nada: solo en su dirección exacta, sin filtros ni ancla, y en la primera visita (con algo guardado la página cambia). */
const guion = (ruta) => `<script>(function(){var t=document.getElementById('previa-html');if(!t)return;var g=false;try{for(var i=0;i<localStorage.length;i++)if(/^nurevia_/.test(localStorage.key(i)))g=true}catch(e){}
if(g||location.hash||(location.pathname.replace(/\\/$/,'')||'/')!=='${ruta}'||/[?&](?!(utm_[a-z_]+|fbclid|ttclid|gclid|igshid|igsh)=)[^&]/.test(location.search))return t.remove();
document.documentElement.classList.add('n-tienda');var d=document.createElement('div');d.id='previa';d.appendChild(t.content);t.replaceWith(d);document.currentScript.remove();
d.addEventListener('mousedown',function(e){if(e.target.closest('input,select,textarea'))e.preventDefault()},true);d.addEventListener('click',function(e){var b=e.target.closest('button,input,select,textarea,summary,label');if(!b)return;e.preventDefault();d.toque=[b.tagName,[].indexOf.call(d.querySelectorAll(b.tagName),b)]},true)})()</script>`;

const FONDO = '#previa{position:absolute;top:0;left:0;right:0;z-index:1}#previa~app-root{visibility:hidden}';

async function todas(raiz) {
  const paginas = [];
  const buscar = (ruta) => {
    const carpeta = join(raiz, ...ruta.split('/').filter(Boolean));
    if (existsSync(join(carpeta, 'index.html'))) paginas.push([ruta || '/', join(carpeta, 'index.html')]);
  };
  for (const r of ['', '/catalogo', '/rutinas', '/cart', '/mi-pedido', '/mayorista', '/nosotros', '/ayuda', '/contacto', '/libro-de-reclamaciones']) buscar(r);
  for (const grupo of ['categoria', 'marca', 'belleza', 'producto']) {
    const c = join(raiz, grupo);
    if (existsSync(c)) for (const d of readdirSync(c, { withFileTypes: true })) if (d.isDirectory()) buscar(`/${grupo}/${d.name}`);
  }
  const base = readFileSync(join(raiz, 'index.html'), 'utf8');
  const principal = /src="(main-[\w-]+\.js)"/.exec(base)?.[1];
  const hoja = /<style>(?:(?!<\/style>)[\s\S])*<\/style><link rel="stylesheet" href="(styles-[\w-]+\.css)"[^>]*><noscript>[\s\S]*?<\/noscript>/;
  const css = hoja.exec(base)?.[1];
  if (!principal || !css) throw new Error('el index.html de la compilación cambió de forma');
  const global = readFileSync(join(raiz, css), 'utf8');

  const codigo = mkdtempSync(join(tmpdir(), 'nurevia-previas-'));
  for (const f of readdirSync(raiz)) if (f.endsWith('.js')) cpSync(join(raiz, f), join(codigo, f));
  writeFileSync(join(codigo, 'package.json'), '{"type":"module"}');
  let hechas = 0;
  const una = ([ruta, archivo]) => new Promise((listo) => execFile(process.execPath, [ESTE, '--pintar', codigo, ruta, principal], { maxBuffer: 1 << 25, timeout: 30_000 }, (error, salida, fallo) => {
    try {
      if (error) throw new Error(fallo.trim().split('\n').find((l) => /Error/.test(l)) || error.message);
      const { html, estilos } = JSON.parse(salida.trim().split('\n').pop());
      const pagina = readFileSync(archivo, 'utf8')
        .replace(hoja, () => `<style>${global}${FONDO}</style>`)
        .replace('<app-root></app-root>', () => `<template id="previa-html"><style>${estilos}</style>${html}</template>${guion(ruta)}<app-root></app-root>`);
      writeFileSync(archivo, pagina);
      hechas++;
    } catch (e) { console.warn(`Sin primera pantalla en ${ruta}: ${e.message}`); }
    listo();
  }));
  const cola = [...paginas];
  await Promise.all(Array.from({ length: 6 }, async () => { while (cola.length) await una(cola.shift()); }));
  rmSync(codigo, { recursive: true, force: true });
  console.log(`Primera pantalla pintada en ${hechas} de ${paginas.length} páginas`);
}

const [modo, ...resto] = process.argv.slice(2);
if (modo === '--pintar') await pintar(...resto).catch((e) => { console.error(e); process.exit(1); });
else if (process.env.PREVIAS !== 'false') await todas(modo || 'dist/paginaweb/browser').catch((e) => console.warn('Sin primeras pantallas pintadas:', e.message));
