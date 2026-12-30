import { Injectable, signal } from '@angular/core';

/** «Es un regalo», marcado en la ficha o en «Tus datos». Dura lo que dura la visita y se apaga al registrar el pedido. */
@Injectable({ providedIn: 'root' })
export class RegaloService { readonly es = signal(false); }
