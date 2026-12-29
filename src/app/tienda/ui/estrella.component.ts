import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export const ESTRELLA = 'M12 0C12.84 9 15 11.16 24 12C15 12.84 12.84 15 12 24C11.16 15 9 12.84 0 12C9 11.16 11.16 9 12 0Z';

/** La estrella del logo. Solo como signo de «agregar», sello o avance; nunca de adorno. */
@Component({
  selector: 'n-estrella',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path [attr.d]="d" /></svg>`,
  styles: `:host { display: inline-block; width: 1em; height: 1em; line-height: 0; flex: none; } svg { width: 100%; height: 100%; fill: currentColor; overflow: visible; }`,
})
export class EstrellaComponent { protected readonly d = ESTRELLA; }

/** Logo de Nurevia. `claro` para fondos de tinta. El tamaño lo da el ancho del contenedor. */
@Component({
  selector: 'n-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<img [src]="claro() ? 'marca/nurevia-claro.svg' : 'marca/nurevia.svg'" alt="Nurevia" width="1522" height="413" decoding="async" [attr.loading]="claro() ? 'lazy' : null">`,
  styles: `:host { display: block; } img { display: block; width: 100%; height: auto; }`,
})
export class LogoComponent { readonly claro = input(false); }
