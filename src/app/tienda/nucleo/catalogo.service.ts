import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Product, Promotion } from '../../models/api.models';
import {
  FAMILY_ORDER, FamilyCode, SEASON_LABEL, SEASON_ORDER, familyLabel, noteFamily, noteLabel, parseNotes,
} from '../../components/shared/note-catalog';
import { Consulta, Idea, crearDiccionario, cumpleTexto, interpretar } from './consulta';
import { ContenidoService } from './contenido.service';
import { surtido } from './cuenta-bolsa';
import { PerfumesService } from './perfumes.service';
import { EfectoPiel, PielService, rangoPiel } from './piel.service';
import {
  AccionProducto, CategoriaVista, EstadoCompra, ImagenEditable, IngredienteVista, MarcaVista, OpcionCanal,
  PasoEditable, PrecioVista, ProductoBelleza, TexturaVista, VistaProducto,
} from './modelos';
import { POCAS_UNIDADES, ahorroPerfume, generoTexto, imagenPromo, marcaVisible, marcasDePerfume, nombreVisible, opcionesCanal, perfumesDestacados } from './perfumes';
import {
  FILTROS_VACIOS, FiltroLista, FiltrosCatalogo, VistaIndexada, coincidencia, contarActivos, filtrar, filtrosAUrl, filtrosDesdeUrl, rangoRegalo,
} from './filtros';
import { RegaloService } from './regalo.service';
import { aSlug, normalizar, rellenar, soles } from './texto';
import { ventaja } from './tiendas';
import { imagenRespaldo } from './validar-contenido';

/** Aroma de una familia, como se busca y como se dice («Buscamos «notas dulces».»). Las palabras de la gente están en `tienda.json → sinonimos`. */
const NOTAS_DE: Partial<Record<FamilyCode, string>> = {
  citrico: 'notas cítricas', floral: 'notas florales', frutal: 'notas frutales', dulce: 'notas dulces',
  especiado: 'notas especiadas', amaderado: 'notas amaderadas', aromatico: 'notas aromáticas',
};
const OCASIONES: Record<string, string> = { dia: 'para el día', noche: 'para la noche', versatil: 'versátil' };

/** Para quién es un perfume: lo dice `category`. Si dice unisex pero su nombre o su tipo dicen «Women» o «Men», no se ofrece para el otro. */
function paraQuien(p: Product): { propio: string; todos: string } {
  const n = normalizar(`${p.name} ${p.type ?? ''}`), ella = /\bwomen\b|\bfor her\b/.test(n), el = /\bmen\b|\bfor him\b/.test(n);
  switch (p.category) {
    case 'men': return { propio: 'hombre', todos: 'hombre' };
    case 'women': return { propio: 'mujer', todos: 'mujer' };
    case 'unisex': return { propio: ella === el ? 'unisex' : ella ? 'mujer' : 'hombre', todos: ella === el ? 'unisex hombre mujer' : ella ? 'unisex mujer' : 'unisex hombre' };
    default: return { propio: '', todos: '' };
  }
}

/** Códigos de barras comparables: solo dígitos y sin ceros delante ('0880…' = '880…'). */
export const codigoComparable = (c: string | null | undefined): string => (c ?? '').replace(/\D/g, '').replace(/^0+/, '');

/**
 * Una sola lista de productos para toda la tienda: belleza (JSON) + perfumes (backend).
 * La belleza está siempre, aunque el backend tarde o falle (`estadoPerfumes`).
 */
@Injectable({ providedIn: 'root' })
export class CatalogoService {
  private contenido = inject(ContenidoService);
  private perfumesSvc = inject(PerfumesService);

  readonly estadoPerfumes = this.perfumesSvc.estado;
  /** Para pintar listas de perfumes: espera también el stock y si el encargo está abierto, que deciden el orden; si no, las tarjetas saltan al llegar. */
  readonly estadoLista = computed(() => (this.estadoPerfumes() === 'listo' && (this.perfumesSvc.estadoStock() === 'inicial' || !this.perfumesSvc.consolidado.consultado()) ? 'cargando' : this.estadoPerfumes()));
  /** Todavía falta el contenido o la primera carga de perfumes: aún no se puede decir «no existe». */
  readonly cargando = computed(() => this.contenido.estado() === 'cargando' || this.estadoPerfumes() === 'cargando');
  readonly promociones = this.perfumesSvc.promociones;
  readonly encargoAbierto = this.perfumesSvc.encargoAbierto;

  /** Productos de belleza ya cargados en el backend (mismo código de barras): manda el backend. */
  private readonly cruces = computed(() => {
    const porCodigo = new Map<string, Product>();
    for (const p of this.perfumesSvc.perfumes()) {
      const c = codigoComparable(p.gtin);
      if (c) porCodigo.set(c, p);
    }
    const out = new Map<string, Product>();
    for (const b of this.contenido.belleza()) {
      const p = porCodigo.get(codigoComparable(b.codigoBarras));
      if (b.codigoBarras && p) out.set(b.slug, p);
    }
    return out;
  });

  readonly belleza = computed<VistaIndexada[]>(() => {
    const cruces = this.cruces();
    // Lo que todavía no tiene precio va al final, en todas partes.
    return this.contenido.belleza().map((b) => this.vistaBelleza(b, cruces.get(b.slug) ?? null))
      .sort((a, b) => Number(a.precio.valor === null) - Number(b.precio.valor === null));
  });
  readonly perfumes = computed<VistaIndexada[]>(() => {
    const cruzados = new Set([...this.cruces().values()].map((p) => p.id));
    return this.perfumesSvc.perfumes()
      .filter((p) => !cruzados.has(p.id))
      .map((p) => this.vistaPerfume(p))
      .sort((a, b) => Number(b.comprable) - Number(a.comprable) || this.masVentaja(b) - this.masVentaja(a));
  });
  /** Todo: primero belleza (en su orden) y luego perfumes, los comprables antes. */
  readonly productos = computed<VistaIndexada[]>(() => [...this.belleza(), ...this.perfumes()]);
  private readonly porClave = computed(() => new Map(this.productos().map((v) => [v.clave, v])));

  /** Belleza que se puede agregar a la bolsa (sin la que se consulta ni la que ya maneja el backend). */
  readonly paraBolsa = computed(() => this.belleza().filter((v) => v.estado === 'disponible'));
  /** Los de la portada: los que elija el dueño en paginas.inicio → «productos»; si no eligió, uno de cada tipo hasta 8. */
  readonly dePortada = computed(() => {
    const elegidos = this.contenido.seccion('inicio', 'productos').productos;
    const slugs = elegidos.length ? elegidos : surtido(this.paraBolsa().map((v) => v.belleza!), 8).map((p) => p.slug);
    return slugs.map((s) => this.bellezaPorSlug(s)).filter((v) => v !== null);
  });

  /** Entre los perfumes en stock, primero los que más ventaja sacan frente a otras tiendas. (interruptor `compararPrecio`) */
  private masVentaja(v: VistaProducto): number { return this.contenido.palanca('compararPrecio') ? ventaja(v) : 0; }
  readonly destacadosPerfumes = computed(() => {
    const c = this.contenido.tienda().perfumes;
    const ids = perfumesDestacados(this.perfumesSvc.perfumes(), {
      ...c, comprable: (p) => this.perfumesSvc.comprable(p), max: 12,
    }).map((p) => `perfume:${p.id}`);
    return ids.map((k) => this.porClave().get(k)).filter((v): v is VistaIndexada => !!v).sort((a, b) => this.masVentaja(b) - this.masVentaja(a));
  });
  readonly perfumesNuevos = computed(() => {
    const fuera = this.contenido.tienda().perfumes.noDestacar;
    return this.perfumes().filter((v) => v.esNuevo && !fuera.includes(v.perfume!.id)).slice(0, 12);
  });

  /* ── Marcas, categorías, texturas, ingredientes: solo las que tienen productos ── */

  readonly marcas = computed<MarcaVista[]>(() => {
    const editables = new Map(this.contenido.tienda().marcas.map((m) => [m.slug, m]));
    const out = new Map<string, MarcaVista>();
    const sumar = (slug: string, nombre: string, campo: 'belleza' | 'perfumes', n: number) => {
      const e = editables.get(slug);
      if (!slug || e?.visible === false) return;
      const m = out.get(slug) ?? { slug, nombre, texto: '', visible: true, ...e, belleza: 0, perfumes: 0, total: 0 };
      m[campo] += n;
      m.total += n;
      out.set(slug, m);
    };
    for (const v of this.belleza()) sumar(v.marcaSlug, v.marca, 'belleza', 1);
    for (const m of marcasDePerfume(this.perfumes().map((v) => v.perfume!))) sumar(aSlug(m.nombre), m.nombre, 'perfumes', m.total);
    // Orden: el del JSON primero, luego por cantidad.
    const orden = [...editables.keys()];
    const pos = (s: string) => { const i = orden.indexOf(s); return i < 0 ? 999 : i; };
    return [...out.values()].sort((a, b) => pos(a.slug) - pos(b.slug) || b.total - a.total);
  });

  readonly categorias = computed<CategoriaVista[]>(() =>
    this.contenido.tienda().categorias
      .filter((c) => c.visible)
      .map((c) => ({ ...c, total: this.productos().filter((v) => v.categoria === c.slug).length }))
      .filter((c) => c.total > 0 || c.slug === 'perfumes'));

  readonly texturas = computed<TexturaVista[]>(() =>
    this.contenido.tienda().texturas
      .filter((t) => t.visible)
      .map((t) => ({ ...t, total: this.belleza().filter((v) => v.belleza!.textura === t.slug).length }))
      .filter((t) => t.total > 0));

  readonly ingredientes = computed<IngredienteVista[]>(() =>
    this.contenido.tienda().ingredientes
      .filter((i) => i.visible)
      .map((i) => {
        const con = this.contenido.belleza().filter((b) => b.ingredientesSlugs.includes(i.slug));
        const terminos = i.terminos.map(normalizar).filter(Boolean);
        const citas = con.flatMap((b) =>
          b.datos.filter((d) => terminos.some((t) => normalizar(d).includes(t)))
            .map((frase) => ({ slug: b.slug, producto: b.nombreCorto, marca: b.marca, frase })));
        return { ...i, total: con.length, citas };
      })
      .filter((i) => i.total > 0));

  readonly pasos = computed<(PasoEditable & { total: number })[]>(() =>
    this.contenido.tienda().pasos.map((p) => ({ ...p, total: this.belleza().filter((v) => v.belleza!.paso === p.slug).length })));

  constructor() {
    this.cargar();
  }

  cargar(): void { this.perfumesSvc.cargar(); }
  reintentar(): void { this.perfumesSvc.reintentar(); }

  porId(clave: string): VistaIndexada | null { return this.porClave().get(clave) ?? null; }
  bellezaPorSlug(slug: string): VistaIndexada | null { return this.porId(`belleza:${slug}`); }
  perfumePorId(id: number): VistaIndexada | null { return this.porId(`perfume:${id}`); }
  marca(slug: string): MarcaVista | null { return this.marcas().find((m) => m.slug === slug) ?? null; }
  categoria(slug: string): CategoriaVista | null { return this.categorias().find((c) => c.slug === slug) ?? null; }
  textura(slug: string): TexturaVista | null { return this.texturas().find((t) => t.slug === slug) ?? null; }
  ingrediente(slug: string): IngredienteVista | null { return this.ingredientes().find((i) => i.slug === slug) ?? null; }

  /** Vista de un perfume suelto (ej. el que devuelve GET /products/:id o los relacionados del backend). */
  desdePerfume(p: Product): VistaIndexada { return this.porId(`perfume:${p.id}`) ?? this.vistaPerfume(p); }

  /** Fotos de un pack: las de sus perfumes; si no se reconoce ninguno, la imagen del pack. Nunca vacío. */
  fotosPack(p: Promotion): ImagenEditable[] {
    const suyas = p.items.map((i) => (i.productId != null ? this.perfumePorId(i.productId)?.imagen : null)).filter((x): x is ImagenEditable => !!x);
    if (suyas.length) return suyas;
    const src = imagenPromo(p);
    return [src ? { src, srcMovil: src, alt: p.name, ancho: 900, alto: 900 } : imagenRespaldo(p.name)];
  }

  buscar(texto: string, max = Infinity): VistaIndexada[] {
    if (!normalizar(texto)) return [];
    return filtrar(this.productos(), { ...FILTROS_VACIOS, texto }, this.interpretar(texto)).slice(0, max);
  }

  /** Sinónimos, páginas y palabras conocidas: `tienda.json → paginas.buscador`. */
  private readonly diccionario = computed(() => crearDiccionario(
    this.contenido.seccion('buscador', 'sinonimos'), this.contenido.seccion('buscador', 'paginas'), this.productos().map((v) => v.busca.todo)));
  /** Lo que la persona quiso decir (sinónimos, tipeo, piel y páginas). Si nada lo cumple entero, lo más cercano que sí hay (`parecido`). */
  interpretar(texto: string): Consulta {
    const c = interpretar(texto, this.diccionario()), lista = this.productos();
    const hay = (ideas: Idea[]) => lista.some((v) => coincidencia(v, texto, { ...c, ideas }) > 0);
    if (c.ideas.length < 2 || c.paginas.length || this.estadoPerfumes() === 'cargando' || hay(c.ideas)) return c;
    // Se queda lo que es nombre, marca o tipo de algún producto; una palabra suelta de la descripción no alcanza («labial rojo»).
    const ideas = c.ideas.filter((i) => !i.piel && lista.some((v) => cumpleTexto(`${v.busca.nombre} ${v.busca.tipo}`, i)));
    while (ideas.length && !hay(ideas)) ideas.pop();
    return ideas.length ? { ...c, ideas, parecido: true } : c;
  }
  /** «No encontramos «perfume dior» tal cual…»; '' si lo que se muestra es lo que se pidió. */
  avisoParecido(texto: string): string {
    return this.interpretar(texto).parecido
      ? rellenar(this.contenido.seccion('buscador', 'buscador').textos['parecido'] ?? '', { texto: texto.trim() }) : '';
  }

  /** Mismo tipo de producto: misma categoría (belleza) o misma marca/género (perfumes). */
  similares(v: VistaProducto, max = 8): VistaIndexada[] {
    const nota = (o: VistaIndexada): number => {
      if (o.clave === v.clave || o.tipo !== v.tipo) return 0;
      if (v.tipo === 'perfume') return (o.marcaSlug === v.marcaSlug ? 2 : 0) + (o.perfume?.category === v.perfume?.category ? 1 : 0);
      const comunes = o.belleza!.ingredientesSlugs.filter((i) => v.belleza!.ingredientesSlugs.includes(i)).length;
      return o.categoria === v.categoria ? 10 + comunes : comunes;
    };
    return this.mejores(nota, max);
  }

  /** Belleza: uno o más productos de los OTROS pasos, para completar la rutina (en orden de uso). */
  complementos(v: VistaProducto, porPaso = 1): VistaIndexada[] {
    if (!v.belleza) return [];
    const b = v.belleza;
    return this.contenido.tienda().pasos.filter((p) => p.slug !== b.paso).flatMap((p) =>
      this.mejores((o) => {
        if (o.belleza?.paso !== p.slug) return 0;
        const piel = b.piel.includes('sensible') && o.belleza.avisoSensible ? 0 : b.piel.some((x) => o.belleza!.piel.includes(x)) || o.belleza.piel.includes('todo tipo') ? 2 : 0;
        return 1 + piel + (o.marcaSlug === v.marcaSlug ? 1 : 0);
      }, porPaso));
  }

  private mejores(nota: (o: VistaIndexada) => number, max: number): VistaIndexada[] {
    // Se recomienda lo que se puede pedir: sin precio, no.
    return this.productos().map((o, i) => ({ o, i, n: o.estado === 'consultar' ? 0 : nota(o) })).filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n || a.i - b.i).slice(0, max).map((x) => x.o);
  }

  /* ── Construcción de vistas ── */

  private nombreCategoria(slug: string): { nombre: string; singular: string } {
    const c = this.contenido.tienda().categorias.find((x) => x.slug === slug);
    return { nombre: c?.nombre ?? '', singular: c?.singular ?? '' };
  }

  private vistaBelleza(b: ProductoBelleza, backend: Product | null): VistaIndexada {
    const t = (k: string, d: string) => this.contenido.t(k, d);
    const cat = this.nombreCategoria(b.categoria);
    const comun = {
      clave: `belleza:${b.slug}`, tipo: 'belleza' as const, ruta: ['/belleza', b.slug],
      marca: b.marca, marcaSlug: aSlug(b.marca), nombre: b.nombre, nombreCorto: b.nombreCorto, tamano: b.tamano,
      tipoProducto: b.tipoProducto, paraQue: b.paraQue, paraQueCorto: b.paraQueCorto,
      imagen: b.recorte, foto: b.foto ?? null, categoria: b.categoria, categoriaNombre: cat.nombre, tono: b.tono, belleza: b,
      busca: {
        nombre: normalizar(`${b.marca} ${b.nombre} ${b.nombreCorto}`),
        tipo: normalizar([cat.nombre, cat.singular, b.tipoProducto, b.paso, b.textura].join(' ')),
        todo: normalizar([b.marca, b.nombre, b.nombreCorto, b.codigoBarras, cat.nombre, cat.singular, b.tipoProducto, b.paso, b.textura,
          ...b.ingredientes, ...b.ingredientesSlugs, ...b.datos, ...b.piel.map((x) => `piel ${x}`)].join(' ')),
      },
    };
    if (backend) return { ...comun, ...this.ventaPerfume(backend), esNuevo: backend.isNew, perfume: backend };
    const resto = { ...comun, canales: [], pocasUnidades: false, esNuevo: false, perfume: null };
    const { unidad, caja6, caja12 } = b.precios;
    if (b.venta === 'consultar' || unidad === null) {
      const texto = t('consultar_precio', 'Consultar precio');
      return {
        ...resto, estado: 'consultar', estadoTexto: texto, comprable: false,
        precio: { valor: null, texto, explicacion: '', nota: '', lineas: [], antes: null, ahorroPct: null },
        accion: { tipo: 'consultar', texto, habilitada: true },
      };
    }
    const linea = (desde: 1 | 6 | 12, valor: number, d: string) => ({ etiqueta: t(`precio_desde_${desde}`, d), valor, texto: soles(valor) });
    return {
      ...resto, estado: 'disponible', estadoTexto: t('entrega_inmediata', 'En stock'), comprable: true,
      precio: {
        valor: unidad, texto: soles(unidad), explicacion: t('por_unidad', 'por unidad'),
        nota: this.contenido.t('precio_nota', '{precio} c/u desde 6', { precio: soles(caja6) }),
        lineas: [linea(1, unidad, 'llevando de 1 a 5'), linea(6, caja6, 'c/u desde 6 surtidas'), linea(12, caja12, 'c/u desde 12 surtidas')],
        antes: null, ahorroPct: null,
      },
      accion: { tipo: 'agregar', texto: t('agregar', 'Agregar'), habilitada: true },
    };
  }

  private vistaPerfume(p: Product): VistaIndexada {
    // Nombre y marca presentables; `perfume` conserva los del panel para el pedido.
    const marca = marcaVisible(p.brand), nombre = nombreVisible(p.name);
    const cat = this.nombreCategoria('perfumes');
    const alt = `${marca} ${nombre}`.trim();
    const r = this.contenido.tienda().perfumes.recortes[p.id];
    const imagen: ImagenEditable = r && r.fotoPanel === (p.imageUrl ?? '')
      ? { src: `contenido/img/perfumes/${p.id}.webp`, srcMovil: `contenido/img/perfumes/${p.id}-m.webp`, alt, ancho: r.ancho, alto: r.alto }
      : p.imageUrl
      // Dirección original: la pieza `n-imagen` la pasa UNA vez por `cdnImage` (con su tamaño de celular).
      ? { src: p.imageUrl, srcMovil: p.imageUrl, alt, ancho: 700, alto: 700 }
      : imagenRespaldo(alt);
    const notas = [...parseNotes(p.notesTop), ...parseNotes(p.notesMiddle), ...parseNotes(p.notesBase)];
    const quien = paraQuien(p), familias = new Set([p.olfactiveFamily as FamilyCode, ...notas.map(noteFamily)]);
    return {
      clave: `perfume:${p.id}`, tipo: 'perfume', ruta: ['/producto', p.id], marca, marcaSlug: aSlug(marca),
      tipoProducto: 'Perfume', paraQue: '', paraQueCorto: '',
      nombre, nombreCorto: nombre, tamano: p.ml ? `${p.ml} ml` : '', imagen, foto: null,
      categoria: 'perfumes', categoriaNombre: cat.nombre || 'Perfumes', tono: '#EAE3DB',
      ...this.ventaPerfume(p), esNuevo: !!p.isNew, belleza: null, perfume: p,
      busca: {
        nombre: normalizar(`${p.brand} ${p.name}`),
        // Su familia y para quién es pesan más que una nota suelta.
        tipo: normalizar(`perfume ${cat.nombre} ${quien.propio} ${NOTAS_DE[p.olfactiveFamily as FamilyCode] ?? ''}`),
        todo: normalizar([p.brand, p.name, p.sku, p.gtin, 'perfume', cat.nombre, quien.todos, p.type,
          // La nota «crema» se omite: quien escribe «crema» busca una crema.
          ...notas.filter((n) => n !== 'cream').map((n) => `${n.replace(/_/g, ' ')} ${noteLabel(n)}`),
          ...[...familias].map((x) => (x && NOTAS_DE[x]) || ''), OCASIONES[p.occasion ?? ''] ?? '', ...parseNotes(p.seasons).map((x) => SEASON_LABEL[x] ?? ''),
        ].join(' ')),
      },
    };
  }

  /** Precio, estado y acción según canal: reglas en `perfumes.ts`. */
  private ventaPerfume(p: Product): {
    precio: PrecioVista; estado: EstadoCompra; estadoTexto: string; comprable: boolean; accion: AccionProducto;
    canales: OpcionCanal[]; pocasUnidades: boolean;
  } {
    const t = (k: string, d: string) => this.contenido.t(k, d);
    const stock = this.perfumesSvc.stockDe(p.id);
    const canales = opcionesCanal(p, stock, this.encargoAbierto());
    const principal = canales[0] ?? null;
    const comprable = !!principal?.disponible;
    const estado: EstadoCompra = principal?.canal === 'STOCK' ? 'inmediata' : comprable ? 'encargo' : 'encargo-cerrado';
    const pocas = estado === 'inmediata' && stock <= POCAS_UNIDADES;
    const estadoTexto = estado === 'inmediata'
      ? pocas ? t('ultimas', 'Últimas unidades') : t('entrega_inmediata', 'En stock')
      : estado === 'encargo' ? t('por_encargo', 'Por encargo') : t('encargo_cerrado', 'Encargo cerrado');
    const ahorro = principal ? ahorroPerfume(p, principal.precio) : null;
    return {
      canales, estado, estadoTexto, comprable, pocasUnidades: pocas,
      precio: {
        valor: principal?.precio ?? null,
        texto: principal ? soles(principal.precio) : t('consultar', 'Consultar'),
        explicacion: estado === 'inmediata' ? 'en stock, en Lima' : 'por encargo, desde 3 unidades', nota: '',
        lineas: canales.map((c) => ({ etiqueta: c.etiqueta, valor: c.precio, texto: soles(c.precio) })),
        antes: ahorro?.antes ?? null, ahorroPct: ahorro?.pct ?? null,
      },
      accion: estado === 'inmediata'
        ? { tipo: 'agregar-stock', texto: t('agregar_pedido', 'Agregar al pedido'), habilitada: true }
        : estado === 'encargo'
          ? { tipo: 'agregar-encargo', texto: t('agregar_encargo', 'Encargar'), habilitada: true }
          : { tipo: 'esperar', texto: t('esperar', 'Encargo cerrado'), habilitada: false },
    };
  }
}


/* ───────────── Listado con filtros (catálogo, categoría, marca, ingrediente…) ───────────── */

export interface OpcionFaceta { slug: string; nombre: string; total: number; activo: boolean }
export interface Facetas {
  categorias: OpcionFaceta[]; marcas: OpcionFaceta[]; pasos: OpcionFaceta[]; ingredientes: OpcionFaceta[];
  texturas: OpcionFaceta[]; familias: OpcionFaceta[]; estaciones: OpcionFaceta[];
}
export interface FiltroActivo { grupo: string; nombre: string; quitar: () => void }

/**
 * Estado de UN listado. No es global: cada página lo pide con `providers: [ListadoCatalogo]`.
 * Los filtros se reflejan en la dirección con `conectarUrl()` (compartir, volver atrás, enlaces antiguos).
 */
@Injectable()
export class ListadoCatalogo {
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  private piel = inject(PielService);
  private regalo = inject(RegaloService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private destruir = inject(DestroyRef);

  static readonly TANDA = 24;

  readonly filtros = signal<FiltrosCatalogo>(FILTROS_VACIOS);
  /** Filtros propios de la página (ej. la categoría de /categoria/serums): no se ven en la dirección ni se quitan. */
  readonly base = signal<Partial<FiltrosCatalogo>>({});
  private readonly efectivos = computed<FiltrosCatalogo>(() => ({ ...this.filtros(), ...this.base() }));
  private readonly visibles = signal(ListadoCatalogo.TANDA);

  private readonly texto = computed(() => this.efectivos().texto);
  private readonly consulta = computed(() => this.catalogo.interpretar(this.texto()));
  readonly resultados = computed(() => {
    const f = this.efectivos(), l = filtrar(this.catalogo.productos(), f, this.consulta(), this.piel.piel());
    return this.regaloPrimero() ? [...l].sort((a, b) => (a.belleza ? rangoRegalo(a.belleza) : 3) - (b.belleza ? rangoRegalo(b.belleza) : 3)) : l;
  });
  /** Para un regalo sin saber la piel, primero lo que sirve a todas. Si eligió otro orden o buscó algo, manda eso. */
  readonly regaloPrimero = computed(() => { const f = this.efectivos(); return this.regalo.sinSaberPiel() && f.orden === 'relevancia' && !f.texto.trim() && !f.todaPiel; });
  /** Qué cambia «Tu piel» en la belleza de esta lista. null sin piel elegida. */
  readonly efectoPiel = computed<EfectoPiel | null>(() => {
    const piel = this.piel.piel();
    if (!piel) return null;
    const lista = this.resultados().filter((v) => v.belleza), sirve = (v: VistaIndexada) => rangoPiel(v.belleza, piel) < 2;
    const sirven = lista.filter(sirve).length, antes = lista.slice(0, sirven), precio = (v: VistaIndexada) => v.precio.valor ?? 0;
    return { sirven, total: lista.length, primero: antes.every(sirve), barato: antes.every((v, i) => !i || precio(antes[i - 1]) <= precio(v)), propio: this.efectivos().orden !== 'relevancia' };
  });
  readonly total = computed(() => this.resultados().length);
  readonly mostrados = computed(() => this.resultados().slice(0, this.visibles()));
  readonly hayMas = computed(() => this.visibles() < this.total());
  readonly activos = computed(() => contarActivos(this.filtros()));
  /** Con «promos», la página muestra `catalogo.promociones()` en vez de productos. */
  readonly verPromociones = computed(() => this.efectivos().disponibilidad === 'promos');
  /** Los perfumes todavía están llegando y podrían cambiar el resultado. */
  readonly cargandoPerfumes = computed(() =>
    this.catalogo.estadoPerfumes() === 'cargando' && this.efectivos().tipo !== 'belleza');

  private conectado = false;
  /** Cambios propios de dirección en curso: al escribir rápido, una respuesta vieja no debe pisar lo último. */
  private navegando = 0;
  private porApilar = false;

  constructor() {
    this.catalogo.cargar();
    effect(() => { this.efectivos(); this.visibles.set(ListadoCatalogo.TANDA); });
  }

  /** Lee los filtros de la dirección y, desde ahí, cada cambio la actualiza. Llamar en el constructor de la página. */
  conectarUrl(): void {
    if (this.conectado) return;
    this.conectado = true;
    this.route.queryParams.pipe(takeUntilDestroyed(this.destruir)).subscribe((p) => {
      if (this.navegando > 1) return;
      const nuevos = filtrosDesdeUrl(p);
      if (JSON.stringify(nuevos) !== JSON.stringify(this.filtros())) this.filtros.set(nuevos);
    });
  }

  /**
   * Cada filtro deja un paso en el historial, así «atrás» lo deshace. Escribir (buscador o nota) deja UNO solo:
   * el de empezar a escribir; las letras siguientes lo van reemplazando.
   */
  cambiar(parcial: Partial<FiltrosCatalogo>): void {
    const antes = this.filtros();
    this.filtros.set({ ...antes, ...parcial });
    if (this.conectado) {
      const escribiendo = Object.keys(parcial).every((k) => k === 'texto' || k === 'nota');
      // `porApilar`: si un paso nuevo se canceló por otro más reciente, ese otro es el que lo deja.
      const replaceUrl = !this.porApilar && escribiendo && (!!antes.texto.trim() || !!antes.nota.trim());
      if (!replaceUrl) this.porApilar = true;
      this.navegando++;
      void this.router.navigate([], { relativeTo: this.route, queryParams: filtrosAUrl(this.filtros()), replaceUrl })
        .then((ok) => { if (ok) this.porApilar = false; })
        .finally(() => this.navegando--);
    }
  }

  alternar(grupo: FiltroLista, valor: string): void {
    const actual = this.filtros()[grupo] as string[];
    this.cambiar({ [grupo]: actual.includes(valor) ? actual.filter((x) => x !== valor) : [...actual, valor] });
  }

  limpiar(): void { this.cambiar({ ...FILTROS_VACIOS, orden: this.filtros().orden }); }
  verMas(): void { this.visibles.update((n) => n + ListadoCatalogo.TANDA); }

  /** Opciones con cuántos productos quedarían en cada una (respeta los demás filtros). Sin opciones vacías. */
  readonly facetas = computed<Facetas>(() => {
    const f = this.efectivos();
    const todos = this.catalogo.productos();
    const t = this.contenido.tienda();
    const grupo = (campo: FiltroLista, opciones: { slug: string; nombre: string }[], de: (v: VistaIndexada) => string[]): OpcionFaceta[] => {
      const posibles = filtrar(todos, { ...f, [campo]: [] }, this.consulta());
      const activos = f[campo] as string[];
      return opciones
        .map((o) => ({ ...o, activo: activos.includes(o.slug), total: posibles.filter((v) => de(v).includes(o.slug)).length }))
        .filter((o) => o.total > 0 || o.activo);
    };
    const simple = (l: { slug: string; nombre: string }[]) => l.map(({ slug, nombre }) => ({ slug, nombre }));
    return {
      categorias: grupo('categorias', simple(t.categorias.filter((c) => c.visible)), (v) => [v.categoria]),
      marcas: grupo('marcas', simple(this.catalogo.marcas()), (v) => [v.marcaSlug]),
      pasos: grupo('pasos', simple(t.pasos), (v) => (v.belleza ? [v.belleza.paso] : [])),
      ingredientes: grupo('ingredientes', simple(this.catalogo.ingredientes()), (v) => v.belleza?.ingredientesSlugs ?? []),
      texturas: grupo('texturas', simple(this.catalogo.texturas()), (v) => (v.belleza ? [v.belleza.textura] : [])),
      familias: grupo('familias', FAMILY_ORDER.map((s) => ({ slug: s as string, nombre: familyLabel(s) })),
        (v) => (v.perfume?.olfactiveFamily ? [v.perfume.olfactiveFamily] : [])),
      estaciones: grupo('estaciones', SEASON_ORDER.map((s) => ({ slug: s, nombre: SEASON_LABEL[s] })), (v) => parseNotes(v.perfume?.seasons)),
    };
  });

  /** Filtros puestos, con nombre legible y cómo quitarlos (para las etiquetas «Sérums ×»). */
  readonly etiquetas = computed<FiltroActivo[]>(() => {
    const f = this.filtros();
    const fac = this.facetas();
    const out: FiltroActivo[] = [];
    for (const g of Object.keys(fac) as FiltroLista[]) {
      for (const slug of f[g] as string[]) {
        out.push({ grupo: g, nombre: fac[g].find((o) => o.slug === slug)?.nombre ?? slug, quitar: () => this.alternar(g, slug) });
      }
    }
    const poner = (grupo: string, nombre: string, parcial: Partial<FiltrosCatalogo>) =>
      out.push({ grupo, nombre, quitar: () => this.cambiar(parcial) });
    if (f.tipo !== 'todo') poner('tipo', f.tipo === 'belleza' ? 'Belleza' : 'Perfumes', { tipo: 'todo' });
    if (f.todaPiel) poner('piel', 'Para regalar', { todaPiel: false });
    if (f.genero) poner('genero', generoTexto(f.genero), { genero: null });
    if (f.ocasion) poner('ocasion', { dia: 'Día', noche: 'Noche', versatil: 'Versátil' }[f.ocasion], { ocasion: null });
    if (f.disponibilidad !== 'todas') {
      poner('disponibilidad', { inmediata: 'En stock', encargo: 'Por encargo', promos: 'Promociones' }[f.disponibilidad], { disponibilidad: 'todas' });
    }
    if (f.precioMin != null || f.precioMax != null) {
      const n = f.precioMin != null && f.precioMax != null ? `${soles(f.precioMin)} a ${soles(f.precioMax)}`
        : f.precioMin != null ? `Desde ${soles(f.precioMin)}` : `Hasta ${soles(f.precioMax!)}`;
      poner('precio', n, { precioMin: null, precioMax: null });
    }
    if (f.nota.trim()) poner('nota', `Nota: ${f.nota.trim()}`, { nota: '' });
    if (f.texto.trim()) poner('texto', `«${f.texto.trim()}»`, { texto: '' });
    return out;
  });
}
