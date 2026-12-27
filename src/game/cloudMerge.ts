import {
  ALL_RECORD_MODES,
  MAX_RECORDS_PER_MODE,
  SolveHistoryMap,
  SolveRecordEntry,
  sortAndTrimEntries,
} from './records.ts';
import { BestRecordsMap, PUZZLE_SHAPES, PuzzleShape, RecordKey } from './types.ts';
import { CUBE_SKINS, DEFAULT_SKIN_ID, SkinId } from './skins.ts';
import { DEFAULT_THEME_ID, SCENE_THEMES, ThemeId } from './themes.ts';

export interface UserPreferences {
  themeId: ThemeId;
  skinId: SkinId;
  puzzleShape: PuzzleShape;
  muted: boolean;
}

export const VALID_THEME_IDS = new Set<string>(SCENE_THEMES.map((t) => t.id));
export const VALID_SKIN_IDS = new Set<string>(CUBE_SKINS.map((s) => s.id));
export const VALID_SHAPES = new Set<string>(PUZZLE_SHAPES.map((p) => p.id));
export const VALID_RECORD_KEYS = new Set<string>(ALL_RECORD_MODES.map((m) => m.key));

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return cleaned || `s-${Date.now()}`;
}

export function sanitizePhotoUrl(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 500);
  return trimmed.startsWith('https://') ? trimmed : '';
}

export function sanitizeDisplayName(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return 'Игрок';
  return raw.trim().slice(0, 80) || 'Игрок';
}

export function sanitizeUserPreferences(raw: Partial<UserPreferences>): UserPreferences {
  return {
    themeId: raw.themeId && VALID_THEME_IDS.has(raw.themeId) ? raw.themeId : DEFAULT_THEME_ID,
    skinId: raw.skinId && VALID_SKIN_IDS.has(raw.skinId) ? raw.skinId : DEFAULT_SKIN_ID,
    puzzleShape: raw.puzzleShape && VALID_SHAPES.has(raw.puzzleShape) ? raw.puzzleShape : 'cube',
    muted: Boolean(raw.muted),
  };
}

export function sanitizeSolveEntry(entry: SolveRecordEntry): SolveRecordEntry {
  const recordKey: RecordKey = VALID_RECORD_KEYS.has(entry.recordKey) ? entry.recordKey : '3';
  const timeMs = Math.max(0, Math.min(86400000, Math.round(Number(entry.timeMs) || 0)));
  const moves = Math.max(0, Math.min(100000, Math.round(Number(entry.moves) || 0)));
  const dateIso = typeof entry.dateIso === 'string' ? entry.dateIso.slice(0, 40) : '';
  return {
    id: sanitizeId(entry.id),
    recordKey,
    timeMs,
    moves,
    dateIso,
  };
}

export function deriveBestRecordsFromHistory(history: SolveHistoryMap): BestRecordsMap {
  const best: BestRecordsMap = {};
  for (const mode of ALL_RECORD_MODES) {
    const list = history[mode.key];
    if (list && list.length > 0) {
      const top = sortAndTrimEntries(list, 1)[0];
      if (top) best[mode.key] = { timeMs: top.timeMs, moves: top.moves };
    }
  }
  return best;
}

export function mergeSolveHistories(
  local: SolveHistoryMap,
  cloud: SolveHistoryMap,
  maxPerKey: number = MAX_RECORDS_PER_MODE,
): { merged: SolveHistoryMap; toUpload: SolveRecordEntry[] } {
  const merged: SolveHistoryMap = {};
  const toUpload: SolveRecordEntry[] = [];

  for (const mode of ALL_RECORD_MODES) {
    const key = mode.key;
    const cloudList = (cloud[key] ?? []).map(sanitizeSolveEntry);
    const localList = (local[key] ?? []).map(sanitizeSolveEntry);

    const byId = new Map<string, SolveRecordEntry>();
    for (const item of cloudList) byId.set(item.id, item);

    const cloudIds = new Set(byId.keys());
    const cloudSignatures = new Set(cloudList.map((e) => `${e.timeMs}:${e.moves}:${e.dateIso}`));

    for (const item of localList) {
      const sig = `${item.timeMs}:${item.moves}:${item.dateIso}`;
      if (!cloudIds.has(item.id) && !cloudSignatures.has(sig)) {
        byId.set(item.id, item);
        toUpload.push(item);
      }
    }

    const sorted = sortAndTrimEntries(Array.from(byId.values()), maxPerKey);
    if (sorted.length > 0) merged[key] = sorted;
  }

  return { merged, toUpload };
}
