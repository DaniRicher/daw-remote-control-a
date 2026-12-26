import { Component, input, output } from '@angular/core';
import type { Track } from '../protocol';

/** Mapa de toda la sesión: cada raya es una pista. Marca lo que ves y lo que está en vivo (banco HUI). Tócalo para saltar. */
@Component({
  selector: 'dr-overview',
  template: `
    <div class="bar" (pointerdown)="pick($event)" (pointermove)="drag($event)" (pointerup)="down = false">
      @for (t of tracks(); track t.id) {
        <i [style.background]="t.color ?? '#3a3d43'" [class.m]="t.mute" [class.s]="t.solo" [class.sel]="t.sel"></i>
      }
      @if (tracks().length) {
        <div class="live" [style.left.%]="pct(winStart())" [style.width.%]="pct(winSize())"></div>
        <div class="view" [style.left.%]="pct(first())" [style.width.%]="pct(last() - first() + 1)"></div>
      }
    </div>`,
  styles: `
    :host { display: block; padding: 4px 10px 6px; background: #121316; border-bottom: 1px solid rgba(255,255,255,.07); }
    .bar { position: relative; display: flex; gap: 1px; height: 18px; touch-action: none; cursor: pointer; }
    i { flex: 1; min-width: 1px; border-radius: 1px; opacity: .55; }
    i.m { opacity: .2; }
    i.s { box-shadow: inset 0 -4px 0 #e9c24a; opacity: .9; }
    i.sel { opacity: 1; }
    .live { position: absolute; top: -2px; bottom: -2px; border-radius: 3px; background: rgba(95,207,123,.18);
      border: 1px solid rgba(95,207,123,.6); pointer-events: none; }
    .view { position: absolute; top: -3px; bottom: -3px; border-radius: 3px; border: 2px solid #f2a33a; pointer-events: none; }
  `,
})
export class Overview {
  readonly tracks = input<Track[]>([]);
  readonly first = input(0);
  readonly last = input(0);
  readonly winStart = input(0);
  readonly winSize = input(0);
  readonly jump = output<number>();
  down = false;

  pct(n: number) { return (n / Math.max(1, this.tracks().length)) * 100; }

  pick(e: PointerEvent) {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    this.down = true;
    this.drag(e);
  }

  drag(e: PointerEvent) {
    if (!this.down) return;
    const r = (e.currentTarget as Element).getBoundingClientRect();
    const i = Math.floor(((e.clientX - r.left) / r.width) * this.tracks().length);
    this.jump.emit(Math.max(0, Math.min(this.tracks().length - 1, i)));
  }
}
