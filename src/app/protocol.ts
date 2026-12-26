/**
 * Protocolo DAW Remote v1 (WebSocket, JSON) entre esta app y el servidor.
 * server-rust/src/protocol.rs replica estos tipos campo por campo: si cambias uno, cambia el otro.
 *
 * Conexión:  ws://<ordenador>:8765/ws?pin=<PIN>   (código de cierre 4001 = PIN incorrecto)
 */

export type TrackType =
  | 'audio' | 'aux' | 'instrument' | 'midi' | 'master' | 'vca' | 'folder' | 'other';

export interface Track {
  /** Identificador estable (ID de PTSL en Pro Tools). */
  id: string;
  name: string;
  type: TrackType;
  /** Color '#rrggbb' o null si el DAW no lo da. */
  color: string | null;
  mute: boolean;
  solo: boolean;
  rec: boolean;
  sel: boolean;
  /** Posición del fader 0..1, o null si nunca se ha visto (fuera de banco y sin dato). */
  fader: number | null;
  /** Paneo 0 (izquierda) .. 1 (derecha), o null si no aplica. En estéreo, el del canal izquierdo. */
  pan: number | null;
  /** Paneo del canal derecho en pistas estéreo. */
  panR: number | null;
  stereo: boolean;
  /** true si la pista está ahora en la ventana de control en vivo (banco HUI). */
  live: boolean;
}

export interface Transport {
  play: boolean;
  stop: boolean;
  rec: boolean;
  loop: boolean;
}

export interface StateMsg {
  t: 'state';
  daw: string;            // "Pro Tools", "Simulador"...
  online: boolean;        // hay comunicación con el DAW
  detail: string;         // texto de estado para mostrar ("PTSL conectado, HUI 2 unidades"...)
  transport: Transport;
  tc: string;             // contador de tiempo tal como lo da el DAW
  window: { start: number; size: number };  // pistas en control en vivo [start, start+size)
  rename: boolean;        // se pueden renombrar pistas desde la app
  tracks: Track[];
}

/** Medidores de las pistas en vivo, ~20 por segundo: id -> [izquierda, derecha] en 0..1 */
export interface MetersMsg {
  t: 'meters';
  m: Record<string, [number, number]>;
}

export interface ErrorMsg {
  t: 'error';
  msg: string;
}

export type ServerMsg = StateMsg | MetersMsg | ErrorMsg;

export type TransportButton = 'play' | 'stop' | 'rec' | 'rew' | 'ff' | 'rtz' | 'loop';
/** Botones de banco HUI: mueven 8 canales (bank) o 1 (ch). */
export type BankButton = 'bankL' | 'bankR' | 'chL' | 'chR';
export type ToggleKind = 'mute' | 'solo' | 'rec' | 'sel';

export type ClientMsg =
  /** Rango de pistas visible en la app (índices de `tracks`). El servidor mueve el banco para cubrirlo. */
  | { t: 'view'; first: number; last: number }
  /** ph: 'start' al tocar, 'move' al arrastrar, 'end' al soltar. v en 0..1 */
  | { t: 'fader'; id: string; v: number; ph: 'start' | 'move' | 'end' }
  /** d: pasos relativos (+ derecha, - izquierda). side: 'r' = canal derecho de una pista estéreo. */
  | { t: 'pan'; id: string; d: number; side?: 'l' | 'r' }
  | { t: 'rename'; id: string; name: string }
  | { t: 'toggle'; id: string; k: ToggleKind }
  | { t: 'btn'; id: TransportButton | BankButton };
