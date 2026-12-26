import { Component, computed, input, output } from '@angular/core';

const R = 15, CX = 20, CY = 20;
const pt = (a: number) => {
  const r = (a * Math.PI) / 180;
  return [(CX + R * Math.sin(r)).toFixed(2), (CY - R * Math.cos(r)).toFixed(2)];
};
const TRACK = (() => { const a = pt(-135), b = pt(135); return `M${a[0]} ${a[1]}A${R} ${R} 0 1 1 ${b[0]} ${b[1]}`; })();

/** Perilla de paneo: arrastra a la derecha o hacia arriba para ir a la derecha. Emite pasos relativos. */
@Component({
  selector: 'dr-pan',
  template: `
    <svg viewBox="0 0 40 40" (pointerdown)="down($event)" (pointermove)="move($event)" (pointerup)="drag = false" (pointercancel)="drag = false">
      <path class="kt" [attr.d]="track" />
      <path class="ka" [attr.d]="arc()" />
      <circle class="kb" cx="20" cy="20" r="11" />
      <line class="kp" x1="20" y1="20" x2="20" y2="11" [attr.transform]="'rotate(' + angle() + ' 20 20)'" [style.opacity]="value() === null ? .35 : 1" />
    </svg>
    <span>{{ side() ? side() + ' ' : '' }}{{ label() }}</span>`,
  styles: `
    :host { display: flex; flex-direction: column; align-items: center; gap: 1px; touch-action: none; }
    svg { width: 38px; height: 38px; cursor: ew-resize; }
    .kb { fill: #2a2c31; stroke: #3a3d43; stroke-width: 1.5; }
    .kt { fill: none; stroke: #101113; stroke-width: 3; stroke-linecap: round; }
    .ka { fill: none; stroke: var(--c, #ccc); stroke-width: 3; stroke-linecap: round; }
    .kp { stroke: #f1efe9; stroke-width: 2.2; stroke-linecap: round; }
    span { font: 600 10px ui-monospace, Menlo, monospace; color: #7f7d78; height: 12px; white-space: nowrap; }
    :host(.small) svg { width: 30px; height: 30px; }
    :host(.small) span { font-size: 9px; }
  `,
})
export class PanKnob {
  readonly value = input<number | null>(null);
  /** Etiqueta del lado en pistas estéreo ('L' o 'R'). */
  readonly side = input<string>('');
  readonly step = output<number>();
  readonly track = TRACK;
  readonly angle = computed(() => ((this.value() ?? 0.5) - 0.5) * 270);
  readonly arc = computed(() => {
    const a = this.angle();
    if (this.value() === null || Math.abs(a) < 1) return '';
    const s = pt(0), e = pt(a);
    return `M${s[0]} ${s[1]}A${R} ${R} 0 ${Math.abs(a) > 180 ? 1 : 0} ${a > 0 ? 1 : 0} ${e[0]} ${e[1]}`;
  });
  readonly label = computed(() => {
    const v = this.value();
    if (v === null) return '';
    const n = Math.round((v - 0.5) * 200);
    return n === 0 ? 'C' : n < 0 ? `<${-n}` : `${n}>`;
  });

  drag = false;
  private px = 0;
  private py = 0;
  private acc = 0;

  down(e: PointerEvent) {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    this.drag = true;
    this.px = e.clientX;
    this.py = e.clientY;
    this.acc = 0;
  }

  move(e: PointerEvent) {
    if (!this.drag) return;
    this.acc += e.clientX - this.px + (this.py - e.clientY);
    this.px = e.clientX;
    this.py = e.clientY;
    const n = Math.trunc(this.acc / 5);
    if (n) {
      this.acc -= n * 5;
      this.step.emit(n);
    }
  }
}
