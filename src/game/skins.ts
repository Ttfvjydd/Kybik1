import { StickerColor } from './types';

export type SkinId =
  | 'classic'
  | 'glass'
  | 'neon'
  | 'pastel'
  | 'carbon'
  | 'stickerless'
  | 'wood'
  | 'metallic';

export type SkinTextureKind = 'grain' | 'carbon' | 'wood' | 'brushed';

export interface CubeSkin {
  id: SkinId;
  label: string;
  swatchColors: [string, string, string];
  bodyHex: string;
  bodyRoughness: number;
  bodyMetalness: number;
  bodyBumpScale: number;
  bodyTexture: SkinTextureKind;
  bodyTransparent?: boolean;
  bodyOpacity?: number;
  bodyEmissive?: string;
  bodyEmissiveIntensity?: number;
  stickerRoughness: number;
  stickerWhiteRoughness: number;
  stickerMetalness: number;
  stickerClearcoat: number;
  stickerClearcoatRoughness: number;
  stickerEnvIntensity: number;
  stickerBumpScale: number;
  stickerTexture: SkinTextureKind | null;
  stickerTransparent?: boolean;
  stickerOpacity?: number;
  stickerEmissive?: Record<StickerColor, string>;
  stickerEmissiveIntensity?: number;
  stickerScale: number;
  colors: Record<StickerColor, string>;
}

export const CUBE_SKINS: CubeSkin[] = [
  {
    id: 'classic',
    label: 'Классик',
    swatchColors: ['#c81e26', '#0d9442', '#1658d4'],
    bodyHex: '#13161c',
    bodyRoughness: 0.64,
    bodyMetalness: 0.08,
    bodyBumpScale: 0.009,
    bodyTexture: 'grain',
    stickerRoughness: 0.62,
    stickerWhiteRoughness: 0.68,
    stickerMetalness: 0.0,
    stickerClearcoat: 0.06,
    stickerClearcoatRoughness: 0.65,
    stickerEnvIntensity: 0.28,
    stickerBumpScale: 0.0,
    stickerTexture: null,
    stickerScale: 1.0,
    colors: {
      white: '#eceff4',
      yellow: '#f0b808',
      red: '#c81e26',
      orange: '#ea5c06',
      green: '#0d9442',
      blue: '#1658d4',
    },
  },
  {
    id: 'glass',
    label: 'Стекло',
    swatchColors: ['#60a5fa', '#10b981', '#f43f5e'],
    bodyHex: '#bce8f8',
    bodyRoughness: 0.02,
    bodyMetalness: 0.0,
    bodyBumpScale: 0.0,
    bodyTexture: 'grain',
    bodyTransparent: true,
    bodyOpacity: 0.04,
    stickerRoughness: 0.03,
    stickerWhiteRoughness: 0.03,
    stickerMetalness: 0.0,
    stickerClearcoat: 1.0,
    stickerClearcoatRoughness: 0.015,
    stickerEnvIntensity: 1.85,
    stickerBumpScale: 0.0,
    stickerTexture: null,
    stickerTransparent: true,
    stickerOpacity: 0.78,
    stickerScale: 0.94,
    colors: {
      white: '#e8f1fa',
      yellow: '#f0b618',
      red: '#d61c36',
      orange: '#ec580c',
      green: '#0aa352',
      blue: '#1660e0',
    },
  },
  {
    id: 'neon',
    label: 'Неон',
    swatchColors: ['#ff1168', '#00e676', '#1e88ff'],
    bodyHex: '#070912',
    bodyRoughness: 0.3,
    bodyMetalness: 0.56,
    bodyBumpScale: 0.008,
    bodyTexture: 'grain',
    bodyEmissive: '#091430',
    bodyEmissiveIntensity: 0.45,
    stickerRoughness: 0.24,
    stickerWhiteRoughness: 0.26,
    stickerMetalness: 0.06,
    stickerClearcoat: 0.78,
    stickerClearcoatRoughness: 0.14,
    stickerEnvIntensity: 0.48,
    stickerBumpScale: 0.0,
    stickerTexture: null,
    stickerEmissive: {
      white: '#00d9ff',
      yellow: '#ffea00',
      red: '#ff0055',
      orange: '#ff5500',
      green: '#00e676',
      blue: '#0066ff',
    },
    stickerEmissiveIntensity: 0.68,
    stickerScale: 0.99,
    colors: {
      white: '#b8f4ff',
      yellow: '#c9a800',
      red: '#9e0036',
      orange: '#b33800',
      green: '#007a3d',
      blue: '#0042a8',
    },
  },
  {
    id: 'pastel',
    label: 'Пастель',
    swatchColors: ['#df7a78', '#7fb896', '#7ba6d6'],
    bodyHex: '#dfd8ce',
    bodyRoughness: 0.76,
    bodyMetalness: 0.02,
    bodyBumpScale: 0.006,
    bodyTexture: 'grain',
    stickerRoughness: 0.72,
    stickerWhiteRoughness: 0.78,
    stickerMetalness: 0.0,
    stickerClearcoat: 0.04,
    stickerClearcoatRoughness: 0.8,
    stickerEnvIntensity: 0.14,
    stickerBumpScale: 0.0,
    stickerTexture: null,
    stickerScale: 1.0,
    colors: {
      white: '#f6f1e9',
      yellow: '#f2d372',
      red: '#df7a78',
      orange: '#ec9c6f',
      green: '#78b892',
      blue: '#72a1d6',
    },
  },
  {
    id: 'carbon',
    label: 'Карбон',
    swatchColors: ['#2a303b', '#9e2127', '#1a4f9e'],
    bodyHex: '#101318',
    bodyRoughness: 0.52,
    bodyMetalness: 0.25,
    bodyBumpScale: 0.022,
    bodyTexture: 'carbon',
    stickerRoughness: 0.52,
    stickerWhiteRoughness: 0.56,
    stickerMetalness: 0.18,
    stickerClearcoat: 0.18,
    stickerClearcoatRoughness: 0.48,
    stickerEnvIntensity: 0.5,
    stickerBumpScale: 0.026,
    stickerTexture: 'carbon',
    stickerScale: 1.0,
    colors: {
      white: '#bcc2cc',
      yellow: '#c99c18',
      red: '#a62328',
      orange: '#c45214',
      green: '#157a3f',
      blue: '#1c50a8',
    },
  },
  {
    id: 'stickerless',
    label: 'Без рамок',
    swatchColors: ['#e11d48', '#16a34a', '#2563eb'],
    bodyHex: '#d5dbe4',
    bodyRoughness: 0.68,
    bodyMetalness: 0.04,
    bodyBumpScale: 0.005,
    bodyTexture: 'grain',
    stickerRoughness: 0.58,
    stickerWhiteRoughness: 0.64,
    stickerMetalness: 0.0,
    stickerClearcoat: 0.08,
    stickerClearcoatRoughness: 0.68,
    stickerEnvIntensity: 0.18,
    stickerBumpScale: 0.0,
    stickerTexture: null,
    stickerScale: 1.09,
    colors: {
      white: '#f2f4f7',
      yellow: '#f5be14',
      red: '#dc2626',
      orange: '#f0640c',
      green: '#129e4a',
      blue: '#1d63e0',
    },
  },
  {
    id: 'wood',
    label: 'Дерево',
    swatchColors: ['#cc1f1e', '#19783f', '#e6ad16'],
    bodyHex: '#3b2314',
    bodyRoughness: 1.0,
    bodyMetalness: 0.0,
    bodyBumpScale: 0.0,
    bodyTexture: 'wood',
    stickerRoughness: 1.0,
    stickerWhiteRoughness: 1.0,
    stickerMetalness: 0.0,
    stickerClearcoat: 0.12,
    stickerClearcoatRoughness: 0.46,
    stickerEnvIntensity: 0.28,
    stickerBumpScale: 0.0,
    stickerTexture: 'wood',
    stickerScale: 1.015,
    colors: {
      white: '#f4ece0',
      yellow: '#ebb218',
      red: '#cf201e',
      orange: '#df6012',
      green: '#177d42',
      blue: '#1e54ae',
    },
  },
  {
    id: 'metallic',
    label: 'Металл',
    swatchColors: ['#8594a8', '#b83c42', '#3574c4'],
    bodyHex: '#4b5566',
    bodyRoughness: 0.42,
    bodyMetalness: 0.88,
    bodyBumpScale: 0.015,
    bodyTexture: 'brushed',
    stickerRoughness: 0.4,
    stickerWhiteRoughness: 0.36,
    stickerMetalness: 0.68,
    stickerClearcoat: 0.24,
    stickerClearcoatRoughness: 0.2,
    stickerEnvIntensity: 0.92,
    stickerBumpScale: 0.014,
    stickerTexture: 'brushed',
    stickerScale: 1.0,
    colors: {
      white: '#dce2eb',
      yellow: '#dbb03d',
      red: '#c23840',
      orange: '#d46c30',
      green: '#2b9963',
      blue: '#2d72c4',
    },
  },
];

export const DEFAULT_SKIN_ID: SkinId = 'classic';

export function getSkinById(id: string | null | undefined): CubeSkin {
  return CUBE_SKINS.find((s) => s.id === id) ?? CUBE_SKINS[0];
}
