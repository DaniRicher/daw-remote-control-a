import { Component, DestroyRef, OnInit, computed, effect, inject, signal, viewChild } from '@angular/core';
import { CdkVirtualScrollViewport, ScrollingModule } from '@angular/cdk/scrolling';
import type { BankButton, Track, TransportButton } from './protocol';
import { RemoteService } from './remote.service';
import { Overview } from './ui/overview';
import { Strip } from './ui/strip';

const ITEM = 100; // ancho de cada canal (px)

@Component({
  selector: 'app-root',
  imports: [ScrollingModule, Strip, Overview],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  readonly remote = inject(RemoteService);
  private readonly destroyRef = inject(DestroyRef);
  readonly viewport = viewChild<CdkVirtualScrollViewport>('vp');
  readonly item = ITEM;

  readonly st = this.remote.state;
  readonly tracks = computed<Track[]>(() => this.st()?.tracks ?? []);
  readonly first = signal(0);
  readonly last = signal(0);
  readonly pinValue = signal('');
  readonly serverValue = signal(this.remote.server);
  readonly showServer = signal(false);

  readonly buttons: { id: TransportButton; label: string; path: string; fill: boolean }[] = [
    { id: 'rtz', label: 'Volver al inicio', path: 'M5 5h2.2v14H5zM19 5v14L9 12z', fill: true },
    { id: 'rew', label: 'Rebobinar', path: 'M11.5 5v14L2.5 12zM21 5v14l-9-7z', fill: true },
    { id: 'ff', label: 'Avanzar', path: 'M12.5 5v14l9-7zM3 5v14l9-7z', fill: true },
    { id: 'stop', label: 'Parar', path: 'M6 6h12v12H6z', fill: true },
    { id: 'play', label: 'Reproducir', path: 'M7 4.5v15l12.5-7.5z', fill: true },
    { id: 'rec', label: 'Grabar', path: 'M12 5.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13z', fill: true },
    { id: 'loop', label: 'Bucle', path: 'M4 12a6 6 0 0 1 6-6h9m-3-3 3 3-3 3M20 12a6 6 0 0 1-6 6H5m3 3-3-3 3-3', fill: false },
  ];

  private lastSent = '';

  constructor() {
    // Si cambia el número de pistas, volver a calcular qué se ve.
    effect(() => {
      this.tracks().length;
      queueMicrotask(() => this.updateView());
    });
  }

  ngOnInit() {
    this.remote.start();
    const onResize = () => this.updateView();
    window.addEventListener('resize', onResize);
    this.destroyRef.onDestroy(() => window.removeEventListener('resize', onResize));
  }

  isOn(id: TransportButton): boolean {
    const t = this.st()?.transport;
    if (!t) return false;
    return id === 'play' ? t.play : id === 'stop' ? t.stop : id === 'rec' ? t.rec : id === 'loop' ? t.loop : false;
  }

  press(id: TransportButton) { this.remote.send({ t: 'btn', id }); }

  readonly banks: { id: BankButton; label: string; path: string }[] = [
    { id: 'bankL', label: 'Banco anterior', path: 'M12 6l-6 6 6 6M19 6l-6 6 6 6' },
    { id: 'chL', label: 'Canal anterior', path: 'M15 6l-6 6 6 6' },
    { id: 'chR', label: 'Canal siguiente', path: 'M9 6l6 6-6 6' },
    { id: 'bankR', label: 'Banco siguiente', path: 'M5 6l6 6-6 6M12 6l6 6-6 6' },
  ];

  /** Con la lista completa (PTSL) los botones desplazan la vista y el banco HUI la sigue solo.
   *  Sin PTSL solo existen los canales del banco, así que se mueve el banco de Pro Tools directamente. */
  bank(id: BankButton) {
    const huiOnly = this.tracks().every((t) => t.id.startsWith('hui:'));
    const vp = this.viewport();
    if (huiOnly || !vp) {
      this.remote.send({ t: 'btn', id });
      return;
    }
    const visible = Math.max(1, Math.floor(vp.getViewportSize() / ITEM));
    const step = id === 'bankL' || id === 'bankR' ? visible : 1;
    const dir = id === 'bankL' || id === 'chL' ? -1 : 1;
    vp.scrollToOffset(Math.max(0, (this.first() + dir * step) * ITEM));
  }

  byId = (_: number, t: Track) => t.id;

  /** Calcula el rango visible y se lo dice al servidor, que mueve el banco HUI para cubrirlo. */
  updateView() {
    const vp = this.viewport();
    const n = this.tracks().length;
    if (!vp || !n) return;
    const x = vp.measureScrollOffset('left');
    const w = vp.getViewportSize();
    const first = Math.min(n - 1, Math.max(0, Math.floor(x / ITEM)));
    const last = Math.min(n - 1, Math.max(first, Math.floor((x + w - 1) / ITEM)));
    this.first.set(first);
    this.last.set(last);
    const key = `${first}-${last}`;
    if (key !== this.lastSent) {
      this.lastSent = key;
      this.remote.send({ t: 'view', first, last });
    }
  }

  jump(i: number) {
    const vp = this.viewport();
    if (!vp) return;
    const visible = Math.max(1, Math.floor(vp.getViewportSize() / ITEM));
    vp.scrollToOffset(Math.max(0, (i - Math.floor(visible / 2)) * ITEM));
  }

  submitPin() {
    const p = this.pinValue().trim();
    if (p.length === 4) this.remote.setPin(p, this.showServer() ? this.serverValue() : undefined);
  }

  onPinInput(v: string) {
    this.pinValue.set(v.replace(/\D/g, '').slice(0, 4));
    if (this.pinValue().length === 4) this.submitPin();
  }
}
