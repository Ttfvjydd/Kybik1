import React, { useEffect, useRef, useState } from 'react';
import {
  Shuffle,
  Undo2,
  Lightbulb,
  RotateCw,
  ChevronDown,
  ChevronUp,
  Grid3X3,
  Palette,
  Layers,
  Shapes,
  X,
  Box,
  Triangle,
  RectangleHorizontal,
  Circle,
  Diamond,
  Hexagon,
  Check,
} from 'lucide-react';
import { CubeSize, PUZZLE_SHAPES, PuzzleShape } from '../game/types';
import { SCENE_THEMES, ThemeId, getThemeById } from '../game/themes';
import { CUBE_SKINS, SkinId, getSkinById } from '../game/skins';

type PopoverTab = 'shape' | 'skin' | 'theme' | 'faces';

interface ControlDockProps {
  shape: PuzzleShape;
  size: CubeSize;
  label: string;
  themeId: ThemeId;
  skinId: SkinId;
  canUndo: boolean;
  canHint: boolean;
  busy: boolean;
  onSelectShape: (shape: PuzzleShape) => void;
  onSelectSize: (size: CubeSize) => void;
  onSelectTheme: (themeId: ThemeId) => void;
  onSelectSkin: (skinId: SkinId) => void;
  onScramble: () => void;
  onUndo: () => void;
  onHint: () => void;
  onReset: () => void;
  onNotationMove: (notation: string) => void;
}

const SIZES: CubeSize[] = [2, 3, 4, 5];
const CUBE_NOTATIONS = ['R', "R'", 'L', "L'", 'U', "U'", 'D', "D'", 'F', "F'", 'B', "B'"];
const CUBOID_NOTATIONS = ['U', "U'", 'D', "D'", 'R2', 'L2', 'F2', 'B2'];
const PYR_NOTATIONS = ['U', "U'", 'F', "F'", 'R', "R'", 'L', "L'", 'u', 'f', 'r', 'l'];
const SKEWB_NOTATIONS = ['UFR', "UFR'", 'UFL', "UFL'", 'UBR', "UBR'", 'UBL', "UBL'"];
const MEGAMINX_NOTATIONS = ['U', "U'", 'F', "F'", 'R', "R'", 'L', "L'", 'BR', "BR'", 'BL', "BL'"];

const SHAPE_META: Record<PuzzleShape, { hint: string; icon: React.FC<{ className?: string }> }> = {
  cube: { hint: '2×2 – 5×5', icon: Box },
  cuboid: { hint: '2 слоя · 180°', icon: RectangleHorizontal },
  sphere: { hint: 'Сфера · 90°', icon: Circle },
  pyraminx: { hint: 'Тетраэдр · 120°', icon: Triangle },
  skewb: { hint: 'Углы · 120°', icon: Diamond },
  megaminx: { hint: '12 граней · 72°', icon: Hexagon },
};

const POPOVER_TABS: Array<{ id: PopoverTab; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'shape', label: 'Фигура', icon: Shapes },
  { id: 'skin', label: 'Скин', icon: Layers },
  { id: 'theme', label: 'Фон', icon: Palette },
  { id: 'faces', label: 'Грани', icon: Grid3X3 },
];

export const ControlDock: React.FC<ControlDockProps> = ({
  shape,
  size,
  label,
  themeId,
  skinId,
  canUndo,
  canHint,
  busy,
  onSelectShape,
  onSelectSize,
  onSelectTheme,
  onSelectSkin,
  onScramble,
  onUndo,
  onHint,
  onReset,
  onNotationMove,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [openTab, setOpenTab] = useState<PopoverTab | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const activeTheme = getThemeById(themeId);
  const activeSkin = getSkinById(skinId);
  const isLight = activeTheme.uiMode === 'light';

  // Close popover when clicking outside onto the 3D scene
  useEffect(() => {
    if (!openTab) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpenTab(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [openTab]);

  const toggleTab = (tab: PopoverTab) => {
    setOpenTab((prev) => (prev === tab ? null : tab));
  };

  const notations =
    shape === 'pyraminx'
      ? PYR_NOTATIONS
      : shape === 'skewb'
        ? SKEWB_NOTATIONS
        : shape === 'megaminx'
          ? MEGAMINX_NOTATIONS
          : shape === 'cuboid'
            ? CUBOID_NOTATIONS
            : CUBE_NOTATIONS;

  const ActiveShapeIcon = SHAPE_META[shape].icon;

  const surfaceBg = isLight ? 'rgba(255, 255, 255, 0.96)' : 'rgba(20, 26, 36, 0.96)';
  const subtleBg = isLight ? 'bg-[#f1f5f9]' : 'bg-[#121822]';
  const borderCol = isLight ? 'border-[#cbd5e1]' : 'border-[#334054]';
  const dividerCol = isLight ? 'bg-[#cbd5e1]' : 'bg-[#2f3b4e]';
  const textPrimary = isLight ? 'text-[#0f172a]' : 'text-[#f1f5f9]';
  const textMuted = isLight ? 'text-[#475569]' : 'text-[#94a3b8]';
  const btnIdle = isLight
    ? 'bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#1e293b] border border-transparent'
    : 'bg-[#232d3d] hover:bg-[#2d3a4f] text-[#e2e8f0] border border-transparent';
  const btnActive = isLight
    ? 'bg-[#eff6ff] text-[#1d4ed8] border border-[#3b82f6]'
    : 'bg-[#1e3152] text-[#93c5fd] border border-[#3b82f6]';
  const cardIdle = isLight
    ? 'bg-[#f8fafc] hover:bg-[#eef2f6] border-[#d8e0eb] text-[#1e293b]'
    : 'bg-[#19212e] hover:bg-[#222c3d] border-[#2e3a4d] text-[#e2e8f0]';
  const cardActive = isLight
    ? 'bg-[#eff6ff] border-[#2563eb] text-[#1e3a8a]'
    : 'bg-[#172844] border-[#3b82f6] text-[#f8fafc]';

  if (collapsed) {
    return (
      <div
        ref={rootRef}
        className="fixed bottom-0 inset-x-0 z-20 flex justify-center pointer-events-none hud-safe-bottom hud-safe-x"
      >
        <button
          type="button"
          aria-label="Показать панель управления"
          onClick={(e) => {
            e.currentTarget.blur();
            setCollapsed(false);
          }}
          className={`pointer-events-auto h-12 px-5 rounded-2xl border ${borderCol} ${textPrimary} shadow-[0_10px_28px_-8px_rgba(0,0,0,0.42)] flex items-center gap-2.5 text-sm font-semibold cursor-pointer active:scale-95 transition-all`}
          style={{ backgroundColor: surfaceBg }}
        >
          <ActiveShapeIcon className="w-4 h-4 text-[#3b82f6]" />
          <span>{label}</span>
          <span className="w-px h-4 opacity-40 bg-current" aria-hidden="true" />
          <ChevronUp className="w-4 h-4" />
          <span>Панель</span>
        </button>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      className="fixed bottom-0 inset-x-0 mx-auto z-20 flex flex-col items-center gap-2.5 pointer-events-none hud-safe-bottom hud-safe-x"
      style={{ maxWidth: 'min(960px, 100vw)' }}
    >
      {/* Detached Floating Settings Popover */}
      {openTab && (
        <div
          role="dialog"
          aria-label="Настройки режима и вида"
          className={`pointer-events-auto w-full max-w-[540px] rounded-2xl border ${borderCol} shadow-[0_20px_50px_-14px_rgba(0,0,0,0.5)] overflow-hidden`}
          style={{ backgroundColor: surfaceBg }}
        >
          {/* Tab header */}
          <div className={`flex items-center justify-between gap-2 px-2.5 pt-2.5 pb-2 border-b ${borderCol}`}>
            <div className={`inline-flex items-center gap-1 p-1 rounded-xl min-w-0 overflow-x-auto ${subtleBg}`}>
              {POPOVER_TABS.map((t) => {
                const Icon = t.icon;
                const active = openTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={active}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setOpenTab(t.id);
                    }}
                    className={`flex items-center gap-1.5 h-10 px-2.5 sm:px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? isLight
                          ? 'bg-white text-[#0f172a] shadow-xs'
                          : 'bg-[#2a364a] text-white shadow-xs'
                        : isLight
                          ? 'text-[#475569] hover:text-[#0f172a]'
                          : 'text-[#94a3b8] hover:text-[#f1f5f9]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-label="Закрыть меню"
              onClick={(e) => {
                e.currentTarget.blur();
                setOpenTab(null);
              }}
              className={`w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
                isLight ? 'bg-[#f1f5f9] text-[#475569] hover:text-[#0f172a]' : 'bg-[#232d3d] text-[#cbd5e1] hover:text-white'
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Popover body */}
          <div className="p-3 sm:p-3.5 max-h-[42vh] overflow-y-auto">
            {openTab === 'shape' && (
              <div className="flex flex-col gap-3" role="group" aria-label="Фигура головоломки">
                <div className="grid grid-cols-3 gap-2">
                  {PUZZLE_SHAPES.map((item) => {
                    const active = item.id === shape;
                    const Icon = SHAPE_META[item.id].icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={busy}
                        aria-pressed={active}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSelectShape(item.id);
                        }}
                        className={`relative flex flex-col items-start gap-1.5 p-3 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-45 ${
                          active ? cardActive : cardIdle
                        }`}
                      >
                        <div className="w-full flex items-center justify-between">
                          <Icon className={`w-5 h-5 ${active ? 'text-[#3b82f6]' : textMuted}`} />
                          {active && <Check className="w-4 h-4 text-[#3b82f6]" />}
                        </div>
                        <div className="w-full min-w-0">
                          <div className="text-[11px] sm:text-sm font-bold leading-tight truncate">{item.shortLabel}</div>
                          <div className={`text-[10px] sm:text-[11px] leading-tight mt-0.5 truncate ${textMuted}`}>
                            {SHAPE_META[item.id].hint}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {shape === 'cube' && (
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span className={`text-xs font-semibold uppercase tracking-wider ${textMuted}`}>
                      Размер куба
                    </span>
                    <div
                      className={`inline-flex items-center gap-1 p-1 rounded-xl ${subtleBg}`}
                      role="group"
                      aria-label="Размер кубика"
                    >
                      {SIZES.map((s) => {
                        const active = size === s;
                        return (
                          <button
                            key={s}
                            type="button"
                            disabled={busy}
                            aria-pressed={active}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              onSelectSize(s);
                            }}
                            className={`h-10 px-4 rounded-lg text-sm font-bold transition-colors cursor-pointer disabled:opacity-45 ${
                              active
                                ? isLight
                                  ? 'bg-white text-[#0f172a] shadow-xs'
                                  : 'bg-[#2a364a] text-white shadow-xs'
                                : isLight
                                  ? 'text-[#475569] hover:text-[#0f172a]'
                                  : 'text-[#94a3b8] hover:text-[#f1f5f9]'
                            }`}
                          >
                            {s}×{s}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {openTab === 'skin' && (
              <div
                className="flex flex-wrap justify-center gap-2"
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
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSelectSkin(sk.id);
                      }}
                      className={`w-[calc(50%-4px)] sm:w-[calc(25%-6px)] flex flex-col gap-2 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        active ? cardActive : cardIdle
                      }`}
                    >
                      <div className="flex h-3.5 w-full rounded-md overflow-hidden" aria-hidden="true">
                        {sk.swatchColors.map((col, i) => (
                          <span key={i} className="flex-1 h-full" style={{ backgroundColor: col }} />
                        ))}
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold truncate">{sk.label}</span>
                        {active && <Check className="w-3.5 h-3.5 text-[#3b82f6] shrink-0" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {openTab === 'theme' && (
              <div
                className="grid grid-cols-3 sm:grid-cols-6 gap-2"
                role="group"
                aria-label="Фон сцены"
              >
                {SCENE_THEMES.map((t) => {
                  const active = t.id === themeId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={active}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSelectTheme(t.id);
                      }}
                      className={`flex flex-col gap-1.5 p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                        active ? cardActive : cardIdle
                      }`}
                    >
                      <div
                        className="h-10 w-full rounded-lg relative"
                        style={{
                          background: `linear-gradient(180deg, ${t.topHex} 0%, ${t.midHex} 55%, ${t.bottomHex} 100%)`,
                          border: '1px solid rgba(128,128,128,0.22)',
                        }}
                      >
                        {active && (
                          <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#2563eb] text-white flex items-center justify-center">
                            <Check className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-semibold text-center truncate">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {openTab === 'faces' && (
              <div className="flex flex-col gap-2.5">
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {notations.map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={busy}
                      aria-label={`Повернуть грань ${n}`}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onNotationMove(n);
                      }}
                      className={`h-12 rounded-xl border text-sm font-bold font-mono transition-colors cursor-pointer active:scale-95 disabled:opacity-40 ${cardIdle}`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <div className={`hidden sm:block text-[11px] text-center ${textMuted}`}>
                  {shape === 'skewb'
                    ? 'Клавиатура: R, L, U, B (с Shift — обратный ход)'
                    : shape === 'pyraminx'
                      ? 'Клавиатура: U, F, R, L (с Shift — обратный ход)'
                      : shape === 'megaminx'
                        ? 'Клавиатура: U, F, R, L, D (с Shift — обратный ход)'
                        : 'Клавиатура: R, L, U, D, F, B (с Shift — обратный ход)'}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Primary Command Dock: comfortable 2-row on mobile, sleek single-row on desktop */}
      <div
        className={`pointer-events-auto w-full sm:w-fit max-w-full border ${borderCol} rounded-2xl shadow-[0_14px_38px_-12px_rgba(0,0,0,0.46)] p-2 flex flex-col sm:flex-row sm:items-center gap-2`}
        style={{ backgroundColor: surfaceBg }}
      >
        {/* Row 1 (Mobile) / Left group (Desktop): Core gameplay actions */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            disabled={busy}
            onClick={(e) => {
              e.currentTarget.blur();
              onScramble();
            }}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 h-12 sm:h-11 px-4 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] active:scale-[0.98] disabled:opacity-50 text-white text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Shuffle className="w-4 h-4 shrink-0" />
            <span>Перемешать</span>
          </button>

          <button
            type="button"
            disabled={!canUndo || busy}
            onClick={(e) => {
              e.currentTarget.blur();
              onUndo();
            }}
            className={`flex items-center justify-center w-12 sm:w-11 h-12 sm:h-11 rounded-xl ${btnIdle} disabled:opacity-35 active:scale-95 transition-all cursor-pointer shrink-0`}
            aria-label="Отмена"
            title="Отменить ход (Z)"
          >
            <Undo2 className="w-5 h-5" />
          </button>

          <button
            type="button"
            disabled={!canHint || busy}
            onClick={(e) => {
              e.currentTarget.blur();
              onHint();
            }}
            className={`flex items-center justify-center w-12 sm:w-11 h-12 sm:h-11 rounded-xl ${btnIdle} disabled:opacity-35 active:scale-95 transition-all cursor-pointer shrink-0`}
            aria-label="Подсказка"
            title="Подсказка (H)"
          >
            <Lightbulb className="w-5 h-5" />
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={(e) => {
              e.currentTarget.blur();
              onReset();
            }}
            className={`flex items-center justify-center w-12 sm:w-11 h-12 sm:h-11 rounded-xl ${btnIdle} disabled:opacity-35 active:scale-95 transition-all cursor-pointer shrink-0`}
            aria-label="Сброс"
            title="Сбросить"
          >
            <RotateCw className="w-5 h-5" />
          </button>
        </div>

        <div className={`hidden sm:block w-px h-6 ${dividerCol} shrink-0`} aria-hidden="true" />

        {/* Mobile Row 2: Direct spacious mode/style buttons + collapse */}
        <div className="flex sm:hidden items-center gap-1.5 w-full">
          <div className="grid grid-cols-[1fr_1.08fr_0.92fr_1.08fr] gap-1.5 flex-1 min-w-0">
            <button
              type="button"
              aria-label="Фигура"
              aria-expanded={openTab === 'shape'}
              onClick={(e) => {
                e.currentTarget.blur();
                toggleTab('shape');
              }}
              className={`flex items-center justify-center gap-1 h-11 px-1.5 rounded-xl text-[11px] min-[400px]:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-w-0 ${
                openTab === 'shape' ? btnActive : btnIdle
              }`}
            >
              <ActiveShapeIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>

            <button
              type="button"
              aria-label="Скин"
              aria-expanded={openTab === 'skin'}
              onClick={(e) => {
                e.currentTarget.blur();
                toggleTab('skin');
              }}
              className={`flex items-center justify-center gap-1 h-11 px-1.5 rounded-xl text-[11px] min-[400px]:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-w-0 ${
                openTab === 'skin' ? btnActive : btnIdle
              }`}
            >
              <span className="inline-flex items-center -space-x-1 shrink-0" aria-hidden="true">
                {activeSkin.swatchColors.slice(0, 2).map((col, idx) => (
                  <span
                    key={idx}
                    className="w-2.5 h-2.5 rounded-full ring-1 ring-black/25"
                    style={{ backgroundColor: col }}
                  />
                ))}
              </span>
              <span>Скин</span>
            </button>

            <button
              type="button"
              aria-label="Фон"
              aria-expanded={openTab === 'theme'}
              onClick={(e) => {
                e.currentTarget.blur();
                toggleTab('theme');
              }}
              className={`flex items-center justify-center gap-1 h-11 px-1.5 rounded-xl text-[11px] min-[400px]:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-w-0 ${
                openTab === 'theme' ? btnActive : btnIdle
              }`}
            >
              <span
                className="w-3 h-3 rounded-full ring-1 ring-white/30 shrink-0"
                aria-hidden="true"
                style={{
                  background: `linear-gradient(135deg, ${activeTheme.topHex} 0%, ${activeTheme.midHex} 60%, ${activeTheme.bottomHex} 100%)`,
                }}
              />
              <span>Фон</span>
            </button>

            <button
              type="button"
              aria-label="Грани"
              aria-expanded={openTab === 'faces'}
              onClick={(e) => {
                e.currentTarget.blur();
                toggleTab('faces');
              }}
              className={`flex items-center justify-center gap-1 h-11 px-1.5 rounded-xl text-[11px] min-[400px]:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-w-0 ${
                openTab === 'faces' ? btnActive : btnIdle
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5 shrink-0" />
              <span>Грани</span>
            </button>
          </div>

          <button
            type="button"
            aria-label="Скрыть панель управления"
            onClick={(e) => {
              e.currentTarget.blur();
              setOpenTab(null);
              setCollapsed(true);
            }}
            className={`flex items-center justify-center w-11 h-11 rounded-xl shrink-0 cursor-pointer transition-colors ${btnIdle}`}
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        </div>

        {/* Desktop Live Mode & Style Switcher Group */}
        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-label="Фигура"
            aria-expanded={openTab === 'shape'}
            onClick={(e) => {
              e.currentTarget.blur();
              toggleTab('shape');
            }}
            className={`flex items-center gap-1.5 h-11 px-3.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              openTab === 'shape' ? btnActive : btnIdle
            }`}
            title="Сменить фигуру или размер"
          >
            <ActiveShapeIcon className="w-4 h-4 shrink-0" />
            <span>{label}</span>
          </button>

          <button
            type="button"
            aria-label="Скин"
            aria-expanded={openTab === 'skin'}
            onClick={(e) => {
              e.currentTarget.blur();
              toggleTab('skin');
            }}
            className={`flex items-center gap-1.5 h-11 px-3.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              openTab === 'skin' ? btnActive : btnIdle
            }`}
            title="Сменить материал"
          >
            <span className="inline-flex items-center -space-x-1 shrink-0" aria-hidden="true">
              {activeSkin.swatchColors.map((col, idx) => (
                <span
                  key={idx}
                  className="w-2.5 h-2.5 rounded-full ring-1 ring-black/25"
                  style={{ backgroundColor: col }}
                />
              ))}
            </span>
            <span className="hidden md:inline">{activeSkin.label}</span>
          </button>

          <button
            type="button"
            aria-label="Фон"
            aria-expanded={openTab === 'theme'}
            onClick={(e) => {
              e.currentTarget.blur();
              toggleTab('theme');
            }}
            className={`flex items-center justify-center w-11 h-11 rounded-xl transition-colors cursor-pointer shrink-0 ${
              openTab === 'theme' ? btnActive : btnIdle
            }`}
            title={`Фон: ${activeTheme.label}`}
          >
            <span
              className="w-4 h-4 rounded-full ring-1 ring-white/30"
              style={{
                background: `linear-gradient(135deg, ${activeTheme.topHex} 0%, ${activeTheme.midHex} 60%, ${activeTheme.bottomHex} 100%)`,
              }}
            />
          </button>

          <button
            type="button"
            aria-label="Грани"
            aria-expanded={openTab === 'faces'}
            onClick={(e) => {
              e.currentTarget.blur();
              toggleTab('faces');
            }}
            className={`flex items-center justify-center w-11 h-11 rounded-xl transition-colors cursor-pointer shrink-0 ${
              openTab === 'faces' ? btnActive : btnIdle
            }`}
            title="Кнопки вращения граней"
          >
            <Grid3X3 className="w-5 h-5" />
          </button>

          <button
            type="button"
            aria-label="Скрыть панель управления"
            title="Свернуть панель"
            onClick={(e) => {
              e.currentTarget.blur();
              setOpenTab(null);
              setCollapsed(true);
            }}
            className={`flex items-center justify-center w-10 h-11 rounded-xl transition-colors cursor-pointer shrink-0 ${
              isLight ? 'text-[#475569] hover:text-[#0f172a]' : 'text-[#94a3b8] hover:text-[#f1f5f9]'
            }`}
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
