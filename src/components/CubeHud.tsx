import React from 'react';
import { Volume2, VolumeX, RotateCcw, Pause, ZoomIn, ZoomOut, Trophy } from 'lucide-react';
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
  onOpenRecords: () => void;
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
  onOpenRecords,
  onPause,
}) => {
  const isLight = getThemeById(themeId).uiMode === 'light';
  const btnBase = isLight
    ? 'shrink-0 flex items-center justify-center rounded-xl border border-[#b8c2d0] text-[#1f2633] hover:text-[#0f172a] active:scale-95 transition-all cursor-pointer shadow-xs'
    : 'shrink-0 flex items-center justify-center rounded-xl border border-[#3d4a60] text-[#e2e8f0] hover:text-white active:scale-95 transition-all cursor-pointer shadow-xs';
  const primaryBtnClass = `w-12 h-12 sm:w-11 sm:h-11 ${btnBase}`;
  const secondaryBtnClass = `w-11 h-11 ${btnBase}`;
  const btnBg = isLight ? 'rgba(255, 255, 255, 0.94)' : 'rgba(22, 29, 41, 0.94)';

  return (
    <div className="fixed inset-x-0 top-0 z-20 pointer-events-none hud-safe-top hud-safe-x flex flex-col gap-2">
      {/* Main top row: telemetry on left, primary actions (desktop: all actions) on right */}
      <div className="flex items-start justify-between gap-2.5">
        {/* Top-left telemetry cluster */}
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex items-baseline gap-4 sm:gap-7">
            <div className="shrink-0">
              <div
                className={`text-[10px] sm:text-[11px] font-semibold uppercase tracking-widest ${
                  isLight ? 'text-[#525e70]' : 'text-[#94a3b8]'
                }`}
              >
                Время
              </div>
              <span
                ref={timerRef}
                data-testid="timer-display"
                className={`text-2xl sm:text-3xl font-semibold tabular-nums tracking-tight leading-none ${
                  isLight ? 'text-[#141820]' : 'text-[#f8fafc]'
                }`}
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                00:00.0
              </span>
            </div>

            <div className="shrink-0">
              <div
                className={`text-[10px] sm:text-[11px] font-semibold uppercase tracking-widest ${
                  isLight ? 'text-[#525e70]' : 'text-[#94a3b8]'
                }`}
              >
                Ходы
              </div>
              <span
                data-testid="moves-display"
                className={`text-2xl sm:text-3xl font-semibold tabular-nums tracking-tight leading-none ${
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
                  className={`text-[10px] sm:text-[11px] font-semibold uppercase tracking-widest ${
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

          {/* Desktop status line */}
          <div
            className={`hidden sm:flex items-center gap-2 text-xs font-medium min-h-4 truncate ${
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

        {/* Top-right buttons: mobile shows Records + Pause large; desktop shows full row */}
        <div className="flex items-center gap-2 pointer-events-auto shrink-0">
          <div className="hidden sm:flex items-center gap-2">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Уменьшить"
              title="Отдалить (−)"
              onClick={(e) => {
                e.currentTarget.blur();
                onZoomOut();
              }}
              className={secondaryBtnClass}
              style={{ backgroundColor: btnBg }}
            >
              <ZoomOut className="w-5 h-5" />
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
              className={secondaryBtnClass}
              style={{ backgroundColor: btnBg }}
            >
              <ZoomIn className="w-5 h-5" />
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
              className={secondaryBtnClass}
              style={{ backgroundColor: btnBg }}
            >
              {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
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
              className={secondaryBtnClass}
              style={{ backgroundColor: btnBg }}
            >
              <RotateCcw className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            tabIndex={-1}
            data-testid="open-records-hud"
            aria-label="Таблица рекордов"
            title="Таблица рекордов"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenRecords();
            }}
            className={primaryBtnClass}
            style={{ backgroundColor: btnBg }}
          >
            <Trophy className="w-5 h-5 text-[#f0b808]" />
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
            className={primaryBtnClass}
            style={{ backgroundColor: btnBg }}
          >
            <Pause className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Mobile second row: status on left, spacious camera/audio buttons on right */}
      <div className="flex sm:hidden items-center justify-between gap-2">
        <div
          className={`flex flex-col min-w-0 text-xs font-medium ${
            isLight ? 'text-[#475569]' : 'text-[#a3b1c6]'
          }`}
        >
          <span className="truncate">{isScrambled ? 'Перемешан' : 'Свободный режим'}</span>
          {hintText && (
            <span
              className={`font-semibold font-mono truncate ${
                isLight ? 'text-[#1d4ed8]' : 'text-[#60a5fa]'
              }`}
            >
              {hintText}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 pointer-events-auto shrink-0">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Уменьшить"
            onClick={(e) => {
              e.currentTarget.blur();
              onZoomOut();
            }}
            className={secondaryBtnClass}
            style={{ backgroundColor: btnBg }}
          >
            <ZoomOut className="w-5 h-5" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Увеличить"
            onClick={(e) => {
              e.currentTarget.blur();
              onZoomIn();
            }}
            className={secondaryBtnClass}
            style={{ backgroundColor: btnBg }}
          >
            <ZoomIn className="w-5 h-5" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Включить звук' : 'Выключить звук'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className={secondaryBtnClass}
            style={{ backgroundColor: btnBg }}
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Сбросить камеру"
            onClick={(e) => {
              e.currentTarget.blur();
              onResetCamera();
            }}
            className={secondaryBtnClass}
            style={{ backgroundColor: btnBg }}
          >
            <RotateCcw className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
