import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deriveBestRecordsFromHistory,
  mergeSolveHistories,
  sanitizeDisplayName,
  sanitizeId,
  sanitizePhotoUrl,
  sanitizeSolveEntry,
  sanitizeUserPreferences,
} from './cloudMerge.ts';

test('mergeSolveHistories deduplicates by id and signature while keeping local-only solves', () => {
  const local = {
    '3': [
      { id: 'shared-1', recordKey: '3' as const, timeMs: 25000, moves: 40, dateIso: '2026-12-27T10:00:00.000Z' },
      { id: 'local-dup', recordKey: '3' as const, timeMs: 30000, moves: 50, dateIso: '2026-12-26T10:00:00.000Z' },
      { id: 'offline-new', recordKey: '3' as const, timeMs: 18500, moves: 31, dateIso: '2026-12-27T12:00:00.000Z' },
    ],
  };
  const cloud = {
    '3': [
      { id: 'shared-1', recordKey: '3' as const, timeMs: 25000, moves: 40, dateIso: '2026-12-27T10:00:00.000Z' },
      { id: 'cloud-dup', recordKey: '3' as const, timeMs: 30000, moves: 50, dateIso: '2026-12-26T10:00:00.000Z' },
      { id: 'cloud-other', recordKey: '3' as const, timeMs: 22000, moves: 36, dateIso: '2026-12-25T10:00:00.000Z' },
    ],
  };

  const { merged, toUpload } = mergeSolveHistories(local, cloud);
  assert.deepEqual(
    merged['3']?.map((e) => e.id),
    ['offline-new', 'cloud-other', 'shared-1', 'cloud-dup'],
  );
  assert.deepEqual(
    toUpload.map((e) => e.id),
    ['offline-new'],
  );

  const best = deriveBestRecordsFromHistory(merged);
  assert.deepEqual(best['3'], { timeMs: 18500, moves: 31 });
});

test('sanitizers enforce blueprint bounds and block unsafe URLs or IDs', () => {
  assert.equal(sanitizeId('abc 123!@#_ok-1'), 'abc123_ok-1');
  assert.equal(sanitizePhotoUrl('javascript:alert(1)'), '');
  assert.equal(sanitizePhotoUrl('https://lh3.googleusercontent.com/a/avatar'), 'https://lh3.googleusercontent.com/a/avatar');
  assert.equal(sanitizeDisplayName('  '), 'Игрок');
  assert.equal(sanitizeDisplayName('A'.repeat(120)).length, 80);

  const prefs = sanitizeUserPreferences({
    themeId: 'invalid' as never,
    skinId: 'diamond' as never,
    puzzleShape: 'cylinder' as never,
    muted: true,
  });
  assert.deepEqual(prefs, {
    themeId: 'slate',
    skinId: 'classic',
    puzzleShape: 'cube',
    muted: true,
  });
  const validNew = sanitizeUserPreferences({
    themeId: 'midnight',
    skinId: 'neon',
    puzzleShape: 'megaminx',
    muted: false,
  });
  assert.deepEqual(validNew, {
    themeId: 'midnight',
    skinId: 'neon',
    puzzleShape: 'megaminx',
    muted: false,
  });

  const solve = sanitizeSolveEntry({
    id: 'bad id!',
    recordKey: '99' as never,
    timeMs: -42,
    moves: 999999,
    dateIso: '2026-12-27',
  });
  assert.equal(solve.id, 'badid');
  assert.equal(solve.recordKey, '3');
  assert.equal(solve.timeMs, 0);
  assert.equal(solve.moves, 100000);
});
