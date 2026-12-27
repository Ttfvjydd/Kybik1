import { BestRecord, BestRecordsMap, PuzzleShape, PUZZLE_SHAPES, RecordKey } from './types';
import {
  SolveHistoryMap,
  SolveRecordEntry,
  mergeLegacyBestIntoHistory,
  recordSolveInHistory,
  sortAndTrimEntries,
} from './records';

import { DEFAULT_THEME_ID, ThemeId, getThemeById } from './themes';
import { DEFAULT_SKIN_ID, SkinId, getSkinById } from './skins';

const BEST_KEY = 'kub3d_best_records_v1';
const HISTORY_KEY = 'kub3d_solve_history_v1';
const MUTE_KEY = 'kub3d_muted_v1';
const THEME_KEY = 'kub3d_theme_v1';
const SKIN_KEY = 'kub3d_skin_v1';
const SHAPE_KEY = 'kub3d_shape_v1';

export function loadBestRecords(): BestRecordsMap {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function loadSolveHistory(): SolveHistoryMap {
  const legacyBest = loadBestRecords();
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const sanitized: SolveHistoryMap = {};
    if (parsed && typeof parsed === 'object') {
      for (const [k, list] of Object.entries(parsed)) {
        if (Array.isArray(list)) {
          sanitized[k as RecordKey] = sortAndTrimEntries(list as SolveRecordEntry[]);
        }
      }
    }
    return mergeLegacyBestIntoHistory(sanitized, legacyBest);
  } catch {
    return mergeLegacyBestIntoHistory({}, legacyBest);
  }
}

export function saveBestRecord(
  recordKey: RecordKey,
  timeMs: number,
  moves: number,
): {
  records: BestRecordsMap;
  history: SolveHistoryMap;
  isNewBest: boolean;
  best: BestRecord;
  entryId: string;
} {
  const records = loadBestRecords();
  const prev = records[recordKey];
  const isNewBest = !prev || timeMs < prev.timeMs;

  if (isNewBest) {
    records[recordKey] = { timeMs, moves };
    try {
      window.localStorage.setItem(BEST_KEY, JSON.stringify(records));
    } catch {
      // Ignore storage quota errors
    }
  }

  const entryId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const entry: SolveRecordEntry = {
    id: entryId,
    recordKey,
    timeMs,
    moves,
    dateIso: new Date().toISOString(),
  };
  const currentHistory = loadSolveHistory();
  const { history } = recordSolveInHistory(currentHistory, entry);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {
    // Ignore storage quota errors
  }

  return {
    records,
    history,
    isNewBest,
    best: records[recordKey]!,
    entryId,
  };
}

export function saveLocalRecordsSnapshot(
  records: BestRecordsMap,
  history: SolveHistoryMap,
): void {
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(records));
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {
    // Ignore storage errors
  }
}

export function clearSolveRecords(recordKey?: RecordKey): {
  records: BestRecordsMap;
  history: SolveHistoryMap;
} {
  if (!recordKey) {
    try {
      window.localStorage.removeItem(BEST_KEY);
      window.localStorage.removeItem(HISTORY_KEY);
    } catch {
      // Ignore storage errors
    }
    return { records: {}, history: {} };
  }

  const records = loadBestRecords();
  delete records[recordKey];
  const history = loadSolveHistory();
  delete history[recordKey];
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(records));
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {
    // Ignore storage errors
  }
  return { records, history };
}

export function loadMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

export function loadThemeId(): ThemeId {
  try {
    return getThemeById(window.localStorage.getItem(THEME_KEY)).id;
  } catch {
    return DEFAULT_THEME_ID;
  }
}

export function saveThemeId(themeId: ThemeId): void {
  try {
    window.localStorage.setItem(THEME_KEY, themeId);
  } catch {
    // Ignore storage errors
  }
}

export function loadSkinId(): SkinId {
  try {
    return getSkinById(window.localStorage.getItem(SKIN_KEY)).id;
  } catch {
    return DEFAULT_SKIN_ID;
  }
}

export function saveSkinId(skinId: SkinId): void {
  try {
    window.localStorage.setItem(SKIN_KEY, skinId);
  } catch {
    // Ignore storage errors
  }
}

export function loadPuzzleShape(): PuzzleShape {
  try {
    const raw = window.localStorage.getItem(SHAPE_KEY);
    if (PUZZLE_SHAPES.some((s) => s.id === raw)) return raw as PuzzleShape;
    return 'cube';
  } catch {
    return 'cube';
  }
}

export function savePuzzleShape(shape: PuzzleShape): void {
  try {
    window.localStorage.setItem(SHAPE_KEY, shape);
  } catch {
    // Ignore storage errors
  }
}
