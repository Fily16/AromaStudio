// @ts-expect-error El proyecto no trae los tipos de Node; esta prueba corre en Node.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import BELLEZA from '../../../public/contenido/belleza.json';
import TIENDA from '../../../public/contenido/tienda.json';

/**
 * Lo que ve quien compra no dice «caja» (se vende por unidad) ni «coreano/a» (somos productos de belleza).
 * Revisa las plantillas, sus textos escritos en el código y el contenido editable.
 */
const RAIZ = 'src/app/tienda/';
const CAJA = /(?<![\p{L}\d_])cajas?(?![\p{L}\d_])/iu;
const COREANO = /corean[oa]s?|\bcorea\b|k-?beauty/i;

const archivos = (carpeta: string): string[] => (readdirSync(RAIZ + carpeta, { recursive: true }) as string[])
  .map((f) => `${carpeta}/${f.replaceAll('\\', '/')}`).filter((f) => /\.(ts|html)$/.test(f) && !f.endsWith('.spec.ts'));
/** Sin comentarios: ahí sí se puede explicar de dónde viene algo. */
const codigo = (f: string): string => (readFileSync(RAIZ + f, 'utf8') as string)
  .replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
/** Todos los textos de un pedazo de JSON, con su ruta para encontrarlos. */
const textos = (v: unknown, ruta = ''): [string, string][] => (typeof v === 'string' ? [[ruta, v]]
  : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => (['src', 'srcMovil', 'destino'].includes(k) ? [] : textos(x, `${ruta}/${k}`))) : []);

describe('palabras que no van en la tienda', () => {
  const compra = ['paginas/inicio', 'paginas/catalogo', 'paginas/categoria', 'paginas/producto-belleza', 'paginas/carrito'].flatMap(archivos);
  const todas = [...archivos('paginas'), ...archivos('ui')];

  it('encuentra las páginas que revisa', () => {
    for (const p of ['inicio/inicio', 'catalogo/catalogo', 'producto-belleza/producto-belleza', 'carrito/carrito']) {
      expect(compra).toContain(`paginas/${p}.component.html`);
    }
    expect([CAJA.test('Tu caja de 6'), CAJA.test('precios.caja6'), CAJA.test('encaje'), COREANO.test('belleza coreana')]).toEqual([true, false, false, true]);
  });
  it('«caja» no aparece en Inicio, Catálogo, ficha ni bolsa, ni en las piezas que usan', () => {
    expect([...compra, ...archivos('ui')].filter((f) => CAJA.test(codigo(f)))).toEqual([]);
  });
  it('«coreano/a» no aparece en ninguna página', () => {
    expect(todas.filter((f) => COREANO.test(codigo(f)))).toEqual([]);
  });
  it('tampoco en los textos editables', () => {
    const { paginas: p, textos: t, menu, menuAparte, pie, categorias, marcas, pasos, texturas } = TIENDA;
    const visibles = textos({ inicio: p.inicio, catalogo: p.catalogo, categoria: p.categoria, marca: p.marca, producto: p.producto, bolsa: p.bolsa, favoritos: p.favoritos, t, menu, menuAparte, pie, categorias, marcas, pasos, texturas });
    expect(visibles.filter(([, x]) => CAJA.test(x))).toEqual([]);
    expect(textos(TIENDA).filter(([, x]) => COREANO.test(x))).toEqual([]);
    // En las fichas, «caja» solo puede describir una foto oficial.
    const fichas = BELLEZA.productos.flatMap(({ galeria, ...x }) => textos(x, x.slug));
    expect(fichas.filter(([, x]) => CAJA.test(x) || COREANO.test(x))).toEqual([]);
  });
  it('cada foto del contenido existe, en todos sus tamaños', () => {
    const fotos = [TIENDA, BELLEZA].flatMap((j) => {
      const l: { src: string; srcMovil?: string; anchos?: number[]; anchosMovil?: number[] }[] = [];
      const ver = (v: unknown): void => { if (v && typeof v === 'object') { if ('src' in v) l.push(v as (typeof l)[number]); Object.values(v).forEach(ver); } };
      ver(j);
      return l;
    });
    const todosLosTamanos = (src: string, anchos?: number[]) => [src, ...(anchos ?? []).flatMap((a) => ['webp', 'avif'].map((f) => src.replace(/-\d+\.webp$/, `-${a}.${f}`)))];
    const rutas = fotos.flatMap((f) => [...todosLosTamanos(f.src, f.anchos), ...(f.srcMovil ? todosLosTamanos(f.srcMovil, f.anchosMovil) : [])]);
    expect(rutas.length).toBeGreaterThan(150);
    expect(rutas.filter((r) => !existsSync(`public/${r}`))).toEqual([]);
  });
});
