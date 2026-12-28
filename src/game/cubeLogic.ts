import {
  Axis,
  CubeMove,
  CubeSize,
  CubeState,
  CubieState,
  Direction,
  FaceKey,
  PuzzleShape,
  StickerColor,
} from './types';

export const FACE_COLORS: Record<FaceKey, StickerColor> = {
  py: 'white',
  ny: 'yellow',
  px: 'red',
  nx: 'orange',
  pz: 'green',
  nz: 'blue',
};

export const STICKER_HEX: Record<StickerColor, string> = {
  white: '#eceff4',
  yellow: '#f0b808',
  red: '#c81e26',
  orange: '#ea5c06',
  green: '#0d9442',
  blue: '#1658d4',
};

export const FACE_NORMALS: Record<FaceKey, [number, number, number]> = {
  px: [1, 0, 0],
  nx: [-1, 0, 0],
  py: [0, 1, 0],
  ny: [0, -1, 0],
  pz: [0, 0, 1],
  nz: [0, 0, -1],
};

const NORMAL_TO_FACE: Record<string, FaceKey> = {
  '1,0,0': 'px',
  '-1,0,0': 'nx',
  '0,1,0': 'py',
  '0,-1,0': 'ny',
  '0,0,1': 'pz',
  '0,0,-1': 'nz',
};

/** Returns scaled integer coordinates along one axis for size N:
 *  2 -> [-1, 1], 3 -> [-2, 0, 2], 4 -> [-3, -1, 1, 3] */
export function getLayerCoords(size: CubeSize): number[] {
  const coords: number[] = [];
  for (let i = 0; i < size; i++) {
    coords.push(2 * i - (size - 1));
  }
  return coords;
}

/** Creates a solved cube state containing only outer surface cubies. */
export function createSolvedCube(size: CubeSize): CubeState {
  const coords = getLayerCoords(size);
  const max = size - 1;
  const min = -max;
  const cubies: CubieState[] = [];
  let id = 0;

  for (const x of coords) {
    for (const y of coords) {
      for (const z of coords) {
        if (x !== min && x !== max && y !== min && y !== max && z !== min && z !== max) {
          continue;
        }
        const stickers: Partial<Record<FaceKey, StickerColor>> = {};
        if (x === max) stickers.px = FACE_COLORS.px;
        if (x === min) stickers.nx = FACE_COLORS.nx;
        if (y === max) stickers.py = FACE_COLORS.py;
        if (y === min) stickers.ny = FACE_COLORS.ny;
        if (z === max) stickers.pz = FACE_COLORS.pz;
        if (z === min) stickers.nz = FACE_COLORS.nz;

        cubies.push({ id: id++, x, y, z, stickers });
      }
    }
  }

  return { size, shape: 'cube', cubies };
}

/** Creates a solved 3x3x2 Domino cuboid state (18 outer cubies, no interior). */
export function createSolvedCuboid(): CubeState {
  const xzCoords = [-2, 0, 2];
  const yCoords = [-1, 1];
  const cubies: CubieState[] = [];
  let id = 0;

  for (const x of xzCoords) {
    for (const y of yCoords) {
      for (const z of xzCoords) {
        const stickers: Partial<Record<FaceKey, StickerColor>> = {};
        if (x === 2) stickers.px = FACE_COLORS.px;
        if (x === -2) stickers.nx = FACE_COLORS.nx;
        if (y === 1) stickers.py = FACE_COLORS.py;
        if (y === -1) stickers.ny = FACE_COLORS.ny;
        if (z === 2) stickers.pz = FACE_COLORS.pz;
        if (z === -2) stickers.nz = FACE_COLORS.nz;

        cubies.push({ id: id++, x, y, z, stickers });
      }
    }
  }

  return { size: 3, shape: 'cuboid', cubies };
}

/** Creates a solved grid-based puzzle state for cube, cuboid, or sphere. */
export function createSolvedGridPuzzle(
  shape: 'cube' | 'cuboid' | 'sphere',
  size: CubeSize,
): CubeState {
  if (shape === 'cuboid') return createSolvedCuboid();
  if (shape === 'sphere') {
    const s = createSolvedCube(3);
    return { size: 3, shape: 'sphere', cubies: s.cubies };
  }
  return createSolvedCube(size);
}

/** Exact right-hand-rule 90-degree integer rotation around +axis. */
export function rotateIntVector(
  x: number,
  y: number,
  z: number,
  axis: Axis,
  dir: Direction,
): [number, number, number] {
  if (axis === 'x') {
    return dir === 1 ? [x, -z, y] : [x, z, -y];
  }
  if (axis === 'y') {
    return dir === 1 ? [z, y, -x] : [-z, y, x];
  }
  return dir === 1 ? [-y, x, z] : [y, -x, z];
}

export function invertMove(move: CubeMove): CubeMove {
  const qt = move.quarterTurns ?? 1;
  const invertedDir: Direction = move.dir === 1 ? -1 : 1;
  const inv: CubeMove = {
    axis: move.axis,
    layer: move.layer,
    dir: invertedDir,
    quarterTurns: qt,
  };
  inv.notation = formatMoveNotation(inv, undefined);
  return inv;
}

export function areMovesInverse(a: CubeMove, b: CubeMove): boolean {
  const qa = a.quarterTurns ?? 1;
  const qb = b.quarterTurns ?? 1;
  if (qa !== qb) return false;
  if (qa === 2) {
    return a.axis === b.axis && a.layer === b.layer;
  }
  return a.axis === b.axis && a.layer === b.layer && a.dir === -b.dir;
}

/** Returns a new CubeState with the specified layer rotated by 90° (or 180° when quarterTurns === 2). */
export function applyMove(state: CubeState, move: CubeMove): CubeState {
  const { axis, layer, dir } = move;
  const steps = move.quarterTurns ?? 1;

  const nextCubies = state.cubies.map((cubie) => {
    const coord = axis === 'x' ? cubie.x : axis === 'y' ? cubie.y : cubie.z;
    if (coord !== layer) {
      return cubie;
    }

    let nx = cubie.x;
    let ny = cubie.y;
    let nz = cubie.z;
    for (let s = 0; s < steps; s++) {
      [nx, ny, nz] = rotateIntVector(nx, ny, nz, axis, dir);
    }

    const nextStickers: Partial<Record<FaceKey, StickerColor>> = {};
    for (const [faceKey, color] of Object.entries(cubie.stickers) as [FaceKey, StickerColor][]) {
      let [vx, vy, vz] = FACE_NORMALS[faceKey];
      for (let s = 0; s < steps; s++) {
        [vx, vy, vz] = rotateIntVector(vx, vy, vz, axis, dir);
      }
      const nextFace = NORMAL_TO_FACE[`${vx},${vy},${vz}`];
      nextStickers[nextFace] = color;
    }

    return {
      id: cubie.id,
      x: nx,
      y: ny,
      z: nz,
      stickers: nextStickers,
    };
  });

  return { size: state.size, shape: state.shape, cubies: nextCubies };
}

export function applyMoves(state: CubeState, moves: CubeMove[]): CubeState {
  return moves.reduce((acc, m) => applyMove(acc, m), state);
}

/** Checks if every outer face of a cube or cuboid displays a uniform color. */
export function isCubeSolved(state: CubeState): boolean {
  const maxXZ = state.size - 1;
  const minXZ = -maxXZ;
  const maxY = state.shape === 'cuboid' ? 1 : maxXZ;
  const minY = -maxY;
  const expected: Partial<Record<FaceKey, StickerColor>> = {};

  for (const cubie of state.cubies) {
    const checks: [boolean, FaceKey][] = [
      [cubie.x === maxXZ, 'px'],
      [cubie.x === minXZ, 'nx'],
      [cubie.y === maxY, 'py'],
      [cubie.y === minY, 'ny'],
      [cubie.z === maxXZ, 'pz'],
      [cubie.z === minXZ, 'nz'],
    ];

    for (const [isOnFace, face] of checks) {
      if (!isOnFace) continue;
      const color = cubie.stickers[face];
      if (!color) return false;
      if (expected[face] === undefined) {
        expected[face] = color;
      } else if (expected[face] !== color) {
        return false;
      }
    }
  }

  return Object.keys(expected).length === 6;
}

/** Formats a move into standard Singmaster notation (with "2" for cuboid half-turns). */
export function formatMoveNotation(
  move: CubeMove,
  size: CubeSize = 3,
  shape: PuzzleShape = 'cube',
): string {
  const maxXZ = size - 1;
  const minXZ = -maxXZ;
  const maxY = shape === 'cuboid' ? 1 : maxXZ;
  const minY = -maxY;

  let base = '';
  let cwDir: Direction = -1;

  if (move.axis === 'x') {
    if (move.layer === maxXZ) {
      base = 'R';
      cwDir = -1;
    } else if (move.layer === minXZ) {
      base = 'L';
      cwDir = 1;
    } else if (move.layer === 0) {
      base = 'M';
      cwDir = 1;
    } else if (move.layer > 0) {
      base = 'r';
      cwDir = -1;
    } else {
      base = 'l';
      cwDir = 1;
    }
  } else if (move.axis === 'y') {
    if (move.layer === maxY) {
      base = 'U';
      cwDir = -1;
    } else if (move.layer === minY) {
      base = 'D';
      cwDir = 1;
    } else if (move.layer === 0) {
      base = 'E';
      cwDir = 1;
    } else if (move.layer > 0) {
      base = 'u';
      cwDir = -1;
    } else {
      base = 'd';
      cwDir = 1;
    }
  } else {
    if (move.layer === maxXZ) {
      base = 'F';
      cwDir = -1;
    } else if (move.layer === minXZ) {
      base = 'B';
      cwDir = 1;
    } else if (move.layer === 0) {
      base = 'S';
      cwDir = -1;
    } else if (move.layer > 0) {
      base = 'f';
      cwDir = -1;
    } else {
      base = 'b';
      cwDir = 1;
    }
  }

  if ((move.quarterTurns ?? 1) === 2) {
    return `${base}2`;
  }
  return move.dir === cwDir ? base : `${base}'`;
}

/** Parses outer Singmaster notation (supports R2/L2/F2/B2 automatically on cuboid). */
export function parseMoveNotation(
  notation: string,
  size: CubeSize,
  shape: PuzzleShape = 'cube',
): CubeMove | null {
  const maxXZ = size - 1;
  const minXZ = -maxXZ;
  const maxY = shape === 'cuboid' ? 1 : maxXZ;
  const minY = -maxY;

  const isHalf = notation.endsWith('2');
  const prime = notation.endsWith("'");
  const key = isHalf || prime ? notation.slice(0, -1) : notation;

  let axis: Axis;
  let layer: number;
  let cwDir: Direction;

  switch (key) {
    case 'R':
      axis = 'x';
      layer = maxXZ;
      cwDir = -1;
      break;
    case 'L':
      axis = 'x';
      layer = minXZ;
      cwDir = 1;
      break;
    case 'U':
      axis = 'y';
      layer = maxY;
      cwDir = -1;
      break;
    case 'D':
      axis = 'y';
      layer = minY;
      cwDir = 1;
      break;
    case 'F':
      axis = 'z';
      layer = maxXZ;
      cwDir = -1;
      break;
    case 'B':
      axis = 'z';
      layer = minXZ;
      cwDir = 1;
      break;
    default:
      return null;
  }

  const mustHalf = shape === 'cuboid' && (axis === 'x' || axis === 'z');
  const quarterTurns: 1 | 2 = mustHalf || isHalf ? 2 : 1;
  const dir: Direction = prime ? (cwDir === 1 ? -1 : 1) : cwDir;
  return {
    axis,
    layer,
    dir,
    quarterTurns,
    notation: formatMoveNotation({ axis, layer, dir, quarterTurns }, size, shape),
  };
}

/** Appends a move onto the solution stack with immediate inverse cancellation. */
export function pushWithCancellation(
  stack: CubeMove[],
  move: CubeMove,
  size: CubeSize,
  shape: PuzzleShape = 'cube',
): CubeMove[] {
  const qt = move.quarterTurns ?? 1;
  const normalized: CubeMove = {
    axis: move.axis,
    layer: move.layer,
    dir: move.dir,
    quarterTurns: qt,
    notation: formatMoveNotation(move, size, shape),
  };

  if (stack.length > 0 && areMovesInverse(stack[stack.length - 1], normalized)) {
    return stack.slice(0, -1);
  }
  return [...stack, normalized];
}

/** Returns the next guaranteed hint move toward solved from the move history stack. */
export function getNextHintMove(
  historyStack: CubeMove[],
  size: CubeSize,
  shape: PuzzleShape = 'cube',
): CubeMove | null {
  if (historyStack.length === 0) return null;
  const last = historyStack[historyStack.length - 1];
  const qt = last.quarterTurns ?? 1;
  const invDir: Direction = last.dir === 1 ? -1 : 1;
  return {
    axis: last.axis,
    layer: last.layer,
    dir: invDir,
    quarterTurns: qt,
    notation: formatMoveNotation({ axis: last.axis, layer: last.layer, dir: invDir, quarterTurns: qt }, size, shape),
  };
}

/** Generates a scramble sequence for cube, cuboid 3x3x2, or sphere 3x3. */
export function generateScramble(
  size: CubeSize,
  length?: number,
  rng: () => number = Math.random,
  shape: 'cube' | 'cuboid' | 'sphere' = 'cube',
): CubeMove[] {
  const defaultLength =
    shape === 'cuboid'
      ? 14
      : shape === 'sphere'
        ? 18
        : size === 2
          ? 10
          : size === 3
            ? 18
            : size === 4
              ? 24
              : 28;
  const count = length ?? defaultLength;
  const axes: Axis[] = ['x', 'y', 'z'];
  const dirs: Direction[] = [1, -1];

  const moves: CubeMove[] = [];
  let prevAxis: Axis | null = null;
  let prevLayer: number | null = null;

  while (moves.length < count) {
    const axis = axes[Math.floor(rng() * axes.length)];
    let layer: number;
    if (shape === 'cuboid') {
      const valid = axis === 'y' ? [-1, 1] : [-2, 2];
      layer = valid[Math.floor(rng() * valid.length)];
    } else if ((size === 4 || size === 5) && shape === 'cube') {
      const coords = getLayerCoords(size).filter((c) => c !== 0);
      layer = coords[Math.floor(rng() * coords.length)];
    } else {
      const max = size - 1;
      layer = rng() < 0.5 ? -max : max;
    }

    if (axis === prevAxis && layer === prevLayer) continue;
    if (moves.length >= 2 && axis === prevAxis && moves[moves.length - 2].axis === axis) continue;

    const dir = dirs[Math.floor(rng() * dirs.length)];
    const quarterTurns: 1 | 2 = shape === 'cuboid' && axis !== 'y' ? 2 : 1;
    const move: CubeMove = { axis, layer, dir, quarterTurns };
    move.notation = formatMoveNotation(move, size, shape);
    moves.push(move);
    prevAxis = axis;
    prevLayer = layer;
  }

  return moves;
}

/** Formats elapsed milliseconds into MM:SS.d for tabular timer display. */
export function formatTime(ms: number): string {
  const clamped = Math.max(0, ms);
  const totalSeconds = Math.floor(clamped / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const tenths = Math.floor((clamped % 1000) / 100);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${tenths}`;
}
