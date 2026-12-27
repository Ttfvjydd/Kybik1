export type Axis = 'x' | 'y' | 'z';

export type Direction = 1 | -1;

export type CubeSize = 2 | 3 | 4;

export type PuzzleShape = 'cube' | 'cuboid' | 'pyraminx';

export type RecordKey = '2' | '3' | '4' | 'cuboid' | 'pyraminx';

export type FaceKey = 'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz';

export type StickerColor =
  | 'white'
  | 'yellow'
  | 'red'
  | 'orange'
  | 'green'
  | 'blue';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type PyraminxAxis = 'U' | 'F' | 'R' | 'L';

export type PyraminxLayer = 'tip' | 'body';

export interface CubeMove {
  kind?: 'cube';
  axis: Axis;
  /** Integer scaled coordinate in [-(span-1) .. +(span-1)] with step 2 */
  layer: number;
  /** Right-hand rule rotation around +axis: +1 = positive turn, -1 = negative turn */
  dir: Direction;
  /** 1 = 90deg (default), 2 = 180deg (used on cuboid side turns) */
  quarterTurns?: 1 | 2;
  /** Optional display notation (e.g. R, U', F, R2) */
  notation?: string;
}

export interface PyraminxMove {
  kind: 'pyraminx';
  axis: PyraminxAxis;
  layer: PyraminxLayer;
  /** Right-hand rule rotation around +vertexAxis: +1 = +120deg, -1 = -120deg */
  dir: Direction;
  notation?: string;
}

export type PuzzleMove = CubeMove | PyraminxMove;

export interface CubieState {
  id: number;
  /** Integer scaled coordinates in [-(span-1) .. +(span-1)] with step 2 */
  x: number;
  y: number;
  z: number;
  /** Mapping from current outward world face normal to sticker color */
  stickers: Partial<Record<FaceKey, StickerColor>>;
}

export interface CubeState {
  size: CubeSize;
  shape?: 'cube' | 'cuboid';
  cubies: CubieState[];
}

export interface BestRecord {
  timeMs: number;
  moves: number;
}

export type BestRecordsMap = Partial<Record<string, BestRecord>>;

export interface GameSnapshot {
  timeMs: number;
  moves: number;
  shape: PuzzleShape;
  size: CubeSize;
  label: string;
  isNewBest: boolean;
  best: BestRecord | null;
}

export interface PuzzleShapeMeta {
  id: PuzzleShape;
  label: string;
  shortLabel: string;
  hasSizePicker: boolean;
}

export const PUZZLE_SHAPES: PuzzleShapeMeta[] = [
  { id: 'cube', label: 'Куб', shortLabel: 'Куб', hasSizePicker: true },
  { id: 'cuboid', label: 'Кубоид 3×3×2', shortLabel: '3×3×2', hasSizePicker: false },
  { id: 'pyraminx', label: 'Пирамидка', shortLabel: 'Пирамида', hasSizePicker: false },
];

export function getRecordKey(shape: PuzzleShape, size: CubeSize): RecordKey {
  if (shape === 'cube') return String(size) as RecordKey;
  return shape;
}

export function getPuzzleDisplayLabel(shape: PuzzleShape, size: CubeSize): string {
  if (shape === 'cube') return `${size}×${size}`;
  if (shape === 'cuboid') return '3×3×2';
  return 'Пирамидка';
}
