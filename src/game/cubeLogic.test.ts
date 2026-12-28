import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMove,
  applyMoves,
  createSolvedCube,
  createSolvedCuboid,
  formatMoveNotation,
  formatTime,
  generateScramble,
  getNextHintMove,
  invertMove,
  isCubeSolved,
  parseMoveNotation,
  pushWithCancellation,
} from './cubeLogic';
import {
  PYR_VERTEX_DIRS,
  applyPyraminxMove,
  baryToWorld,
  createSolvedPyraminx,
  formatPyraminxNotation,
  generatePyraminxScramble,
  getNextPyraminxHint,
  invertPyraminxMove,
  isPyraminxSolved,
  parsePyraminxNotation,
  permuteBary,
  pushPyraminxWithCancellation,
} from './pyraminxLogic';
import { CubeSize, PyraminxAxis } from './types';

function createSeededRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

test('createSolvedCube creates solved cubes for 2x2 through 5x5 with expected cubie counts', () => {
  const counts: Record<CubeSize, number> = { 2: 8, 3: 26, 4: 56, 5: 98 };
  for (const size of [2, 3, 4, 5] as CubeSize[]) {
    const cube = createSolvedCube(size);
    assert.equal(cube.cubies.length, counts[size]);
    assert.equal(isCubeSolved(cube), true);
  }
});

test('single move breaks solved state and 4 identical turns return to solved', () => {
  for (const size of [2, 3, 4] as CubeSize[]) {
    const solved = createSolvedCube(size);
    const move = parseMoveNotation('R', size)!;
    const afterOne = applyMove(solved, move);
    assert.equal(isCubeSolved(afterOne), false);

    const afterFour = applyMoves(solved, [move, move, move, move]);
    assert.equal(isCubeSolved(afterFour), true);
  }
});

test('sexy move (R U R\' U\') repeated 6 times is identity on 3x3', () => {
  const cube = createSolvedCube(3);
  const seq = ['R', 'U', "R'", "U'"].map((n) => parseMoveNotation(n, 3)!);
  let current = cube;
  for (let i = 0; i < 6; i++) {
    current = applyMoves(current, seq);
    if (i < 5) assert.equal(isCubeSolved(current), false);
  }
  assert.equal(isCubeSolved(current), true);
});

test('invertMove restores exact solved state on every face notation', () => {
  const notations = ['R', "R'", 'L', "L'", 'U', "U'", 'D', "D'", 'F', "F'", 'B', "B'"];
  for (const size of [2, 3, 4] as CubeSize[]) {
    const solved = createSolvedCube(size);
    for (const n of notations) {
      const m = parseMoveNotation(n, size)!;
      assert.equal(formatMoveNotation(m, size), n);
      const back = applyMoves(solved, [m, invertMove(m)]);
      assert.equal(isCubeSolved(back), true);
    }
  }
});

test('generateScramble leaves cube unsolved and hint stack solves it completely', () => {
  for (const size of [2, 3, 4] as CubeSize[]) {
    const rng = createSeededRng(42 + size);
    const scramble = generateScramble(size, undefined, rng);
    let cube = createSolvedCube(size);
    let history: typeof scramble = [];

    for (const move of scramble) {
      cube = applyMove(cube, move);
      history = pushWithCancellation(history, move, size);
    }
    assert.equal(isCubeSolved(cube), false);

    while (history.length > 0) {
      const hint = getNextHintMove(history, size);
      assert.ok(hint, 'Expected a valid hint move');
      cube = applyMove(cube, hint);
      history = pushWithCancellation(history, hint, size);
    }
    assert.equal(isCubeSolved(cube), true);
  }
});

test('cuboid 3x3x2 supports 180° side turns, 90° U/D turns, scramble, and hint solve', () => {
  const solved = createSolvedCuboid();
  assert.equal(solved.cubies.length, 18);
  assert.equal(isCubeSolved(solved), true);

  const r2 = parseMoveNotation('R2', 3, 'cuboid')!;
  assert.equal(r2.quarterTurns, 2);
  const once = applyMove(solved, r2);
  assert.equal(isCubeSolved(once), false);
  const twice = applyMove(once, r2);
  assert.equal(isCubeSolved(twice), true);

  const u = parseMoveNotation('U', 3, 'cuboid')!;
  assert.equal(u.quarterTurns, 1);
  assert.equal(isCubeSolved(applyMoves(solved, [u, u, u, u])), true);

  const rng = createSeededRng(123);
  const scramble = generateScramble(3, 14, rng, 'cuboid');
  let state = solved;
  let history: typeof scramble = [];
  for (const m of scramble) {
    state = applyMove(state, m);
    history = pushWithCancellation(history, m, 3, 'cuboid');
  }
  assert.equal(isCubeSolved(state), false);

  while (history.length > 0) {
    const hint = getNextHintMove(history, 3, 'cuboid')!;
    state = applyMove(state, hint);
    history = pushWithCancellation(history, hint, 3, 'cuboid');
  }
  assert.equal(isCubeSolved(state), true);
});

test('pyraminx has 14 pieces, exact 120° tetrahedral geometry, and hint-solves scrambles', () => {
  for (let i = 0; i < 4; i++) {
    const [x, y, z] = PYR_VERTEX_DIRS[i];
    assert.ok(Math.abs(x * x + y * y + z * z - 1) < 1e-6);
    for (let j = i + 1; j < 4; j++) {
      const d = x * PYR_VERTEX_DIRS[j][0] + y * PYR_VERTEX_DIRS[j][1] + z * PYR_VERTEX_DIRS[j][2];
      assert.ok(Math.abs(d + 1 / 3) < 1e-6);
    }
  }

  const sample: [number, number, number, number] = [2, 1, 0, 0];
  for (let k = 0; k < 4; k++) {
    const p = baryToWorld(sample, 1);
    const axis = PYR_VERTEX_DIRS[k];
    const cos = Math.cos((2 * Math.PI) / 3);
    const sin = Math.sin((2 * Math.PI) / 3);
    const dotAP = axis[0] * p[0] + axis[1] * p[1] + axis[2] * p[2];
    const crossAP: [number, number, number] = [
      axis[1] * p[2] - axis[2] * p[1],
      axis[2] * p[0] - axis[0] * p[2],
      axis[0] * p[1] - axis[1] * p[0],
    ];
    const rotated = [
      p[0] * cos + crossAP[0] * sin + axis[0] * dotAP * (1 - cos),
      p[1] * cos + crossAP[1] * sin + axis[1] * dotAP * (1 - cos),
      p[2] * cos + crossAP[2] * sin + axis[2] * dotAP * (1 - cos),
    ];
    const expected = baryToWorld(permuteBary(sample, k, 1), 1);
    assert.ok(Math.hypot(rotated[0] - expected[0], rotated[1] - expected[1], rotated[2] - expected[2]) < 1e-6);
  }

  const solved = createSolvedPyraminx();
  assert.equal(solved.pieces.length, 14);
  assert.equal(isPyraminxSolved(solved), true);

  for (const axis of ['U', 'F', 'R', 'L'] as PyraminxAxis[]) {
    const body = parsePyraminxNotation(axis)!;
    assert.equal(formatPyraminxNotation(body), axis);
    const afterOne = applyPyraminxMove(solved, body);
    assert.equal(isPyraminxSolved(afterOne), false);
    const afterThree = applyPyraminxMove(applyPyraminxMove(afterOne, body), body);
    assert.equal(isPyraminxSolved(afterThree), true);
    assert.equal(isPyraminxSolved(applyPyraminxMove(afterOne, invertPyraminxMove(body))), true);

    const tip = parsePyraminxNotation(axis.toLowerCase())!;
    assert.equal(isPyraminxSolved(applyPyraminxMove(solved, tip)), false);
    assert.equal(isPyraminxSolved(applyPyraminxMove(applyPyraminxMove(solved, tip), invertPyraminxMove(tip))), true);
  }

  const rng = createSeededRng(99);
  const scramble = generatePyraminxScramble(11, rng);
  let state = solved;
  let history: typeof scramble = [];
  for (const m of scramble) {
    state = applyPyraminxMove(state, m);
    history = pushPyraminxWithCancellation(history, m);
  }
  assert.equal(isPyraminxSolved(state), false);

  while (history.length > 0) {
    const hint = getNextPyraminxHint(history)!;
    state = applyPyraminxMove(state, hint);
    history = pushPyraminxWithCancellation(history, hint);
  }
  assert.equal(isPyraminxSolved(state), true);
});

test('formatTime formats milliseconds accurately with tenths of a second', () => {
  assert.equal(formatTime(0), '00:00.0');
  assert.equal(formatTime(1234), '00:01.2');
  assert.equal(formatTime(65490), '01:05.4');
  assert.equal(formatTime(-500), '00:00.0');
});
