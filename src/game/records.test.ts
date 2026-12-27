import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeModeStats,
  formatRecordDate,
  mergeLegacyBestIntoHistory,
  recordSolveInHistory,
  sortAndTrimEntries,
  SolveRecordEntry,
} from './records.ts';

function makeEntry(
  id: string,
  timeMs: number,
  moves: number,
  recordKey: SolveRecordEntry['recordKey'] = '3',
  dateIso = '2026-12-27T10:00:00.000Z',
): SolveRecordEntry {
  return { id, recordKey, timeMs, moves, dateIso };
}

test('sortAndTrimEntries orders by fastest time, then fewest moves, and trims to limit', () => {
  const entries = [
    makeEntry('a', 30000, 40),
    makeEntry('b', 18000, 50),
    makeEntry('c', 18000, 32),
    makeEntry('d', 45000, 60),
    makeEntry('e', 12000, 28),
  ];

  const top3 = sortAndTrimEntries(entries, 3);
  assert.deepEqual(
    top3.map((e) => e.id),
    ['e', 'c', 'b'],
  );
});

test('recordSolveInHistory tracks new best, assigns 1-based rank, and keeps other modes untouched', () => {
  const first = recordSolveInHistory({}, makeEntry('1', 25000, 40, '3'));
  assert.equal(first.isNewBest, true);
  assert.equal(first.rank, 1);

  const slower = recordSolveInHistory(first.history, makeEntry('2', 32000, 45, '3'));
  assert.equal(slower.isNewBest, false);
  assert.equal(slower.rank, 2);

  const faster = recordSolveInHistory(slower.history, makeEntry('3', 19500, 35, '3'));
  assert.equal(faster.isNewBest, true);
  assert.equal(faster.rank, 1);

  const otherMode = recordSolveInHistory(faster.history, makeEntry('p1', 15000, 12, 'pyraminx'));
  assert.equal(otherMode.isNewBest, true);
  assert.equal(otherMode.history['3']?.length, 3);
  assert.equal(otherMode.history.pyraminx?.length, 1);
});

test('mergeLegacyBestIntoHistory preserves older single-best records when history is empty', () => {
  const merged = mergeLegacyBestIntoHistory(
    { '3': [makeEntry('new', 20000, 30, '3')] },
    { '3': { timeMs: 40000, moves: 60 }, '2': { timeMs: 9500, moves: 18 } },
  );

  assert.equal(merged['3']?.length, 1);
  assert.equal(merged['3']?.[0].timeMs, 20000);
  assert.equal(merged['2']?.length, 1);
  assert.equal(merged['2']?.[0].timeMs, 9500);
  assert.equal(merged['2']?.[0].moves, 18);
});

test('computeModeStats computes best time, min moves, avg of up to 5, and count', () => {
  assert.deepEqual(computeModeStats(undefined), {
    bestTimeMs: null,
    bestMoves: null,
    avg5Ms: null,
    totalCount: 0,
  });

  const stats = computeModeStats([
    makeEntry('1', 20000, 40),
    makeEntry('2', 10000, 30),
    makeEntry('3', 30000, 25),
  ]);
  assert.equal(stats.bestTimeMs, 10000);
  assert.equal(stats.bestMoves, 25);
  assert.equal(stats.avg5Ms, 20000);
  assert.equal(stats.totalCount, 3);
});

test('formatRecordDate handles empty legacy date gracefully', () => {
  assert.equal(formatRecordDate(''), 'Ранее');
  assert.equal(formatRecordDate('invalid'), 'Ранее');
  assert.ok(formatRecordDate('2026-12-27T10:00:00.000Z').length > 0);
});
