// API local de prueba para la tienda: copia de los datos PÚBLICOS, sin tocar producción.
// Uso: node herramientas/api-local/servidor.mjs   (y en otra terminal: npx ng serve -c local)
// Escenarios: GET http://localhost:8099/__escenario?consolidado=abierto|programado|cerrado&stock=real|mucho&promos=si|no&fallo=si|no&lento=0..60000&pedido=normal|mudo&entregado=si|no
//   pedido=mudo: el pedido SÍ se registra pero la respuesta se pierde (para probar que reintentar no duplica).
//   entregado=si: todos los pedidos de prueba cuentan como entregados (para poder opinar).
// PUERTO=8100 node … para tener otra copia sin tocar la de siempre.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUERTO = +(process.env.PUERTO ?? 8099);
const aqui = dirname(fileURLToPath(import.meta.url));
const leer = (n) => JSON.parse(readFileSync(join(aqui, 'datos', n), 'utf8'));
const productos = leer('products.json');
const config = leer('config.json');
const stockReal = leer('stock.json');
const consolidadoReal = leer('consolidado.json');
// Mismos precios que cobra el servidor: los dos salen de belleza.json.
const belleza = new Map(JSON.parse(readFileSync(join(aqui, '../../public/contenido/belleza.json'), 'utf8')).productos.filter((p) => p.visible).map((p) => [p.slug, p]));
const envios = JSON.parse(readFileSync(join(aqui, '../../public/contenido/envios.json'), 'utf8'));
const llano = (t) => (t ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
const gratisDesde = new Map(envios.rangos.flatMap((x) => x.distritos.map((d) => [llano(d), x.gratisDesde ?? Infinity])));
const inicial = { consolidado: 'cerrado', stock: 'real', promos: 'no', fallo: 'no', lento: '0', pedido: 'normal', entregado: 'no' };
let esc = { ...inicial };
const pedidos = new Map();
const porClave = new Map(); // requestKey -> código
let n = 9000;
const hojas = new Map(); // Libro de Reclamaciones: requestKey -> { code, createdAt }. No guarda lo que se escribe.
const camino = new Map(); // Contador del camino a la compra: solo fecha, paso y equipo.
const opiniones = []; // Arranca vacía a propósito: nunca poner opiniones de ejemplo.
const HORA = 3600e3;
const MAX_NUEVOS = +(process.env.ORDERS_MAX_PER_HOUR ?? Infinity); // el servidor corta en 10 por hora y conexión; aquí, solo si se pide
let nuevos = 0;
const nueve = (t) => String(t ?? '').replace(/\D/g, '').slice(-9);
const mayus = (w) => w[0].toUpperCase() + w.slice(1).toLowerCase();
/** Igual que ReviewService del servidor: «Ana María Pérez Soto» -> «Ana P.». */
const nombreCorto = (t) => { const w = (t ?? '').split(/[^\p{L}\p{M}'-]+/u).filter((x) => /\p{L}/u.test(x) && !/^(de|del|la|las|los|y)$/i.test(x));
  return !w.length ? '' : w.length === 1 ? mayus(w[0]) : `${mayus(w[0])} ${mayus(w[w.length >= 4 ? 2 : 1])[0]}.`; };
const publicadas = (vale) => {
  const l = opiniones.filter((x) => x.status === 'PUBLICADA' && vale(x)).reverse();
  return { average: l.length ? Math.round(l.reduce((s, x) => s + x.rating, 0) / l.length * 10) / 10 : null, count: l.length,
    stars: Object.fromEntries([5, 4, 3, 2, 1].map((s) => [s, l.filter((x) => x.rating === s).length])),
    reviews: l.slice(0, 100).map(({ id, name, place, createdAt, bought, rating, text, reply, productSlug, productId }) =>
      ({ id, name, place, month: createdAt.slice(0, 7), bought, rating, text, reply, productSlug, productId })) };
};
/** Devuelve [código, cuerpo] con las mismas reglas del servidor (sin límite de intentos). */
function opinar(b) {
  const mal = (field, message) => [400, { field, message }], text = (b.text ?? '').replace(/\s+/g, ' ').trim();
  if (!Number.isInteger(b.rating) || b.rating < 1 || b.rating > 5) return mal('rating', 'Elige de 1 a 5 estrellas.');
  if (text.length < 10) return mal('text', 'Cuéntanos un poco más: mínimo 10 letras.');
  if (text.length > 600) return mal('text', 'Tu opinión es muy larga: máximo 600 letras.');
  if (!b.orderCode?.trim()) return mal('orderCode', 'Escribe el código de tu pedido.');
  if (!nueve(b.phone)) return mal('phone', 'Escribe el celular con el que compraste.');
  const o = pedidos.get(b.orderCode.trim().toUpperCase());
  if (!o || nueve(o.clientPhone) !== nueve(b.phone)) return [404, { message: 'No encontramos un pedido con esos datos.' }];
  if (estado(o) !== 'PAGADO' && (estado(o) !== 'VERIFICADO' || o.channel === 'STOCK' || o.payOnDelivery)) return [409, { code: 'NO_ENTREGADO', message: 'Podrás dejar tu opinión cuando tu pedido esté entregado y pagado.' }];
  const linea = b.productSlug ? o.beautyItems.find((x) => x.slug === b.productSlug) : b.productId ? o.items.find((x) => x.product?.id === b.productId) : null;
  if ((b.productSlug || b.productId) && !linea) return mal(b.productSlug ? 'productSlug' : 'productId', 'Ese producto no está en tu pedido.');
  const de = (x) => x.productName ?? x.promoName ?? `${x.product.brand} ${x.product.name}`;
  const todo = [...o.beautyItems, ...o.items, ...o.promos].map(de), productSlug = b.productSlug || null, productId = (!productSlug && b.productId) || null;
  const vieja = opiniones.find((x) => x.orderCode === o.orderCode && x.productSlug === productSlug && x.productId === productId);
  if (vieja && vieja.rating === b.rating && vieja.text === text) return [200, { status: vieja.status }];
  if (vieja) return [409, { code: 'YA_OPINO', message: 'Ya recibimos tu opinión sobre esta compra. Gracias.' }];
  opiniones.push({ id: opiniones.length + 1, orderCode: o.orderCode, productSlug, productId, rating: b.rating, text, status: 'PENDIENTE', hideReason: null, reply: null,
    name: nombreCorto(b.displayName) || nombreCorto(o.clientName) || 'Cliente', place: o.deliveryMethod === 'LIMA' ? 'Lima' : o.shippingDepartment || null,
    bought: linea ? de(linea) : todo[0] + (todo.length > 1 ? ` y ${todo.length - 1} más` : ''), createdAt: new Date().toISOString() });
  return [200, { status: 'PENDIENTE' }];
}
const estado = (o) => (esc.entregado === 'si' ? 'PAGADO' : o.paymentStatus);

const stock = () => esc.stock === 'mucho'
  ? Object.fromEntries(productos.filter((p) => p.stockPricePen).map((p, i) => [p.id, (i % 7) + 1])) : stockReal;
const consolidado = () => {
  const ahora = Date.now();
  if (esc.consolidado === 'cerrado') return { ...consolidadoReal, serverNowMs: ahora };
  const abierto = esc.consolidado === 'abierto';
  return { id: 200, status: abierto ? 'ABIERTO' : 'PROGRAMADO', title: 'Pedido de prueba', description: 'Escenario local',
    startAtMs: abierto ? ahora - 24 * HORA : ahora + 30 * HORA, endsAtMs: ahora + 80 * HORA,
    serverNowMs: ahora, extended: false, imageMediaId: null, open: abierto };
};
const promos = () => esc.promos !== 'si' ? [] : [
  { id: 1, name: 'Pack de prueba', imageUrl: productos.find((p) => p.id === 2307)?.imageUrl ?? null, imageData: null,
    pricePen: 330, profitPen: 0, stockQty: 4, validUntil: null, active: true,
    items: [2307, 513, 529].map((id, i) => { const p = productos.find((x) => x.id === id);
      return { id: i + 1, productId: id, name: `${p.brand} ${p.name}`, imageUrl: p.imageUrl }; }) }];
const buscar = (q) => productos.filter((p) => q.toLowerCase().split(/\s+/).every((t) => `${p.brand} ${p.name} ${p.gtin ?? ''}`.toLowerCase().includes(t)));

/** Igual que BeautyOrderService del servidor. Devuelve los renglones o lanza el texto del 400. */
function armarBelleza(pedidos, previos = []) {
  const pide = new Map();
  for (const { slug, quantity } of pedidos ?? []) {
    const p = belleza.get(slug), nombre = p && `${p.marca} ${p.nombreCorto}${p.tamano ? ` (${p.tamano})` : ''}`;
    if (!p) throw 'Uno de los productos de belleza ya no está a la venta. Actualiza la página y revisa tu bolsa.';
    if (p.venta !== 'directa') throw `${nombre} no se puede pedir por la web: consúltanos su precio por WhatsApp y quítalo de tu bolsa.`;
    if (!Number.isInteger(quantity) || quantity < 1) throw `La cantidad de ${nombre} debe ser 1 o más.`;
    pide.set(slug, (pide.get(slug) ?? 0) + quantity);
  }
  const todos = previos.map((x) => ({ ...x, quantity: x.quantity + (pide.get(x.slug) ?? 0) }));
  for (const [slug, quantity] of pide) if (!previos.some((x) => x.slug === slug)) todos.push({ slug, quantity });
  const total = todos.reduce((s, x) => s + x.quantity, 0);
  if (total > 120) throw 'Un pedido lleva hasta 120 unidades de belleza. Para más, escríbenos por WhatsApp.';
  return todos.map((x, k) => {
    const p = belleza.get(x.slug), precio = total >= 12 ? p.precios.caja12 : total >= 6 ? p.precios.caja6 : p.precios.unidad;
    const unitPricePen = Math.min(x.unitPricePen ?? Infinity, precio);
    return { id: k + 1, slug: x.slug, productName: `${p.marca} ${p.nombreCorto}${p.tamano ? ` (${p.tamano})` : ''}`, unitPricePen, quantity: x.quantity, subtotalPen: unitPricePen * x.quantity };
  });
}

/** Igual que DeliveryRates del servidor: `pide` es lo que marcó el cliente; sin decirlo, conserva lo que tenía. */
function reparto({ channel, beautyItems, deliveryMethod, shippingAddress }, pide, tenia) {
  const lima = deliveryMethod === 'LIMA', desde = lima ? gratisDesde.get(llano(shippingAddress)) : undefined, hay = beautyItems.length > 0, cubre = hay || channel === 'STOCK';
  if (pide) {
    if (!envios.pagoAlRecibir) throw 'El pago al recibir no está disponible por ahora. Elige pagar antes del envío.';
    if (!cubre) throw 'Los perfumes por encargo no se pagan al recibir: se separan con un adelanto.';
    if (!lima) throw 'El pago al recibir es solo en Lima y Callao. A provincia se paga antes del envío.';
    if (desde === undefined) throw 'En ese distrito no hay pago al recibir. Revisa el distrito o elige pagar antes del envío.';
  }
  return {
    payOnDelivery: !!(pide ?? tenia) && !!envios.pagoAlRecibir && cubre && desde !== undefined,
    freeShipping: hay && desde !== undefined && beautyItems.reduce((s, x) => s + x.subtotalPen, 0) >= desde,
  };
}

const fijo = envios.precioFijo === true && [envios.provincia, ...envios.rangos].every((x) => x.precio > 0);
const precioLima = new Map(envios.rangos.flatMap((x) => x.distritos.map((d) => [llano(d), x.precio])));
/** Igual que DeliveryRates.priceShipping: 0 si es gratis, null si se confirma por WhatsApp. */
function envioDe(o) {
  if (o.freeShipping) return 0;
  if (!fijo) return null;
  if (o.deliveryMethod === 'LIMA') return precioLima.get(llano(o.shippingAddress)) ?? null;
  const unidades = [...o.items, ...o.beautyItems].reduce((s, x) => s + x.quantity, 0) + o.promos.reduce((s, x) => s + x.quantity * Math.max(1, promos().find((p) => p.id === x.promotionId)?.items.length ?? 1), 0);
  return ['SHALOM', 'PROVINCIA'].includes(o.deliveryMethod) && unidades <= (envios.provincia.hastaUnidades ?? 5) ? envios.provincia.precio : null;
}

/** Sin sesión, el servidor solo devuelve esto: nada de celular, DNI, dirección ni agencia. */
const PUBLICO = ['id', 'orderCode', 'channel', 'paymentStatus', 'totalPen', 'depositAmountPen', 'remainingPen', 'items', 'promos', 'beautyItems', 'payOnDelivery', 'freeShipping', 'shippingPen', 'createdAt', 'clientName', 'deliveryMethod', 'detailsChanged'];
const publico = (o) => Object.fromEntries(PUBLICO.filter((k) => k in o).map((k) => [k, k === 'paymentStatus' ? estado(o) : o[k]]));

/** Igual que OrderRequestCheck del servidor. */
function revisar(items, promotions) {
  for (const x of [...(items ?? []).map((i) => [i?.productId, i?.quantity, 'cada perfume']), ...(promotions ?? []).map((p) => [p?.promotionId, p?.quantity, 'cada promoción'])]) {
    if (x[0] == null) throw 'No pudimos leer el pedido. Actualiza la página e inténtalo otra vez.';
    if (!Number.isInteger(x[1]) || x[1] < 1) throw `La cantidad de ${x[2]} debe ser 1 o más.`;
    if (x[1] > 1000) throw 'Un pedido lleva hasta 1000 unidades del mismo producto. Para más, escríbenos por WhatsApp.';
  }
}

/** POST /orders: pedido nuevo o «sumar a mi pedido». Los perfumes se suman línea por línea, como el servidor. */
function registrar(b) {
  if (b.requestKey && porClave.has(b.requestKey)) {
    const o = pedidos.get(porClave.get(b.requestKey));
    const igual = (k) => o[k] == null || o[k].replace(/\s+/g, '') === (b[k] ?? '').replace(/\s+/g, '');
    return { ...o, detailsChanged: !['clientPhone', 'deliveryMethod', ...(b.deliveryMethod === 'LIMA' ? ['shippingAddress'] : ['shippingAgency', 'shippingName', 'shippingPhone', 'shippingDni'])].every(igual) || (b.payOnDelivery != null && b.payOnDelivery !== o.payOnDelivery) };
  }
  const soloBelleza = !!b.beautyItems?.length && !b.items?.length && !b.promotions?.length;
  const previo = b.existingOrderCode ? pedidos.get(b.existingOrderCode) : null;
  if (b.existingOrderCode && !previo) throw 'El código de pedido ingresado no existe.';
  if (!b.items?.length && !b.promotions?.length && !b.beautyItems?.length) throw 'Tu bolsa está vacía. Agrega un producto para hacer tu pedido.';
  revisar(b.items, b.promotions);
  if (!previo && !/^(\+?51)?9\d{8}$/.test((b.clientPhone ?? '').replace(/[\s().-]/g, ''))) throw 'Revisa tu celular: son 9 números y empieza con 9.';
  if (previo && nueve(previo.clientPhone) !== nueve(b.clientPhone)) throw 'El celular debe coincidir con el pedido original.';
  if (previo && !soloBelleza && previo.channel !== b.channel) throw `Este pedido es de ${previo.channel === 'STOCK' ? 'entrega inmediata' : 'encargo'}. Haz un pedido aparte para el otro tipo de compra.`;
  const channel = soloBelleza ? previo?.channel ?? 'STOCK' : b.promotions?.length ? 'STOCK' : b.channel;
  if (!soloBelleza && channel === 'CONSOLIDADO' && !consolidado().open) throw 'El consolidado está cerrado. Espera la apertura del próximo.';
  const beautyItems = armarBelleza(b.beautyItems, previo?.beautyItems);
  const items = [...(previo?.items ?? []).map((i) => ({ productId: i.product.id, quantity: i.quantity, unitPricePen: i.unitPricePen }))];
  for (const i of b.items ?? []) { const ya = items.find((x) => x.productId === i.productId); if (ya) ya.quantity += i.quantity; else items.push({ ...i }); }
  const { requestKey, existingOrderCode, payOnDelivery, ...datos } = b;
  const o = armarPedido({ ...datos, channel, items, promotions: [...(previo?.promos ?? []), ...(b.promotions ?? [])] }, previo, beautyItems);
  Object.assign(o, reparto(o, payOnDelivery, previo?.payOnDelivery));
  o.shippingPen = envioDe(o);
  if (!previo && ++nuevos > MAX_NUEVOS) { nuevos--; throw 429; }
  pedidos.set(o.orderCode, o);
  if (requestKey) porClave.set(requestKey, o.orderCode);
  return o;
}

function armarPedido(b, previo, beautyItems = previo?.beautyItems ?? []) {
  const items = (b.items ?? []).map((i, k) => ({ id: k + 1, product: productos.find((p) => p.id === i.productId), quantity: i.quantity,
    unitPricePen: i.unitPricePen, subtotalPen: i.unitPricePen * i.quantity }));
  const pr = (b.promotions ?? []).map((x, k) => { const p = promos().find((y) => y.id === x.promotionId) ?? { name: 'Pack', pricePen: 0 };
    return { id: k + 1, promotionId: x.promotionId, promoName: p.name, unitPricePen: p.pricePen, quantity: x.quantity, subtotalPen: p.pricePen * x.quantity, profitPen: 0 }; });
  const totalPen = [...items, ...pr, ...beautyItems].reduce((s, i) => s + i.subtotalPen, 0);
  const depositAmountPen = b.channel === 'STOCK' ? 0 : items.reduce((s, i) => s + i.quantity, 0) * 20;
  const ahora = new Date().toISOString();
  return { paymentStatus: 'PENDIENTE_SEPARACION', yapeReference: null, consolidadoId: 200, createdAt: ahora, ...previo, ...b,
    orderCode: previo?.orderCode ?? `PRUEBA-${n}`, id: previo?.id ?? n++, items, promos: pr, beautyItems, totalPen, depositAmountPen,
    remainingPen: totalPen - depositAmountPen, updatedAt: ahora };
}

createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  const enviar = (c, d) => { res.writeHead(c, { 'content-type': 'application/json', 'access-control-allow-origin': '*',
    'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }); res.end(JSON.stringify(d)); };
  if (req.method === 'OPTIONS') return enviar(204, null);
  if (u.pathname === '/__escenario') {
    if (u.searchParams.has('reiniciar')) esc = { ...inicial };
    for (const [k, v] of u.searchParams) if (k in esc) esc[k] = v;
    return enviar(200, esc);
  }
  const r = u.pathname.replace(/^\/api/, '');
  let cuerpo = ''; for await (const c of req) cuerpo += c;
  const b = cuerpo ? JSON.parse(cuerpo) : {};
  if (+esc.lento) await new Promise((ok) => setTimeout(ok, Math.min(60000, +esc.lento)));
  if (esc.fallo === 'si') return enviar(503, { message: 'Servidor de prueba caído' });
  const lim = +(u.searchParams.get('limit') ?? 8);
  if (req.method === 'GET') {
    let m;
    if (r === '/reviews/store') return enviar(200, publicadas(() => true));
    if (r === '/reviews') { const slug = u.searchParams.get('slug'), id = +u.searchParams.get('productId');
      if (/[\x00-\x1f]/.test(slug ?? '')) return enviar(400, { message: 'Ese producto no existe.' });
      return slug || id ? enviar(200, publicadas((x) => (slug ? x.productSlug === slug : x.productId === id))) : enviar(400, { message: 'Falta el producto.' }); }
    if (r === '/admin/reviews') return enviar(200, [...opiniones].reverse());
    if (r === '/admin/reviews/pending-count') return enviar(200, { pending: opiniones.filter((x) => x.status === 'PENDIENTE').length });
    if (r === '/admin/funnel') return enviar(200, [...camino.values()]);
    if (r === '/products') return enviar(200, productos);
    if (r === '/products/suggest') return enviar(200, buscar(u.searchParams.get('q') ?? '').slice(0, lim));
    if (r === '/products/related') { const ids = (u.searchParams.get('ids') ?? '').split(',').map(Number);
      return enviar(200, productos.filter((p) => !ids.includes(p.id)).slice(0, lim)); }
    if ((m = r.match(/^\/products\/(\d+)\/related$/))) { const p = productos.find((x) => x.id === +m[1]);
      return enviar(200, productos.filter((x) => x.id !== +m[1]).sort((a, c) => (c.olfactiveFamily === p?.olfactiveFamily) - (a.olfactiveFamily === p?.olfactiveFamily)).slice(0, lim)); }
    if ((m = r.match(/^\/products\/(\d+)$/))) { const p = productos.find((x) => x.id === +m[1]); return p ? enviar(200, p) : enviar(404, { message: 'No existe' }); }
    if (r === '/config/public') return enviar(200, config);
    if (r === '/retail/stock') return enviar(200, stock());
    if (r === '/consolidados/current') return enviar(200, consolidado());
    if (r === '/promotions/active') return enviar(200, promos());
    if ((m = r.match(/^\/promotions\/(\d+)$/))) { const p = promos().find((x) => x.id === +m[1]); return p ? enviar(200, p) : enviar(404, { message: 'No existe' }); }
    if ((m = r.match(/^\/orders\/code\/(.+)$/))) { const o = pedidos.get(decodeURIComponent(m[1])), cel = nueve;
      // Como el servidor en su segunda etapa: el celular es obligatorio. Aquí no hay límite de intentos.
      if (!cel(req.headers['x-order-phone'])) return enviar(400, { message: 'Se requiere el celular del pedido.' });
      return o && cel(o.clientPhone) === cel(req.headers['x-order-phone']) ? enviar(200, publico(o)) : enviar(404, { message: 'No encontramos un pedido con esos datos.' }); }
  }
  if (req.method === 'POST' && r === '/reviews') return enviar(...opinar(b));
  const mod = req.method === 'POST' && r.match(/^\/admin\/reviews\/(\d+)\/(publish|hide|reply)$/);
  if (mod) {
    const x = opiniones.find((y) => y.id === +mod[1]);
    if (!x) return enviar(404, { message: 'Esa opinión ya no existe.' });
    if (mod[2] === 'hide' && !['INSULTOS', 'DATOS_PERSONALES', 'NO_ES_DE_LA_COMPRA'].includes(b.reason)) return enviar(400, { field: 'reason', message: 'Elige el motivo para ocultarla.' });
    Object.assign(x, mod[2] === 'reply' ? { reply: b.text?.trim() || null } : mod[2] === 'hide' ? { status: 'OCULTA', hideReason: b.reason } : { status: 'PUBLICADA', hideReason: null });
    return enviar(200, x);
  }
  if (req.method === 'POST' && r === '/funnel') {
    const step = u.searchParams.get('paso'), device = u.searchParams.get('equipo');
    if (!['visita', 'producto', 'bolsa', 'datos', 'pedido', 'whatsapp'].includes(step) || !['celular', 'pc'].includes(device)) return enviar(400, null);
    const date = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' }), k = `${date} ${step} ${device}`;
    camino.set(k, { date, step, device, total: (camino.get(k)?.total ?? 0) + 1 });
    return enviar(204, null);
  }
  if (req.method === 'POST' && r === '/orders') {
    let o; try { o = registrar(b); } catch (e) {
      if (e === 429) return enviar(429, { message: 'Se hicieron muchos pedidos desde esta conexión. Espera una hora o escríbenos por WhatsApp y lo registramos.' });
      if (typeof e !== 'string') throw e; return enviar(400, { message: e }); }
    return esc.pedido === 'mudo' ? req.socket.destroy() : enviar(200, publico(o));
  }
  if (req.method === 'POST' && r === '/claims') {
    const mal = !b.consumerName ? ['consumerName', 'Escribe tu nombre completo.'] : !b.documentNumber ? ['documentNumber', 'Revisa el número de documento.']
      : b.responseChannel === 'CARTA' ? !b.address && ['address', 'Escribe tu domicilio para enviarte la carta.'] : !b.email && ['email', 'Escribe tu correo para responderte.'];
    const falta = mal || (!b.detail ? ['detail', 'Cuéntanos qué pasó.'] : !b.conformity && ['conformity', 'Marca que estás conforme con lo que escribiste.']);
    if (falta) return enviar(400, { field: falta[0], message: falta[1] });
    const clave = b.requestKey ?? `sin-clave-${hojas.size}`;
    if (!hojas.has(clave)) hojas.set(clave, { code: `${String(hojas.size + 1).padStart(9, '0')}-${new Date().getFullYear()}`, createdAt: new Date().toISOString() });
    return esc.pedido === 'mudo' ? req.socket.destroy() : enviar(200, hojas.get(clave));
  }
  if (req.method === 'PUT' && r === '/orders/edit-by-client') { const previo = pedidos.get(b.existingOrderCode);
    if (!previo) return enviar(404, { message: 'Pedido no encontrado' });
    try { revisar(b.items); } catch (e) { return enviar(400, { message: e }); }
    if (!b.items?.length && !previo.promos.length && !previo.beautyItems.length) return enviar(400, { message: 'El pedido debe tener al menos un producto.' });
    const { requestKey, beautyItems, payOnDelivery, ...datos } = b; // la belleza no se edita por aquí
    const o = armarPedido({ ...datos, channel: previo.channel, promotions: previo.promos }, previo); o.shippingPen = envioDe(o); pedidos.set(o.orderCode, o); return enviar(200, publico(o)); }
  enviar(404, { message: `La API local no tiene ${req.method} ${r}` });
}).listen(PUERTO, '127.0.0.1', () => console.log(`API local de prueba en http://localhost:${PUERTO}/api`));
