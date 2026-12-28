import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  applyMove,
  createSolvedGridPuzzle,
  generateScramble,
  getNextHintMove,
  isCubeSolved,
  pushWithCancellation,
} from './cubeLogic.ts';
import {
  SKEWB_CUT_NORMALS,
  applySkewbMove,
  createSolvedSkewb,
  generateSkewbScramble,
  getNextSkewbHint,
  getSkewbPieceDefs,
  isSkewbSolved,
  parseSkewbNotation,
  pushSkewbWithCancellation,
} from './skewbLogic.ts';
import {
  MEGAMINX_CUT_RATIO,
  MEGAMINX_FACE_NORMALS,
  MEGAMINX_RADIUS,
  applyMegaminxMove,
  createSolvedMegaminx,
  generateMegaminxScramble,
  getMegaminxPieceDefs,
  getNextMegaminxHint,
  isMegaminxSolved,
  parseMegaminxNotation,
  pushMegaminxWithCancellation,
} from './megaminxLogic.ts';
import { clipPolyhedronByPlane, createBoxPolyhedron } from './polyGeometry.ts';
import { getRecordKey, getPuzzleDisplayLabel, CubeMove, SkewbMove, MegaminxMove } from './types.ts';
import { ALL_RECORD_MODES } from './records.ts';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('5x5 cube has 98 outer cubies and unwinds scramble cleanly via hint stack', () => {
  let state = createSolvedGridPuzzle('cube', 5);
  assert.equal(state.cubies.length, 98);
  assert.equal(isCubeSolved(state), true);

  const scramble = generateScramble(5, undefined, mulberry32(101), 'cube');
  assert.equal(scramble.length, 28);
  let stack: CubeMove[] = [];
  for (const m of scramble) {
    state = applyMove(state, m);
    stack = pushWithCancellation(stack, m, 5, 'cube');
  }
  assert.equal(isCubeSolved(state), false);

  while (stack.length > 0) {
    const hint = getNextHintMove(stack, 5, 'cube');
    assert.ok(hint);
    state = applyMove(state, hint);
    stack = pushWithCancellation(stack, hint, 5, 'cube');
  }
  assert.equal(isCubeSolved(state), true);
});

test('sphere 3x3 uses 26 outer pieces and unwinds scramble cleanly via hint stack', () => {
  let state = createSolvedGridPuzzle('sphere', 3);
  assert.equal(state.cubies.length, 26);
  assert.equal(isCubeSolved(state), true);

  const scramble = generateScramble(3, undefined, mulberry32(202), 'sphere');
  let stack: CubeMove[] = [];
  for (const m of scramble) {
    state = applyMove(state, m);
    stack = pushWithCancellation(stack, m, 3, 'sphere');
  }
  assert.equal(isCubeSolved(state), false);

  while (stack.length > 0) {
    const hint = getNextHintMove(stack, 3, 'sphere');
    assert.ok(hint);
    state = applyMove(state, hint);
    stack = pushWithCancellation(stack, hint, 3, 'sphere');
  }
  assert.equal(isCubeSolved(state), true);
});

test('skewb has 14 pieces, order-3 corner turns, and exact polyhedron geometry', () => {
  const defs = getSkewbPieceDefs();
  assert.equal(defs.length, 14);
  assert.equal(defs.filter((d) => d.type === 'corner').length, 8);
  assert.equal(defs.filter((d) => d.type === 'center').length, 6);

  let state = createSolvedSkewb();
  assert.equal(isSkewbSolved(state), true);

  const turn = parseSkewbNotation('UFR');
  assert.ok(turn);
  state = applySkewbMove(state, turn);
  assert.equal(isSkewbSolved(state), false);
  state = applySkewbMove(state, turn);
  assert.equal(isSkewbSolved(state), false);
  state = applySkewbMove(state, turn);
  assert.equal(isSkewbSolved(state), true);

  const scramble = generateSkewbScramble(11, mulberry32(303));
  let stack: SkewbMove[] = [];
  for (const m of scramble) {
    state = applySkewbMove(state, m);
    stack = pushSkewbWithCancellation(stack, m);
  }
  assert.equal(isSkewbSolved(state), false);

  while (stack.length > 0) {
    const hint = getNextSkewbHint(stack);
    assert.ok(hint);
    state = applySkewbMove(state, hint);
    stack = pushSkewbWithCancellation(stack, hint);
  }
  assert.equal(isSkewbSolved(state), true);

  const outerBox = createBoxPolyhedron(1.38, true);
  const cutVecs = SKEWB_CUT_NORMALS.map((n) => new THREE.Vector3(n[0], n[1], n[2]));
  let totalStickerFaces = 0;
  for (const def of defs) {
    let faces = outerBox;
    for (let k = 0; k < 4; k++) {
      faces = clipPolyhedronByPlane(faces, cutVecs[k].clone().multiplyScalar(-def.planeSigns[k]), 0);
    }
    assert.ok(faces.length >= 4, `skewb piece ${def.id} should be a valid solid`);
    const tagged = faces.filter((f) => typeof f.tag === 'string');
    assert.equal(tagged.length, def.outerFaces.length);
    totalStickerFaces += tagged.length;
  }
  assert.equal(totalStickerFaces, 30); // 6 faces * (4 corners + 1 center)
});

test('megaminx has 62 pieces, order-5 face turns, and exact dodecahedron clipping', () => {
  const defs = getMegaminxPieceDefs();
  assert.equal(defs.length, 62);
  assert.equal(defs.filter((d) => d.type === 'center').length, 12);
  assert.equal(defs.filter((d) => d.type === 'edge').length, 30);
  assert.equal(defs.filter((d) => d.type === 'corner').length, 20);

  let state = createSolvedMegaminx();
  assert.equal(isMegaminxSolved(state), true);

  const turn = parseMegaminxNotation('U');
  assert.ok(turn);
  for (let i = 0; i < 4; i++) {
    state = applyMegaminxMove(state, turn);
    assert.equal(isMegaminxSolved(state), false);
  }
  state = applyMegaminxMove(state, turn);
  assert.equal(isMegaminxSolved(state), true);

  const scramble = generateMegaminxScramble(20, mulberry32(404));
  let stack: MegaminxMove[] = [];
  for (const m of scramble) {
    state = applyMegaminxMove(state, m);
    stack = pushMegaminxWithCancellation(stack, m);
  }
  assert.equal(isMegaminxSolved(state), false);

  while (stack.length > 0) {
    const hint = getNextMegaminxHint(stack);
    assert.ok(hint);
    state = applyMegaminxMove(state, hint);
    stack = pushMegaminxWithCancellation(stack, hint);
  }
  assert.equal(isMegaminxSolved(state), true);

  const normalVecs = MEGAMINX_FACE_NORMALS.map((n) => new THREE.Vector3(n[0], n[1], n[2]));
  let outerDodec = createBoxPolyhedron(3.0, false);
  for (let f = 0; f < 12; f++) {
    outerDodec = clipPolyhedronByPlane(outerDodec, normalVecs[f], MEGAMINX_RADIUS, f);
  }
  assert.equal(outerDodec.length, 12);

  const cutD = MEGAMINX_RADIUS * MEGAMINX_CUT_RATIO;
  let totalStickers = 0;
  for (const def of defs) {
    let faces = outerDodec;
    for (let f = 0; f < 12; f++) {
      if (def.faces.includes(f)) {
        faces = clipPolyhedronByPlane(faces, normalVecs[f].clone().negate(), -cutD);
      } else {
        faces = clipPolyhedronByPlane(faces, normalVecs[f], cutD);
      }
    }
    assert.ok(faces.length >= 4, `megaminx piece ${def.id} (${def.type}) must be non-empty`);
    const tagged = faces.filter((f) => typeof f.tag === 'number');
    assert.equal(tagged.length, def.faces.length, `megaminx piece ${def.id} outer face count mismatch`);
    totalStickers += tagged.length;
  }
  assert.equal(totalStickers, 132); // 12 faces * (1 center + 5 edges + 5 corners)
});

test('record keys and labels include all new shapes and 5x5', () => {
  assert.equal(getRecordKey('cube', 5), '5');
  assert.equal(getRecordKey('sphere', 3), 'sphere');
  assert.equal(getRecordKey('skewb', 3), 'skewb');
  assert.equal(getRecordKey('megaminx', 3), 'megaminx');
  assert.equal(getPuzzleDisplayLabel('cube', 5), '5×5');
  assert.equal(getPuzzleDisplayLabel('sphere', 3), 'Шар 3×3');
  assert.equal(getPuzzleDisplayLabel('skewb', 3), 'Скьюб');
  assert.equal(getPuzzleDisplayLabel('megaminx', 3), 'Мегаминкс');
  assert.equal(ALL_RECORD_MODES.length, 9);
});
