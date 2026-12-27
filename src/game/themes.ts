export type ThemeId = 'slate' | 'midnight' | 'forest' | 'dusk' | 'sand' | 'sky';

export interface SceneTheme {
  id: ThemeId;
  label: string;
  swatch: string;
  uiMode: 'dark' | 'light';
  /** Sky shader visual motif selector (0=studio, 1=stars, 2=canopy, 3=dusk, 4=gallery, 5=clouds) */
  skyStyle: number;
  bgHex: string;
  topHex: string;
  midHex: string;
  bottomHex: string;
  /** Subtle horizon/spotlight accent tint rendered inside the cyclorama dome */
  accentHex: string;
  floorHex: string;
  plinthHex: string;
  trimHex: string;
  shadowOpacity: number;
  /** Theme-matched studio lighting palette */
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  keyHex: string;
  keyIntensity: number;
  fillHex: string;
  fillIntensity: number;
  rimHex: string;
  rimIntensity: number;
}

export const SCENE_THEMES: SceneTheme[] = [
  {
    id: 'slate',
    label: 'Графит',
    swatch: '#273041',
    uiMode: 'dark',
    skyStyle: 0,
    bgHex: '#1f2735',
    topHex: '#141a24',
    midHex: '#252f41',
    bottomHex: '#10151e',
    accentHex: '#4b658f',
    floorHex: '#1f2735',
    plinthHex: '#2b3546',
    trimHex: '#7d8ba0',
    shadowOpacity: 0.78,
    hemiSkyHex: '#e8f1ff',
    hemiGroundHex: '#2d3748',
    hemiIntensity: 0.68,
    keyHex: '#fff6ea',
    keyIntensity: 1.38,
    fillHex: '#b9d5ff',
    fillIntensity: 0.5,
    rimHex: '#e4f0ff',
    rimIntensity: 0.5,
  },
  {
    id: 'midnight',
    label: 'Ночь',
    swatch: '#161b2d',
    uiMode: 'dark',
    skyStyle: 1,
    bgHex: '#0f1424',
    topHex: '#070a14',
    midHex: '#131b32',
    bottomHex: '#060810',
    accentHex: '#35508f',
    floorHex: '#0f1424',
    plinthHex: '#1b2238',
    trimHex: '#63769c',
    shadowOpacity: 0.86,
    hemiSkyHex: '#c6dcff',
    hemiGroundHex: '#1d243b',
    hemiIntensity: 0.58,
    keyHex: '#f4f7ff',
    keyIntensity: 1.36,
    fillHex: '#8cb4ff',
    fillIntensity: 0.46,
    rimHex: '#bfd6ff',
    rimIntensity: 0.62,
  },
  {
    id: 'forest',
    label: 'Хвоя',
    swatch: '#1d322d',
    uiMode: 'dark',
    skyStyle: 2,
    bgHex: '#162823',
    topHex: '#0d1916',
    midHex: '#203830',
    bottomHex: '#0a1411',
    accentHex: '#4f7a62',
    floorHex: '#162823',
    plinthHex: '#223831',
    trimHex: '#7a9488',
    shadowOpacity: 0.82,
    hemiSkyHex: '#e3f5e8',
    hemiGroundHex: '#203028',
    hemiIntensity: 0.68,
    keyHex: '#fff4de',
    keyIntensity: 1.38,
    fillHex: '#a9d4bf',
    fillIntensity: 0.48,
    rimHex: '#d5f0de',
    rimIntensity: 0.52,
  },
  {
    id: 'dusk',
    label: 'Закат',
    swatch: '#3a2433',
    uiMode: 'dark',
    skyStyle: 3,
    bgHex: '#241926',
    topHex: '#161124',
    midHex: '#3e2534',
    bottomHex: '#150f16',
    accentHex: '#d97b59',
    floorHex: '#241926',
    plinthHex: '#362632',
    trimHex: '#a88278',
    shadowOpacity: 0.82,
    hemiSkyHex: '#ffdcc8',
    hemiGroundHex: '#2c1f2e',
    hemiIntensity: 0.66,
    keyHex: '#ffe5c8',
    keyIntensity: 1.44,
    fillHex: '#c4b0e6',
    fillIntensity: 0.48,
    rimHex: '#ffb991',
    rimIntensity: 0.58,
  },
  {
    id: 'sand',
    label: 'Песок',
    swatch: '#dfd7ca',
    uiMode: 'light',
    skyStyle: 4,
    bgHex: '#ded5c6',
    topHex: '#f1ebe0',
    midHex: '#ddd3c3',
    bottomHex: '#c4b8a5',
    accentHex: '#fff6e3',
    floorHex: '#ded5c6',
    plinthHex: '#c7bdac',
    trimHex: '#82786a',
    shadowOpacity: 0.55,
    hemiSkyHex: '#fff9ed',
    hemiGroundHex: '#8c7e6a',
    hemiIntensity: 0.72,
    keyHex: '#fff2db',
    keyIntensity: 1.32,
    fillHex: '#e6dcc8',
    fillIntensity: 0.46,
    rimHex: '#fffaf0',
    rimIntensity: 0.44,
  },
  {
    id: 'sky',
    label: 'Небо',
    swatch: '#c8d6e6',
    uiMode: 'light',
    skyStyle: 5,
    bgHex: '#c2d5e8',
    topHex: '#8eb2d9',
    midHex: '#d5e4f2',
    bottomHex: '#a8bdd4',
    accentHex: '#f7fbff',
    floorHex: '#c2d5e8',
    plinthHex: '#b0c2d6',
    trimHex: '#667a94',
    shadowOpacity: 0.54,
    hemiSkyHex: '#f0f7ff',
    hemiGroundHex: '#7d8fa6',
    hemiIntensity: 0.74,
    keyHex: '#fff9f0',
    keyIntensity: 1.34,
    fillHex: '#b8d7f5',
    fillIntensity: 0.52,
    rimHex: '#f5faff',
    rimIntensity: 0.46,
  },
];

export const DEFAULT_THEME_ID: ThemeId = 'slate';

export function getThemeById(id: string | null | undefined): SceneTheme {
  return SCENE_THEMES.find((t) => t.id === id) ?? SCENE_THEMES[0];
}
