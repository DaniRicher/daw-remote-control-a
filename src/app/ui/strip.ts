import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import type { ToggleKind, Track } from '../protocol';
import { RemoteService } from '../remote.service';
import { Fader, FaderEvent } from './fader';
import { Meter } from './meter';
import { PanKnob } from './pan-knob';

const PALETTE = ['#5b8def', '#43b6a5', '#9a7bea', '#e0795f', '#d9b44a', '#6cc070', '#e06fa5', '#5fc0e0'];
const TYPE_LABEL: Record<string, string> = {
  audio: 'AUD', aux: 'AUX', instrument: 'INST', midi: 'MIDI', master: 'MSTR', vca: 'VCA', folder: 'FLDR', other: '',
};

/** Canal del mezclador. Toca el nombre para seleccionar la pista; tócalo dos veces (o mantenlo) para renombrarla. */
@Component({
  selector: 'dr-strip',
  imports: [Fader, PanKnob, Meter],
  template: `
    @let t = track();
    <div class="s" [class.sel]="t.sel" [class.off]="!t.live" [style.--c]="color()">
      <div class="top">
        <span class="led" [class.on]="t.live" [attr.title]="t.live ? 'En el banco HUI: control en vivo' : 'Fuera del banco: se moverá al tocarla'"></span>
        <span class="num">{{ index() + 1 }}</span>
        <span class="type">{{ t.stereo ? 'ST · ' : '' }}{{ typeLabel() }}</span>
      </div>
      @if (t.stereo) {
        <div class="pans" [class.hide]="!hasPan()">
          <dr-pan class="small" side="L" [value]="t.pan" (step)="pan($event, 'l')" />
          <dr-pan class="small" side="R" [value]="t.panR" (step)="pan($event, 'r')" />
        </div>
      } @else {
        <dr-pan [value]="t.pan" (step)="pan($event, 'l')" [class.hide]="!hasPan()" />
      }
      <div class="btns">
        <button class="b rec" [class.on]="t.rec" [class.hide]="!canRec()" (click)="toggle('rec')" aria-label="Armar grabación">
          <svg viewBox="0 0 12 12"><circle cx="6" cy="6" r="5" fill="currentColor" /></svg>
        </button>
        <button class="b solo" [class.on]="t.solo" [class.hide]="t.type === 'master'" (click)="toggle('solo')">S</button>
        <button class="b mute" [class.on]="t.mute" (click)="toggle('mute')">M</button>
      </div>
      <div class="fz">
        <dr-fader [value]="t.fader" (changed)="fader($event)" />
        <dr-meter [id]="t.id" />
      </div>
      @if (editing()) {
        <input #nameInput class="nm edit" [value]="t.name" maxlength="31" aria-label="Nombre de la pista"
               (keydown.enter)="saveName($any($event.target).value)" (keydown.escape)="editing.set(false)"
               (blur)="saveName($any($event.target).value)" />
      } @else {
        <button class="nm" [attr.title]="canRename() ? t.name + ' (doble toque para renombrar)' : t.name"
                (click)="toggle('sel')" (dblclick)="startEdit()"
                (pointerdown)="pressStart()" (pointerup)="pressEnd()" (pointerleave)="pressEnd()">{{ t.name }}</button>
      }
    </div>`,
  styleUrl: './strip.css',
})
export class Strip {
  readonly track = input.required<Track>();
  readonly index = input(0);
  private readonly remote = inject(RemoteService);
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  readonly color = computed(() => this.track().color ?? PALETTE[Math.floor(this.index() / 4) % PALETTE.length]);
  readonly typeLabel = computed(() => TYPE_LABEL[this.track().type] ?? '');
  readonly canRec = computed(() => ['audio', 'instrument', 'midi'].includes(this.track().type));
  readonly hasPan = computed(() => !['vca', 'folder'].includes(this.track().type));
  readonly canRename = computed(() => !!this.remote.state()?.rename);
  readonly editing = signal(false);
  private pressTimer?: ReturnType<typeof setTimeout>;

  toggle(k: ToggleKind) { this.remote.send({ t: 'toggle', id: this.track().id, k }); }
  fader(e: FaderEvent) { this.remote.send({ t: 'fader', id: this.track().id, v: e.v, ph: e.ph }); }
  pan(d: number, side: 'l' | 'r') { this.remote.send({ t: 'pan', id: this.track().id, d, side }); }

  startEdit() {
    if (!this.canRename()) return;
    this.editing.set(true);
    setTimeout(() => {
      const el = this.nameInput()?.nativeElement;
      el?.focus();
      el?.select();
    });
  }

  saveName(name: string) {
    if (!this.editing()) return;
    this.editing.set(false);
    const n = name.trim();
    if (n && n !== this.track().name) this.remote.send({ t: 'rename', id: this.track().id, name: n });
  }

  /** Mantener pulsado el nombre ~0,6 s también abre el renombrado (en el móvil no hay doble clic fiable). */
  pressStart() {
    clearTimeout(this.pressTimer);
    this.pressTimer = setTimeout(() => this.startEdit(), 600);
  }
  pressEnd() { clearTimeout(this.pressTimer); }
}
