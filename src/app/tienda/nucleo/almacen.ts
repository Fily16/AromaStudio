/** Guardado en el navegador que nunca lanza errores (modo privado, espacio lleno, datos dañados). */
export function leerGuardado(clave: string): unknown {
  try {
    const t = localStorage.getItem(clave);
    return t ? JSON.parse(t) : null;
  } catch { return null; }
}

export function guardar(clave: string, valor: unknown): void {
  try { localStorage.setItem(clave, JSON.stringify(valor)); } catch { /* la tienda sigue sin guardar */ }
}

export function borrarGuardado(clave: string): void {
  try { localStorage.removeItem(clave); } catch { /* igual que guardar */ }
}

/** Avisa cuando OTRA pestaña cambia esa clave. */
export function alCambiarEnOtraPestana(clave: string, fn: () => void): void {
  try { window.addEventListener('storage', (e) => { if (e.key === clave) fn(); }); } catch { /* sin aviso */ }
}
