/**
 * Primera pantalla ya pintada dentro del HTML (Inicio, Catálogo y fichas de belleza), para verla sin esperar a que
 * arranque la tienda. Sale de los mismos datos (tienda.json, belleza.json) y de las mismas hojas de estilo que los
 * componentes; aquí solo se repite su HTML. Si cambias la primera pantalla de una de esas páginas, cámbiala también aquí.
 * La página real la quita al tener sus fotos: `usarPrevia()` en src/app/tienda/movimiento/previa.ts.
 */
import { readFileSync } from 'node:fs';

const TIENDA = 'src/app/tienda/';
const leer = (f) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
export const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const soles = (n) => 'S/ ' + (Number.isInteger(n) ? String(n) : n.toFixed(2)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const unido = (t) => t.replace(/ (\d+)$/, '\u00a0$1');
const seccion = (paginas, pagina, id) => paginas[pagina].secciones.find((s) => s.id === id && s.visible !== false);

/* ── Estilos ── */

const limpio = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/::ng-deep/g, '').replace(/\s+/g, ' ').trim();

/** Bloques de primer nivel de una hoja: [cabecera, cuerpo]. */
function bloques(css) {
  const out = [];
  for (let i = 0; i < css.length; ) {
    const a = css.indexOf('{', i);
    if (a < 0) break;
    let n = 1, j = a + 1;
    while (n && j < css.length) { if (css[j] === '{') n++; else if (css[j] === '}') n--; j++; }
    out.push([css.slice(i, a).trim(), css.slice(a + 1, j - 1).trim()]);
    i = j;
  }
  return out;
}

/** Encierra la hoja de un componente en su etiqueta, como hace Angular. */
function encerrar(css, etiqueta) {
  return bloques(css).map(([cab, cuerpo]) => {
    if (/^@keyframes/.test(cab)) return `${cab}{${cuerpo}}`;
    if (cab.startsWith('@')) return `${cab}{${encerrar(cuerpo, etiqueta)}}`;
    const sel = cab.split(/,(?![^(]*\))/).map((s) => {
      const t = s.trim();
      if (!t.startsWith(':host')) return `${etiqueta} ${t}`;
      const m = /^:host\(((?:[^()]|\([^()]*\))*)\)/.exec(t);
      return m ? etiqueta + m[1] + t.slice(m[0].length) : etiqueta + t.slice(5);
    });
    return `${sel.join(',')}{${cuerpo}}`;
  }).join('');
}

/** Estilos escritos dentro de un componente chico de `ui/`. */
function deComponente(archivo, selector, etiqueta = selector) {
  const ts = leer(TIENDA + archivo);
  const css = /styles: `([^`]*)`/.exec(ts.slice(ts.indexOf(`selector: '${selector}`)));
  if (!css) throw new Error(`sin estilos: ${archivo}`);
  return encerrar(limpio(css[1]), etiqueta);
}

/** Letra y piezas comunes, tal como están en styles.css; con `:where` para que la hoja de cada página mande, como en la tienda. */
function comunes() {
  const s = leer('src/styles.css');
  const a = s.indexOf('.n-titular, .n-t1'), b = s.indexOf('/* Revelados', a);
  if (a < 0 || b < 0) throw new Error('styles.css cambió: no encuentro las piezas comunes');
  return `*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}:host{font:1.0625rem/1.45 var(--n-letra);color:var(--n-tinta);background:#fff}
a{color:inherit}img{display:block}button{font:inherit}
n-imagen,picture,n-logo{display:block}picture,n-imagen img{width:100%;height:100%;max-width:none}n-imagen img{object-fit:contain;object-position:50% 100%}n-logo img{width:100%;height:auto}
n-estrella{display:inline-block;width:1em;height:1em;line-height:0;flex:none}n-estrella svg{width:100%;height:100%;fill:currentColor;overflow:visible}${limpio(s.slice(a, b)).replace(/\.n-[a-z0-9-]+/g, ':where($&)')}`;
}

/* ── Piezas ── */

const ESTRELLA = '<n-estrella><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0C12.84 9 15 11.16 24 12C15 12.84 12.84 15 12 24C11.16 15 9 12.84 0 12C9 11.16 11.16 9 12 0Z"/></svg></n-estrella>';
const CINTA = '<n-favorito><button type="button" tabindex="-1" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-5-6 5z"/></svg></button></n-favorito>';

const COMPARAR = '<n-comparar><button type="button" tabindex="-1" aria-hidden="true"><svg viewBox="0 0 24 24"><path class="a" d="M3 5h8v14H3z"/><path class="b" d="M13 5h8v14h-8z"/></svg></button></n-comparar>';

/** La misma elección de foto que `n-imagen`, para que la tienda no la vuelva a pedir. */
const foto = (r, extra = '', clase = '') => `<n-imagen${clase}><picture>${r.srcMovil ? `<source media="(max-width: 700px)" srcset="${esc(r.srcMovil)}">` : ''}<img src="${esc(r.src)}" alt="" width="${r.ancho}" height="${r.alto}"${extra}></picture></n-imagen>`;

/** Letra que mejor se lee sobre un color: la misma cuenta que ui/tono.ts. */
function tinta(tono) {
  const luz = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contra = (a, b) => (Math.max(luz(a), luz(b)) + 0.05) / (Math.min(luz(a), luz(b)) + 0.05);
  return contra(tono, '#303024') >= contra(tono, '#f6f0ea') ? '#303024' : '#f6f0ea';
}

/**
 * Va en un <template> con su propio árbol: no se mezcla con los estilos de la tienda, y si la dirección no es `ruta`
 * (la raíz también responde por /producto/… y /admin) o trae parámetros, no se pide ninguna foto.
 */
// «Nurevia previa»: mientras llega la letra propia, una del equipo igual de angosta, para que nada cambie de renglón.
function envolver(ruta, cielo, css, html) {
  return `<!--previa-->
  <style>@font-face{font-family:'Archivo Nurevia';src:url('/fuentes/archivo-variable.woff2') format('woff2');font-weight:100 900;font-stretch:62% 125%;font-display:swap}
  @font-face{font-family:'Nurevia previa';src:local('Arial'),local('Roboto');size-adjust:84%}
  #previa{--n-letra:'Archivo Nurevia','Nurevia previa',Arial,sans-serif;position:absolute;inset:calc(var(--n-encabezado-h) + var(--announce-h, 0px)) 0 auto;height:calc(100vh - var(--n-encabezado-h) - var(--announce-h, 0px));height:calc(100svh - var(--n-encabezado-h) - var(--announce-h, 0px));overflow:hidden;z-index:50;box-shadow:0 -64px 0 ${cielo}}</style>
  <div id="previa" data-ruta="${ruta}"><template><style>${css}</style>${html}</template></div>
  <script>(function(){var d=document.getElementById('previa');if((location.pathname.replace(/\\/$/,'')||'/')!=='${ruta}'||/[?&](?!(utm_[a-z_]+|fbclid|ttclid|gclid|igshid|igsh)=)[^&]/.test(location.search)||!d.attachShadow)return d.remove();var f=d.firstElementChild.content,no=matchMedia('(max-width: 700px)').matches?'pc':'cel';f.querySelectorAll('[data-en='+no+']').forEach(function(e){e.remove()});d.attachShadow({mode:'open'}).appendChild(f)})()</script><!--/previa-->`;
}

/* ── Inicio ── */

export function previaInicio(paginas, productos) {
  const CARPETA = TIENDA + 'paginas/inicio/';
  const plan = JSON.parse(leer(CARPETA + 'portada.plan.json'));
  const s = seccion(paginas, 'inicio', 'portada');
  if (!s) return '';
  const t = (clave, respaldo) => esc(s.textos?.[clave] || respaldo);
  const envases = (en) => {
    const sitios = plan[en];
    const pedidos = (s.productos?.length ? s.productos : sitios.map((x) => x.slug)).map((slug) => productos.find((p) => p.slug === slug)).filter(Boolean);
    const lista = [...pedidos, ...productos.filter((p) => !pedidos.includes(p))].slice(0, sitios.length);
    // El más alto ya está de pie: es lo primero que se ve; los demás salen a su alrededor.
    const mayor = Math.max(...sitios.map((x) => x.alto));
    return lista.map((p, i) => {
      const x = sitios[i], r = p.recorte;
      return `<a class="envase" data-en="${en}" href="/belleza/${esc(p.slug)}" aria-label="${esc(p.marca + ' ' + p.nombreCorto)}" style="--h:${x.alto};--x:${x.x};--g:${x.giro}deg;--d:${x.dentro};--i:${i};aspect-ratio:${r.ancho}/${r.alto}"><span${x.alto === mayor ? ' style="animation:none"' : ''}>${foto(r, x.alto === mayor ? ' fetchpriority="high"' : '')}</span></a>`;
    }).join('');
  };
  const caminos = (seccion(paginas, 'inicio', 'caminos')?.items ?? []).filter((c) => c.enlace)
    .map((c) => `<a href="${esc(c.enlace.destino)}"><span>${esc(c.titulo)} <small>${esc(c.texto)}</small></span>${ESTRELLA}</a>`).join('');
  const desde = t('desde', 'Desde {precio} por unidad en caja de 12').replace('{precio}', soles(Math.min(...productos.map((p) => p.precios.caja12))));
  return envolver('/', 'var(--n-tono)', comunes() + limpio(leer(CARPETA + 'portada.component.css')),
    `<h1 class="n-titular">${t('titular', 'Belleza coreana. La caja la armas tú.')}</h1><div class="fondo-caja"></div>${envases('pc')}${envases('cel')}<div class="frente"><svg class="panel" viewBox="0 0 1440 414" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><path d="M-900 0H606C636 0 640 40 676 40H764C800 40 804 0 834 0H2400V1400H-900Z"/></svg><div class="logo"><n-logo><img src="marca/nurevia-claro.svg" alt="Nurevia" width="1522" height="413"></n-logo></div><div class="base"><p class="como"><b>${t('como', 'Cajas de 6 o 12')}</b><span>${desde}</span></p><nav aria-label="Cómo quieres comprar">${caminos}</nav></div></div>`);
}

/* ── Ficha de belleza ── */

const cssFicha = () => comunes() + limpio(leer(TIENDA + 'paginas/producto-belleza/producto-belleza.component.css'))
  + deComponente('ui/menudencias.component.ts', 'n-migas') + deComponente('ui/guardar.component.ts', 'n-favorito') + deComponente('ui/guardar.component.ts', 'n-comparar')
  + deComponente('ui/selector-caja.component.ts', 'n-selector-caja') + deComponente('ui/planta-caja.component.ts', 'n-planta')
  + deComponente('ui/boton.component.ts', 'a[nBoton]', '.boton') + '.lleno{animation:none!important}';

export function previaFicha(paginas, categorias) {
  const css = cssFicha();
  const textos = seccion(paginas, 'producto', 'compra')?.textos ?? {};
  const t = (clave, respaldo) => esc(textos[clave] || respaldo);
  const planta = (n, tono) => `<n-planta style="width:${n === 6 ? 42 : 82}px"><div class="caja" style="--columnas:${n / 2}"><i class="lleno" style="--tono:${tono}"></i>${'<i></i>'.repeat(n - 1)}</div></n-planta>`;
  return (p) => {
    const r = p.recorte, cat = categorias.find((c) => c.slug === p.categoria);
    const opcion = (n, precio) => `<label${n === 6 ? ' class="activa"' : ''}>${planta(n, p.tono)}<strong class="n-cifra">${soles(precio)}</strong><span>cada una, en caja de&nbsp;${n}</span></label>`;
    return envolver(`/belleza/${p.slug}`, p.tono, css, `<article style="--n-tono:${p.tono};--n-tono-letra:${tinta(p.tono)}"><section class="compra">
<div class="escenario">${foto(r, ' fetchpriority="high"', ` class="envase${r.ancho > r.alto * 0.75 ? ' pote' : ''}"`)}<div class="arriba"><n-migas><ol><li><a href="/categoria/${esc(p.categoria)}">${esc(cat?.nombre ?? '')}</a></li><li><span>${esc(p.nombreCorto)}</span></li></ol></n-migas><span class="iconos">${COMPARAR}${CINTA}</span></div></div>
<div class="datos"><div class="quien"><p class="marca"><a>${esc(p.marca)}</a>${p.tamano ? `, ${esc(p.tamano)}` : ''}</p><h1 class="${p.nombreCorto.length > 23 ? 'n-t2' : 'n-t1'}">${esc(p.nombreCorto)}</h1><p class="n-cuerpo">${esc(p.datos[0] ?? '')}</p></div>
<div class="comprar"><n-selector-caja><fieldset>${opcion(6, p.precios.caja6)}${opcion(12, p.precios.caja12)}</fieldset></n-selector-caja><button type="button" class="boton" data-variante="tono" data-ancho data-estrella><span class="texto">${t('agregar', 'Agregar a mi caja')}</span>${ESTRELLA}</button><div class="pie"><a class="n-enlace">${t('unidad', 'Consultar por unidad')}</a></div><p class="mezcla">${t('mezcla', '')}</p></div></div></section></article>`);
  };
}

/* ── Catálogo ── */

/** Alto del envase en su repisa: la misma cuenta que catalogo/partes/estante.ts. */
const enRepisa = (r) => Math.round(Math.min(1, Math.max(0.46, Math.sqrt(r.alto / r.ancho) / 1.95)) * 1000) / 10;

export function previaCatalogo(paginas, categorias, productos, textosTienda) {
  const b = [...productos].sort((x, y) => x.orden - y.orden);
  const s = seccion(paginas, 'catalogo', 'cabecera');
  const t = (clave, respaldo) => esc(s?.textos?.[clave] || respaldo);
  const css = comunes() + limpio(leer(TIENDA + 'paginas/catalogo/catalogo.component.css'))
    + deComponente('paginas/catalogo/partes/cambia-caja.component.ts', 'n-cambia-caja') + deComponente('paginas/catalogo/partes/estante-vivo.component.ts', 'n-estante-vivo')
    + deComponente('ui/tarjeta-producto.component.ts', 'n-tarjeta') + deComponente('ui/precio.component.ts', 'n-precio')
    + deComponente('ui/agregar.component.ts', 'n-agregar') + deComponente('ui/guardar.component.ts', 'n-favorito');
  const repisa = (nombre, total, tono, envases, activa, i) => `<button type="button" aria-pressed="${activa}" style="--tono:${tono}"><span class="nicho${envases.length > 1 ? ' varios' : ''}">${envases.map((p) => foto(p.recorte, i < 4 ? '' : ' loading="lazy"', ` style="height:${enRepisa(p.recorte)}%"`)).join('')}</span><span class="nombre">${esc(nombre)} ${total ? `<small>${total}</small>` : ''}</span></button>`;
  const repisas = [repisa('Todo', 0, '#BFE3B4', [b[0], b[14] ?? b[2], b[5] ?? b[1]].filter(Boolean), true, 0),
    ...categorias.filter((c) => c.visible !== false).map((c, i) => { const de = b.filter((p) => p.categoria === c.slug); return de.length || c.slug === 'perfumes' ? repisa(c.nombre, de.length, de[0]?.tono ?? '#EAE3DB', de.slice(0, 1), false, i + 1) : ''; })].join('');
  const tarjeta = (p, i) => {
    const [seis, doce] = [textosTienda.caja_6 || 'por unidad en caja de 6', textosTienda.caja_12 || 'por unidad en caja de 12'].map(unido);
    return `<n-tarjeta><article style="--tono:${p.tono};--letra:${tinta(p.tono)}"><div class="escena"><a class="foto" href="/belleza/${esc(p.slug)}" tabindex="-1" aria-hidden="true">${foto(p.recorte, i < 2 ? ' fetchpriority="high"' : '')}</a><span class="extra">${CINTA}</span><n-agregar class="poner"><button type="button" tabindex="-1" aria-hidden="true"><svg viewBox="0 0 24 24"><path class="mas" d="M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z"/></svg></button></n-agregar></div><a class="datos" href="/belleza/${esc(p.slug)}"><span class="marca">${esc(p.marca)}${p.tamano ? `, ${esc(p.tamano)}` : ''}</span><h3>${esc(p.nombreCorto)}</h3></a><n-precio><span class="fila"><strong class="n-cifra">${soles(p.precios.caja6)}</strong></span><span class="que">${seis}</span><span class="que"><b>${soles(p.precios.caja12)}</b> ${doce.replace(/^por unidad en/, 'en')}</span></n-precio></article></n-tarjeta>`;
  };
  const caja = (texto, clase) => `<n-cambia-caja class="${clase}"><div><span>${texto}</span><button type="button" aria-pressed="true">6</button><button type="button" aria-pressed="false">12</button></div></n-cambia-caja>`;
  return envolver('/catalogo', '#fff', css, `<div class="cabecera n-marco"><h1 class="n-t1">${esc(s?.titulo || 'Catálogo')}</h1><label class="buscar"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg><input type="search" readonly tabindex="-1" placeholder="${t('buscar', 'Busca por nombre, marca o ingrediente')}"></label></div>
<div class="repisas">${repisas}</div>
<div class="barra"><div class="controles n-marco"><button type="button" class="abre"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h11M18 7h3M3 17h3M10 17h11"/><path d="M14 4v6M10 14v6"/></svg> ${t('filtros', 'Filtros')}</button><label class="ordenar"><span>${t('ordenar', 'Ordenar')}</span><select tabindex="-1"><option>Destacados</option><option>Precio: de menor a mayor</option></select></label><span class="cuantos"></span>${caja('Precio en caja de', 'ancha')}${caja('Caja de', 'corta')}</div></div>
<n-estante-vivo><div class="n-estante">${b.slice(0, 6).map(tarjeta).join('')}</div></n-estante-vivo>`);
}
