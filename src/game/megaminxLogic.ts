import { Direction, ExtendedStickerColor, MegaminxMove } from './types.ts';
import { rotateVecAroundAxis, Vec3 } from './skewbLogic.ts';

const PHI = (1 + Math.sqrt(5)) / 2;

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/**
 * Generates the 12 unit outward face normals of a regular dodecahedron,
 * rotated so face 0 points straight UP (+Y = [0, 1, 0]) and face 1 faces the viewer (+Z hemisphere).
 */
export const MEGAMINX_FACE_NORMALS: Vec3[] = (() => {
  const raw: Vec3[] = [];
  for (const s1 of [-1, 1]) {
    for (const s2 of [-1, 1]) {
      raw.push(normalize([0, s1, s2 * PHI]));
      raw.push(normalize([s1, s2 * PHI, 0]));
      raw.push(normalize([s2 * PHI, 0, s1]));
    }
  }

  // Pick top face normal raw[0] = normalize([0, 1, PHI]) and rotate around X so it becomes [0, 1, 0]
  const target = raw[0];
  const angleX = -Math.atan2(target[2], target[1]);
  const rotated = raw.map((v) => rotateVecAroundAxis(v, [1, 0, 0], angleX));

  // Sort deterministically: face 0 = top (+Y), 1..5 = upper ring (by azimuth), 6..10 = lower ring, 11 = bottom (-Y)
  const top = rotated.filter((v) => v[1] > 0.9);
  const bottom = rotated.filter((v) => v[1] < -0.9);
  const upper = rotated
    .filter((v) => v[1] > 0.1 && v[1] <= 0.9)
    .sort((a, b) => Math.atan2(a[0], a[2]) - Math.atan2(b[0], b[2]));
  const lower = rotated
    .filter((v) => v[1] >= -0.9 && v[1] < -0.1)
    .sort((a, b) => Math.atan2(a[0], a[2]) - Math.atan2(b[0], b[2]));

  // Rotate upper[0] around Y so it sits symmetrically near +Z front
  const frontAz = Math.atan2(upper[0][0], upper[0][2]);
  const orderedRaw = [...top, ...upper, ...lower, ...bottom];
  return orderedRaw.map((v) => {
    const r = rotateVecAroundAxis(v, [0, 1, 0], -frontAz);
    return normalize(r);
  });
})();

/** Face-to-face adjacency table (each face has exactly 5 neighbors with dot === 1/sqrt(5) ≈ 0.4472). */
export const MEGAMINX_NEIGHBORS: number[][] = MEGAMINX_FACE_NORMALS.map((ni, i) => {
  const adj: number[] = [];
  for (let j = 0; j < 12; j++) {
    if (j === i) continue;
    if (dot(ni, MEGAMINX_FACE_NORMALS[j]) > 0.3) adj.push(j);
  }
  return adj;
});

/** Inscribed radius of the outer dodecahedron and parallel slice plane offset (classic Megaminx proportions). */
export const MEGAMINX_RADIUS = 1.72;
export const MEGAMINX_CUT_RATIO = 0.68;

/** 12 distinct classic Megaminx sticker colors (harmonic across classic, neon, glass, wood, etc.). */
export const MEGAMINX_FACE_COLORS: ExtendedStickerColor[] = [
  'white', // 0: top
  'green', // 1: front
  'red', // 2: front-right
  'blue', // 3: back-right
  'yellow', // 4: back-left
  'purple', // 5: front-left
  'lime', // 6: lower front-right
  'orange', // 7: lower right
  'cyan', // 8: lower back-right
  'pink', // 9: lower back-left
  'cream', // 10: lower front-left
  'gray', // 11: bottom
];

export const MEGAMINX_SHORT_LABELS: string[] = [
  'U',
  'F',
  'R',
  'BR',
  'BL',
  'L',
  'DR',
  'DF',
  'DB',
  'DL',
  'DB2',
  'D',
];

export const MEGAMINX_EXTENDED_HEX: Record<ExtendedStickerColor, string> = {
  white: '#eceff4',
  yellow: '#f0b808',
  red: '#c81e26',
  orange: '#ea5c06',
  green: '#0d9442',
  blue: '#1658d4',
  purple: '#7c3aed',
  lime: '#65d31f',
  pink: '#ec4899',
  cyan: '#06b6d4',
  cream: '#e5cfa3',
  gray: '#64748b',
};

export const MEGAMINX_NEON_HEX: Record<ExtendedStickerColor, { color: string; emissive: string }> = {
  white: { color: '#9eefff', emissive: '#00d9ff' },
  yellow: { color: '#c4a800', emissive: '#ffea00' },
  red: { color: '#9e0036', emissive: '#ff0055' },
  orange: { color: '#b33800', emissive: '#ff5500' },
  green: { color: '#007a3d', emissive: '#00e676' },
  blue: { color: '#0042a8', emissive: '#0077ff' },
  purple: { color: '#5b14a8', emissive: '#9d2bff' },
  lime: { color: '#459e00', emissive: '#80ff00' },
  pink: { color: '#a8006e', emissive: '#ff14b0' },
  cyan: { color: '#007d8f', emissive: '#00eeff' },
  cream: { color: '#9c7d36', emissive: '#ffbe3d' },
  gray: { color: '#3b4e73', emissive: '#5882c7' },
};

export function snapToMegaminxFace(v: Vec3): number {
  let bestIdx = 0;
  let bestDot = -Infinity;
  for (let i = 0; i < 12; i++) {
    const d = dot(v, MEGAMINX_FACE_NORMALS[i]);
    if (d > bestDot) {
      bestDot = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export interface MegaminxPieceDef {
  id: number;
  type: 'center' | 'edge' | 'corner';
  /** Face indices (1 for center, 2 for edge, 3 for corner) meeting at this piece */
  faces: number[];
  /** Unit-ish anchor pointing toward piece center (sum of face normals normalized) */
  anchor: Vec3;
}

export interface MegaminxPieceState {
  id: number;
  type: 'center' | 'edge' | 'corner';
  /** Current set of outer face indices occupied by this piece */
  faces: number[];
  /** Current sticker mapping: outward face index (0..11) -> ExtendedStickerColor */
  stickers: Partial<Record<number, ExtendedStickerColor>>;
}

export interface MegaminxState {
  pieces: MegaminxPieceState[];
}

const MEGAMINX_DEFS: MegaminxPieceDef[] = (() => {
  const defs: MegaminxPieceDef[] = [];
  let id = 0;

  // 12 pentagonal centers
  for (let i = 0; i < 12; i++) {
    defs.push({
      id: id++,
      type: 'center',
      faces: [i],
      anchor: [...MEGAMINX_FACE_NORMALS[i]] as Vec3,
    });
  }

  // 30 edges (adjacent pairs i < j)
  for (let i = 0; i < 12; i++) {
    for (const j of MEGAMINX_NEIGHBORS[i]) {
      if (j <= i) continue;
      const ni = MEGAMINX_FACE_NORMALS[i];
      const nj = MEGAMINX_FACE_NORMALS[j];
      defs.push({
        id: id++,
        type: 'edge',
        faces: [i, j],
        anchor: normalize([ni[0] + nj[0], ni[1] + nj[1], ni[2] + nj[2]]),
      });
    }
  }

  // 20 corners (mutually adjacent triples i < j < k)
  for (let i = 0; i < 12; i++) {
    for (const j of MEGAMINX_NEIGHBORS[i]) {
      if (j <= i) continue;
      for (const k of MEGAMINX_NEIGHBORS[j]) {
        if (k <= j) continue;
        if (!MEGAMINX_NEIGHBORS[i].includes(k)) continue;
        const ni = MEGAMINX_FACE_NORMALS[i];
        const nj = MEGAMINX_FACE_NORMALS[j];
        const nk = MEGAMINX_FACE_NORMALS[k];
        defs.push({
          id: id++,
          type: 'corner',
          faces: [i, j, k],
          anchor: normalize([
            ni[0] + nj[0] + nk[0],
            ni[1] + nj[1] + nk[1],
            ni[2] + nj[2] + nk[2],
          ]),
        });
      }
    }
  }

  return defs;
})();

export function getMegaminxPieceDefs(): MegaminxPieceDef[] {
  return MEGAMINX_DEFS;
}

export function createSolvedMegaminx(): MegaminxState {
  return {
    pieces: MEGAMINX_DEFS.map((d) => {
      const stickers: Partial<Record<number, ExtendedStickerColor>> = {};
      for (const f of d.faces) stickers[f] = MEGAMINX_FACE_COLORS[f];
      return {
        id: d.id,
        type: d.type,
        faces: [...d.faces],
        stickers,
      };
    }),
  };
}

/** A Megaminx piece belongs to faceIndex's rotating slice iff faceIndex is in its occupied faces. */
export function isPieceInMegaminxSlice(piece: MegaminxPieceState, faceIndex: number): boolean {
  return piece.faces.includes(faceIndex);
}

export function applyMegaminxMove(state: MegaminxState, move: MegaminxMove): MegaminxState {
  const axis = MEGAMINX_FACE_NORMALS[move.faceIndex];
  const angle = move.dir * ((2 * Math.PI) / 5);

  const nextPieces = state.pieces.map((p) => {
    if (!isPieceInMegaminxSlice(p, move.faceIndex)) return p;

    const nextFaces = p.faces.map((f) => {
      const rn = rotateVecAroundAxis(MEGAMINX_FACE_NORMALS[f], axis, angle);
      return snapToMegaminxFace(rn);
    });

    const nextStickers: Partial<Record<number, ExtendedStickerColor>> = {};
    for (const [fStr, col] of Object.entries(p.stickers)) {
      if (!col) continue;
      const rn = rotateVecAroundAxis(MEGAMINX_FACE_NORMALS[Number(fStr)], axis, angle);
      nextStickers[snapToMegaminxFace(rn)] = col;
    }

    return {
      id: p.id,
      type: p.type,
      faces: nextFaces,
      stickers: nextStickers,
    };
  });

  return { pieces: nextPieces };
}

export function isMegaminxSolved(state: MegaminxState): boolean {
  for (let f = 0; f < 12; f++) {
    let expected: ExtendedStickerColor | null = null;
    let count = 0;
    for (const p of state.pieces) {
      const col = p.stickers[f];
      if (!col) continue;
      count++;
      if (expected === null) expected = col;
      else if (expected !== col) return false;
    }
    if (count !== 11) return false; // 1 center + 5 edges + 5 corners
  }
  return true;
}

export function formatMegaminxNotation(move: MegaminxMove): string {
  const base = MEGAMINX_SHORT_LABELS[move.faceIndex] ?? `F${move.faceIndex}`;
  return move.dir === -1 ? base : `${base}'`;
}

export function parseMegaminxNotation(notation: string): MegaminxMove | null {
  const prime = notation.endsWith("'");
  const key = (prime ? notation.slice(0, -1) : notation).toUpperCase();
  const faceIndex = MEGAMINX_SHORT_LABELS.indexOf(key);
  if (faceIndex < 0) return null;
  const dir: Direction = prime ? 1 : -1;
  return {
    kind: 'megaminx',
    faceIndex,
    dir,
    notation: formatMegaminxNotation({ kind: 'megaminx', faceIndex, dir }),
  };
}

export function invertMegaminxMove(move: MegaminxMove): MegaminxMove {
  const dir: Direction = move.dir === 1 ? -1 : 1;
  return {
    kind: 'megaminx',
    faceIndex: move.faceIndex,
    dir,
    notation: formatMegaminxNotation({ kind: 'megaminx', faceIndex: move.faceIndex, dir }),
  };
}

export function areMegaminxMovesInverse(a: MegaminxMove, b: MegaminxMove): boolean {
  return a.faceIndex === b.faceIndex && a.dir === -b.dir;
}

export function pushMegaminxWithCancellation(
  stack: MegaminxMove[],
  move: MegaminxMove,
): MegaminxMove[] {
  const norm: MegaminxMove = {
    kind: 'megaminx',
    faceIndex: move.faceIndex,
    dir: move.dir,
    notation: formatMegaminxNotation(move),
  };
  if (stack.length > 0 && areMegaminxMovesInverse(stack[stack.length - 1], norm)) {
    return stack.slice(0, -1);
  }
  return [...stack, norm];
}

export function getNextMegaminxHint(stack: MegaminxMove[]): MegaminxMove | null {
  if (stack.length === 0) return null;
  return invertMegaminxMove(stack[stack.length - 1]);
}

export function generateMegaminxScramble(
  length = 22,
  rng: () => number = Math.random,
): MegaminxMove[] {
  const dirs: Direction[] = [1, -1];
  const moves: MegaminxMove[] = [];
  let prevFace = -1;

  while (moves.length < length) {
    const faceIndex = Math.floor(rng() * 12);
    if (faceIndex === prevFace) continue;
    const dir = dirs[Math.floor(rng() * dirs.length)];
    const m: MegaminxMove = { kind: 'megaminx', faceIndex, dir };
    m.notation = formatMegaminxNotation(m);
    moves.push(m);
    prevFace = faceIndex;
  }
  return moves;
}
