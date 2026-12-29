import { quitarPrevia } from './previa';

describe('relevo de la primera pantalla pintada', () => {
  const pagina = (n: number) => `<ul class="fila">${'<li></li>'.repeat(3)}</ul>${Array.from({ length: n }, (_, i) => `<button>${i}</button>`).join('')}`;
  afterEach(() => (document.body.innerHTML = ''));

  it('cumple el toque hecho antes de tiempo, deja las filas donde estaban y se va', async () => {
    // Con el guion en medio, como queda en el HTML: la tienda no es el elemento que sigue.
    document.body.innerHTML = `<div id="previa">${pagina(3)}</div><script></script><app-root>${pagina(3)}</app-root>`;
    const previa = document.getElementById('previa')! as HTMLElement & { toque?: [string, number] };
    previa.toque = ['BUTTON', 1];
    previa.querySelector('ul')!.scrollLeft = 40;
    const tocados: string[] = [];
    document.querySelector('app-root')!.addEventListener('click', (e) => tocados.push((e.target as HTMLElement).textContent!));
    await quitarPrevia(document);
    expect(document.getElementById('previa')).toBeNull();
    expect(tocados).toEqual(['1']);
    expect(document.querySelector('ul')!.scrollLeft).toBe(40);
  });
  it('sin previa no hace nada', async () => {
    document.body.innerHTML = '<app-root><button>0</button></app-root>';
    await quitarPrevia(document);
    expect(document.querySelectorAll('button').length).toBe(1);
  });
});
