import { Direction, PyraminxAxis, PyraminxLayer, PyraminxMove, StickerColor } from './types';

export type Vec3 = [number, number, number];
export type Bary4 = [number, number, number, number];

export const PYR_RADIUS = 2.65;

const S2 = Math.SQRT2;
const S6 = Math.sqrt(6);

/**
 * Exact unit vectors pointing from origin to the 4 vertices of a regular tetrahedron
 * (U straight up +Y, F facing viewer, R right-back, L left-back).
 * Every pair has dot product === -1/3.
 */
export const PYR_VERTEX_DIRS: [Vec3, Vec3, Vec3, Vec3] = [
  [0, 1, 0], // 0: U (top)
  [0, -1 / 3, (2 * S2) / 3], // 1: F (front)
  [S6 / 3, -1 / 3, -S2 / 3], // 2: R (right)
  [-S6 / 3, -1 / 3, -S2 / 3], // 3: L (left)
];

/** Outward unit normals of the 4 outer faces (face i is opposite vertex i). */
export const PYR_FACE_NORMALS: [Vec3, Vec3, Vec3, Vec3] = PYR_VERTEX_DIRS.map(
  ([x, y, z]) => [-x, -y, -z] as Vec3,
) as [Vec3, Vec3, Vec3, Vec3];

/** Classic Pyraminx colors: bottom=yellow, back=blue, left-front=green, right-front=red. */
export const PYR_FACE_COLORS: [StickerColor, StickerColor, StickerColor, StickerColor] = [
  'yellow', // face 0 (opp U - bottom)
  'blue', // face 1 (opp F - back)
  'green', // face 2 (opp R - front-left)
  'red', // face 3 (opp L - front-right)
];

export const PYR_AXIS_INDEX: Record<PyraminxAxis, 0 | 1 | 2 | 3> = {
  U: 0,
  F: 1,
  R: 2,
  L: 3,
};

export const PYR_INDEX_AXIS: [PyraminxAxis, PyraminxAxis, PyraminxAxis, PyraminxAxis] = [
  'U',
  'F',
  'R',
  'L',
];

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/**
 * For each vertex axis k, returns the ordered triple [i, j, p] such that
 * rotating +120° around +PYR_VERTEX_DIRS[k] (right-hand rule) cyclically maps:
 *   index i -> index j -> index p -> index i
 */
export const PYR_CYCLE_POSITIVE: Record<number, [number, number, number]> = (() => {
  const map: Record<number, [number, number, number]> = {};
  for (let k = 0; k < 4; k++) {
    const others = [0, 1, 2, 3].filter((idx) => idx !== k);
    const [a, b, c] = others;
    const axis = PYR_VERTEX_DIRS[k];
    // Right-hand rule around +axis sends a -> b iff (a x b) . axis > 0
    if (dot(cross(PYR_VERTEX_DIRS[a], PYR_VERTEX_DIRS[b]), axis) > 0) {
      map[k] = [a, b, c];
    } else {
      map[k] = [a, c, b];
    }
  }
  return map;
})();

/** Converts normalized integer barycentric coords (sum = 3) to 3D world position. */
export function baryToWorld(b: Bary4, radius: number = PYR_RADIUS): Vec3 {
  let x = 0;
  let y = 0;
  let z = 0;
  for (let i = 0; i < 4; i++) {
    const w = b[i] / 3;
    x += PYR_VERTEX_DIRS[i][0] * w * radius;
    y += PYR_VERTEX_DIRS[i][1] * w * radius;
    z += PYR_VERTEX_DIRS[i][2] * w * radius;
  }
  return [x, y, z];
}

/** Permutes a 4-tuple cyclically according to a +120° or -120° twist around axisIndex. */
export function permuteIndex(idx: number, axisIndex: number, dir: Direction): number {
  if (idx === axisIndex) return idx;
  const [a, b, c] = PYR_CYCLE_POSITIVE[axisIndex];
  if (dir === 1) {
    if (idx === a) return b;
    if (idx === b) return c;
    return a;
  }
  if (idx === a) return c;
  if (idx === c) return b;
  return a;
}

export function permuteBary(b: Bary4, axisIndex: number, dir: Direction): Bary4 {
  const next: Bary4 = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    next[permuteIndex(i, axisIndex, dir)] = b[i];
  }
  return next;
}

export type PyraminxPieceType = 'tip' | 'center' | 'edge';

export interface PyraminxPieceDef {
  id: number;
  type: PyraminxPieceType;
  /** Integer barycentric coordinates of every vertex of this piece (sum = 3 each) */
  vertices: Bary4[];
  /** Average barycentric coordinate (used for slice membership and shrinkage center) */
  centroidBary: Bary4;
  /** Initial outer face indices (0..3) that receive stickers */
  outerFaces: number[];
}

export interface PyraminxPieceState {
  id: number;
  type: PyraminxPieceType;
  /** Current barycentric centroid (scaled by 1 -> exact integer sum = 3 per vertex, so sum*vertices = 3*count) */
  axisLevel: Bary4; // min barycentric value along each axis (for slice check)
  /** Current sticker mapping: outer face index (0..3) -> StickerColor */
  stickers: Partial<Record<number, StickerColor>>;
  /** Current piece vertex barycentrics (matches exact 3D rotated orientation!) */
  vertices: Bary4[];
}

export interface PyraminxState {
  pieces: PyraminxPieceState[];
}

/** Builds the exact topological definitions for all 14 pieces of a 3-tier Pyraminx. */
export function getPyraminxPieceDefs(): PyraminxPieceDef[] {
  const defs: PyraminxPieceDef[] = [];
  let id = 0;

  // 4 Corner Tips (small upright tetrahedra, vol 1)
  for (let k = 0; k < 4; k++) {
    const verts: Bary4[] = [];
    const apex: Bary4 = [0, 0, 0, 0];
    apex[k] = 3;
    verts.push(apex);
    const outerFaces: number[] = [];
    for (let j = 0; j < 4; j++) {
      if (j === k) continue;
      outerFaces.push(j);
      const v: Bary4 = [0, 0, 0, 0];
      v[k] = 2;
      v[j] = 1;
      verts.push(v);
    }
    const c: Bary4 = [0, 0, 0, 0];
    for (const v of verts) {
      for (let m = 0; m < 4; m++) c[m] += v[m] / verts.length;
    }
    defs.push({ id: id++, type: 'tip', vertices: verts, centroidBary: c, outerFaces });
  }

  // 4 Axial Centers (octahedra beneath each tip, vol 4)
  for (let k = 0; k < 4; k++) {
    const others = [0, 1, 2, 3].filter((x) => x !== k);
    const verts: Bary4[] = [];
    // Top 3 vertices: (k=2, j=1)
    for (const j of others) {
      const v: Bary4 = [0, 0, 0, 0];
      v[k] = 2;
      v[j] = 1;
      verts.push(v);
    }
    // Bottom 3 vertices: (k=1, i=1, j=1)
    for (let a = 0; a < 3; a++) {
      for (let b = a + 1; b < 3; b++) {
        const v: Bary4 = [0, 0, 0, 0];
        v[k] = 1;
        v[others[a]] = 1;
        v[others[b]] = 1;
        verts.push(v);
      }
    }
    const c: Bary4 = [0, 0, 0, 0];
    for (const v of verts) {
      for (let m = 0; m < 4; m++) c[m] += v[m] / verts.length;
    }
    defs.push({ id: id++, type: 'center', vertices: verts, centroidBary: c, outerFaces: others });
  }

  // 6 Edges (small upright tetrahedra along each edge (i, j), vol 1)
  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      const rest = [0, 1, 2, 3].filter((x) => x !== i && x !== j);
      const [p, q] = rest;
      const v1: Bary4 = [0, 0, 0, 0];
      v1[i] = 2;
      v1[j] = 1;
      const v2: Bary4 = [0, 0, 0, 0];
      v2[i] = 1;
      v2[j] = 2;
      const v3: Bary4 = [0, 0, 0, 0];
      v3[i] = 1;
      v3[j] = 1;
      v3[p] = 1;
      const v4: Bary4 = [0, 0, 0, 0];
      v4[i] = 1;
      v4[j] = 1;
      v4[q] = 1;

      const verts = [v1, v2, v3, v4];
      const c: Bary4 = [0, 0, 0, 0];
      for (const v of verts) {
        for (let m = 0; m < 4; m++) c[m] += v[m] / verts.length;
      }
      defs.push({ id: id++, type: 'edge', vertices: verts, centroidBary: c, outerFaces: [p, q] });
    }
  }

  return defs;
}

const PYR_DEFS = getPyraminxPieceDefs();

function computeMinLevels(verts: Bary4[]): Bary4 {
  const mins: Bary4 = [3, 3, 3, 3];
  for (const v of verts) {
    for (let i = 0; i < 4; i++) {
      if (v[i] < mins[i]) mins[i] = v[i];
    }
  }
  return mins;
}

export function createSolvedPyraminx(): PyraminxState {
  return {
    pieces: PYR_DEFS.map((d) => {
      const stickers: Partial<Record<number, StickerColor>> = {};
      for (const f of d.outerFaces) {
        stickers[f] = PYR_FACE_COLORS[f];
      }
      return {
        id: d.id,
        type: d.type,
        axisLevel: computeMinLevels(d.vertices),
        stickers,
        vertices: d.vertices.map((v) => [...v] as Bary4),
      };
    }),
  };
}

/** Checks if a piece belongs to a given Pyraminx move slice (tip: min>=2, body: min>=1). */
export function isPieceInPyraminxSlice(
  piece: PyraminxPieceState,
  axis: PyraminxAxis,
  layer: PyraminxLayer,
): boolean {
  const idx = PYR_AXIS_INDEX[axis];
  const threshold = layer === 'tip' ? 2 : 1;
  return piece.axisLevel[idx] >= threshold;
}

export function applyPyraminxMove(state: PyraminxState, move: PyraminxMove): PyraminxState {
  const axisIdx = PYR_AXIS_INDEX[move.axis];
  const nextPieces = state.pieces.map((piece) => {
    if (!isPieceInPyraminxSlice(piece, move.axis, move.layer)) {
      return piece;
    }

    const nextVerts = piece.vertices.map((v) => permuteBary(v, axisIdx, move.dir));
    const nextStickers: Partial<Record<number, StickerColor>> = {};
    for (const [faceStr, color] of Object.entries(piece.stickers)) {
      if (!color) continue;
      const fIdx = Number(faceStr);
      nextStickers[permuteIndex(fIdx, axisIdx, move.dir)] = color;
    }

    return {
      id: piece.id,
      type: piece.type,
      axisLevel: computeMinLevels(nextVerts),
      stickers: nextStickers,
      vertices: nextVerts,
    };
  });

  return { pieces: nextPieces };
}

export function isPyraminxSolved(state: PyraminxState): boolean {
  for (let face = 0; face < 4; face++) {
    let expected: StickerColor | null = null;
    let count = 0;
    for (const p of state.pieces) {
      const col = p.stickers[face];
      if (!col) continue;
      count++;
      if (expected === null) expected = col;
      else if (expected !== col) return false;
    }
    if (count !== 9) return false;
  }
  return true;
}

export function formatPyraminxNotation(move: PyraminxMove): string {
  const base = move.layer === 'tip' ? move.axis.toLowerCase() : move.axis;
  return move.dir === -1 ? base : `${base}'`;
}

export function parsePyraminxNotation(notation: string): PyraminxMove | null {
  const prime = notation.endsWith("'");
  const key = prime ? notation.slice(0, -1) : notation;
  const upper = key.toUpperCase();
  if (upper !== 'U' && upper !== 'F' && upper !== 'R' && upper !== 'L') {
    return null;
  }
  const layer: PyraminxLayer = key === upper ? 'body' : 'tip';
  // Convention: base notation = clockwise looking down at vertex (-120° around +axis)
  const dir: Direction = prime ? 1 : -1;
  return {
    kind: 'pyraminx',
    axis: upper as PyraminxAxis,
    layer,
    dir,
    notation: formatPyraminxNotation({ kind: 'pyraminx', axis: upper as PyraminxAxis, layer, dir }),
  };
}

export function invertPyraminxMove(move: PyraminxMove): PyraminxMove {
  const dir: Direction = move.dir === 1 ? -1 : 1;
  return {
    kind: 'pyraminx',
    axis: move.axis,
    layer: move.layer,
    dir,
    notation: formatPyraminxNotation({ kind: 'pyraminx', axis: move.axis, layer: move.layer, dir }),
  };
}

export function arePyraminxMovesInverse(a: PyraminxMove, b: PyraminxMove): boolean {
  return a.axis === b.axis && a.layer === b.layer && a.dir === -b.dir;
}

export function pushPyraminxWithCancellation(
  stack: PyraminxMove[],
  move: PyraminxMove,
): PyraminxMove[] {
  const normalized: PyraminxMove = {
    kind: 'pyraminx',
    axis: move.axis,
    layer: move.layer,
    dir: move.dir,
    notation: formatPyraminxNotation(move),
  };
  if (stack.length > 0 && arePyraminxMovesInverse(stack[stack.length - 1], normalized)) {
    return stack.slice(0, -1);
  }
  return [...stack, normalized];
}

export function getNextPyraminxHint(stack: PyraminxMove[]): PyraminxMove | null {
  if (stack.length === 0) return null;
  return invertPyraminxMove(stack[stack.length - 1]);
}

export function generatePyraminxScramble(
  length = 11,
  rng: () => number = Math.random,
): PyraminxMove[] {
  const axes: PyraminxAxis[] = ['U', 'F', 'R', 'L'];
  const dirs: Direction[] = [1, -1];
  const moves: PyraminxMove[] = [];
  let prevAxis: PyraminxAxis | null = null;

  // 8–9 main body twists (never repeating the same axis back-to-back)
  const bodyCount = Math.max(4, length - 2);
  while (moves.length < bodyCount) {
    const axis = axes[Math.floor(rng() * axes.length)];
    if (axis === prevAxis) continue;
    const dir = dirs[Math.floor(rng() * dirs.length)];
    const m: PyraminxMove = { kind: 'pyraminx', axis, layer: 'body', dir };
    m.notation = formatPyraminxNotation(m);
    moves.push(m);
    prevAxis = axis;
  }

  // Twist 2–3 random tips for authentic Pyraminx look
  for (const axis of axes) {
    if (moves.length >= length) break;
    if (rng() < 0.65) {
      const dir = dirs[Math.floor(rng() * dirs.length)];
      const m: PyraminxMove = { kind: 'pyraminx', axis, layer: 'tip', dir };
      m.notation = formatPyraminxNotation(m);
      moves.push(m);
    }
  }

  return moves;
}
