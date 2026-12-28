import React from 'react';
import { Trophy } from 'lucide-react';
import { BestRecord, CubeSize, PUZZLE_SHAPES, PuzzleShape } from '../game/types';
import { formatTime } from '../game/cubeLogic';
import { SCENE_THEMES, ThemeId, getThemeById } from '../game/themes';
import { CUBE_SKINS, SkinId } from '../game/skins';
import { AuthAccountSummary, GoogleGIcon } from './GoogleSignInBar';

interface TitleScreenProps {
  shape: PuzzleShape;
  size: CubeSize;
  themeId: ThemeId;
  skinId: SkinId;
  best: BestRecord | null;
  label: string;
  account: AuthAccountSummary | null;
  authLoading: boolean;
  onStart: () => void;
  onOpenRecords: () => void;
  onSignIn: () => void;
  onSelectShape: (shape: PuzzleShape) => void;
  onSelectSize: (size: CubeSize) => void;
  onSelectTheme: (themeId: ThemeId) => void;
  onSelectSkin: (skinId: SkinId) => void;
}

const SIZES: CubeSize[] = [2, 3, 4, 5];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  shape,
  size,
  themeId,
  skinId,
  best,
  label,
  account,
  authLoading,
  onStart,
  onOpenRecords,
  onSignIn,
  onSelectShape,
  onSelectSize,
  onSelectTheme,
  onSelectSkin,
}) => {
  const isLight = getThemeById(themeId).uiMode === 'light';
  const panelStyle: React.CSSProperties = {
    backgroundColor: isLight ? 'rgba(255, 255, 255, 0.94)' : 'rgba(18, 24, 34, 0.92)',
    border: isLight
      ? '1px solid rgba(15, 23, 42, 0.14)'
      : '1px solid rgba(148, 163, 184, 0.24)',
  };
  const wellCls = isLight ? 'bg-[#edf2f7]' : 'bg-[#0e141f]';
  const dividerCls = isLight ? 'bg-[#cbd5e1]' : 'bg-[#2f3b4e]';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between hud-safe-top hud-safe-bottom hud-safe-x">
      {/* Top-left emblem, title, primary Start CTA + Records */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-md pointer-events-auto">
          <div className="flex items-center gap-3 mb-2">
            <svg
              width="42"
              height="42"
              viewBox="0 0 48 48"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <path d="M24 4L42 14.2V33.8L24 44L6 33.8V14.2L24 4Z" fill="#0f1218" />
              <path d="M24 7.5L38 15.5L24 23.4L10 15.5L24 7.5Z" fill="#eceff4" />
              <path d="M9.5 18L22.5 25.4V40L9.5 32.6V18Z" fill="#1658d4" />
              <path d="M25.5 25.4L38.5 18V25.2L25.5 32.6V25.4Z" fill="#c81e26" />
              <path d="M25.5 33.2L38.5 25.8V32.6L25.5 40V33.2Z" fill="#f0b808" />
              <path d="M17 11.5L31 19.4" stroke="#0f1218" strokeWidth="1.5" />
              <path d="M31 11.5L17 19.4" stroke="#0f1218" strokeWidth="1.5" />
              <path d="M16 21.7V36.3" stroke="#0f1218" strokeWidth="1.5" />
              <path d="M32 21.7V36.3" stroke="#0f1218" strokeWidth="1.5" />
              <path d="M9.5 25.4L22.5 32.8" stroke="#0f1218" strokeWidth="1.5" />
            </svg>
            <h1
              className={`text-3xl sm:text-5xl font-bold tracking-tight leading-none ${
                isLight ? 'text-[#141820]' : 'text-[#f4f6f9]'
              }`}
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Куб 3D
            </h1>
          </div>

          <p
            className={`text-xs sm:text-[15px] leading-relaxed mb-4 ${
              isLight ? 'text-[#434d5e]' : 'text-[#b4bfd0]'
            }`}
          >
            Куб до 5×5, шар, кубоид, пирамидка, скьюб и мегаминкс — вращайте грани и ставьте рекорды.
          </p>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="h-12 px-5 sm:px-8 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] active:scale-[0.98] text-white text-[15px] sm:text-base font-semibold shadow-lg transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              Начать
            </button>

            <button
              type="button"
              data-testid="open-records-title"
              onClick={onOpenRecords}
              className={`h-12 px-3.5 sm:px-5 rounded-xl border flex items-center gap-1.5 sm:gap-2 text-sm sm:text-base font-semibold shadow-md active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                isLight
                  ? 'bg-white/95 border-[#b8c2d0] text-[#1f2633] hover:bg-[#f1f5f9]'
                  : 'bg-[#1c2432]/95 border-[#3d4a60] text-[#f1f5f9] hover:bg-[#263144]'
              }`}
            >
              <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-[#f0b808] shrink-0" />
              <span>Рекорды</span>
            </button>

            {account ? (
              <button
                type="button"
                onClick={onOpenRecords}
                className={`h-12 pl-1.5 pr-3 sm:pl-2 sm:pr-4 rounded-xl border flex items-center gap-2 text-sm font-semibold shadow-md active:scale-[0.98] transition-all cursor-pointer max-w-[160px] sm:max-w-[200px] ${
                  isLight
                    ? 'bg-white/95 border-[#b8c2d0] text-[#1f2633] hover:bg-[#f1f5f9]'
                    : 'bg-[#1c2432]/95 border-[#3d4a60] text-[#f1f5f9] hover:bg-[#263144]'
                }`}
              >
                {account.photoURL ? (
                  <img
                    src={account.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <span className="w-8 h-8 rounded-full bg-[#2563eb] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {(account.displayName || 'И').slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="truncate">{account.displayName.split(' ')[0]}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                data-testid="google-signin-title"
                onClick={onSignIn}
                className="h-12 px-3 sm:px-4 rounded-xl bg-white hover:bg-[#f1f5f9] border border-[#cbd5e1] disabled:opacity-60 text-[#0f172a] flex items-center gap-1.5 sm:gap-2 text-sm font-semibold shadow-md active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <GoogleGIcon className="w-4 h-4 shrink-0" />
                <span>Войти</span>
              </button>
            )}

            {best && (
              <div className={`text-xs tabular-nums ${isLight ? 'text-[#475264]' : 'text-[#a8b4c7]'}`}>
                <div
                  className={`uppercase tracking-wider text-[10px] font-semibold ${
                    isLight ? 'text-[#647082]' : 'text-[#7d8b9f]'
                  }`}
                >
                  Рекорд {label}
                </div>
                <div
                  className={`text-sm font-semibold font-mono ${
                    isLight ? 'text-[#141820]' : 'text-[#f4f6f9]'
                  }`}
                >
                  {formatTime(best.timeMs)} · {best.moves} х.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Cohesive bottom studio selector dock */}
      <div className="flex flex-col items-center gap-2">
        <div
          className="pointer-events-auto rounded-2xl p-2.5 flex flex-col gap-2.5 w-full sm:w-auto max-w-[96vw] shadow-[0_14px_38px_-12px_rgba(0,0,0,0.44)]"
          style={panelStyle}
        >
          {/* Row 1: Shape, Size (when cube), Studio backgrounds */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <div
              className={`grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-xl w-full sm:w-auto ${wellCls}`}
              role="group"
              aria-label="Фигура головоломки"
            >
              {PUZZLE_SHAPES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={shape === item.id}
                  onClick={() => onSelectShape(item.id)}
                  className={`h-9 sm:h-10 px-2 sm:px-3.5 text-[11px] sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    shape === item.id
                      ? isLight
                        ? 'bg-white text-[#0f172a] shadow-xs'
                        : 'bg-[#2a364a] text-[#f8fafc] shadow-xs'
                      : isLight
                        ? 'text-[#475569] hover:text-[#0f172a]'
                        : 'text-[#94a3b8] hover:text-[#f8fafc]'
                  }`}
                >
                  {item.shortLabel}
                </button>
              ))}
            </div>

            {shape === 'cube' && (
              <div
                className={`inline-flex items-center gap-1 p-1 rounded-xl ${wellCls}`}
                role="group"
                aria-label="Размер кубика"
              >
                {SIZES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onSelectSize(s)}
                    className={`h-10 px-3 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      size === s
                        ? isLight
                          ? 'bg-white text-[#0f172a] shadow-xs'
                          : 'bg-[#2a364a] text-[#f8fafc] shadow-xs'
                        : isLight
                          ? 'text-[#475569] hover:text-[#0f172a]'
                          : 'text-[#94a3b8] hover:text-[#f8fafc]'
                    }`}
                  >
                    {s}×{s}
                  </button>
                ))}
              </div>
            )}

            <div className={`w-px h-6 hidden sm:block ${dividerCls}`} aria-hidden="true" />

            <div className="inline-flex items-center gap-2" role="group" aria-label="Выбор фона">
              {SCENE_THEMES.map((t) => {
                const active = t.id === themeId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-label={`Фон: ${t.label}`}
                    title={t.label}
                    aria-pressed={active}
                    onClick={() => onSelectTheme(t.id)}
                    className={`w-8 h-8 sm:w-7 sm:h-7 rounded-full cursor-pointer transition-transform shrink-0 ${
                      active ? 'scale-110 ring-2 ring-[#3b82f6] ring-offset-1 ring-offset-transparent' : 'hover:scale-105'
                    }`}
                    style={{
                      background: `linear-gradient(135deg, ${t.topHex} 0%, ${t.midHex} 55%, ${t.bottomHex} 100%)`,
                      border:
                        t.uiMode === 'light'
                          ? '1px solid rgba(15, 23, 42, 0.28)'
                          : '1px solid rgba(255, 255, 255, 0.34)',
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* Row 2: Compact symmetrical skin swatch bar (2x4 mobile, 1x8 desktop) */}
          <div
            className="grid grid-cols-4 sm:flex sm:flex-wrap items-center justify-center gap-1.5 w-full sm:w-auto"
            role="group"
            aria-label="Скин головоломки"
          >
            {CUBE_SKINS.map((sk) => {
              const active = sk.id === skinId;
              return (
                <button
                  key={sk.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectSkin(sk.id)}
                  className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 h-11 sm:h-10 px-1 sm:px-3 rounded-xl text-[10px] sm:text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer min-w-0 ${
                    active
                      ? isLight
                        ? 'bg-[#eff6ff] border-[#2563eb] text-[#1e3a8a]'
                        : 'bg-[#172844] border-[#3b82f6] text-[#f8fafc]'
                      : isLight
                        ? 'bg-[#f1f5f9] border-transparent text-[#334155] hover:bg-[#e2e8f0]'
                        : 'bg-[#1c2432] border-transparent text-[#cbd5e1] hover:bg-[#263144]'
                  }`}
                >
                  <span className="inline-flex h-2 w-6 sm:h-2.5 sm:w-5 rounded-sm overflow-hidden shrink-0" aria-hidden="true">
                    {sk.swatchColors.map((col, idx) => (
                      <span key={idx} className="flex-1 h-full" style={{ backgroundColor: col }} />
                    ))}
                  </span>
                  <span className="truncate max-w-full">{sk.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          className={`hidden sm:block text-center text-xs font-medium tracking-wide ${
            isLight ? 'text-[#4b5565]' : 'text-[#98a6bb]'
          }`}
        >
          Тяните грань для поворота · Колёсико или +/− масштаб · Enter начать
        </div>
      </div>
    </div>
  );
};
