import { BestRecordsMap, RecordKey } from './types';

export interface SolveRecordEntry {
  id: string;
  recordKey: RecordKey;
  timeMs: number;
  moves: number;
  dateIso: string;
}

export type SolveHistoryMap = Partial<Record<RecordKey, SolveRecordEntry[]>>;

export interface PuzzleModeMeta {
  key: RecordKey;
  label: string;
  shortLabel: string;
}

export const ALL_RECORD_MODES: PuzzleModeMeta[] = [
  { key: '3', label: 'Куб 3×3', shortLabel: '3×3' },
  { key: '2', label: 'Куб 2×2', shortLabel: '2×2' },
  { key: '4', label: 'Куб 4×4', shortLabel: '4×4' },
  { key: '5', label: 'Куб 5×5', shortLabel: '5×5' },
  { key: 'cuboid', label: 'Кубоид 3×3×2', shortLabel: '3×3×2' },
  { key: 'sphere', label: 'Шар 3×3', shortLabel: 'Шар' },
  { key: 'pyraminx', label: 'Пирамидка', shortLabel: 'Пирамида' },
  { key: 'skewb', label: 'Скьюб', shortLabel: 'Скьюб' },
  { key: 'megaminx', label: 'Мегаминкс', shortLabel: 'Мегаминкс' },
];

export const MAX_RECORDS_PER_MODE = 10;

export function compareSolveEntries(a: SolveRecordEntry, b: SolveRecordEntry): number {
  if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs;
  if (a.moves !== b.moves) return a.moves - b.moves;
  return a.dateIso.localeCompare(b.dateIso);
}

export function sortAndTrimEntries(
  entries: SolveRecordEntry[],
  maxPerKey: number = MAX_RECORDS_PER_MODE,
): SolveRecordEntry[] {
  const valid = entries.filter(
    (e) =>
      e &&
      typeof e.id === 'string' &&
      typeof e.timeMs === 'number' &&
      Number.isFinite(e.timeMs) &&
      e.timeMs >= 0 &&
      typeof e.moves === 'number' &&
      Number.isFinite(e.moves) &&
      e.moves >= 0 &&
      typeof e.dateIso === 'string',
  );
  return [...valid].sort(compareSolveEntries).slice(0, Math.max(1, maxPerKey));
}

export function recordSolveInHistory(
  history: SolveHistoryMap,
  entry: SolveRecordEntry,
  maxPerKey: number = MAX_RECORDS_PER_MODE,
): { history: SolveHistoryMap; rank: number | null; isNewBest: boolean } {
  const current = Array.isArray(history[entry.recordKey]) ? [...history[entry.recordKey]!] : [];
  const prevBest = current.length > 0 ? sortAndTrimEntries(current, maxPerKey)[0] : undefined;
  const combined = sortAndTrimEntries([...current, entry], maxPerKey);
  const rankIdx = combined.findIndex((item) => item.id === entry.id);
  const isNewBest = !prevBest || entry.timeMs < prevBest.timeMs;

  return {
    history: {
      ...history,
      [entry.recordKey]: combined,
    },
    rank: rankIdx >= 0 ? rankIdx + 1 : null,
    isNewBest,
  };
}

export function mergeLegacyBestIntoHistory(
  history: SolveHistoryMap,
  legacyBest: BestRecordsMap,
): SolveHistoryMap {
  const merged: SolveHistoryMap = { ...history };
  for (const mode of ALL_RECORD_MODES) {
    const existing = merged[mode.key];
    const legacy = legacyBest[mode.key];
    if ((!existing || existing.length === 0) && legacy && typeof legacy.timeMs === 'number') {
      merged[mode.key] = [
        {
          id: `legacy-${mode.key}`,
          recordKey: mode.key,
          timeMs: legacy.timeMs,
          moves: legacy.moves ?? 0,
          dateIso: '',
        },
      ];
    }
  }
  return merged;
}

export interface ModeStats {
  bestTimeMs: number | null;
  bestMoves: number | null;
  avg5Ms: number | null;
  totalCount: number;
}

export function computeModeStats(entries: SolveRecordEntry[] | undefined): ModeStats {
  if (!entries || entries.length === 0) {
    return { bestTimeMs: null, bestMoves: null, avg5Ms: null, totalCount: 0 };
  }
  const sorted = sortAndTrimEntries(entries, 100);
  const bestTimeMs = sorted[0].timeMs;
  const bestMoves = Math.min(...sorted.map((e) => e.moves));
  const top5 = sorted.slice(0, Math.min(5, sorted.length));
  const avg5Ms =
    top5.length >= 2
      ? Math.round(top5.reduce((sum, item) => sum + item.timeMs, 0) / top5.length)
      : null;

  return {
    bestTimeMs,
    bestMoves,
    avg5Ms,
    totalCount: sorted.length,
  };
}

export function formatRecordDate(dateIso: string): string {
  if (!dateIso) return 'Ранее';
  const d = new Date(dateIso);
  if (Number.isNaN(d.getTime())) return 'Ранее';
  try {
    return d.toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: 'short',
    });
  } catch {
    return '—';
  }
}
