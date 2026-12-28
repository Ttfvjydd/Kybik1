export type ThemeId = 'night_sky' | 'santos' | 'herkules' | 'snow' | 'sunset' | 'goegap';

export interface SceneTheme {
  id: ThemeId;
  label: string;
  swatch: string;
  uiMode: 'dark' | 'light';
  /** Equirectangular 360° panorama asset URL (HDR or tonemapped JPG) */
  panoramaUrl: string;
  /** True when panoramaUrl points to a linear RGBE .hdr file */
  isHdr: boolean;
  /** Exposure multiplier applied to the panorama sky dome (does not affect studio lighting) */
  panoramaExposure: number;
  /** Subtle UV bokeh blur radius (0 keeps stars crisp) */
  panoramaBlur: number;
  /** Mild brightness dim factor to keep puzzle foreground crisp */
  panoramaDim: number;
  /** Normalized horizontal rotation offset [0..1) framing the panorama behind the default camera */
  panoramaYaw: number;
  /** Fallback cyclorama colors shown while loading or if an HDR file is unavailable */
  bgHex: string;
  topHex: string;
  midHex: string;
  bottomHex: string;
  accentHex: string;
  floorHex: string;
  plinthHex: string;
  trimHex: string;
  shadowOpacity: number;
  /** Theme-matched balanced studio lighting palette */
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
    id: 'night_sky',
    label: 'Космос',
    swatch: '#1a2033',
    uiMode: 'dark',
    panoramaUrl: '/assets/aistudio/NightSkyHDRI013_1K_TONEMAPPED_9943f2ab.jpg',
    isHdr: false,
    panoramaExposure: 1.35,
    panoramaBlur: 0.0011,
    panoramaDim: 1.0,
    panoramaYaw: 0.366,
    bgHex: '#0f141e',
    topHex: '#090d16',
    midHex: '#182132',
    bottomHex: '#0b0f18',
    accentHex: '#465e8a',
    floorHex: '#0f141e',
    plinthHex: '#1b2333',
    trimHex: '#6c80a3',
    shadowOpacity: 0.84,
    hemiSkyHex: '#d2e2ff',
    hemiGroundHex: '#20293d',
    hemiIntensity: 0.64,
    keyHex: '#f5f7ff',
    keyIntensity: 1.38,
    fillHex: '#94b8f5',
    fillIntensity: 0.48,
    rimHex: '#c6dbff',
    rimIntensity: 0.6,
  },
  {
    id: 'santos',
    label: 'Пляж',
    swatch: '#5d98be',
    uiMode: 'light',
    panoramaUrl: '/assets/aistudio/santos_beach_pavillion_1k.hdr',
    isHdr: true,
    panoramaExposure: 0.82,
    panoramaBlur: 0.0022,
    panoramaDim: 0.92,
    panoramaYaw: 0.0,
    bgHex: '#8ebcd9',
    topHex: '#4f8ec4',
    midHex: '#b8d7eb',
    bottomHex: '#d2c8b8',
    accentHex: '#f5f1e6',
    floorHex: '#cfc6b6',
    plinthHex: '#bcb2a0',
    trimHex: '#6f7e8e',
    shadowOpacity: 0.54,
    hemiSkyHex: '#eef6ff',
    hemiGroundHex: '#998f7e',
    hemiIntensity: 0.74,
    keyHex: '#fff5e6',
    keyIntensity: 1.36,
    fillHex: '#b5d8f5',
    fillIntensity: 0.52,
    rimHex: '#f5fbff',
    rimIntensity: 0.48,
  },
  {
    id: 'herkules',
    label: 'Скалы',
    swatch: '#7c8c9e',
    uiMode: 'light',
    panoramaUrl: '/assets/aistudio/herkulessaulen_1k.hdr',
    isHdr: true,
    panoramaExposure: 0.84,
    panoramaBlur: 0.0024,
    panoramaDim: 0.9,
    panoramaYaw: 0.0,
    bgHex: '#9aa8b8',
    topHex: '#6d85a3',
    midHex: '#bac5d1',
    bottomHex: '#7d8078',
    accentHex: '#ebeef2',
    floorHex: '#8f938d',
    plinthHex: '#7d827e',
    trimHex: '#d0d7df',
    shadowOpacity: 0.58,
    hemiSkyHex: '#eef3fa',
    hemiGroundHex: '#6d7068',
    hemiIntensity: 0.72,
    keyHex: '#fff8ec',
    keyIntensity: 1.34,
    fillHex: '#c4d5e8',
    fillIntensity: 0.5,
    rimHex: '#f0f5fc',
    rimIntensity: 0.46,
  },
  {
    id: 'snow',
    label: 'Снег',
    swatch: '#b7cde0',
    uiMode: 'light',
    panoramaUrl: '/assets/aistudio/snow_field_puresky_1k.hdr',
    isHdr: true,
    panoramaExposure: 0.7,
    panoramaBlur: 0.0022,
    panoramaDim: 0.88,
    panoramaYaw: 0.0,
    bgHex: '#bfd2e3',
    topHex: '#6f9fd1',
    midHex: '#d4e4f2',
    bottomHex: '#dce6ef',
    accentHex: '#ffffff',
    floorHex: '#d5e0ea',
    plinthHex: '#c0cedb',
    trimHex: '#6e849c',
    shadowOpacity: 0.5,
    hemiSkyHex: '#f2f8ff',
    hemiGroundHex: '#a3b3c4',
    hemiIntensity: 0.76,
    keyHex: '#fffcf7',
    keyIntensity: 1.32,
    fillHex: '#bfd8f2',
    fillIntensity: 0.54,
    rimHex: '#f7fbff',
    rimIntensity: 0.46,
  },
  {
    id: 'sunset',
    label: 'Закат',
    swatch: '#8b4d3f',
    uiMode: 'dark',
    panoramaUrl: '/assets/aistudio/grasslands_sunset_1k.hdr',
    isHdr: true,
    panoramaExposure: 0.86,
    panoramaBlur: 0.0024,
    panoramaDim: 0.92,
    panoramaYaw: 0.0,
    bgHex: '#332026',
    topHex: '#23203a',
    midHex: '#7d463f',
    bottomHex: '#1f1618',
    accentHex: '#e8935c',
    floorHex: '#2a1c1e',
    plinthHex: '#3a2729',
    trimHex: '#bd8a78',
    shadowOpacity: 0.82,
    hemiSkyHex: '#ffdcc4',
    hemiGroundHex: '#382524',
    hemiIntensity: 0.66,
    keyHex: '#ffe3c4',
    keyIntensity: 1.44,
    fillHex: '#bfa9d6',
    fillIntensity: 0.48,
    rimHex: '#ffb58a',
    rimIntensity: 0.58,
  },
  {
    id: 'goegap',
    label: 'Пустыня',
    swatch: '#c49d74',
    uiMode: 'light',
    panoramaUrl: '/assets/aistudio/goegap_1k.hdr',
    isHdr: true,
    panoramaExposure: 0.76,
    panoramaBlur: 0.0024,
    panoramaDim: 0.9,
    panoramaYaw: 0.0,
    bgHex: '#ccb193',
    topHex: '#7ca2c9',
    midHex: '#dfd0bc',
    bottomHex: '#b38d66',
    accentHex: '#faeed9',
    floorHex: '#bfa080',
    plinthHex: '#ab8d6e',
    trimHex: '#f0dfca',
    shadowOpacity: 0.56,
    hemiSkyHex: '#fff5e6',
    hemiGroundHex: '#8f7254',
    hemiIntensity: 0.72,
    keyHex: '#fff0d6',
    keyIntensity: 1.38,
    fillHex: '#dbe4f0',
    fillIntensity: 0.48,
    rimHex: '#fff6e8',
    rimIntensity: 0.46,
  },
];

export const DEFAULT_THEME_ID: ThemeId = 'night_sky';

export function getThemeById(id: string | null | undefined): SceneTheme {
  return SCENE_THEMES.find((t) => t.id === id) ?? SCENE_THEMES[0];
}
