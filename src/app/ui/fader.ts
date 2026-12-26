import { Component, ElementRef, computed, input, output, signal, viewChild } from '@angular/core';

export interface FaderEvent { v: number; ph: 'start' | 'move' | 'end' }

/** Fader de consola: se arrastra de forma relativa (no salta a donde pones el dedo). */
@Component({
  selector: 'dr-fader',
  template: `
    <div class="trk" #trk [class.unknown]="value() === null"
         (pointerdown)="down($event)" (pointermove)="move($event)" (pointerup)="up()" (pointercancel)="up()">
      <div class="scale"></div>
      <div class="groove"></div>
      <div class="cap" [class.touch]="dragging()" [style.bottom]="'calc(' + shown() + ' * (100% - 30px))'"></div>
    </div>`,
  styles: `
    :host { display: block; flex: 1; min-width: 0; }
    .trk { position: relative; height: 100%; touch-action: none; cursor: ns-resize; }
    .scale { position: absolute; left: 3px; width: 9px; top: 15px; bottom: 15px;
      background: repeating-linear-gradient(0deg, #4a4d54 0 1px, transparent 1px 10%); }
    .groove { position: absolute; left: 50%; width: 6px; margin-left: -1px; top: 13px; bottom: 13px; border-radius: 3px;
      background: #07080a; box-shadow: inset 0 1px 2px #000, 0 1px 0 rgba(255,255,255,.05); }
    .cap { position: absolute; left: 50%; width: 36px; margin-left: -16px; height: 30px; border-radius: 5px;
      background: linear-gradient(180deg, #d6d3cd 0%, #9a978f 46%, #5b5954 50%, #8d8a83 54%, #c3c0ba 100%);
      box-shadow: 0 4px 8px rgba(0,0,0,.6), inset 0 1px 0 rgba(255,255,255,.6); }
    .cap::after { content: ''; position: absolute; left: 4px; right: 4px; top: 50%; height: 2px; margin-top: -1px;
      background: var(--c, #ccc); border-radius: 1px; }
    .cap.touch { filter: brightness(1.12); }
    .unknown .cap { opacity: .35; }
  `,
})
export class Fader {
  readonly value = input<number | null>(null);
  readonly changed = output<FaderEvent>();
  private readonly trk = viewChild.required<ElementRef<HTMLElement>>('trk');
  private readonly local = signal<number | null>(null);
  readonly dragging = computed(() => this.local() !== null);
  readonly shown = computed(() => this.local() ?? this.value() ?? 0);
  private y0 = 0;
  private v0 = 0;

  down(e: PointerEvent) {
    const el = this.trk().nativeElement;
    el.setPointerCapture(e.pointerId);
    this.y0 = e.clientY;
    this.v0 = this.value() ?? 0;
    this.local.set(this.v0);
    this.changed.emit({ v: this.v0, ph: 'start' });
  }

  move(e: PointerEvent) {
    if (this.local() === null) return;
    const h = Math.max(1, this.trk().nativeElement.clientHeight - 30);
    const v = Math.min(1, Math.max(0, this.v0 + (this.y0 - e.clientY) / h));
    this.local.set(v);
    this.changed.emit({ v, ph: 'move' });
  }

  up() {
    const v = this.local();
    if (v === null) return;
    this.changed.emit({ v, ph: 'end' });
    this.local.set(null);
  }
}
