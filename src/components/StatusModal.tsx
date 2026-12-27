import React from 'react';
import { Trophy, Play, RotateCcw, Home } from 'lucide-react';
import { GameSnapshot } from '../game/types';
import { formatTime } from '../game/cubeLogic';

interface StatusModalProps {
  mode: 'paused' | 'victory';
  snapshot?: GameSnapshot | null;
  onResume?: () => void;
  onOpenRecords?: () => void;
  onPlayAgain: () => void;
  onReturnTitle: () => void;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  mode,
  snapshot,
  onResume,
  onOpenRecords,
  onPlayAgain,
  onReturnTitle,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center px-4 hud-safe-top hud-safe-bottom"
      style={{ backgroundColor: 'rgba(11, 14, 20, 0.58)' }}
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'victory' ? 'Куб собран' : 'Пауза'}
    >
      <div className="animate-modal-enter w-full max-w-sm bg-[#1c222e] border border-[#364154] rounded-2xl shadow-[0_24px_60px_-16px_rgba(0,0,0,0.65)] p-6 sm:p-7">
        {mode === 'paused' ? (
          <>
            <h2
              className="text-2xl font-bold text-[#f8fafc] mb-1.5"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Пауза
            </h2>
            <p className="text-sm text-[#a3b1c6] mb-6">
              Таймер остановлен. Вы можете продолжить сборку или начать заново.
            </p>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onResume}
                className="w-full h-12 flex items-center justify-center gap-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm sm:text-base font-semibold transition-colors cursor-pointer"
              >
                <Play className="w-5 h-5" />
                <span>Продолжить</span>
              </button>

              {onOpenRecords && (
                <button
                  type="button"
                  onClick={onOpenRecords}
                  className="w-full h-12 flex items-center justify-center gap-2 rounded-xl bg-[#283142] hover:bg-[#354156] text-[#f1f5f9] text-sm sm:text-base font-semibold transition-colors cursor-pointer"
                >
                  <Trophy className="w-5 h-5 text-[#f0b808]" />
                  <span>Таблица рекордов</span>
                </button>
              )}

              <button
                type="button"
                onClick={onPlayAgain}
                className="w-full h-12 flex items-center justify-center gap-2 rounded-xl bg-[#283142] hover:bg-[#354156] text-[#f1f5f9] text-sm sm:text-base font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-5 h-5" />
                <span>Перемешать заново</span>
              </button>

              <button
                type="button"
                onClick={onReturnTitle}
                className="w-full h-11 flex items-center justify-center gap-2 rounded-xl text-[#94a3b8] hover:text-white hover:bg-[#242c3b] text-sm font-medium transition-colors cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>В меню</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2.5 mb-1.5">
              <Trophy className="w-6 h-6 text-[#f0b808] shrink-0" />
              <h2
                className="text-2xl font-bold text-[#f8fafc]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Собрано!
              </h2>
            </div>

            <p className="text-sm text-[#a3b1c6] mb-5">
              {snapshot?.isNewBest
                ? `Новый рекорд для «${snapshot.label}»!`
                : `Отличная сборка: ${snapshot?.label ?? '3×3'}.`}
            </p>

            {snapshot && (
              <div className="grid grid-cols-3 gap-2 mb-6 py-3 px-3 rounded-xl bg-[#141923] border border-[#2d3748]">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7d8b9f]">
                    Время
                  </div>
                  <div className="text-base font-semibold text-[#f8fafc] font-mono tabular-nums">
                    {formatTime(snapshot.timeMs)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7d8b9f]">
                    Ходы
                  </div>
                  <div className="text-base font-semibold text-[#f8fafc] font-mono tabular-nums">
                    {snapshot.moves}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7d8b9f]">
                    Рекорд
                  </div>
                  <div className="text-base font-semibold text-[#60a5fa] font-mono tabular-nums">
                    {snapshot.best ? formatTime(snapshot.best.timeMs) : formatTime(snapshot.timeMs)}
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={onPlayAgain}
                className="w-full h-12 flex items-center justify-center gap-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm sm:text-base font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-5 h-5" />
                <span>Играть снова</span>
              </button>

              {onOpenRecords && (
                <button
                  type="button"
                  onClick={onOpenRecords}
                  className="w-full h-12 flex items-center justify-center gap-2 rounded-xl bg-[#283142] hover:bg-[#354156] text-[#f1f5f9] text-sm sm:text-base font-semibold transition-colors cursor-pointer"
                >
                  <Trophy className="w-5 h-5 text-[#f0b808]" />
                  <span>Таблица рекордов</span>
                </button>
              )}

              <button
                type="button"
                onClick={onReturnTitle}
                className="w-full h-11 flex items-center justify-center gap-2 rounded-xl text-[#94a3b8] hover:text-white hover:bg-[#242c3b] text-sm font-medium transition-colors cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>В меню</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
