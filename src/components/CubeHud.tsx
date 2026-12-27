import React from 'react';
import { Volume2, VolumeX, RotateCcw, Pause, ZoomIn, ZoomOut } from 'lucide-react';
import { BestRecord } from '../game/types';
import { formatTime } from '../game/cubeLogic';
import { ThemeId, getThemeById } from '../game/themes';

interface CubeHudProps {
  timerRef: React.RefObject<HTMLSpanElement | null>;
  moves: number;
  label: string;
  themeId: ThemeId;
  best: BestRecord | null;
  muted: boolean;
  isScrambled: boolean;
  hintText: string | null;
  onToggleMute: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetCamera: () => void;
  onPause: () => void;
}

export const CubeHud: React.FC<CubeHudProps> = ({
  timerRef,
  moves,
  label,
  themeId,
  best,
  muted,
  isScrambled,
  hintText,
  onToggleMute,
  onZoomIn,
  onZoomOut,
  onResetCamera,
  onPause,
}) => {
  const isLight = getThemeById(themeId).uiMode === 'light';
  const btnClass = isLight
    ? 'w-9 h-9 sm:w-10 sm:h-10 shrink-0 flex items-center justify-center rounded-lg border border-[#b8c2d0] text-[#1f2633] hover:text-[#0f172a] transition-colors cursor-pointer'
    : 'w-9 h-9 sm:w-10 sm:h-10 shrink-0 flex items-center justify-center rounded-lg border border-[#3a4557] text-[#e2e8f0] hover:text-white transition-colors cursor-pointer';
  const btnBg = isLight ? 'rgba(255, 255, 255, 0.9)' : 'rgba(26, 32, 44, 0.92)';

  return (
    <div className="fixed inset-x-0 top-0 z-20 pointer-events-none flex items-start justify-between gap-2 p-3 sm:p-6">
      {/* Top-left telemetry cluster */}
      <div className="flex flex-col gap-0.5 min-w-0">
        <div className="flex items-baseline gap-3 sm:gap-7">
          <div className="shrink-0">
            <div
              className={`text-[10px] font-semibold uppercase tracking-widest ${
                isLight ? 'text-[#525e70]' : 'text-[#94a3b8]'
              }`}
            >
              Время
            </div>
            <span
              ref={timerRef}
              data-testid="timer-display"
              className={`text-xl sm:text-3xl font-semibold tabular-nums tracking-tight leading-none ${
                isLight ? 'text-[#141820]' : 'text-[#f8fafc]'
              }`}
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              00:00.0
            </span>
          </div>

          <div className="shrink-0">
            <div
              className={`text-[10px] font-semibold uppercase tracking-widest ${
                isLight ? 'text-[#525e70]' : 'text-[#94a3b8]'
              }`}
            >
              Ходы
            </div>
            <span
              data-testid="moves-display"
              className={`text-xl sm:text-3xl font-semibold tabular-nums tracking-tight leading-none ${
                isLight ? 'text-[#141820]' : 'text-[#f8fafc]'
              }`}
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {moves}
            </span>
          </div>

          {best && (
            <div className="hidden md:block shrink-0">
              <div
                className={`text-[10px] font-semibold uppercase tracking-widest ${
                  isLight ? 'text-[#525e70]' : 'text-[#94a3b8]'
                }`}
              >
                Рекорд {label}
              </div>
              <span
                className={`text-lg font-medium tabular-nums leading-none ${
                  isLight ? 'text-[#334155]' : 'text-[#cbd5e1]'
                }`}
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {formatTime(best.timeMs)}
              </span>
            </div>
          )}
        </div>

        {/* Quiet unboxed status line */}
        <div
          className={`flex items-center gap-2 text-[11px] sm:text-xs font-medium min-h-4 truncate ${
            isLight ? 'text-[#475569]' : 'text-[#a3b1c6]'
          }`}
        >
          <span className="truncate">{isScrambled ? 'Перемешан' : 'Свободный режим'}</span>
          {hintText && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={`font-semibold font-mono shrink-0 ${
                  isLight ? 'text-[#1d4ed8]' : 'text-[#60a5fa]'
                }`}
              >
                {hintText}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Top-right compact square utility buttons (zoom, mute, reset camera, pause) */}
      <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
        <button
          type="button"
          tabIndex={-1}
          aria-label="Уменьшить"
          title="Отдалить (−)"
          onClick={(e) => {
            e.currentTarget.blur();
            onZoomOut();
          }}
          className={btnClass}
          style={{ backgroundColor: btnBg }}
        >
          <ZoomOut className="w-4 h-4" />
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Увеличить"
          title="Приблизить (+)"
          onClick={(e) => {
            e.currentTarget.blur();
            onZoomIn();
          }}
          className={btnClass}
          style={{ backgroundColor: btnBg }}
        >
          <ZoomIn className="w-4 h-4" />
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label={muted ? 'Включить звук' : 'Выключить звук'}
          title={muted ? 'Включить звук (M)' : 'Выключить звук (M)'}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className={btnClass}
          style={{ backgroundColor: btnBg }}
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Сбросить камеру"
          title="Сбросить камеру"
          onClick={(e) => {
            e.currentTarget.blur();
            onResetCamera();
          }}
          className={btnClass}
          style={{ backgroundColor: btnBg }}
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Пауза"
          title="Пауза (P / Esc)"
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          className={btnClass}
          style={{ backgroundColor: btnBg }}
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
