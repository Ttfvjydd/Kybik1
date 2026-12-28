export type Axis = 'x' | 'y' | 'z';

export type Direction = 1 | -1;

export type CubeSize = 2 | 3 | 4 | 5;

export type PuzzleShape = 'cube' | 'cuboid' | 'sphere' | 'pyraminx' | 'skewb' | 'megaminx';

export type RecordKey =
  | '2'
  | '3'
  | '4'
  | '5'
  | 'cuboid'
  | 'sphere'
  | 'pyraminx'
  | 'skewb'
  | 'megaminx';

export type FaceKey = 'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz';

export type StickerColor =
  | 'white'
  | 'yellow'
  | 'red'
  | 'orange'
  | 'green'
  | 'blue';

export type ExtendedStickerColor =
  | StickerColor
  | 'purple'
  | 'lime'
  | 'pink'
  | 'cyan'
  | 'cream'
  | 'gray';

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

export interface SkewbMove {
  kind: 'skewb';
  /** Index of the corner axis (0..7) corresponding to SKEWB_CORNER_DIRS */
  axisIndex: number;
  /** Right-hand rule rotation around +SKEWB_CORNER_DIRS[axisIndex]: +1 = +120deg, -1 = -120deg */
  dir: Direction;
  notation?: string;
}

export interface MegaminxMove {
  kind: 'megaminx';
  /** Index of the dodecahedron face normal (0..11) */
  faceIndex: number;
  /** Right-hand rule rotation around +MEGAMINX_FACE_NORMALS[faceIndex]: +1 = +72deg, -1 = -72deg */
  dir: Direction;
  notation?: string;
}

export type PuzzleMove = CubeMove | PyraminxMove | SkewbMove | MegaminxMove;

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
  shape?: 'cube' | 'cuboid' | 'sphere';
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
  { id: 'sphere', label: 'Шар 3×3', shortLabel: 'Шар', hasSizePicker: false },
  { id: 'pyraminx', label: 'Пирамидка', shortLabel: 'Пирамида', hasSizePicker: false },
  { id: 'skewb', label: 'Скьюб', shortLabel: 'Скьюб', hasSizePicker: false },
  { id: 'megaminx', label: 'Мегаминкс', shortLabel: 'Мегаминкс', hasSizePicker: false },
];

export function getRecordKey(shape: PuzzleShape, size: CubeSize): RecordKey {
  if (shape === 'cube') return String(size) as RecordKey;
  return shape;
}

export function getPuzzleDisplayLabel(shape: PuzzleShape, size: CubeSize): string {
  if (shape === 'cube') return `${size}×${size}`;
  if (shape === 'cuboid') return '3×3×2';
  if (shape === 'sphere') return 'Шар 3×3';
  if (shape === 'skewb') return 'Скьюб';
  if (shape === 'megaminx') return 'Мегаминкс';
  return 'Пирамидка';
}
