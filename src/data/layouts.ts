// Layouts de escenografía propios: geometría en pulgadas sobre un tablero de 60" x 44"
// (origen arriba a la izquierda, x hacia la derecha, y hacia abajo). La app los dibuja sin conexión.
import raw from './layouts.json';
import type { ForceDisposition, LayoutOption } from './missions';

export const BOARD = { w: 60, h: 44 } as const;

export type Point = [number, number];

export interface TerrainPiece {
  kind: 'ruin' | 'wall' | 'crater' | 'other';
  /** Esquina superior izquierda antes de girar. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Grados, alrededor del centro de la pieza. */
  rotation?: number;
  /** Muros opacos dentro de la pieza, en coordenadas del tablero. */
  walls?: [Point, Point][];
}

export interface Measure {
  from: Point;
  to: Point;
  label: string;
}

export interface LayoutData {
  id: string;
  pair: [ForceDisposition, ForceDisposition];
  option: LayoutOption;
  terrain: TerrainPiece[];
  objectives: { x: number; y: number }[];
  measures: Measure[];
}

export const LAYOUTS = (raw as unknown as { layouts: LayoutData[] }).layouts;

export function findLayout(a: ForceDisposition, b: ForceDisposition, option: LayoutOption): LayoutData | undefined {
  return LAYOUTS.find(
    (l) => l.option === option && ((l.pair[0] === a && l.pair[1] === b) || (l.pair[0] === b && l.pair[1] === a)),
  );
}
