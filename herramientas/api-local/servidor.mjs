// API local de prueba para la tienda: copia de los datos PÚBLICOS, sin tocar producción.
// Uso: node herramientas/api-local/servidor.mjs   (y en otra terminal: npx ng serve -c local)
// Escenarios: GET http://localhost:8099/__escenario?consolidado=abierto|programado|cerrado&stock=real|mucho&promos=si|no&fallo=si|no&lento=0..5000
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const leer = (n) => JSON.parse(readFileSync(join(aqui, 'datos', n), 'utf8'));
const productos = leer('products.json');
const config = leer('config.json');
const stockReal = leer('stock.json');
const consolidadoReal = leer('consolidado.json');
const inicial = { consolidado: 'cerrado', stock: 'real', promos: 'no', fallo: 'no', lento: '0' };
let esc = { ...inicial };
const pedidos = new Map();
let n = 9000;
const HORA = 3600e3;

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

function armarPedido(b, previo) {
  const items = (b.items ?? []).map((i, k) => ({ id: k + 1, product: productos.find((p) => p.id === i.productId), quantity: i.quantity,
    unitPricePen: i.unitPricePen, subtotalPen: i.unitPricePen * i.quantity }));
  const pr = (b.promotions ?? []).map((x, k) => { const p = promos().find((y) => y.id === x.promotionId) ?? { name: 'Pack', pricePen: 0 };
    return { id: k + 1, promotionId: x.promotionId, promoName: p.name, unitPricePen: p.pricePen, quantity: x.quantity, subtotalPen: p.pricePen * x.quantity, profitPen: 0 }; });
  const totalPen = [...items, ...pr].reduce((s, i) => s + i.subtotalPen, 0);
  const depositAmountPen = b.channel === 'STOCK' ? 0 : items.reduce((s, i) => s + i.quantity, 0) * 20;
  const ahora = new Date().toISOString();
  return { paymentStatus: 'PENDIENTE_SEPARACION', yapeReference: null, consolidadoId: 200, createdAt: ahora, ...previo, ...b,
    orderCode: previo?.orderCode ?? `PRUEBA-${n}`, id: previo?.id ?? n++, items, promos: pr, totalPen, depositAmountPen,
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
  if (+esc.lento) await new Promise((ok) => setTimeout(ok, Math.min(5000, +esc.lento)));
  if (esc.fallo === 'si') return enviar(503, { message: 'Servidor de prueba caído' });
  const lim = +(u.searchParams.get('limit') ?? 8);
  if (req.method === 'GET') {
    let m;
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
    if ((m = r.match(/^\/orders\/code\/(.+)$/))) { const o = pedidos.get(decodeURIComponent(m[1])); return o ? enviar(200, o) : enviar(500, { message: 'Pedido no encontrado' }); } // la API real también responde 500
  }
  if (req.method === 'POST' && r === '/orders') { const o = armarPedido(b); pedidos.set(o.orderCode, o); return enviar(200, o); }
  if (req.method === 'PUT' && r === '/orders/edit-by-client') { const previo = pedidos.get(b.existingOrderCode);
    if (!previo) return enviar(404, { message: 'Pedido no encontrado' });
    const o = armarPedido({ ...b, channel: previo.channel }, previo); pedidos.set(o.orderCode, o); return enviar(200, o); }
  enviar(404, { message: `La API local no tiene ${req.method} ${r}` });
}).listen(8099, '127.0.0.1', () => console.log('API local de prueba en http://localhost:8099/api'));
