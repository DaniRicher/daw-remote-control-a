import { Component, ElementRef, Injectable, OnDestroy, OnInit, inject, input, viewChild } from '@angular/core';
import { RemoteService } from '../remote.service';

/** Un solo bucle de animación para todos los medidores (sin pasar por la detección de cambios). */
@Injectable({ providedIn: 'root' })
export class MeterLoop {
  private readonly remote = inject(RemoteService);
  private readonly items = new Set<Meter>();
  private running = false;

  add(m: Meter) {
    this.items.add(m);
    if (!this.running) {
      this.running = true;
      requestAnimationFrame(this.frame);
    }
  }
  remove(m: Meter) { this.items.delete(m); }

  private frame = () => {
    for (const m of this.items) m.paint(this.remote.meters.get(m.id()) ?? [0, 0]);
    if (this.items.size) requestAnimationFrame(this.frame);
    else this.running = false;
  };
}

@Component({
  selector: 'dr-meter',
  template: `<i><b #l></b></i><i><b #r></b></i>`,
  styles: `
    :host { display: flex; gap: 2px; padding: 15px 0; }
    i { width: 5px; position: relative; border-radius: 2px; overflow: hidden;
      background: linear-gradient(0deg, #3fbf62 0 62%, #c8d84a 62% 80%, #f2a33a 80% 92%, #e5483d 92%); }
    b { position: absolute; inset: 0; background: #0b0c0e; transform-origin: top; transform: scaleY(1); }
  `,
})
export class Meter implements OnInit, OnDestroy {
  readonly id = input.required<string>();
  private readonly l = viewChild.required<ElementRef<HTMLElement>>('l');
  private readonly r = viewChild.required<ElementRef<HTMLElement>>('r');
  private readonly loop = inject(MeterLoop);
  private shown: [number, number] = [0, 0];
  private lastId = '';

  ngOnInit() { this.loop.add(this); }
  ngOnDestroy() { this.loop.remove(this); }

  paint(target: [number, number]) {
    if (this.id() !== this.lastId) { this.lastId = this.id(); this.shown = [0, 0]; } // canal reciclado por el scroll
    for (const k of [0, 1] as const) this.shown[k] = Math.max(target[k], this.shown[k] - 0.02);
    this.l().nativeElement.style.transform = `scaleY(${1 - this.shown[0]})`;
    this.r().nativeElement.style.transform = `scaleY(${1 - this.shown[1]})`;
  }
}
