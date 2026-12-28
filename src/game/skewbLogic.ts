import { Direction, FaceKey, SkewbMove, StickerColor } from './types.ts';

export type Vec3 = [number, number, number];

const INV_S3 = 1 / Math.sqrt(3);

/**
 * Exact unit vectors pointing from origin to all 8 corners of the cube.
 * Opposite pairs (0,6), (1,7), (2,4), (3,5) share the 4 Skewb rotation axes.
 */
export const SKEWB_CORNER_DIRS: Vec3[] = [
  [INV_S3, INV_S3, INV_S3], // 0: UFR
  [-INV_S3, INV_S3, INV_S3], // 1: UFL
  [-INV_S3, INV_S3, -INV_S3], // 2: UBL
  [INV_S3, INV_S3, -INV_S3], // 3: UBR
  [INV_S3, -INV_S3, INV_S3], // 4: DFR
  [-INV_S3, -INV_S3, INV_S3], // 5: DFL
  [-INV_S3, -INV_S3, -INV_S3], // 6: DBL
  [INV_S3, -INV_S3, -INV_S3], // 7: DBR
];

export const SKEWB_CORNER_LABELS: string[] = [
  'UFR',
  'UFL',
  'UBL',
  'UBR',
  'DFR',
  'DFL',
  'DBL',
  'DBR',
];

/** Canonical 4 planes through the origin partitioning [-1, 1]^3 into 8 corners + 6 centers = 14 pieces. */
export const SKEWB_CUT_NORMALS: Vec3[] = [
  SKEWB_CORNER_DIRS[0], // (+1, +1, +1)
  SKEWB_CORNER_DIRS[1], // (-1, +1, +1)
  SKEWB_CORNER_DIRS[2], // (-1, +1, -1)
  SKEWB_CORNER_DIRS[3], // (+1, +1, -1)
];

const SKEWB_FACE_NORMALS: Record<FaceKey, Vec3> = {
  px: [1, 0, 0],
  nx: [-1, 0, 0],
  py: [0, 1, 0],
  ny: [0, -1, 0],
  pz: [0, 0, 1],
  nz: [0, 0, -1],
};

const SKEWB_FACE_COLORS: Record<FaceKey, StickerColor> = {
  py: 'white',
  ny: 'yellow',
  px: 'red',
  nx: 'orange',
  pz: 'green',
  nz: 'blue',
};

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

/** Exact Rodrigues rotation of vector v by angle around unit axis k. */
export function rotateVecAroundAxis(v: Vec3, axis: Vec3, angleRad: number): Vec3 {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const kDotV = dot(axis, v);
  const kCrossV = cross(axis, v);
  return [
    v[0] * c + kCrossV[0] * s + axis[0] * kDotV * (1 - c),
    v[1] * c + kCrossV[1] * s + axis[1] * kDotV * (1 - c),
    v[2] * c + kCrossV[2] * s + axis[2] * kDotV * (1 - c),
  ];
}

export function snapToFaceKey(v: Vec3): FaceKey {
  const ax = Math.abs(v[0]);
  const ay = Math.abs(v[1]);
  const az = Math.abs(v[2]);
  if (ax >= ay && ax >= az) return v[0] >= 0 ? 'px' : 'nx';
  if (ay >= ax && ay >= az) return v[1] >= 0 ? 'py' : 'ny';
  return v[2] >= 0 ? 'pz' : 'nz';
}

export interface SkewbPieceDef {
  id: number;
  type: 'corner' | 'center';
  /** Canonical anchor inside the cube (unnormalized: corner = (±1,±1,±1), center = (±1,0,0) etc.) */
  anchor: Vec3;
  /** Signs against the 4 SKEWB_CUT_NORMALS defining the exact convex piece volume */
  planeSigns: [1 | -1, 1 | -1, 1 | -1, 1 | -1];
  /** Initial outer cube faces belonging to this piece */
  outerFaces: FaceKey[];
}

export interface SkewbPieceState {
  id: number;
  type: 'corner' | 'center';
  /** Current anchor position (integer coords ±1 or 0) */
  anchor: Vec3;
  /** Current sticker mapping: outward world face key -> StickerColor */
  stickers: Partial<Record<FaceKey, StickerColor>>;
}

export interface SkewbState {
  pieces: SkewbPieceState[];
}

const SKEWB_DEFS: SkewbPieceDef[] = (() => {
  const defs: SkewbPieceDef[] = [];
  let id = 0;

  // 8 corner pieces
  for (const sx of [-1, 1] as const) {
    for (const sy of [-1, 1] as const) {
      for (const sz of [-1, 1] as const) {
        const anchor: Vec3 = [sx, sy, sz];
        const planeSigns = SKEWB_CUT_NORMALS.map((n) => (dot(anchor, n) >= 0 ? 1 : -1)) as [
          1 | -1,
          1 | -1,
          1 | -1,
          1 | -1,
        ];
        const outerFaces: FaceKey[] = [
          sx > 0 ? 'px' : 'nx',
          sy > 0 ? 'py' : 'ny',
          sz > 0 ? 'pz' : 'nz',
        ];
        defs.push({ id: id++, type: 'corner', anchor, planeSigns, outerFaces });
      }
    }
  }

  // 6 face center diamonds
  for (const fk of ['px', 'nx', 'py', 'ny', 'pz', 'nz'] as FaceKey[]) {
    const anchor = [...SKEWB_FACE_NORMALS[fk]] as Vec3;
    const planeSigns = SKEWB_CUT_NORMALS.map((n) => (dot(anchor, n) >= 0 ? 1 : -1)) as [
      1 | -1,
      1 | -1,
      1 | -1,
      1 | -1,
    ];
    defs.push({ id: id++, type: 'center', anchor, planeSigns, outerFaces: [fk] });
  }

  return defs;
})();

export function getSkewbPieceDefs(): SkewbPieceDef[] {
  return SKEWB_DEFS;
}

export function createSolvedSkewb(): SkewbState {
  return {
    pieces: SKEWB_DEFS.map((d) => {
      const stickers: Partial<Record<FaceKey, StickerColor>> = {};
      for (const f of d.outerFaces) {
        stickers[f] = SKEWB_FACE_COLORS[f];
      }
      return {
        id: d.id,
        type: d.type,
        anchor: [d.anchor[0], d.anchor[1], d.anchor[2]],
        stickers,
      };
    }),
  };
}

/** A piece lies in the rotating half of a Skewb corner turn iff its anchor has positive dot product with the corner axis. */
export function isPieceInSkewbSlice(piece: SkewbPieceState, axisIndex: number): boolean {
  const n = SKEWB_CORNER_DIRS[axisIndex];
  return dot(piece.anchor, n) > 0.01;
}

export function applySkewbMove(state: SkewbState, move: SkewbMove): SkewbState {
  const axis = SKEWB_CORNER_DIRS[move.axisIndex];
  const angle = move.dir * ((2 * Math.PI) / 3);

  const nextPieces = state.pieces.map((p) => {
    if (!isPieceInSkewbSlice(p, move.axisIndex)) return p;

    const r = rotateVecAroundAxis(p.anchor, axis, angle);
    const nextAnchor: Vec3 = [Math.round(r[0]), Math.round(r[1]), Math.round(r[2])];

    const nextStickers: Partial<Record<FaceKey, StickerColor>> = {};
    for (const [fk, col] of Object.entries(p.stickers) as [FaceKey, StickerColor][]) {
      const rn = rotateVecAroundAxis(SKEWB_FACE_NORMALS[fk], axis, angle);
      nextStickers[snapToFaceKey(rn)] = col;
    }

    return {
      id: p.id,
      type: p.type,
      anchor: nextAnchor,
      stickers: nextStickers,
    };
  });

  return { pieces: nextPieces };
}

export function isSkewbSolved(state: SkewbState): boolean {
  const faces: FaceKey[] = ['px', 'nx', 'py', 'ny', 'pz', 'nz'];
  for (const fk of faces) {
    let expected: StickerColor | null = null;
    let count = 0;
    for (const p of state.pieces) {
      const col = p.stickers[fk];
      if (!col) continue;
      count++;
      if (expected === null) expected = col;
      else if (expected !== col) return false;
    }
    if (count !== 5) return false;
  }
  return true;
}

/** Standard short button/display notation for Skewb corner twists. */
export function formatSkewbNotation(move: SkewbMove): string {
  const label = SKEWB_CORNER_LABELS[move.axisIndex] ?? 'R';
  return move.dir === -1 ? label : `${label}'`;
}

export function parseSkewbNotation(notation: string): SkewbMove | null {
  const prime = notation.endsWith("'");
  const key = (prime ? notation.slice(0, -1) : notation).toUpperCase();
  const idx = SKEWB_CORNER_LABELS.indexOf(key);
  if (idx < 0) return null;
  const dir: Direction = prime ? 1 : -1;
  return {
    kind: 'skewb',
    axisIndex: idx,
    dir,
    notation: formatSkewbNotation({ kind: 'skewb', axisIndex: idx, dir }),
  };
}

export function invertSkewbMove(move: SkewbMove): SkewbMove {
  const dir: Direction = move.dir === 1 ? -1 : 1;
  return {
    kind: 'skewb',
    axisIndex: move.axisIndex,
    dir,
    notation: formatSkewbNotation({ kind: 'skewb', axisIndex: move.axisIndex, dir }),
  };
}

export function areSkewbMovesInverse(a: SkewbMove, b: SkewbMove): boolean {
  return a.axisIndex === b.axisIndex && a.dir === -b.dir;
}

export function pushSkewbWithCancellation(stack: SkewbMove[], move: SkewbMove): SkewbMove[] {
  const norm: SkewbMove = {
    kind: 'skewb',
    axisIndex: move.axisIndex,
    dir: move.dir,
    notation: formatSkewbNotation(move),
  };
  if (stack.length > 0 && areSkewbMovesInverse(stack[stack.length - 1], norm)) {
    return stack.slice(0, -1);
  }
  return [...stack, norm];
}

export function getNextSkewbHint(stack: SkewbMove[]): SkewbMove | null {
  if (stack.length === 0) return null;
  return invertSkewbMove(stack[stack.length - 1]);
}

export function generateSkewbScramble(
  length = 11,
  rng: () => number = Math.random,
): SkewbMove[] {
  // Use the 4 canonical upper corners so every move twists an independent diagonal axis
  const axes = [0, 1, 2, 3];
  const dirs: Direction[] = [1, -1];
  const moves: SkewbMove[] = [];
  let prevAxis = -1;

  while (moves.length < length) {
    const axisIndex = axes[Math.floor(rng() * axes.length)];
    if (axisIndex === prevAxis) continue;
    const dir = dirs[Math.floor(rng() * dirs.length)];
    const m: SkewbMove = { kind: 'skewb', axisIndex, dir };
    m.notation = formatSkewbNotation(m);
    moves.push(m);
    prevAxis = axisIndex;
  }
  return moves;
}
