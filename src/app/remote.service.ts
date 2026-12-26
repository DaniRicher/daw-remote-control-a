import { Injectable, signal } from '@angular/core';
import type { ClientMsg, ServerMsg, StateMsg } from './protocol';

export type Status = 'pin' | 'connecting' | 'open' | 'offline';

/** Conexión con el servidor de escritorio (Rust o TypeScript, ambos hablan el mismo protocolo). */
@Injectable({ providedIn: 'root' })
export class RemoteService {
  readonly state = signal<StateMsg | null>(null);
  readonly status = signal<Status>('connecting');
  readonly pinError = signal(false);
  /** Medidores: se leen en un bucle de animación, fuera de la detección de cambios. */
  readonly meters = new Map<string, [number, number]>();

  /** Servidor: por defecto el que sirve la app; en la app de escritorio se escribe a mano. */
  server = localStorage.getItem('dr.server') || location.host;
  private pin = sessionStorage.getItem('dr.pin') ?? '';
  private ws?: WebSocket;
  private retry?: ReturnType<typeof setTimeout>;

  start() {
    if (this.pin) this.connect();
    else this.status.set('pin');
  }

  setPin(pin: string, server?: string) {
    if (server) {
      this.server = server.replace(/^\w+:\/\//, '').replace(/\/$/, '');
      localStorage.setItem('dr.server', this.server);
    }
    this.pin = pin;
    sessionStorage.setItem('dr.pin', pin);
    this.pinError.set(false);
    this.connect();
  }

  send(m: ClientMsg) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
  }

  private connect() {
    clearTimeout(this.retry);
    this.ws?.close();
    this.status.set('connecting');
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${this.server}/ws?pin=${encodeURIComponent(this.pin)}`);
    this.ws = ws;
    ws.onopen = () => this.status.set('open');
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data) as ServerMsg;
      if (m.t === 'state') this.state.set(m);
      else if (m.t === 'meters') {
        this.meters.clear();
        for (const [id, v] of Object.entries(m.m)) this.meters.set(id, v);
      }
    };
    ws.onclose = (e) => {
      if (this.ws !== ws) return;
      if (e.code === 4001) {
        this.pin = '';
        sessionStorage.removeItem('dr.pin');
        this.pinError.set(true);
        this.status.set('pin');
        return;
      }
      this.status.set('offline');
      this.retry = setTimeout(() => this.connect(), 2000);
    };
  }
}
