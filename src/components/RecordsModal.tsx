import React, { useMemo, useState } from 'react';
import { Trophy, X, Trash2, ChevronRight } from 'lucide-react';
import { RecordKey } from '../game/types';
import {
  ALL_RECORD_MODES,
  SolveHistoryMap,
  computeModeStats,
  formatRecordDate,
} from '../game/records';
import { formatTime } from '../game/cubeLogic';
import { AuthAccountSummary, GoogleSignInBar } from './GoogleSignInBar';

type RecordsTab = 'all' | RecordKey;

interface RecordsModalProps {
  history: SolveHistoryMap;
  initialKey: RecordKey;
  highlightEntryId?: string | null;
  account: AuthAccountSummary | null;
  authLoading: boolean;
  syncing: boolean;
  authError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onClose: () => void;
  onClear: (recordKey?: RecordKey) => void;
}

export const RecordsModal: React.FC<RecordsModalProps> = ({
  history,
  initialKey,
  highlightEntryId,
  account,
  authLoading,
  syncing,
  authError,
  onSignIn,
  onSignOut,
  onClose,
  onClear,
}) => {
  const [tab, setTab] = useState<RecordsTab>(initialKey);
  const [confirmClear, setConfirmClear] = useState(false);

  const selectedEntries = tab === 'all' ? [] : history[tab] ?? [];
  const stats = useMemo(() => computeModeStats(selectedEntries), [selectedEntries]);

  const totalAcrossAll = useMemo(
    () => ALL_RECORD_MODES.reduce((sum, m) => sum + (history[m.key]?.length ?? 0), 0),
    [history],
  );

  const selectedModeMeta = tab === 'all' ? null : ALL_RECORD_MODES.find((m) => m.key === tab) ?? null;

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    onClear(tab === 'all' ? undefined : tab);
    setConfirmClear(false);
  };

  const handleTabChange = (next: RecordsTab) => {
    setTab(next);
    setConfirmClear(false);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center px-3 sm:px-4 hud-safe-top hud-safe-bottom"
      style={{ backgroundColor: 'rgba(8, 12, 18, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Таблица рекордов"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-modal-enter w-full max-w-md max-h-full flex flex-col bg-[#1c222e] border border-[#364154] rounded-2xl shadow-[0_24px_64px_-16px_rgba(0,0,0,0.72)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-4 pb-3 border-b border-[#2d3748] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Trophy className="w-6 h-6 text-[#f0b808] shrink-0" />
            <h2
              className="text-xl sm:text-2xl font-bold text-[#f8fafc] truncate"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Рекорды
            </h2>
          </div>

          <button
            type="button"
            aria-label="Закрыть рекорды"
            onClick={onClose}
            className="w-11 h-11 rounded-xl bg-[#263042] hover:bg-[#334157] text-[#e2e8f0] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Google Account & Cloud Sync Bar */}
        <GoogleSignInBar
          account={account}
          authLoading={authLoading}
          syncing={syncing}
          authError={authError}
          onSignIn={onSignIn}
          onSignOut={onSignOut}
        />

        {/* Mode tabs */}
        <div className="px-3 sm:px-4 pt-3 pb-2 border-b border-[#263042] shrink-0 overflow-x-auto">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#121822] min-w-max">
            <button
              type="button"
              aria-pressed={tab === 'all'}
              onClick={() => handleTabChange('all')}
              className={`h-10 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'all'
                  ? 'bg-[#2a364a] text-white'
                  : 'text-[#94a3b8] hover:text-[#f1f5f9]'
              }`}
            >
              Все
            </button>
            {ALL_RECORD_MODES.map((m) => {
              const active = tab === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleTabChange(m.key)}
                  className={`h-10 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#2a364a] text-white'
                      : 'text-[#94a3b8] hover:text-[#f1f5f9]'
                  }`}
                >
                  {m.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4">
          {tab === 'all' ? (
            <div className="flex flex-col gap-2">
              {ALL_RECORD_MODES.map((m) => {
                const modeStats = computeModeStats(history[m.key]);
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => handleTabChange(m.key)}
                    className="w-full flex items-center justify-between gap-3 px-3.5 py-3.5 rounded-xl bg-[#141a24] hover:bg-[#1e2736] border border-[#2d3748] text-left transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm sm:text-base font-bold text-[#f8fafc] truncate">
                        {m.label}
                      </div>
                      <div className="text-xs text-[#94a3b8] mt-0.5 tabular-nums">
                        {modeStats.totalCount > 0
                          ? `Сборок: ${modeStats.totalCount} · Мин. ходов: ${modeStats.bestMoves}`
                          : 'Пока нет сборок'}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-base sm:text-lg font-semibold font-mono tabular-nums ${
                          modeStats.bestTimeMs !== null ? 'text-[#60a5fa]' : 'text-[#64748b]'
                        }`}
                      >
                        {modeStats.bestTimeMs !== null ? formatTime(modeStats.bestTimeMs) : '—'}
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#64748b]" />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col gap-3.5">
              {/* Summary metrics strip */}
              <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-[#141a24] border border-[#2d3748]">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7d8b9f]">
                    Лучшее
                  </div>
                  <div className="text-sm sm:text-base font-semibold text-[#60a5fa] font-mono tabular-nums mt-0.5">
                    {stats.bestTimeMs !== null ? formatTime(stats.bestTimeMs) : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7d8b9f]">
                    Среднее (5)
                  </div>
                  <div className="text-sm sm:text-base font-semibold text-[#f8fafc] font-mono tabular-nums mt-0.5">
                    {stats.avg5Ms !== null ? formatTime(stats.avg5Ms) : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7d8b9f]">
                    Сборок
                  </div>
                  <div className="text-sm sm:text-base font-semibold text-[#f8fafc] font-mono tabular-nums mt-0.5">
                    {stats.totalCount}
                  </div>
                </div>
              </div>

              {selectedEntries.length === 0 ? (
                <div className="py-8 px-4 text-center rounded-xl bg-[#141a24] border border-[#2d3748]/70">
                  <div className="text-sm font-semibold text-[#e2e8f0] mb-1">
                    Для «{selectedModeMeta?.label}» пока нет рекордов
                  </div>
                  <p className="text-xs text-[#94a3b8]">
                    Нажмите «Перемешать» и соберите головоломку — результат автоматически попадёт в топ-10.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-[#2d3748] overflow-hidden bg-[#141a24]">
                  <div className="grid grid-cols-[36px_1fr_68px_72px] items-center px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-[#7d8b9f] border-b border-[#263042]">
                    <span>#</span>
                    <span>Время</span>
                    <span className="text-right">Ходы</span>
                    <span className="text-right">Дата</span>
                  </div>
                  <div className="divide-y divide-[#222c3c]">
                    {selectedEntries.map((entry, idx) => {
                      const rank = idx + 1;
                      const isHighlighted = Boolean(highlightEntryId && entry.id === highlightEntryId);
                      const rankColor =
                        rank === 1
                          ? 'text-[#f0b808]'
                          : rank === 2
                            ? 'text-[#cbd5e1]'
                            : rank === 3
                              ? 'text-[#d98a4a]'
                              : 'text-[#64748b]';

                      return (
                        <div
                          key={entry.id}
                          className={`grid grid-cols-[36px_1fr_68px_72px] items-center px-3 py-2.5 text-sm ${
                            isHighlighted ? 'bg-[#1e3152]' : ''
                          }`}
                        >
                          <span className={`font-bold font-mono tabular-nums ${rankColor}`}>
                            {rank}
                          </span>
                          <span className="font-semibold font-mono tabular-nums text-[#f8fafc]">
                            {formatTime(entry.timeMs)}
                          </span>
                          <span className="text-right font-mono tabular-nums text-[#cbd5e1]">
                            {entry.moves}
                          </span>
                          <span className="text-right text-xs text-[#94a3b8] truncate">
                            {formatRecordDate(entry.dateIso)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 border-t border-[#2d3748] bg-[#171d28] shrink-0">
          {(tab === 'all' ? totalAcrossAll > 0 : selectedEntries.length > 0) ? (
            <button
              type="button"
              onClick={handleClearClick}
              className={`h-11 px-3.5 rounded-xl flex items-center gap-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                confirmClear
                  ? 'bg-[#b91c1c] hover:bg-[#991b1b] text-white'
                  : 'bg-[#263042] hover:bg-[#334157] text-[#fca5a5]'
              }`}
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>{confirmClear ? 'Точно удалить?' : 'Очистить'}</span>
            </button>
          ) : (
            <div />
          )}

          <button
            type="button"
            onClick={onClose}
            className="h-11 px-5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  );
};
