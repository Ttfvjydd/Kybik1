import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const METAL_TEX_COLOR = '/assets/aistudio/Metal049A_1K-JPG_Color_cd7c77ce.jpg';
const METAL_TEX_NORMAL = '/assets/aistudio/Metal049A_1K-JPG_NormalGL_ba911be8.jpg';
const METAL_TEX_ROUGHNESS = '/assets/aistudio/Metal049A_1K-JPG_Roughness_2a515232.jpg';

const WOOD_TEX_COLOR = '/assets/aistudio/wood_table_001_diff_1k_460dd08d.jpg';
const WOOD_TEX_NORMAL = '/assets/aistudio/wood_table_001_nor_gl_1k_9bf7ddf5.jpg';
const WOOD_TEX_ROUGHNESS = '/assets/aistudio/wood_table_001_rough_1k_a2ca9ae8.jpg';

interface LoadedPbrSet {
  map: THREE.Texture | null;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  dispose: () => void;
}

interface LoadedWoodPbrSet {
  bodyMap: THREE.Texture;
  tileMap: THREE.CanvasTexture;
  whiteMap: THREE.CanvasTexture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  dispose: () => void;
}
import {
  FACE_NORMALS,
  STICKER_HEX,
  createSolvedGridPuzzle,
  formatMoveNotation,
} from './cubeLogic';
import {
  PYR_AXIS_INDEX,
  PYR_FACE_COLORS,
  PYR_FACE_NORMALS,
  PYR_INDEX_AXIS,
  PYR_RADIUS,
  PYR_VERTEX_DIRS,
  PyraminxPieceState,
  createSolvedPyraminx,
  formatPyraminxNotation,
  getPyraminxPieceDefs,
  isPieceInPyraminxSlice,
  permuteBary,
  permuteIndex,
} from './pyraminxLogic';
import {
  SKEWB_CORNER_DIRS,
  SKEWB_CUT_NORMALS,
  SkewbPieceState,
  createSolvedSkewb,
  formatSkewbNotation,
  getSkewbPieceDefs,
  isPieceInSkewbSlice,
  rotateVecAroundAxis,
  snapToFaceKey,
} from './skewbLogic';
import {
  MEGAMINX_CUT_RATIO,
  MEGAMINX_EXTENDED_HEX,
  MEGAMINX_FACE_COLORS,
  MEGAMINX_FACE_NORMALS,
  MEGAMINX_NEON_HEX,
  MEGAMINX_RADIUS,
  MegaminxPieceState,
  createSolvedMegaminx,
  formatMegaminxNotation,
  getMegaminxPieceDefs,
  isPieceInMegaminxSlice,
  snapToMegaminxFace,
} from './megaminxLogic';
import {
  buildPolyhedronGeometry,
  buildPolygonStickerGeometry,
  clipPolyhedronByPlane,
  computePolyhedronCentroid,
  createBoxPolyhedron,
} from './polyGeometry';
import {
  SPHERE_INNER_RADIUS,
  SPHERE_OUTER_RADIUS,
  SPHERE_STICKER_THICKNESS,
  buildSphericalPatchGeometry,
  getSphereCellBounds,
} from './sphereGeometry';
import { HintArrowVisual } from './hintVisual';
import {
  CoreMaterialSet,
  buildCubeCore,
  buildPyraminxCore,
  createCoreMaterials,
  disposeCoreGroup,
  disposeCoreMaterials,
} from './coreBuilder';
import { buildPyraminxPieceBodyGeometry, buildPyraminxStickerGeometry } from './pyraminxGeometry';
import {
  CLOSE_INSPECT_ZOOM_RATIO,
  classifyCloseDragGesture,
  computeZoomDistance,
  TouchPinchTracker,
} from './touchPinch';
import {
  GLASS_USE_TRANSMISSION,
  attachGlassBodyShader,
  createBalancedStudioEnvMap,
  createGlassDistortionNormalMap,
  createGlassSoftboxEnvMap,
} from './opticalGlass';
import { createGlassCubieInternalsFactory } from './glassInternals';
import {
  createOuterGlassRefractMaterial,
  createOuterGlassRenderTarget,
  resizeOuterGlassRenderTarget,
} from './dualGlassPass';
import {
  PbrTextureSet,
  WoodPbrSet,
  createBrushedMetalPbrSet,
  createCarbonPbrSet,
  createMachinedCorePbrSet,
  createPolymerPbrSet,
  createStickerPbrSet,
  createTileEdgeAoTexture,
  createWoodPbrSet,
} from './pbrTextures';
import {
  Axis,
  CubeMove,
  CubeSize,
  Direction,
  ExtendedStickerColor,
  FaceKey,
  GamePhase,
  MegaminxMove,
  PuzzleMove,
  PuzzleShape,
  PyraminxAxis,
  PyraminxLayer,
  PyraminxMove,
  SkewbMove,
} from './types';
import { DEFAULT_THEME_ID, SceneTheme, ThemeId, getThemeById } from './themes';
import { CubeSkin, DEFAULT_SKIN_ID, SkinId, SkinTextureKind, getSkinById } from './skins';

export type MoveSource = 'player' | 'undo' | 'hint' | 'scramble';

export interface CubeRendererCallbacks {
  onMoveCommitted: (move: PuzzleMove, source: MoveSource) => void;
  onMoveStart?: (durationSec: number, source: MoveSource | 'cancel') => void;
  onMoveCanceled?: () => void;
  onDragEngage?: () => void;
  onDragTick?: (speed01: number, crossedThreshold: boolean) => void;
  onWebGLContextLost?: () => void;
}

interface ActiveCubeRotation {
  kind: 'cube';
  axis: Axis;
  layer: number;
  dir: Direction;
  quarterTurns: 1 | 2;
  notation: string;
  startAngle: number;
  targetAngle: number;
  duration: number;
  elapsed: number;
  commit: boolean;
  silent: boolean;
  source: MoveSource;
  pieces: THREE.Group[];
}

interface ActivePyrRotation {
  kind: 'pyraminx';
  axis: PyraminxAxis;
  layer: PyraminxLayer;
  dir: Direction;
  notation: string;
  startAngle: number;
  targetAngle: number;
  duration: number;
  elapsed: number;
  commit: boolean;
  silent: boolean;
  source: MoveSource;
  pieces: THREE.Group[];
}

interface ActiveSkewbRotation {
  kind: 'skewb';
  axisIndex: number;
  dir: Direction;
  notation: string;
  startAngle: number;
  targetAngle: number;
  duration: number;
  elapsed: number;
  commit: boolean;
  silent: boolean;
  source: MoveSource;
  pieces: THREE.Group[];
}

interface ActiveMegaminxRotation {
  kind: 'megaminx';
  faceIndex: number;
  dir: Direction;
  notation: string;
  startAngle: number;
  targetAngle: number;
  duration: number;
  elapsed: number;
  commit: boolean;
  silent: boolean;
  source: MoveSource;
  pieces: THREE.Group[];
}

type ActiveRotation =
  | ActiveCubeRotation
  | ActivePyrRotation
  | ActiveSkewbRotation
  | ActiveMegaminxRotation;

interface DragStateCube {
  kind: 'cube';
  pointerId: number;
  pieceGroup: THREE.Group;
  cubieCoords: [number, number, number];
  hitNormal: THREE.Vector3;
  hitPoint: THREE.Vector3;
  startX: number;
  startY: number;
  lockedAxis: Axis | null;
  lockedLayer: number;
  lockedQuarterTurns: 1 | 2;
  screenTangent: THREE.Vector2;
  dragAngle: number;
  lastTickAngle: number;
  lastMoveMs: number;
  crossedThreshold: boolean;
  pivotPieces: THREE.Group[];
  isTouch: boolean;
}

interface DragStatePyr {
  kind: 'pyraminx';
  pointerId: number;
  pieceGroup: THREE.Group;
  pieceState: PyraminxPieceState;
  hitNormal: THREE.Vector3;
  hitPoint: THREE.Vector3;
  startX: number;
  startY: number;
  lockedAxis: PyraminxAxis | null;
  lockedLayer: PyraminxLayer;
  screenTangent: THREE.Vector2;
  dragAngle: number;
  lastTickAngle: number;
  lastMoveMs: number;
  crossedThreshold: boolean;
  pivotPieces: THREE.Group[];
  isTouch: boolean;
}

interface DragStateSkewb {
  kind: 'skewb';
  pointerId: number;
  pieceGroup: THREE.Group;
  pieceState: SkewbPieceState;
  hitNormal: THREE.Vector3;
  hitPoint: THREE.Vector3;
  startX: number;
  startY: number;
  lockedAxisIndex: number | null;
  screenTangent: THREE.Vector2;
  dragAngle: number;
  lastTickAngle: number;
  lastMoveMs: number;
  crossedThreshold: boolean;
  pivotPieces: THREE.Group[];
  isTouch: boolean;
}

interface DragStateMegaminx {
  kind: 'megaminx';
  pointerId: number;
  pieceGroup: THREE.Group;
  pieceState: MegaminxPieceState;
  hitNormal: THREE.Vector3;
  hitPoint: THREE.Vector3;
  startX: number;
  startY: number;
  lockedFaceIndex: number | null;
  screenTangent: THREE.Vector2;
  dragAngle: number;
  lastTickAngle: number;
  lastMoveMs: number;
  crossedThreshold: boolean;
  pivotPieces: THREE.Group[];
  isTouch: boolean;
}

type DragState = DragStateCube | DragStatePyr | DragStateSkewb | DragStateMegaminx;

// Reusable scratch math objects (zero allocations inside render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _color = new THREE.Color();
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisY = new THREE.Vector3(0, 1, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);
const _spherical = new THREE.Spherical();

const GLASS_PLATE_PALETTE: Record<string, { color: string; atten: string; dist: number; glow: string }> = {
  white: { color: '#f8fbff', atten: '#dceeff', dist: 3.4, glow: '#d8ecff' },
  yellow: { color: '#ffea75', atten: '#ffc424', dist: 2.3, glow: '#e0a200' },
  red: { color: '#ff5c72', atten: '#ff2b4a', dist: 2.1, glow: '#c8122f' },
  orange: { color: '#ff9647', atten: '#ff6a1a', dist: 2.1, glow: '#d14d00' },
  green: { color: '#42f598', atten: '#12c76a', dist: 2.2, glow: '#009e4b' },
  blue: { color: '#5cb0ff', atten: '#247eff', dist: 2.2, glow: '#0d56d9' },
};

const DEFAULT_CAMERA_POS = new THREE.Vector3(7.1, 5.1, 8.1);
const TITLE_CAMERA_POS = new THREE.Vector3(7.5, 4.9, 8.4);
const PYR_CAMERA_POS = new THREE.Vector3(6.8, 3.6, 8.2);
const SPHERE_CAMERA_POS = new THREE.Vector3(6.9, 4.5, 7.9);
const MEGA_CAMERA_POS = new THREE.Vector3(7.9, 5.1, 9.1);
const TOTAL_CUBE_SPAN = 3.0;
const CONFETTI_COUNT = 84;
const CONFETTI_PALETTE = [
  STICKER_HEX.red,
  STICKER_HEX.orange,
  STICKER_HEX.yellow,
  STICKER_HEX.green,
  STICKER_HEX.blue,
  '#ffffff',
];

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function getAxisVector(axis: Axis): THREE.Vector3 {
  return axis === 'x' ? _axisX : axis === 'y' ? _axisY : _axisZ;
}

function getPyrAxisVector(axis: PyraminxAxis, out: THREE.Vector3): THREE.Vector3 {
  const [x, y, z] = PYR_VERTEX_DIRS[PYR_AXIS_INDEX[axis]];
  return out.set(x, y, z);
}

function getSkewbAxisVector(axisIndex: number, out: THREE.Vector3): THREE.Vector3 {
  const [x, y, z] = SKEWB_CORNER_DIRS[axisIndex];
  return out.set(x, y, z);
}

function getMegaminxAxisVector(faceIndex: number, out: THREE.Vector3): THREE.Vector3 {
  const [x, y, z] = MEGAMINX_FACE_NORMALS[faceIndex];
  return out.set(x, y, z);
}

function getBaseCameraPos(shape: PuzzleShape, phase: GamePhase): THREE.Vector3 {
  if (shape === 'pyraminx') return PYR_CAMERA_POS;
  if (shape === 'megaminx') return MEGA_CAMERA_POS;
  if (shape === 'sphere') return SPHERE_CAMERA_POS;
  return phase === 'title' ? TITLE_CAMERA_POS : DEFAULT_CAMERA_POS;
}

function deriveExtendedColor(baseHex: string, skinId: SkinId): string {
  const col = new THREE.Color(baseHex);
  if (skinId === 'pastel') {
    col.lerp(new THREE.Color('#f4f1ea'), 0.42);
  } else if (skinId === 'carbon') {
    col.multiplyScalar(0.72);
  } else if (skinId === 'metallic') {
    col.lerp(new THREE.Color('#7f8ea3'), 0.25);
  } else if (skinId === 'glass') {
    col.multiplyScalar(0.92);
  } else if (skinId === 'wood') {
    col.lerp(new THREE.Color('#c8a882'), 0.14);
  }
  return `#${col.getHexString()}`;
}

function createContactShadowTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, size * 0.06, half, half, half);
  grad.addColorStop(0, 'rgba(20, 26, 36, 0.42)');
  grad.addColorStop(0.45, 'rgba(20, 26, 36, 0.18)');
  grad.addColorStop(0.8, 'rgba(20, 26, 36, 0.04)');
  grad.addColorStop(1, 'rgba(20, 26, 36, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorFadeAlphaTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, size * 0.14, half, half, half);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.55, '#b8b8b8');
  grad.addColorStop(0.85, '#303030');
  grad.addColorStop(1, '#000000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

/** Normalizes ExtrudeGeometry UVs into clean tile-local [0, 1] planar space (+ uv1 for aoMap) so PBR textures stay crisp on every puzzle size. */
function normalizeStickerPlanarUVs(geo: THREE.BufferGeometry, span: number): void {
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  const inv = 1.0 / Math.max(span, 1e-4);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = pos.getX(i) * inv + 0.5;
    uvs[i * 2 + 1] = pos.getY(i) * inv + 0.5;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('uv1', new THREE.BufferAttribute(uvs.slice(), 2));
}

/** Deterministic PRNG for per-cubie wood UV randomization (identical every session). */
function hashSeed(seed: number): number {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * Clones a BufferGeometry with a uniform fiber direction and a light random UV shift
 * inside the 1024x1024 wood atlas while keeping `uv1` (baked edge AO) untouched—
 * avoiding chaotic 90° grain flipping between neighboring tiles.
 */
function createWoodUvVariantGeometry(
  sourceGeo: THREE.BufferGeometry,
  seed: number,
  uvScale = 0.62,
): THREE.BufferGeometry {
  const cloned = sourceGeo.clone();
  const srcUv = sourceGeo.attributes.uv;
  if (!srcUv) return cloned;

  const offU = hashSeed(seed * 31 + 11);
  const offV = hashSeed(seed * 47 + 23);

  const out = new Float32Array(srcUv.count * 2);
  for (let i = 0; i < srcUv.count; i++) {
    const du = (srcUv.getX(i) - 0.5) * uvScale;
    const dv = (srcUv.getY(i) - 0.5) * uvScale;
    out[i * 2] = du + 0.5 + offU;
    out[i * 2 + 1] = dv + 0.5 + offV;
  }
  cloned.setAttribute('uv', new THREE.BufferAttribute(out, 2));
  return cloned;
}

function createRoundedRectShape(w: number, h: number, radius: number): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const r = Math.min(radius, hw * 0.45, hh * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

function snapQuaternionToOrthogonal(q: THREE.Quaternion): void {
  _mat4.makeRotationFromQuaternion(q);
  const e = _mat4.elements;
  for (let i = 0; i < 12; i++) {
    if (i === 3 || i === 7 || i === 11) continue;
    const v = e[i];
    if (v > 0.5) e[i] = 1;
    else if (v < -0.5) e[i] = -1;
    else e[i] = 0;
  }
  q.setFromRotationMatrix(_mat4);
  q.normalize();
}

export class CubeRenderer {
  private container: HTMLElement;
  private callbacks: CubeRendererCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private envRT: THREE.WebGLRenderTarget;

  private cubeRoot: THREE.Group;
  private puzzleContent: THREE.Group;
  private pivotGroup: THREE.Group;
  private pieceGroups: THREE.Group[] = [];
  private bodyMeshes: THREE.Mesh[] = [];
  private stickerMeshes: THREE.Mesh[] = [];
  private hitMeshes: THREE.Object3D[] = [];
  private glassInternalsGroups: THREE.Group[] = [];
  private glassInternalsDispose: (() => void) | null = null;
  private glassEnvRT: THREE.WebGLRenderTarget;
  private coreGroup: THREE.Group | null = null;
  private innerCoreMesh: THREE.Mesh | null = null;
  private pedestalGroup: THREE.Group;
  private hintVisual: HintArrowVisual;

  // Shared disposable high-res PBR texture sets
  private polymerPbr: PbrTextureSet;
  private stickerPbr: PbrTextureSet;
  private carbonPbr: PbrTextureSet;
  private woodPbr: WoodPbrSet;
  private brushedPbr: PbrTextureSet;
  private realMetalPbr: LoadedPbrSet | null = null;
  private realWoodPbr: LoadedWoodPbrSet | null = null;
  private realHdrEnvRT: THREE.WebGLRenderTarget | null = null;
  private coreMetalPbr: PbrTextureSet;
  private tileAoTex: THREE.CanvasTexture;
  private glassNormalTex: THREE.CanvasTexture;
  private shadowTex: THREE.CanvasTexture;
  private floorFadeTex: THREE.CanvasTexture;
  private skyMat!: THREE.ShaderMaterial;
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private fillLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private bottomLight!: THREE.DirectionalLight;
  private floorMat!: THREE.MeshStandardMaterial;
  private plinthMat!: THREE.MeshStandardMaterial;
  private trimMat!: THREE.MeshStandardMaterial;
  private shadowMat!: THREE.MeshBasicMaterial;
  private bodyMaterial: THREE.MeshPhysicalMaterial;
  private coreMaterials: CoreMaterialSet;
  private stickerMaterials: Record<string, THREE.MeshPhysicalMaterial> = {};
  private glassUniform = { value: 0.0 };
  private outerGlassRefractRT: THREE.WebGLRenderTarget | null = null;
  private outerGlassRefractMat: THREE.ShaderMaterial | null = null;
  private useDualGlassPass = false;
  private disposableGeos: THREE.BufferGeometry[] = [];
  private activeSkinId: SkinId = DEFAULT_SKIN_ID;
  private activeThemeId: ThemeId = DEFAULT_THEME_ID;
  private panoramaCache = new Map<ThemeId, THREE.Texture>();
  private panoramaLoading = new Set<ThemeId>();
  private panoramaMissing = new Set<ThemeId>();
  private panoramaHdrLoader = new HDRLoader();
  private panoramaTexLoader = new THREE.TextureLoader();

  // Confetti instanced celebration pool
  private confettiMesh: THREE.InstancedMesh;
  private confettiActive = false;
  private confettiTime = 0;
  private confettiPos = new Float32Array(CONFETTI_COUNT * 3);
  private confettiVel = new Float32Array(CONFETTI_COUNT * 3);
  private confettiRot = new Float32Array(CONFETTI_COUNT * 3);
  private confettiSpin = new Float32Array(CONFETTI_COUNT * 3);

  // Puzzle state
  private shape: PuzzleShape = 'cube';
  private size: CubeSize = 3;
  private halfStep = 0.5;
  private phase: GamePhase = 'title';
  private moveQueue: Array<{ move: PuzzleMove; duration: number; silent: boolean; source: MoveSource }> = [];
  private activeRot: ActiveRotation | null = null;
  private drag: DragState | null = null;
  private closeDrag: {
    pointerId: number;
    mode: 'pending' | 'orbit';
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    startMs: number;
    isTouch: boolean;
  } | null = null;
  private touchPinch = new TouchPinchTracker();
  private victoryBounceTime = 0;
  private cameraTargetPos: THREE.Vector3 | null = null;
  private targetOffset = new THREE.Vector3(0, -0.35, 0);
  private lastTickMs = 0;
  private elapsedTitle = 0;

  // Loop & Software WebGL pacing
  private disposed = false;
  private frameId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private resizeObserver: ResizeObserver;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  constructor(container: HTMLElement, callbacks: CubeRendererCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 3));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    const initialTheme = getThemeById(DEFAULT_THEME_ID);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(initialTheme.bgHex);
    this.scene.fog = null;

    // Balanced 360° studio environment reflection (soft overhead, wide side wraps, bottom bounce)
    this.envRT = createBalancedStudioEnvMap(this.renderer);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.52;

    const aspect = width / height;
    this.camera = new THREE.PerspectiveCamera(34, aspect, 0.1, 120);
    this.camera.position.copy(TITLE_CAMERA_POS);
    if (aspect < 1) {
      this.camera.position.multiplyScalar(Math.min(1.75, 1.02 / aspect));
    }
    this.camera.lookAt(0, -0.35, 0);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enablePan = false;
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 3.8;
    this.controls.maxDistance = 28.0;
    this.controls.zoomSpeed = 1.15;
    this.controls.maxPolarAngle = Math.PI * 0.88;
    this.controls.minPolarAngle = Math.PI * 0.1;
    this.controls.target.set(0, -0.35, 0);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.cameraTargetPos = null;
    });
    this.controls.addEventListener('change', () => {
      this.requestRender();
    });

    // 360° Equirectangular Panorama Dome Shader (with graceful cyclorama gradient fallback)
    const skyGeo = new THREE.SphereGeometry(55, 48, 28);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(initialTheme.topHex) },
        midColor: { value: new THREE.Color(initialTheme.midHex) },
        bottomColor: { value: new THREE.Color(initialTheme.bottomHex) },
        accentColor: { value: new THREE.Color(initialTheme.accentHex) },
        uEnvTex: { value: null },
        uHasEnvTex: { value: 0.0 },
        uIsHdr: { value: initialTheme.isHdr ? 1.0 : 0.0 },
        uEnvExposure: { value: initialTheme.panoramaExposure },
        uEnvBlur: { value: initialTheme.panoramaBlur },
        uEnvDim: { value: initialTheme.panoramaDim },
        uEnvYaw: { value: initialTheme.panoramaYaw },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vDir = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        uniform vec3 accentColor;
        uniform sampler2D uEnvTex;
        uniform float uHasEnvTex;
        uniform float uIsHdr;
        uniform float uEnvExposure;
        uniform float uEnvBlur;
        uniform float uEnvDim;
        uniform float uEnvYaw;
        varying vec3 vDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        vec3 decodeSample(vec3 raw) {
          if (uIsHdr > 0.5) return max(raw, vec3(0.0));
          // ShaderMaterial does not auto-decode sRGB on custom sampler2D fetches
          return pow(max(raw, vec3(0.0)), vec3(2.2));
        }

        vec3 sampleEnv(vec2 uv) {
          vec2 wrappedUv = vec2(fract(uv.x), clamp(uv.y, 0.002, 0.998));
          if (uEnvBlur <= 0.0001) {
            return decodeSample(texture2D(uEnvTex, wrappedUv).rgb);
          }
          float lat = (wrappedUv.y - 0.5) * 3.14159265;
          float cosLat = max(cos(lat), 0.35);
          float rx = uEnvBlur / cosLat;
          float ry = uEnvBlur * 2.0;

          vec3 sum = decodeSample(texture2D(uEnvTex, wrappedUv).rgb) * 0.24;
          sum += decodeSample(texture2D(uEnvTex, vec2(fract(wrappedUv.x + rx), clamp(wrappedUv.y, 0.002, 0.998))).rgb) * 0.11;
          sum += decodeSample(texture2D(uEnvTex, vec2(fract(wrappedUv.x - rx), clamp(wrappedUv.y, 0.002, 0.998))).rgb) * 0.11;
          sum += decodeSample(texture2D(uEnvTex, vec2(wrappedUv.x, clamp(wrappedUv.y + ry, 0.002, 0.998))).rgb) * 0.11;
          sum += decodeSample(texture2D(uEnvTex, vec2(wrappedUv.x, clamp(wrappedUv.y - ry, 0.002, 0.998))).rgb) * 0.11;
          float drx = rx * 0.72;
          float dry = ry * 0.72;
          sum += decodeSample(texture2D(uEnvTex, vec2(fract(wrappedUv.x + drx), clamp(wrappedUv.y + dry, 0.002, 0.998))).rgb) * 0.08;
          sum += decodeSample(texture2D(uEnvTex, vec2(fract(wrappedUv.x - drx), clamp(wrappedUv.y + dry, 0.002, 0.998))).rgb) * 0.08;
          sum += decodeSample(texture2D(uEnvTex, vec2(fract(wrappedUv.x + drx), clamp(wrappedUv.y - dry, 0.002, 0.998))).rgb) * 0.08;
          sum += decodeSample(texture2D(uEnvTex, vec2(fract(wrappedUv.x - drx), clamp(wrappedUv.y - dry, 0.002, 0.998))).rgb) * 0.08;
          return sum;
        }

        void main() {
          vec3 d = normalize(vDir);
          vec3 col;

          if (uHasEnvTex > 0.5) {
            float u = fract(atan(d.z, d.x) / 6.2831853 + 0.5 + uEnvYaw);
            float v = asin(clamp(d.y, -1.0, 1.0)) / 3.14159265 + 0.5;
            col = sampleEnv(vec2(u, v)) * uEnvExposure * uEnvDim;
          } else {
            float vh = d.y + 0.34;
            col = vh >= 0.0
              ? mix(midColor, topColor, pow(clamp(vh * 1.15, 0.0, 1.0), 0.78))
              : mix(midColor, bottomColor, pow(clamp(-vh * 1.35, 0.0, 1.0), 0.85));
            float horizonBand = exp(-abs(vh - 0.06) * 4.4);
            col = mix(col, accentColor, horizonBand * 0.34);
          }

          // Subtle anti-banding dither (1/255)
          col += (hash21(gl_FragCoord.xy) - 0.5) * (1.0 / 255.0);

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    this.scene.add(new THREE.Mesh(skyGeo, this.skyMat));
    this.loadThemePanorama(initialTheme);

    // Balanced 360° studio lighting rig (tamed overhead key, bright eye-level side fills, dedicated underside bounce)
    this.hemiLight = new THREE.HemisphereLight(
      new THREE.Color(initialTheme.hemiSkyHex),
      new THREE.Color(initialTheme.hemiGroundHex).lerp(new THREE.Color('#c6d2e2'), 0.58),
      Math.max(initialTheme.hemiIntensity, 0.72),
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(
      new THREE.Color(initialTheme.keyHex),
      initialTheme.keyIntensity * 0.78,
    );
    this.keyLight.position.set(7.5, 7.6, 8.8);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(2048, 2048);
      this.keyLight.shadow.camera.near = 2;
      this.keyLight.shadow.camera.far = 28;
      const d = 5.5;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.025;
    }
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(
      new THREE.Color(initialTheme.fillHex),
      Math.max(initialTheme.fillIntensity * 1.45, 0.95),
    );
    this.fillLight.position.set(-9.5, 1.4, 5.8);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight(
      new THREE.Color(initialTheme.rimHex),
      Math.max(initialTheme.rimIntensity * 1.32, 0.9),
    );
    this.rimLight.position.set(6.4, 1.2, -9.2);
    this.scene.add(this.rimLight);

    this.bottomLight = new THREE.DirectionalLight(
      new THREE.Color('#dbe6f5'),
      0.88,
    );
    this.bottomLight.position.set(1.2, -9.5, 3.8);
    this.scene.add(this.bottomLight);

    // High-resolution multi-channel PBR texture sets (1024x1024 domain-warped FBM atlas for wood)
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.polymerPbr = createPolymerPbrSet(maxAniso, 512);
    this.stickerPbr = createStickerPbrSet(maxAniso, 512);
    this.carbonPbr = createCarbonPbrSet(maxAniso, 512);
    this.woodPbr = createWoodPbrSet(maxAniso, 1024);
    this.brushedPbr = createBrushedMetalPbrSet(maxAniso, 512);
    this.coreMetalPbr = createMachinedCorePbrSet(maxAniso, 256);
    this.tileAoTex = createTileEdgeAoTexture(128);
    this.glassNormalTex = createGlassDistortionNormalMap(256);
    this.glassNormalTex.anisotropy = maxAniso;
    this.shadowTex = createContactShadowTexture(256);
    this.floorFadeTex = createFloorFadeAlphaTexture(256);

    // Dedicated softbox PMREM envMap baked ONCE from a detached dark scene (never touches scene.environment)
    this.glassEnvRT = createGlassSoftboxEnvMap(this.renderer);
    if (GLASS_USE_TRANSMISSION) {
      this.renderer.transmissionResolutionScale = this.isSoftwareGl ? 0.85 : 1.0;
    }

    // Async real PBR textures & studio HDRI (progressive upgrade with zero-flash procedural fallbacks)
    this.loadRealMetalTextures(maxAniso);
    this.loadRealWoodTextures(maxAniso);
    this.loadStudioHdri();

    // Outer body material (strictly FrontSide, NormalBlending; shared across all cubies)
    this.bodyMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x13161c,
      roughness: 0.64,
      metalness: 0.08,
      normalMap: this.polymerPbr.normalMap,
      roughnessMap: this.polymerPbr.roughnessMap,
      ior: 1.52,
      reflectivity: 0.9,
      clearcoat: 0.0,
      clearcoatRoughness: 0.06,
      side: THREE.FrontSide,
      blending: THREE.NormalBlending,
      normalScale: new THREE.Vector2(0.18, 0.18),
    });
    attachGlassBodyShader(this.bodyMaterial, this.glassUniform);

    this.coreMaterials = createCoreMaterials(this.coreMetalPbr);

    for (const [key, hex] of Object.entries(MEGAMINX_EXTENDED_HEX)) {
      const mat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(hex),
        roughness: key === 'white' ? 0.68 : 0.62,
        metalness: 0.0,
        clearcoat: 0.06,
        clearcoatRoughness: 0.72,
        reflectivity: 0.2,
        envMapIntensity: 0.16,
        ior: 1.52,
        iridescence: 0.0,
        iridescenceIOR: 1.38,
        normalScale: new THREE.Vector2(0.08, 0.08),
      });
      this.stickerMaterials[key] = mat;
    }

    // Pedestal (Title screen ONLY; hidden during gameplay)
    this.pedestalGroup = this.buildPedestal();
    this.scene.add(this.pedestalGroup);

    // Puzzle hierarchy
    this.cubeRoot = new THREE.Group();
    this.scene.add(this.cubeRoot);
    this.puzzleContent = new THREE.Group();
    this.cubeRoot.add(this.puzzleContent);
    this.pivotGroup = new THREE.Group();
    this.puzzleContent.add(this.pivotGroup);

    // Upgraded 3D glowing directional hint arrow indicator
    this.hintVisual = new HintArrowVisual();
    this.puzzleContent.add(this.hintVisual.group);

    // Confetti pool
    const confettiGeo = new THREE.BoxGeometry(0.13, 0.022, 0.085);
    const confettiMat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.1 });
    this.confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, CONFETTI_COUNT);
    this.confettiMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.confettiMesh.frustumCulled = false;
    this.confettiMesh.visible = false;
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      _color.set(CONFETTI_PALETTE[i % CONFETTI_PALETTE.length]);
      this.confettiMesh.setColorAt(i, _color);
    }
    if (this.confettiMesh.instanceColor) this.confettiMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.confettiMesh);

    this.buildPuzzle('cube', 3);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    const dom = this.renderer.domElement;
    // Capture phase ensures multi-touch pinch cancels/blocks face drags before OrbitControls runs
    dom.addEventListener('pointerdown', this.handlePointerDown, true);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    window.addEventListener('blur', this.handleWindowBlur);
    dom.addEventListener('webglcontextlost', this.handleContextLost, false);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastTickMs = performance.now();
    this.requestRender();
  }

  private buildPedestal(): THREE.Group {
    const group = new THREE.Group();
    const baseTopY = -2.42;
    const t = getThemeById(DEFAULT_THEME_ID);

    const floorGeo = new THREE.CircleGeometry(24, 96);
    floorGeo.rotateX(-Math.PI / 2);
    this.floorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(t.floorHex),
      roughness: 0.96,
      metalness: 0.0,
      alphaMap: this.floorFadeTex,
      transparent: true,
      depthWrite: false,
      envMapIntensity: 0.15,
    });
    const floor = new THREE.Mesh(floorGeo, this.floorMat);
    floor.position.y = baseTopY - 0.34;
    floor.receiveShadow = !this.isSoftwareGl;
    group.add(floor);

    const profile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(2.65, 0.0),
      new THREE.Vector2(2.72, 0.03),
      new THREE.Vector2(2.7, 0.08),
      new THREE.Vector2(2.58, 0.26),
      new THREE.Vector2(2.51, 0.32),
      new THREE.Vector2(2.44, 0.34),
      new THREE.Vector2(0.0, 0.34),
    ];
    const plinthGeo = new THREE.LatheGeometry(profile, 96);
    this.plinthMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(t.plinthHex),
      roughness: 0.84,
      metalness: 0.08,
      normalMap: this.polymerPbr.normalMap,
      roughnessMap: this.polymerPbr.roughnessMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      envMapIntensity: 0.32,
    });
    const plinth = new THREE.Mesh(plinthGeo, this.plinthMat);
    plinth.position.y = baseTopY - 0.34;
    plinth.receiveShadow = !this.isSoftwareGl;
    group.add(plinth);

    const trimGeo = new THREE.TorusGeometry(2.46, 0.024, 24, 128);
    trimGeo.rotateX(Math.PI / 2);
    this.trimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(t.trimHex),
      roughness: 0.34,
      metalness: 0.78,
      normalMap: this.coreMetalPbr.normalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
      envMapIntensity: 0.65,
    });
    const trim = new THREE.Mesh(trimGeo, this.trimMat);
    trim.position.y = baseTopY - 0.015;
    group.add(trim);

    const shadowGeo = new THREE.PlaneGeometry(4.4, 4.4);
    shadowGeo.rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: t.shadowOpacity,
    });
    const shadowDisc = new THREE.Mesh(shadowGeo, this.shadowMat);
    shadowDisc.position.y = baseTopY + 0.015;
    group.add(shadowDisc);

    return group;
  }

  private applyPanoramaUniforms(theme: SceneTheme, tex: THREE.Texture | null): void {
    this.skyMat.uniforms.uEnvTex.value = tex;
    this.skyMat.uniforms.uHasEnvTex.value = tex ? 1.0 : 0.0;
    this.skyMat.uniforms.uIsHdr.value = theme.isHdr ? 1.0 : 0.0;
    this.skyMat.uniforms.uEnvExposure.value = theme.panoramaExposure;
    this.skyMat.uniforms.uEnvBlur.value = theme.panoramaBlur;
    this.skyMat.uniforms.uEnvDim.value = theme.panoramaDim;
    this.skyMat.uniforms.uEnvYaw.value = theme.panoramaYaw;
  }

  private async loadThemePanorama(theme: SceneTheme): Promise<void> {
    if (this.panoramaCache.has(theme.id) || this.panoramaLoading.has(theme.id) || this.panoramaMissing.has(theme.id)) {
      return;
    }
    this.panoramaLoading.add(theme.id);
    try {
      const res = await fetch(theme.panoramaUrl);
      if (this.disposed || !res.ok) {
        this.panoramaMissing.add(theme.id);
        return;
      }
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) {
        this.panoramaMissing.add(theme.id);
        return;
      }

      let tex: THREE.Texture | null = null;
      if (theme.isHdr) {
        const buf = await res.arrayBuffer();
        if (this.disposed || buf.byteLength < 16) return;
        const head = new TextDecoder('ascii').decode(new Uint8Array(buf, 0, Math.min(16, buf.byteLength)));
        if (!head.startsWith('#?RADIANCE') && !head.startsWith('#?RGBE')) {
          this.panoramaMissing.add(theme.id);
          return;
        }
        const parsed = this.panoramaHdrLoader.parse(buf);
        const hdrTex = new THREE.DataTexture(
          parsed.data,
          parsed.width,
          parsed.height,
          THREE.RGBAFormat,
          parsed.type,
        );
        hdrTex.colorSpace = parsed.colorSpace ?? THREE.LinearSRGBColorSpace;
        hdrTex.flipY = true;
        hdrTex.generateMipmaps = false;
        hdrTex.minFilter = THREE.LinearFilter;
        hdrTex.magFilter = THREE.LinearFilter;
        hdrTex.wrapS = THREE.RepeatWrapping;
        hdrTex.wrapT = THREE.ClampToEdgeWrapping;
        hdrTex.needsUpdate = true;
        tex = hdrTex;
      } else {
        const loaded = await this.panoramaTexLoader.loadAsync(theme.panoramaUrl);
        if (this.disposed) {
          loaded.dispose();
          return;
        }
        loaded.colorSpace = THREE.NoColorSpace;
        loaded.flipY = true;
        loaded.generateMipmaps = false;
        loaded.minFilter = THREE.LinearFilter;
        loaded.magFilter = THREE.LinearFilter;
        loaded.wrapS = THREE.RepeatWrapping;
        loaded.wrapT = THREE.ClampToEdgeWrapping;
        loaded.needsUpdate = true;
        tex = loaded;
      }

      if (!tex) return;
      if (this.disposed) {
        tex.dispose();
        return;
      }
      this.panoramaCache.set(theme.id, tex);
      if (this.activeThemeId === theme.id) {
        this.applyPanoramaUniforms(theme, tex);
        this.requestRender();
      }
    } catch {
      this.panoramaMissing.add(theme.id);
    } finally {
      this.panoramaLoading.delete(theme.id);
    }
  }

  public setTheme(themeId: ThemeId): void {
    const theme: SceneTheme = getThemeById(themeId);
    this.activeThemeId = theme.id;
    this.scene.background = new THREE.Color(theme.bgHex);
    this.skyMat.uniforms.topColor.value.set(theme.topHex);
    this.skyMat.uniforms.midColor.value.set(theme.midHex);
    this.skyMat.uniforms.bottomColor.value.set(theme.bottomHex);
    this.skyMat.uniforms.accentColor.value.set(theme.accentHex);

    const cached = this.panoramaCache.get(theme.id) ?? null;
    this.applyPanoramaUniforms(theme, cached);
    if (!cached) {
      this.loadThemePanorama(theme);
    }

    this.hemiLight.color.set(theme.hemiSkyHex);
    this.hemiLight.groundColor.set(theme.hemiGroundHex).lerp(new THREE.Color('#c6d2e2'), 0.58);
    this.hemiLight.intensity = Math.max(theme.hemiIntensity, 0.72);
    this.keyLight.color.set(theme.keyHex);
    this.keyLight.intensity = theme.keyIntensity * 0.78;
    this.fillLight.color.set(theme.fillHex);
    this.fillLight.intensity = Math.max(theme.fillIntensity * 1.45, 0.95);
    this.rimLight.color.set(theme.rimHex);
    this.rimLight.intensity = Math.max(theme.rimIntensity * 1.32, 0.9);
    this.bottomLight.color.set('#dbe6f5').lerp(new THREE.Color(theme.fillHex), 0.25);
    this.bottomLight.intensity = Math.max(0.8, theme.fillIntensity * 1.15);
    this.floorMat.color.set(theme.floorHex);
    this.plinthMat.color.set(theme.plinthHex);
    this.trimMat.color.set(theme.trimHex);
    this.shadowMat.opacity = theme.shadowOpacity;
    this.requestRender();
  }

  private loadRealMetalTextures(maxAniso: number): void {
    const loader = new THREE.TextureLoader();
    const configure = (tex: THREE.Texture, colorSpace: THREE.ColorSpace) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.colorSpace = colorSpace;
      tex.anisotropy = maxAniso;
      tex.needsUpdate = true;
      return tex;
    };

    Promise.all([
      loader.loadAsync(METAL_TEX_COLOR),
      loader.loadAsync(METAL_TEX_NORMAL),
      loader.loadAsync(METAL_TEX_ROUGHNESS),
    ])
      .then(([colorMap, normalMap, roughnessMap]) => {
        if (this.disposed) {
          colorMap.dispose();
          normalMap.dispose();
          roughnessMap.dispose();
          return;
        }
        configure(colorMap, THREE.SRGBColorSpace);
        configure(normalMap, THREE.NoColorSpace);
        configure(roughnessMap, THREE.NoColorSpace);

        this.realMetalPbr = {
          map: colorMap,
          normalMap,
          roughnessMap,
          dispose: () => {
            colorMap.dispose();
            normalMap.dispose();
            roughnessMap.dispose();
          },
        };
        if (this.activeSkinId === 'metallic') {
          this.setSkin(this.activeSkinId);
        }
      })
      .catch(() => {
        // Keep procedural brushedPbr fallback silently
      });
  }

  private buildNormalizedWoodGrainTexture(
    sourceImg: HTMLImageElement | ImageBitmap,
    minLum: number,
    maxAniso: number,
    warmTint: [number, number, number],
  ): THREE.CanvasTexture {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(sourceImg as CanvasImageSource, 0, 0, size, size);
    const imgData = ctx.getImageData(0, 0, size, size);
    const d = imgData.data;

    // Sample true luminance range of the walnut photo so cathedral grain stays bold
    let lo = 1.0;
    let hi = 0.0;
    for (let i = 0; i < d.length; i += 4) {
      const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      if (lum < lo) lo = lum;
      if (lum > hi) hi = lum;
    }
    const span = Math.max(0.08, hi - lo);
    const outSpan = 1.0 - minLum;
    for (let i = 0; i < d.length; i += 4) {
      const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      const norm = Math.min(1, Math.max(0, (lum - lo) / span));
      // Gentle S-curve deepens dark growth rings while keeping base wood vivid for stain colors
      const shaped = Math.pow(norm, 0.72);
      const val = minLum + shaped * outSpan;
      d[i] = Math.round(Math.min(255, val * warmTint[0] * 255));
      d[i + 1] = Math.round(Math.min(255, val * warmTint[1] * 255));
      d[i + 2] = Math.round(Math.min(255, val * warmTint[2] * 255));
      d[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  private loadRealWoodTextures(maxAniso: number): void {
    const loader = new THREE.TextureLoader();
    const configure = (tex: THREE.Texture, colorSpace: THREE.ColorSpace) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.colorSpace = colorSpace;
      tex.anisotropy = maxAniso;
      tex.needsUpdate = true;
      return tex;
    };

    Promise.all([
      loader.loadAsync(WOOD_TEX_COLOR),
      loader.loadAsync(WOOD_TEX_NORMAL),
      loader.loadAsync(WOOD_TEX_ROUGHNESS),
    ])
      .then(([bodyMap, normalMap, roughnessMap]) => {
        if (this.disposed) {
          bodyMap.dispose();
          normalMap.dispose();
          roughnessMap.dispose();
          return;
        }
        configure(bodyMap, THREE.SRGBColorSpace);
        configure(normalMap, THREE.NoColorSpace);
        configure(roughnessMap, THREE.NoColorSpace);

        // Derive bright neutral grain overlays straight from the walnut photo so stained colors stay vivid
        const tileMap = this.buildNormalizedWoodGrainTexture(
          bodyMap.image as HTMLImageElement,
          0.52,
          maxAniso,
          [1.0, 0.98, 0.94],
        );
        const whiteMap = this.buildNormalizedWoodGrainTexture(
          bodyMap.image as HTMLImageElement,
          0.7,
          maxAniso,
          [1.0, 0.96, 0.89],
        );

        this.realWoodPbr = {
          bodyMap,
          tileMap,
          whiteMap,
          normalMap,
          roughnessMap,
          dispose: () => {
            bodyMap.dispose();
            tileMap.dispose();
            whiteMap.dispose();
            normalMap.dispose();
            roughnessMap.dispose();
          },
        };
        if (this.activeSkinId === 'wood') {
          this.setSkin(this.activeSkinId);
        }
      })
      .catch(() => {
        // Keep procedural woodPbr fallback silently
      });
  }

  private loadStudioHdri(): void {
    const hdriPath = typeof __STUDIO_HDRI_PATH__ === 'string' ? __STUDIO_HDRI_PATH__ : '';
    if (!hdriPath) return;

    const loader = new HDRLoader();
    loader.load(
      hdriPath,
      (hdrTex) => {
        if (this.disposed) {
          hdrTex.dispose();
          return;
        }
        hdrTex.mapping = THREE.EquirectangularReflectionMapping;
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        pmrem.compileEquirectangularShader();
        const nextEnvRT = pmrem.fromEquirectangular(hdrTex);
        hdrTex.dispose();
        pmrem.dispose();

        const oldEnvRT = this.envRT;
        this.envRT = nextEnvRT;
        this.realHdrEnvRT = nextEnvRT;
        this.scene.environment = nextEnvRT.texture;
        oldEnvRT.dispose();

        this.setSkin(this.activeSkinId);
      },
      undefined,
      () => {
        // Keep procedural RoomEnvironment fallback silently
      },
    );
  }

  private resolvePbrSet(kind: SkinTextureKind | null): LoadedPbrSet | null {
    if (kind === 'grain') return this.polymerPbr;
    if (kind === 'carbon') return this.carbonPbr;
    if (kind === 'brushed') return this.realMetalPbr ?? this.brushedPbr;
    return null;
  }

  private refreshEnvironmentIntensity(): void {
    const hasHdr = this.realHdrEnvRT !== null;
    if (this.activeSkinId === 'glass') {
      this.scene.environmentIntensity = hasHdr ? 1.1 : 1.05;
    } else if (this.activeSkinId === 'metallic') {
      this.scene.environmentIntensity = hasHdr ? 1.0 : 0.78;
    } else if (this.activeSkinId === 'carbon') {
      this.scene.environmentIntensity = hasHdr ? 0.56 : 0.48;
    } else if (this.activeSkinId === 'neon') {
      this.scene.environmentIntensity = hasHdr ? 0.4 : 0.36;
    } else {
      this.scene.environmentIntensity = hasHdr ? 0.48 : 0.4;
    }
  }

  public setSkin(skinId: SkinId): void {
    const skin: CubeSkin = getSkinById(skinId);
    this.activeSkinId = skin.id;
    const isGlass = skin.id === 'glass';
    const isCubeGlassTransmission = isGlass && this.shape === 'cube';
    const isWood = skin.id === 'wood';
    const isNeon = skin.id === 'neon';
    // Two-pass real optical glass on Cube:
    // - Pass 1 renders opaque speedcube internals + REAL transmissive colored crystal plates (IOR 1.42 + attenuation)
    // - Pass 2 renders the solid clear outer cubie shells with a custom Snell refraction + RGB dispersion shader
    //   sampling Pass 1 so BOTH colored plates AND clear glass corners/edges physically refract light!
    this.useDualGlassPass = isCubeGlassTransmission;
    if (isCubeGlassTransmission) {
      if (!this.outerGlassRefractMat) {
        this.outerGlassRefractMat = createOuterGlassRefractMaterial();
      }
      const w = Math.max(this.container.clientWidth, 1);
      const h = Math.max(this.container.clientHeight, 1);
      const scale = 1.0;
      if (!this.outerGlassRefractRT) {
        const samples = this.renderer.capabilities.isWebGL2 && !this.isSoftwareGl ? 4 : 0;
        this.outerGlassRefractRT = createOuterGlassRenderTarget(w, h, this.renderer.getPixelRatio(), scale, samples);
      } else {
        resizeOuterGlassRenderTarget(this.outerGlassRefractRT, w, h, this.renderer.getPixelRatio(), scale);
      }
      this.outerGlassRefractMat.uniforms.uTexelSize.value.set(
        1 / Math.max(this.outerGlassRefractRT.width, 1),
        1 / Math.max(this.outerGlassRefractRT.height, 1),
      );
    }
    this.glassUniform.value = isGlass && !isCubeGlassTransmission ? 1.0 : 0.0;
    if (isCubeGlassTransmission) {
      this.renderer.transmissionResolutionScale = this.isSoftwareGl ? 0.85 : 1.0;
    }
    this.refreshEnvironmentIntensity();

    // Outer body material:
    // - Cube Glass (pilot): REAL optical transmission + thickness + IOR 1.52 + chromatic dispersion + attenuation
    // - Other shapes Glass: clean Fresnel shell fallback
    // - Wood: dark walnut (real wood_table_001 PBR)
    // - Metal: brushed gunmetal titanium (real Metal049A PBR)
    const isMetallic = skin.id === 'metallic';
    const hasRealMetal = isMetallic && this.realMetalPbr !== null;
    const hasRealWood = isWood && this.realWoodPbr !== null;
    const bodyPbr = isGlass || isWood ? null : this.resolvePbrSet(skin.bodyTexture);
    const bodyNormal = isGlass
      ? isCubeGlassTransmission
        ? null
        : this.glassNormalTex
      : isWood
        ? hasRealWood
          ? this.realWoodPbr!.normalMap
          : this.woodPbr.normalMap
        : (bodyPbr?.normalMap ?? null);
    const bodyBump = null;
    const bodyRoughMap = isGlass
      ? null
      : isWood
        ? hasRealWood
          ? this.realWoodPbr!.roughnessMap
          : this.woodPbr.bodyRoughnessMap
        : (bodyPbr?.roughnessMap ?? null);
    const bodyAlbedoMap = isGlass
      ? null
      : isWood
        ? hasRealWood
          ? this.realWoodPbr!.bodyMap
          : this.woodPbr.map
        : (bodyPbr?.map ?? null);
    const studioEnvTex = this.realHdrEnvRT ? this.realHdrEnvRT.texture : this.glassEnvRT.texture;
    const bodyEnvMap = isGlass ? studioEnvTex : isMetallic && this.realHdrEnvRT ? this.realHdrEnvRT.texture : null;
    const bodyTransmission = isGlass && !isCubeGlassTransmission && GLASS_USE_TRANSMISSION ? 1.0 : 0.0;
    const bodyTrans = isGlass && (isCubeGlassTransmission || !GLASS_USE_TRANSMISSION) ? true : Boolean(skin.bodyTransparent && !isGlass);
    const bodyNeedsUpdate =
      this.bodyMaterial.map !== bodyAlbedoMap ||
      this.bodyMaterial.normalMap !== bodyNormal ||
      this.bodyMaterial.bumpMap !== bodyBump ||
      this.bodyMaterial.roughnessMap !== bodyRoughMap ||
      this.bodyMaterial.envMap !== bodyEnvMap ||
      this.bodyMaterial.transmission !== bodyTransmission ||
      this.bodyMaterial.transparent !== bodyTrans;

    const bodyNormStrength = isGlass
      ? 0.05
      : hasRealWood
        ? 0.9
        : isWood
          ? 0.62
          : skin.bodyTexture === 'carbon'
            ? 0.5
            : hasRealMetal
              ? 0.85
              : skin.bodyTexture === 'brushed'
                ? 0.42
                : 0.24;

    this.bodyMaterial.side = THREE.FrontSide;
    this.bodyMaterial.blending = THREE.NormalBlending;
    // Tint real dark walnut texture warmly near white so we don't double-darken the photo
    this.bodyMaterial.color.set(isCubeGlassTransmission ? '#eef8ff' : hasRealWood ? '#ebd0b3' : skin.bodyHex);
    this.bodyMaterial.emissive.set(skin.bodyEmissive ?? '#000000');
    this.bodyMaterial.emissiveIntensity = skin.bodyEmissiveIntensity ?? 0;
    this.bodyMaterial.roughness = isCubeGlassTransmission ? 0.015 : isWood ? 1.0 : hasRealMetal ? 1.0 : skin.bodyRoughness;
    this.bodyMaterial.metalness = isGlass ? 0.0 : skin.bodyMetalness;
    this.bodyMaterial.map = bodyAlbedoMap;
    this.bodyMaterial.normalMap = bodyNormal;
    this.bodyMaterial.normalScale.set(bodyNormStrength, bodyNormStrength);
    this.bodyMaterial.bumpMap = bodyBump;
    this.bodyMaterial.bumpScale = 0.0;
    this.bodyMaterial.roughnessMap = bodyRoughMap;
    this.bodyMaterial.envMap = bodyEnvMap;
    this.bodyMaterial.transmission = bodyTransmission;
    this.bodyMaterial.thickness = bodyTransmission > 0 ? 0.85 : 0.0;
    this.bodyMaterial.dispersion = 0.0;
    this.bodyMaterial.attenuationColor.set('#ffffff');
    this.bodyMaterial.attenuationDistance = Infinity;
    this.bodyMaterial.transparent = bodyTrans;
    this.bodyMaterial.opacity = isCubeGlassTransmission
      ? 0.06
      : isGlass && !GLASS_USE_TRANSMISSION
        ? (skin.bodyOpacity ?? 0.09)
        : 1.0;
    this.bodyMaterial.depthWrite = !bodyTrans;
    this.bodyMaterial.clearcoat = isGlass ? 1.0 : hasRealWood ? 0.14 : isWood ? 0.06 : isNeon ? 0.55 : hasRealMetal ? 0.24 : skin.bodyTexture === 'carbon' ? 0.14 : 0.0;
    this.bodyMaterial.clearcoatRoughness = isGlass ? 0.01 : hasRealWood ? 0.42 : isWood ? 0.56 : isNeon ? 0.18 : hasRealMetal ? 0.22 : skin.bodyTexture === 'carbon' ? 0.38 : 0.1;
    this.bodyMaterial.ior = isCubeGlassTransmission ? 1.44 : 1.52;
    this.bodyMaterial.iridescence = isGlass && !isCubeGlassTransmission ? 0.18 : 0.0;
    this.bodyMaterial.iridescenceIOR = 1.38;
    this.bodyMaterial.envMapIntensity = isCubeGlassTransmission ? 1.65 : isGlass ? 1.5 : hasRealWood ? 0.46 : isWood ? 0.22 : isMetallic ? 1.0 : 0.78;
    if (bodyNeedsUpdate) this.bodyMaterial.needsUpdate = true;

    // Show internal GAN/MoYu speedcube anatomy strictly in Cube optical glass mode
    for (const ig of this.glassInternalsGroups) {
      ig.visible = isCubeGlassTransmission;
    }

    // Disable opaque shadow casting/receiving on glass shells to avoid extra cost/artifacts
    const castBodyShadow = !this.isSoftwareGl && !isGlass;
    const bodyMatForCube: THREE.Material =
      isCubeGlassTransmission && this.outerGlassRefractMat ? this.outerGlassRefractMat : this.bodyMaterial;
    for (const bm of this.bodyMeshes) {
      if (bm.material !== bodyMatForCube) {
        bm.material = bodyMatForCube;
      }
      bm.castShadow = castBodyShadow;
      bm.receiveShadow = castBodyShadow;
      bm.renderOrder = isGlass ? 2 : 0;
      // Swap to per-cubie UV-shifted geometry strictly for Wood skin (same shared material)
      const targetGeo = (isWood ? bm.userData.woodGeo : bm.userData.baseGeo) as THREE.BufferGeometry | undefined;
      if (targetGeo && bm.geometry !== targetGeo) {
        bm.geometry = targetGeo;
      }
    }

    // Sticker tile materials:
    // - Cube Glass (pilot): OPAQUE deep-glossy beveled crystal inlays recessed inside glass cubies so transmission refracts them!
    // - Other shapes Glass: translucent glossy acrylic fallback
    // - Wood: vivid stained open-pore oak/ash (real wood_table_001 grain)
    const stickerPbr = isGlass || isWood
      ? null
      : skin.stickerTexture
        ? this.resolvePbrSet(skin.stickerTexture)
        : this.stickerPbr;
    const stickerNormal = isGlass
      ? null
      : isWood
        ? hasRealWood
          ? this.realWoodPbr!.normalMap
          : this.woodPbr.normalMap
        : (stickerPbr?.normalMap ?? null);
    const stickerBump = null;
    const stickerRoughMap = isGlass
      ? null
      : isWood
        ? hasRealWood
          ? this.realWoodPbr!.roughnessMap
          : this.woodPbr.tileRoughnessMap
        : (stickerPbr?.roughnessMap ?? null);
    const stickerEnvMap = isGlass ? studioEnvTex : isMetallic && this.realHdrEnvRT ? this.realHdrEnvRT.texture : null;
    const stickerAoMap = isCubeGlassTransmission ? null : this.tileAoTex;
    const stickerAoIntensity = isCubeGlassTransmission
      ? 0.0
      : isGlass
        ? 0.44
        : isWood
          ? 0.52
          : skin.stickerTexture === 'carbon'
            ? 0.5
            : skin.stickerTexture === 'brushed'
              ? 0.42
              : 0.46;
    // Transmissive colored crystal plates on Cube MUST use transparent: false + depthWrite: true
    const stickerTransmission = isCubeGlassTransmission ? 1.0 : 0.0;
    const stickerTrans = isCubeGlassTransmission ? false : Boolean(skin.stickerTransparent);
    const stickerOpacity = stickerTrans ? (skin.stickerOpacity ?? 0.78) : 1.0;
    const stickerNormStrength = hasRealWood
      ? 0.85
      : isWood
        ? 0.72
        : skin.stickerTexture === 'carbon'
          ? 0.46
          : hasRealMetal
            ? 0.65
            : skin.stickerTexture === 'brushed'
              ? 0.38
              : 0.18;

    for (const [key, mat] of Object.entries(this.stickerMaterials)) {
      const extKey = key as ExtendedStickerColor;
      const neonEntry = isNeon ? MEGAMINX_NEON_HEX[extKey] : null;
      const baseSkinHex = skin.colors[key as keyof typeof skin.colors];
      const hex = neonEntry
        ? neonEntry.color
        : baseSkinHex ?? deriveExtendedColor(MEGAMINX_EXTENDED_HEX[extKey], skin.id);
      const emissiveHex = neonEntry
        ? neonEntry.emissive
        : skin.stickerEmissive?.[key as keyof typeof skin.stickerEmissive] ?? '#000000';
      const emissiveInt = isNeon ? (skin.stickerEmissiveIntensity ?? 0.92) : 0;

      const tileAlbedoMap = isGlass
        ? null
        : isWood
          ? hasRealWood
            ? key === 'white'
              ? this.realWoodPbr!.whiteMap
              : this.realWoodPbr!.tileMap
            : key === 'white'
              ? this.woodPbr.whiteMap
              : this.woodPbr.map
          : (stickerPbr?.map ?? null);
      const needsUpdate =
        mat.map !== tileAlbedoMap ||
        mat.normalMap !== stickerNormal ||
        mat.bumpMap !== stickerBump ||
        mat.roughnessMap !== stickerRoughMap ||
        mat.envMap !== stickerEnvMap ||
        mat.aoMap !== stickerAoMap ||
        mat.transmission !== stickerTransmission ||
        mat.transparent !== stickerTrans;
      const glassPlate = isCubeGlassTransmission ? GLASS_PLATE_PALETTE[key] : null;
      mat.color.set(glassPlate ? glassPlate.color : hex);
      mat.emissive.set(glassPlate ? glassPlate.glow : emissiveHex);
      mat.emissiveIntensity = glassPlate ? (key === 'white' ? 0.22 : 0.14) : emissiveInt;
      mat.roughness = isCubeGlassTransmission
        ? key === 'white'
          ? 0.06
          : 0.025
        : isWood
          ? 1.0
          : hasRealMetal
            ? 1.0
            : key === 'white'
              ? skin.stickerWhiteRoughness
              : skin.stickerRoughness;
      mat.metalness = isCubeGlassTransmission ? 0.0 : skin.stickerMetalness;
      mat.clearcoat = isCubeGlassTransmission ? 1.0 : skin.stickerClearcoat;
      mat.clearcoatRoughness = isCubeGlassTransmission ? 0.015 : skin.stickerClearcoatRoughness;
      mat.envMap = stickerEnvMap;
      mat.envMapIntensity = isCubeGlassTransmission ? 1.85 : skin.stickerEnvIntensity;
      mat.map = tileAlbedoMap;
      mat.normalMap = stickerNormal;
      mat.normalScale.set(stickerNormStrength, stickerNormStrength);
      mat.bumpMap = stickerBump;
      mat.bumpScale = 0.0;
      mat.roughnessMap = stickerRoughMap;
      mat.aoMap = stickerAoMap;
      mat.aoMapIntensity = stickerAoIntensity;
      mat.transmission = stickerTransmission;
      mat.thickness = isCubeGlassTransmission ? 0.46 : 0.0;
      mat.ior = isCubeGlassTransmission ? 1.42 : 1.5;
      mat.dispersion = isCubeGlassTransmission ? 0.36 : 0.0;
      mat.attenuationColor.set(glassPlate ? glassPlate.atten : '#ffffff');
      mat.attenuationDistance = glassPlate ? glassPlate.dist : Infinity;
      mat.iridescence = 0.0;
      mat.transparent = stickerTrans;
      mat.opacity = stickerOpacity;
      mat.depthWrite = true;
      mat.blending = THREE.NormalBlending;
      if (needsUpdate) mat.needsUpdate = true;
    }

    // Seat colored transmissive crystal plates inside a generous (~12%) solid clear refracting crystal border on Cube
    const s = isCubeGlassTransmission ? 0.9 : skin.stickerScale;
    const zScale = isCubeGlassTransmission ? 1.55 : isWood ? 0.36 : 1.0;
    for (const mesh of this.stickerMeshes) {
      mesh.renderOrder = isGlass ? 1 : 0;
      const basePos = mesh.userData.basePos as THREE.Vector3 | undefined;
      const inlayPos = mesh.userData.inlayPos as THREE.Vector3 | undefined;
      if (basePos && inlayPos) {
        mesh.position.copy(isCubeGlassTransmission ? inlayPos : basePos);
      }
      if (this.shape === 'pyraminx') {
        const pyrScale = skin.id === 'stickerless' ? 1.18 : isGlass ? 0.94 : isWood ? 1.04 : 1.0;
        mesh.scale.set(pyrScale, pyrScale, pyrScale);
      } else if (this.shape === 'sphere' || this.shape === 'skewb' || this.shape === 'megaminx') {
        mesh.scale.set(1, 1, 1);
      } else {
        mesh.scale.set(s, s, zScale);
      }
      const targetGeo = (isWood ? mesh.userData.woodGeo : mesh.userData.baseGeo) as THREE.BufferGeometry | undefined;
      if (targetGeo && mesh.geometry !== targetGeo) {
        mesh.geometry = targetGeo;
      }
    }

    this.requestRender();
  }

  private clearPuzzleMeshes(): void {
    this.activeRot = null;
    this.moveQueue.length = 0;
    this.drag = null;
    this.touchPinch.reset();
    this.controls.enabled = true;
    this.confettiActive = false;
    this.confettiMesh.visible = false;
    this.victoryBounceTime = 0;

    for (const p of this.pieceGroups) {
      this.puzzleContent.remove(p);
      this.pivotGroup.remove(p);
    }
    this.pieceGroups = [];
    this.bodyMeshes = [];
    this.stickerMeshes = [];
    this.hitMeshes = [];
    this.glassInternalsGroups = [];
    if (this.glassInternalsDispose) {
      this.glassInternalsDispose();
      this.glassInternalsDispose = null;
    }

    if (this.coreGroup) {
      this.puzzleContent.remove(this.coreGroup);
      disposeCoreGroup(this.coreGroup);
      this.coreGroup = null;
    }

    if (this.innerCoreMesh) {
      this.puzzleContent.remove(this.innerCoreMesh);
      this.innerCoreMesh.geometry.dispose();
      (this.innerCoreMesh.material as THREE.Material).dispose();
      this.innerCoreMesh = null;
    }

    this.hintVisual.group.visible = false;

    for (const g of this.disposableGeos) g.dispose();
    this.disposableGeos = [];
    this.puzzleContent.position.set(0, 0, 0);
    this.pivotGroup.rotation.set(0, 0, 0);
  }

  public buildPuzzle(shape: PuzzleShape, size: CubeSize): void {
    this.clearPuzzleMeshes();
    this.shape = shape;
    this.size = size;
    this.refreshEnvironmentIntensity();

    if (shape === 'pyraminx') {
      this.buildPyraminxPuzzle();
    } else if (shape === 'sphere') {
      this.buildSpherePuzzle();
    } else if (shape === 'skewb') {
      this.buildSkewbPuzzle();
    } else if (shape === 'megaminx') {
      this.buildMegaminxPuzzle();
    } else {
      this.buildGridPuzzle(shape, size);
    }

    this.setSkin(this.activeSkinId);
    this.cubeRoot.position.y = 0;
    this.cubeRoot.rotation.set(0, 0, 0);
    this.requestRender();
  }

  private buildGridPuzzle(shape: 'cube' | 'cuboid', size: CubeSize): void {
    const isCuboid = shape === 'cuboid';
    const is5x5 = !isCuboid && size === 5;
    const spacing = TOTAL_CUBE_SPAN / size;
    this.halfStep = spacing * 0.5;
    const cubieSize = spacing * 0.962;
    const cornerRadius = cubieSize * 0.095;

    const cubieGeo = new RoundedBoxGeometry(cubieSize, cubieSize, cubieSize, is5x5 ? 5 : 8, cornerRadius);

    const stickerWidth = cubieSize * 0.79;
    const stickerShape = createRoundedRectShape(stickerWidth, stickerWidth, stickerWidth * 0.14);
    const bevelSize = cubieSize * 0.024;
    const stickerGeo = new THREE.ExtrudeGeometry(stickerShape, {
      depth: cubieSize * 0.026,
      bevelEnabled: true,
      bevelThickness: cubieSize * 0.022,
      bevelSize,
      bevelSegments: is5x5 ? 4 : 6,
      curveSegments: is5x5 ? 10 : 18,
    });
    stickerGeo.center();
    normalizeStickerPlanarUVs(stickerGeo, stickerWidth + bevelSize * 2);
    this.disposableGeos.push(cubieGeo, stickerGeo);

    // Realistic CNC helical-spring internal core (untouched; renderOrder = 0)
    const reachXZ = isCuboid ? 1.05 : size === 2 ? 0.74 : size === 4 ? 1.1 : size === 5 ? 1.15 : 1.02;
    const reachY = isCuboid ? 0.64 : reachXZ;
    const radScale = size === 2 ? 0.8 : size >= 4 ? 1.08 : 1.0;
    this.coreGroup = buildCubeCore(this.coreMaterials, reachXZ, reachY, radScale);
    this.puzzleContent.add(this.coreGroup);

    const stickerOffset = cubieSize * 0.5 - cubieSize * 0.002;
    // Outer crystal plate position (0.415 + 0.054 = 0.469, nested cleanly inside the 0.5 solid crystal block)
    const glassInlayOffset = cubieSize * 0.415;
    const solved = createSolvedGridPuzzle(shape, size);

    // Internal GAN/MoYu-style speedcube anatomy (ribs, magnet capsules, brass collars, core stalks)
    // Pilot on Cube 2x2..4x4 so real transmission physically bends & magnifies every detail inside
    const internalsFactory = !isCuboid && size <= 4
      ? createGlassCubieInternalsFactory(cubieSize, this.coreMaterials)
      : null;
    if (internalsFactory) {
      this.glassInternalsDispose = internalsFactory.dispose;
    }

    let pieceIdx = 0;
    let stickerIdx = 0;
    for (const cubieData of solved.cubies) {
      pieceIdx++;
      const group = new THREE.Group();
      group.position.set(
        cubieData.x * this.halfStep,
        cubieData.y * this.halfStep,
        cubieData.z * this.halfStep,
      );
      group.userData.cubieId = cubieData.id;

      // Per-cubie wood UV-shifted variant (uniform grain direction, shared material)
      const bodyWoodGeo = createWoodUvVariantGeometry(cubieGeo, pieceIdx * 13 + size * 7, 0.5);
      this.disposableGeos.push(bodyWoodGeo);

      const bodyMesh = new THREE.Mesh(cubieGeo, this.bodyMaterial);
      bodyMesh.castShadow = !this.isSoftwareGl;
      bodyMesh.receiveShadow = !this.isSoftwareGl;
      // Outer glass/body shell renders AFTER core (0) and colored tiles (1)
      bodyMesh.renderOrder = 2;
      bodyMesh.userData.pieceGroup = group;
      bodyMesh.userData.baseGeo = cubieGeo;
      bodyMesh.userData.woodGeo = bodyWoodGeo;
      group.add(bodyMesh);
      this.bodyMeshes.push(bodyMesh);
      this.hitMeshes.push(bodyMesh);

      if (internalsFactory) {
        const extFaces = Object.keys(cubieData.stickers) as FaceKey[];
        const internals = internalsFactory.buildForCubie(cubieData.x, cubieData.y, cubieData.z, extFaces);
        internals.visible = this.activeSkinId === 'glass' && !isCuboid;
        group.add(internals);
        this.glassInternalsGroups.push(internals);
      }

      for (const [faceKey, colorName] of Object.entries(cubieData.stickers) as [FaceKey, string][]) {
        stickerIdx++;
        const [nx, ny, nz] = FACE_NORMALS[faceKey];
        const stWoodGeo = createWoodUvVariantGeometry(stickerGeo, pieceIdx * 29 + stickerIdx * 11, 0.58);
        this.disposableGeos.push(stWoodGeo);

        const sticker = new THREE.Mesh(stickerGeo, this.stickerMaterials[colorName]);
        const basePos = new THREE.Vector3(nx * stickerOffset, ny * stickerOffset, nz * stickerOffset);
        const inlayPos = new THREE.Vector3(nx * glassInlayOffset, ny * glassInlayOffset, nz * glassInlayOffset);
        sticker.position.copy(basePos);
        sticker.userData.basePos = basePos;
        sticker.userData.inlayPos = inlayPos;
        // Colored tiles render AFTER core (0) and BEFORE outer glass shell (2)
        sticker.renderOrder = 1;

        if (faceKey === 'px') sticker.rotation.y = Math.PI / 2;
        else if (faceKey === 'nx') sticker.rotation.y = -Math.PI / 2;
        else if (faceKey === 'py') sticker.rotation.x = -Math.PI / 2;
        else if (faceKey === 'ny') sticker.rotation.x = Math.PI / 2;
        else if (faceKey === 'nz') sticker.rotation.y = Math.PI;

        sticker.userData.pieceGroup = group;
        sticker.userData.baseGeo = stickerGeo;
        sticker.userData.woodGeo = stWoodGeo;
        group.add(sticker);
        this.stickerMeshes.push(sticker);
        this.hitMeshes.push(sticker);
      }

      this.puzzleContent.add(group);
      this.pieceGroups.push(group);
    }
  }

  private buildPyraminxPuzzle(): void {
    const defs = getPyraminxPieceDefs();
    const solved = createSolvedPyraminx();

    // Realistic 4-axis tetrahedral CNC spider core with coiled springs (untouched; renderOrder = 0)
    this.coreGroup = buildPyraminxCore(this.coreMaterials, 0.94);
    this.puzzleContent.add(this.coreGroup);

    let stickerIdx = 0;
    for (let i = 0; i < defs.length; i++) {
      const def = defs[i];
      const state = solved.pieces[i];
      const group = new THREE.Group();
      group.userData.pyrState = state;
      group.userData.pieceId = def.id;

      const bodyGeo = buildPyraminxPieceBodyGeometry(def, 0.955, PYR_RADIUS);
      const bodyWoodGeo = createWoodUvVariantGeometry(bodyGeo, (i + 1) * 19 + 5, 0.5);
      this.disposableGeos.push(bodyGeo, bodyWoodGeo);

      const bodyMesh = new THREE.Mesh(bodyGeo, this.bodyMaterial);
      bodyMesh.castShadow = !this.isSoftwareGl;
      bodyMesh.receiveShadow = !this.isSoftwareGl;
      // Outer glass/body shell renders AFTER core (0) and colored tiles (1)
      bodyMesh.renderOrder = 2;
      bodyMesh.userData.pieceGroup = group;
      bodyMesh.userData.baseGeo = bodyGeo;
      bodyMesh.userData.woodGeo = bodyWoodGeo;
      group.add(bodyMesh);
      this.bodyMeshes.push(bodyMesh);
      this.hitMeshes.push(bodyMesh);

      for (const faceIdx of def.outerFaces) {
        stickerIdx++;
        const colorName = PYR_FACE_COLORS[faceIdx];
        const { geometry: stGeo, center } = buildPyraminxStickerGeometry(
          def,
          faceIdx,
          0.955,
          0.79,
          0.036,
          PYR_RADIUS,
        );
        const stWoodGeo = createWoodUvVariantGeometry(stGeo, (i + 1) * 37 + stickerIdx * 13, 0.58);
        this.disposableGeos.push(stGeo, stWoodGeo);

        const sticker = new THREE.Mesh(stGeo, this.stickerMaterials[colorName]);
        sticker.position.copy(center);
        // Colored tiles render AFTER core (0) and BEFORE outer glass shell (2)
        sticker.renderOrder = 1;
        sticker.userData.pieceGroup = group;
        sticker.userData.baseGeo = stGeo;
        sticker.userData.woodGeo = stWoodGeo;
        group.add(sticker);
        this.stickerMeshes.push(sticker);
        this.hitMeshes.push(sticker);
      }

      this.puzzleContent.add(group);
      this.pieceGroups.push(group);
    }
  }

  private buildSpherePuzzle(): void {
    const spacing = TOTAL_CUBE_SPAN / 3;
    this.halfStep = spacing * 0.5;

    // Glossy dark inner sphere core keeps seams rich & solid
    const coreGeo = new THREE.SphereGeometry(SPHERE_INNER_RADIUS - 0.015, 32, 24);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x10141d,
      roughness: 0.42,
      metalness: 0.55,
      envMapIntensity: 0.4,
    });
    this.innerCoreMesh = new THREE.Mesh(coreGeo, coreMat);
    this.innerCoreMesh.renderOrder = 0;
    this.puzzleContent.add(this.innerCoreMesh);

    const solved = createSolvedGridPuzzle('sphere', 3);
    let pieceIdx = 0;
    let stickerIdx = 0;

    for (const cubieData of solved.cubies) {
      pieceIdx++;
      const group = new THREE.Group();
      group.position.set(
        cubieData.x * this.halfStep,
        cubieData.y * this.halfStep,
        cubieData.z * this.halfStep,
      );
      group.userData.cubieId = cubieData.id;
      const offset = group.position.clone().negate();

      for (const [faceKey, colorName] of Object.entries(cubieData.stickers) as [FaceKey, string][]) {
        stickerIdx++;
        // Outer curved body wedge for this face cell
        const [bu0, bu1, bv0, bv1] = getSphereCellBounds(
          cubieData.x,
          cubieData.y,
          cubieData.z,
          faceKey,
          0.955,
        );
        const bodyGeo = buildSphericalPatchGeometry(
          faceKey,
          bu0,
          bu1,
          bv0,
          bv1,
          SPHERE_INNER_RADIUS,
          SPHERE_OUTER_RADIUS,
          8,
        );
        bodyGeo.translate(offset.x, offset.y, offset.z);
        const bodyWoodGeo = createWoodUvVariantGeometry(bodyGeo, pieceIdx * 17 + stickerIdx * 5, 0.5);
        this.disposableGeos.push(bodyGeo, bodyWoodGeo);

        const bodyMesh = new THREE.Mesh(bodyGeo, this.bodyMaterial);
        bodyMesh.castShadow = !this.isSoftwareGl;
        bodyMesh.receiveShadow = !this.isSoftwareGl;
        bodyMesh.renderOrder = 2;
        bodyMesh.userData.pieceGroup = group;
        bodyMesh.userData.baseGeo = bodyGeo;
        bodyMesh.userData.woodGeo = bodyWoodGeo;
        group.add(bodyMesh);
        this.bodyMeshes.push(bodyMesh);
        this.hitMeshes.push(bodyMesh);

        // Raised curved spherical sticker patch
        const [su0, su1, sv0, sv1] = getSphereCellBounds(
          cubieData.x,
          cubieData.y,
          cubieData.z,
          faceKey,
          0.79,
        );
        const stGeo = buildSphericalPatchGeometry(
          faceKey,
          su0,
          su1,
          sv0,
          sv1,
          SPHERE_OUTER_RADIUS - 0.004,
          SPHERE_OUTER_RADIUS + SPHERE_STICKER_THICKNESS,
          8,
        );
        stGeo.translate(offset.x, offset.y, offset.z);
        const stWoodGeo = createWoodUvVariantGeometry(stGeo, pieceIdx * 31 + stickerIdx * 11, 0.58);
        this.disposableGeos.push(stGeo, stWoodGeo);

        const sticker = new THREE.Mesh(stGeo, this.stickerMaterials[colorName]);
        sticker.renderOrder = 1;
        sticker.userData.pieceGroup = group;
        sticker.userData.baseGeo = stGeo;
        sticker.userData.woodGeo = stWoodGeo;
        group.add(sticker);
        this.stickerMeshes.push(sticker);
        this.hitMeshes.push(sticker);
      }

      this.puzzleContent.add(group);
      this.pieceGroups.push(group);
    }
  }

  private buildSkewbPuzzle(): void {
    const defs = getSkewbPieceDefs();
    const solved = createSolvedSkewb();
    const outerBox = createBoxPolyhedron(1.38, true);

    this.coreGroup = buildCubeCore(this.coreMaterials, 0.84, 0.84, 0.82);
    this.puzzleContent.add(this.coreGroup);

    const cutVecs = SKEWB_CUT_NORMALS.map((n) => new THREE.Vector3(n[0], n[1], n[2]));
    let stickerIdx = 0;

    for (let i = 0; i < defs.length; i++) {
      const def = defs[i];
      const state = solved.pieces[i];
      let faces = outerBox;
      for (let k = 0; k < 4; k++) {
        // Keep dot(p, cutNormal * planeSign) >= 0  <=>  dot(p, -cutNormal * planeSign) <= 0
        const n = cutVecs[k].clone().multiplyScalar(-def.planeSigns[k]);
        faces = clipPolyhedronByPlane(faces, n, 0);
      }
      if (faces.length === 0) continue;

      const center = computePolyhedronCentroid(faces);
      const shrink = 0.968;
      const bodyGeo = buildPolyhedronGeometry(faces, shrink, center);
      const bodyWoodGeo = createWoodUvVariantGeometry(bodyGeo, (i + 1) * 19 + 7, 0.5);
      this.disposableGeos.push(bodyGeo, bodyWoodGeo);

      const group = new THREE.Group();
      group.userData.skewbState = state;
      group.userData.pieceId = def.id;

      const bodyMesh = new THREE.Mesh(bodyGeo, this.bodyMaterial);
      bodyMesh.castShadow = !this.isSoftwareGl;
      bodyMesh.receiveShadow = !this.isSoftwareGl;
      bodyMesh.renderOrder = 2;
      bodyMesh.userData.pieceGroup = group;
      bodyMesh.userData.baseGeo = bodyGeo;
      bodyMesh.userData.woodGeo = bodyWoodGeo;
      group.add(bodyMesh);
      this.bodyMeshes.push(bodyMesh);
      this.hitMeshes.push(bodyMesh);

      for (const face of faces) {
        if (typeof face.tag !== 'string') continue;
        const fk = face.tag as FaceKey;
        const colorName = state.stickers[fk];
        if (!colorName) continue;
        stickerIdx++;
        const stGeo = buildPolygonStickerGeometry(face, shrink, center, 0.8, 0.032);
        const stWoodGeo = createWoodUvVariantGeometry(stGeo, (i + 1) * 37 + stickerIdx * 13, 0.58);
        this.disposableGeos.push(stGeo, stWoodGeo);

        const sticker = new THREE.Mesh(stGeo, this.stickerMaterials[colorName]);
        sticker.renderOrder = 1;
        sticker.userData.pieceGroup = group;
        sticker.userData.baseGeo = stGeo;
        sticker.userData.woodGeo = stWoodGeo;
        group.add(sticker);
        this.stickerMeshes.push(sticker);
        this.hitMeshes.push(sticker);
      }

      this.puzzleContent.add(group);
      this.pieceGroups.push(group);
    }
  }

  private buildMegaminxPuzzle(): void {
    const defs = getMegaminxPieceDefs();
    const solved = createSolvedMegaminx();
    const normalVecs = MEGAMINX_FACE_NORMALS.map((n) => new THREE.Vector3(n[0], n[1], n[2]));

    // Build exact outer regular dodecahedron with face index tags 0..11
    let outerDodec = createBoxPolyhedron(3.0, false);
    for (let f = 0; f < 12; f++) {
      outerDodec = clipPolyhedronByPlane(outerDodec, normalVecs[f], MEGAMINX_RADIUS, f);
    }

    // Dark anodized spherical inner core visible subtly through seams
    const coreGeo = new THREE.SphereGeometry(MEGAMINX_RADIUS * 0.72, 28, 20);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x10141d,
      roughness: 0.45,
      metalness: 0.55,
      envMapIntensity: 0.35,
    });
    this.innerCoreMesh = new THREE.Mesh(coreGeo, coreMat);
    this.innerCoreMesh.renderOrder = 0;
    this.puzzleContent.add(this.innerCoreMesh);

    const cutD = MEGAMINX_RADIUS * MEGAMINX_CUT_RATIO;
    let stickerIdx = 0;

    for (let i = 0; i < defs.length; i++) {
      const def = defs[i];
      const state = solved.pieces[i];
      let faces = outerDodec;

      for (let f = 0; f < 12; f++) {
        if (def.faces.includes(f)) {
          // Keep dot(p, n_f) >= cutD  <=>  dot(p, -n_f) <= -cutD
          faces = clipPolyhedronByPlane(faces, normalVecs[f].clone().negate(), -cutD);
        } else {
          // Keep dot(p, n_f) <= cutD
          faces = clipPolyhedronByPlane(faces, normalVecs[f], cutD);
        }
      }
      if (faces.length === 0) continue;

      const center = computePolyhedronCentroid(faces);
      const shrink = 0.96;
      const bodyGeo = buildPolyhedronGeometry(faces, shrink, center);
      const bodyWoodGeo = createWoodUvVariantGeometry(bodyGeo, (i + 1) * 23 + 3, 0.5);
      this.disposableGeos.push(bodyGeo, bodyWoodGeo);

      const group = new THREE.Group();
      group.userData.megaState = state;
      group.userData.pieceId = def.id;

      const bodyMesh = new THREE.Mesh(bodyGeo, this.bodyMaterial);
      bodyMesh.castShadow = !this.isSoftwareGl;
      bodyMesh.receiveShadow = !this.isSoftwareGl;
      bodyMesh.renderOrder = 2;
      bodyMesh.userData.pieceGroup = group;
      bodyMesh.userData.baseGeo = bodyGeo;
      bodyMesh.userData.woodGeo = bodyWoodGeo;
      group.add(bodyMesh);
      this.bodyMeshes.push(bodyMesh);
      this.hitMeshes.push(bodyMesh);

      for (const face of faces) {
        if (typeof face.tag !== 'number') continue;
        const colorName = MEGAMINX_FACE_COLORS[face.tag];
        stickerIdx++;
        const stGeo = buildPolygonStickerGeometry(face, shrink, center, 0.78, 0.03);
        const stWoodGeo = createWoodUvVariantGeometry(stGeo, (i + 1) * 41 + stickerIdx * 9, 0.58);
        this.disposableGeos.push(stGeo, stWoodGeo);

        const sticker = new THREE.Mesh(stGeo, this.stickerMaterials[colorName]);
        sticker.renderOrder = 1;
        sticker.userData.pieceGroup = group;
        sticker.userData.baseGeo = stGeo;
        sticker.userData.woodGeo = stWoodGeo;
        group.add(sticker);
        this.stickerMeshes.push(sticker);
        this.hitMeshes.push(sticker);
      }

      this.puzzleContent.add(group);
      this.pieceGroups.push(group);
    }
  }

  public setPhase(phase: GamePhase): void {
    const prev = this.phase;
    this.phase = phase;
    this.pedestalGroup.visible = phase === 'title';

    if (phase === 'title') {
      this.targetOffset.set(0, -0.35, 0);
      const pos = getBaseCameraPos(this.shape, 'title').clone();
      if (this.camera.aspect < 1) {
        pos.multiplyScalar(Math.min(1.75, 1.02 / this.camera.aspect));
      }
      this.cameraTargetPos = pos;
      this.cubeRoot.position.y = 0;
    } else if (prev === 'title' && phase === 'playing') {
      this.targetOffset.set(0, 0, 0);
      this.cubeRoot.rotation.set(0, 0, 0);
      const pos = getBaseCameraPos(this.shape, 'playing').clone();
      if (this.camera.aspect < 1) {
        pos.multiplyScalar(Math.min(1.75, 1.02 / this.camera.aspect));
      }
      this.cameraTargetPos = pos;
    }
    if (phase !== 'playing' && this.drag) {
      this.cancelDrag();
    }
    this.requestRender();
  }

  public resetCamera(): void {
    const pos = getBaseCameraPos(this.shape, this.phase).clone();
    if (this.camera.aspect < 1) {
      pos.multiplyScalar(Math.min(1.75, 1.02 / this.camera.aspect));
    }
    this.cameraTargetPos = pos;
    this.requestRender();
  }

  public zoomBy(factor: number): void {
    const basePos = this.cameraTargetPos ?? this.camera.position;
    const offset = basePos.clone().sub(this.controls.target);
    const nextDist = THREE.MathUtils.clamp(
      offset.length() * factor,
      this.controls.minDistance,
      this.controls.maxDistance,
    );
    offset.setLength(nextDist);
    this.cameraTargetPos = this.controls.target.clone().add(offset);
    this.requestRender();
  }

  public enqueueMoves(
    moves: PuzzleMove[],
    options: { duration?: number; silent?: boolean; source?: MoveSource } = {},
  ): void {
    const duration = options.duration ?? 0.2;
    const silent = options.silent ?? false;
    const source = options.source ?? 'player';
    for (const move of moves) {
      this.moveQueue.push({ move, duration, silent, source });
    }
    this.startNextMoveIfIdle();
    this.requestRender();
  }

  public highlightLayer(move: PuzzleMove): void {
    if (move.kind === 'pyraminx') {
      const axisVec = getPyrAxisVector(move.axis, _vec3A).clone();
      const pos = axisVec.clone().multiplyScalar(move.layer === 'tip' ? 1.48 : 0.36);
      this.hintVisual.show({
        axisDir: axisVec,
        position: pos,
        radius: move.layer === 'tip' ? 0.94 : 1.84,
        dir: move.dir,
      });
    } else if (move.kind === 'skewb') {
      const axisVec = getSkewbAxisVector(move.axisIndex, _vec3A).clone();
      const pos = axisVec.clone().multiplyScalar(0.42);
      this.hintVisual.show({
        axisDir: axisVec,
        position: pos,
        radius: 2.12,
        dir: move.dir,
      });
    } else if (move.kind === 'megaminx') {
      const axisVec = getMegaminxAxisVector(move.faceIndex, _vec3A).clone();
      const pos = axisVec.clone().multiplyScalar(MEGAMINX_RADIUS * 0.88);
      this.hintVisual.show({
        axisDir: axisVec,
        position: pos,
        radius: 1.66,
        dir: move.dir,
      });
    } else {
      const axisVec = getAxisVector(move.axis).clone();
      const pos = axisVec.clone().multiplyScalar(move.layer * this.halfStep);
      const radius =
        this.shape === 'sphere'
          ? 1.92
          : this.shape === 'cuboid' && move.axis === 'y'
            ? 2.28
            : 2.2;
      this.hintVisual.show({
        axisDir: axisVec,
        position: pos,
        radius,
        dir: move.dir,
        halfTurn: move.quarterTurns === 2,
      });
    }
    this.requestRender();
  }

  public triggerVictoryBurst(): void {
    this.confettiActive = true;
    this.confettiTime = 0;
    this.victoryBounceTime = 0.9;
    this.confettiMesh.visible = true;

    for (let i = 0; i < CONFETTI_COUNT; i++) {
      const i3 = i * 3;
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.6 + Math.random() * 4.4;
      this.confettiPos[i3] = (Math.random() - 0.5) * 0.9;
      this.confettiPos[i3 + 1] = 0.2 + Math.random() * 0.9;
      this.confettiPos[i3 + 2] = (Math.random() - 0.5) * 0.9;

      this.confettiVel[i3] = Math.cos(angle) * speed;
      this.confettiVel[i3 + 1] = 3.8 + Math.random() * 4.2;
      this.confettiVel[i3 + 2] = Math.sin(angle) * speed;

      this.confettiRot[i3] = Math.random() * Math.PI;
      this.confettiRot[i3 + 1] = Math.random() * Math.PI;
      this.confettiRot[i3 + 2] = Math.random() * Math.PI;

      this.confettiSpin[i3] = (Math.random() - 0.5) * 10;
      this.confettiSpin[i3 + 1] = (Math.random() - 0.5) * 10;
      this.confettiSpin[i3 + 2] = (Math.random() - 0.5) * 10;
    }
    this.requestRender();
  }

  public isBusy(): boolean {
    return this.activeRot !== null || this.moveQueue.length > 0 || this.drag !== null;
  }

  private getScaledCoord(group: THREE.Group, axis: Axis): number {
    const val = axis === 'x' ? group.position.x : axis === 'y' ? group.position.y : group.position.z;
    return Math.round(val / this.halfStep);
  }

  private getCubeLayerPieces(axis: Axis, layer: number): THREE.Group[] {
    return this.pieceGroups.filter((g) => this.getScaledCoord(g, axis) === layer);
  }

  private getPyrSlicePieces(axis: PyraminxAxis, layer: PyraminxLayer): THREE.Group[] {
    return this.pieceGroups.filter((g) => {
      const st = g.userData.pyrState as PyraminxPieceState | undefined;
      return st ? isPieceInPyraminxSlice(st, axis, layer) : false;
    });
  }

  private getSkewbSlicePieces(axisIndex: number): THREE.Group[] {
    return this.pieceGroups.filter((g) => {
      const st = g.userData.skewbState as SkewbPieceState | undefined;
      return st ? isPieceInSkewbSlice(st, axisIndex) : false;
    });
  }

  private getMegaminxSlicePieces(faceIndex: number): THREE.Group[] {
    return this.pieceGroups.filter((g) => {
      const st = g.userData.megaState as MegaminxPieceState | undefined;
      return st ? isPieceInMegaminxSlice(st, faceIndex) : false;
    });
  }

  private startNextMoveIfIdle(): void {
    if (this.activeRot || this.drag || this.moveQueue.length === 0) return;
    const item = this.moveQueue.shift()!;
    const { move, duration, silent, source } = item;

    this.pivotGroup.rotation.set(0, 0, 0);

    if (move.kind === 'pyraminx') {
      const pieces = this.getPyrSlicePieces(move.axis, move.layer);
      for (const p of pieces) this.pivotGroup.attach(p);
      this.activeRot = {
        kind: 'pyraminx',
        axis: move.axis,
        layer: move.layer,
        dir: move.dir,
        notation: move.notation ?? formatPyraminxNotation(move),
        startAngle: 0,
        targetAngle: move.dir * ((2 * Math.PI) / 3),
        duration,
        elapsed: 0,
        commit: true,
        silent,
        source,
        pieces,
      };
      if (!silent) this.callbacks.onMoveStart?.(duration, source);
      return;
    }

    if (move.kind === 'skewb') {
      const pieces = this.getSkewbSlicePieces(move.axisIndex);
      for (const p of pieces) this.pivotGroup.attach(p);
      this.activeRot = {
        kind: 'skewb',
        axisIndex: move.axisIndex,
        dir: move.dir,
        notation: move.notation ?? formatSkewbNotation(move),
        startAngle: 0,
        targetAngle: move.dir * ((2 * Math.PI) / 3),
        duration,
        elapsed: 0,
        commit: true,
        silent,
        source,
        pieces,
      };
      if (!silent) this.callbacks.onMoveStart?.(duration, source);
      return;
    }

    if (move.kind === 'megaminx') {
      const pieces = this.getMegaminxSlicePieces(move.faceIndex);
      for (const p of pieces) this.pivotGroup.attach(p);
      this.activeRot = {
        kind: 'megaminx',
        faceIndex: move.faceIndex,
        dir: move.dir,
        notation: move.notation ?? formatMegaminxNotation(move),
        startAngle: 0,
        targetAngle: move.dir * ((2 * Math.PI) / 5),
        duration,
        elapsed: 0,
        commit: true,
        silent,
        source,
        pieces,
      };
      if (!silent) this.callbacks.onMoveStart?.(duration, source);
      return;
    }

    const qt: 1 | 2 = move.quarterTurns ?? 1;
    const pieces = this.getCubeLayerPieces(move.axis, move.layer);
    for (const p of pieces) this.pivotGroup.attach(p);
    this.activeRot = {
      kind: 'cube',
      axis: move.axis,
      layer: move.layer,
      dir: move.dir,
      quarterTurns: qt,
      notation: move.notation ?? formatMoveNotation(move, this.size, this.shape),
      startAngle: 0,
      targetAngle: move.dir * (Math.PI / 2) * qt,
      duration,
      elapsed: 0,
      commit: true,
      silent,
      source,
      pieces,
    };
    if (!silent) this.callbacks.onMoveStart?.(duration, source);
  }

  private finishActiveRotation(): void {
    if (!this.activeRot) return;
    const rot = this.activeRot;
    this.activeRot = null;

    this.pivotGroup.rotation.set(0, 0, 0);
    if (rot.kind === 'pyraminx') {
      const axisVec = getPyrAxisVector(rot.axis, _vec3A);
      this.pivotGroup.rotateOnAxis(axisVec, rot.targetAngle);
      this.pivotGroup.updateMatrixWorld(true);

      const axisIdx = PYR_AXIS_INDEX[rot.axis];
      for (const p of rot.pieces) {
        this.puzzleContent.attach(p);
        if (rot.commit) {
          const st = p.userData.pyrState as PyraminxPieceState;
          const nextVerts = st.vertices.map((v) => permuteBary(v, axisIdx, rot.dir));
          const mins: [number, number, number, number] = [3, 3, 3, 3];
          for (const v of nextVerts) {
            for (let i = 0; i < 4; i++) if (v[i] < mins[i]) mins[i] = v[i];
          }
          const nextStickers: Partial<Record<number, typeof st.stickers[number]>> = {};
          for (const [kStr, col] of Object.entries(st.stickers)) {
            if (!col) continue;
            nextStickers[permuteIndex(Number(kStr), axisIdx, rot.dir)] = col;
          }
          st.vertices = nextVerts;
          st.axisLevel = mins;
          st.stickers = nextStickers;
        }
      }
      this.pivotGroup.rotation.set(0, 0, 0);

      if (!rot.silent) {
        if (rot.commit) {
          const committed: PyraminxMove = {
            kind: 'pyraminx',
            axis: rot.axis,
            layer: rot.layer,
            dir: rot.dir,
            notation: rot.notation,
          };
          this.callbacks.onMoveCommitted(committed, rot.source);
        } else {
          this.callbacks.onMoveCanceled?.();
        }
      }
    } else if (rot.kind === 'skewb') {
      const axisVec = getSkewbAxisVector(rot.axisIndex, _vec3A);
      this.pivotGroup.rotateOnAxis(axisVec, rot.targetAngle);
      this.pivotGroup.updateMatrixWorld(true);

      const axis = SKEWB_CORNER_DIRS[rot.axisIndex];
      const angle = rot.dir * ((2 * Math.PI) / 3);
      for (const p of rot.pieces) {
        this.puzzleContent.attach(p);
        if (rot.commit) {
          const st = p.userData.skewbState as SkewbPieceState;
          const r = rotateVecAroundAxis(st.anchor, axis, angle);
          st.anchor = [Math.round(r[0]), Math.round(r[1]), Math.round(r[2])];
          const nextStickers: Partial<Record<FaceKey, typeof st.stickers[FaceKey]>> = {};
          for (const [fk, col] of Object.entries(st.stickers) as [FaceKey, typeof st.stickers[FaceKey]][]) {
            if (!col) continue;
            const fn: [number, number, number] = FACE_NORMALS[fk];
            nextStickers[snapToFaceKey(rotateVecAroundAxis(fn, axis, angle))] = col;
          }
          st.stickers = nextStickers;
        }
      }
      this.pivotGroup.rotation.set(0, 0, 0);

      if (!rot.silent) {
        if (rot.commit) {
          const committed: SkewbMove = {
            kind: 'skewb',
            axisIndex: rot.axisIndex,
            dir: rot.dir,
            notation: rot.notation,
          };
          this.callbacks.onMoveCommitted(committed, rot.source);
        } else {
          this.callbacks.onMoveCanceled?.();
        }
      }
    } else if (rot.kind === 'megaminx') {
      const axisVec = getMegaminxAxisVector(rot.faceIndex, _vec3A);
      this.pivotGroup.rotateOnAxis(axisVec, rot.targetAngle);
      this.pivotGroup.updateMatrixWorld(true);

      const axis = MEGAMINX_FACE_NORMALS[rot.faceIndex];
      const angle = rot.dir * ((2 * Math.PI) / 5);
      for (const p of rot.pieces) {
        this.puzzleContent.attach(p);
        if (rot.commit) {
          const st = p.userData.megaState as MegaminxPieceState;
          st.faces = st.faces.map((f) =>
            snapToMegaminxFace(rotateVecAroundAxis(MEGAMINX_FACE_NORMALS[f], axis, angle)),
          );
          const nextStickers: Partial<Record<number, typeof st.stickers[number]>> = {};
          for (const [fStr, col] of Object.entries(st.stickers)) {
            if (!col) continue;
            nextStickers[
              snapToMegaminxFace(rotateVecAroundAxis(MEGAMINX_FACE_NORMALS[Number(fStr)], axis, angle))
            ] = col;
          }
          st.stickers = nextStickers;
        }
      }
      this.pivotGroup.rotation.set(0, 0, 0);

      if (!rot.silent) {
        if (rot.commit) {
          const committed: MegaminxMove = {
            kind: 'megaminx',
            faceIndex: rot.faceIndex,
            dir: rot.dir,
            notation: rot.notation,
          };
          this.callbacks.onMoveCommitted(committed, rot.source);
        } else {
          this.callbacks.onMoveCanceled?.();
        }
      }
    } else {
      this.pivotGroup.rotateOnAxis(getAxisVector(rot.axis), rot.targetAngle);
      this.pivotGroup.updateMatrixWorld(true);

      for (const p of rot.pieces) {
        this.puzzleContent.attach(p);
        p.position.set(
          Math.round(p.position.x / this.halfStep) * this.halfStep,
          Math.round(p.position.y / this.halfStep) * this.halfStep,
          Math.round(p.position.z / this.halfStep) * this.halfStep,
        );
        snapQuaternionToOrthogonal(p.quaternion);
      }
      this.pivotGroup.rotation.set(0, 0, 0);

      if (!rot.silent) {
        if (rot.commit) {
          const committed: CubeMove = {
            axis: rot.axis,
            layer: rot.layer,
            dir: rot.dir,
            quarterTurns: rot.quarterTurns,
            notation: rot.notation,
          };
          this.callbacks.onMoveCommitted(committed, rot.source);
        } else {
          this.callbacks.onMoveCanceled?.();
        }
      }
    }

    this.startNextMoveIfIdle();
  }

  private updatePointerNdc(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
  }

  /**
   * Returns true when the camera is zoomed in closely enough that slow single-finger drags
   * directly on the puzzle surface orbit the camera for close inspection while fast swipes still turn layers.
   */
  private isCloseInspectZoom(): boolean {
    const dist = this.camera.position.distanceTo(this.controls.target);
    const aspect = Math.max(this.camera.aspect, 0.35);
    const basePos = getBaseCameraPos(this.shape, 'playing');
    const fitScale = aspect < 1 ? Math.min(1.65, 1.02 / aspect) : 1.0;
    const threshold = basePos.length() * fitScale * CLOSE_INSPECT_ZOOM_RATIO;
    return dist <= threshold;
  }

  private orbitCameraByScreenDelta(deltaX: number, deltaY: number): void {
    const height = Math.max(this.renderer.domElement.clientHeight, 1);
    const rotSpeed = 0.85 * this.controls.rotateSpeed;
    const dTheta = (2 * Math.PI * deltaX * rotSpeed) / height;
    const dPhi = (2 * Math.PI * deltaY * rotSpeed) / height;

    _vec3A.copy(this.camera.position).sub(this.controls.target);
    _spherical.setFromVector3(_vec3A);
    _spherical.theta -= dTheta;
    _spherical.phi = Math.max(
      this.controls.minPolarAngle + 0.01,
      Math.min(this.controls.maxPolarAngle - 0.01, _spherical.phi - dPhi),
    );
    _vec3A.setFromSpherical(_spherical);
    this.camera.position.copy(this.controls.target).add(_vec3A);
    this.camera.lookAt(this.controls.target);
    this.controls.update();
    this.requestRender();
  }

  private handlePointerDown = (e: PointerEvent): void => {
    const isTouch = e.pointerType === 'touch';
    if (isTouch) {
      const pinch = this.touchPinch.onPointerDown(e.pointerId, e.clientX, e.clientY);
      if (pinch.blockFaceDrag) {
        this.cancelDrag(false);
        this.controls.enabled = false;
        this.cameraTargetPos = null;
        this.requestRender();
        return;
      }
    }

    if (
      (!isTouch && e.button !== 0) ||
      (isTouch && e.button !== 0 && e.button !== -1) ||
      this.phase !== 'playing' ||
      this.activeRot ||
      this.moveQueue.length > 0
    ) {
      return;
    }

    this.updatePointerNdc(e.clientX, e.clientY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
    if (hits.length === 0) {
      this.closeDrag = null;
      return;
    }

    // Close-up inspect mode: defer decision until drag speed is known
    // Slow deliberate drag -> orbit cube smoothly; fast flick/swipe -> turn the face even up close!
    this.closeDrag = this.isCloseInspectZoom()
      ? {
          pointerId: e.pointerId,
          mode: 'pending',
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastY: e.clientY,
          startMs: performance.now(),
          isTouch,
        }
      : null;

    const hit = hits[0];
    const pieceGroup = hit.object.userData.pieceGroup as THREE.Group | undefined;
    if (!pieceGroup || !hit.face) {
      this.closeDrag = null;
      return;
    }

    _vec3A.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
    _mat4.copy(this.puzzleContent.matrixWorld).invert();
    _vec3A.transformDirection(_mat4).normalize();

    this.controls.enabled = false;
    this.cameraTargetPos = null;

    if (this.shape === 'pyraminx') {
      const pieceState = pieceGroup.userData.pyrState as PyraminxPieceState;
      let bestNormal = new THREE.Vector3(...PYR_FACE_NORMALS[0]);
      let bestDot = -Infinity;
      for (const fn of PYR_FACE_NORMALS) {
        const d = _vec3A.x * fn[0] + _vec3A.y * fn[1] + _vec3A.z * fn[2];
        if (d > bestDot) {
          bestDot = d;
          bestNormal.set(fn[0], fn[1], fn[2]);
        }
      }
      this.drag = {
        kind: 'pyraminx',
        pointerId: e.pointerId,
        pieceGroup,
        pieceState,
        hitNormal: bestNormal,
        hitPoint: hit.point.clone(),
        startX: e.clientX,
        startY: e.clientY,
        lockedAxis: null,
        lockedLayer: 'body',
        screenTangent: new THREE.Vector2(),
        dragAngle: 0,
        lastTickAngle: 0,
        lastMoveMs: performance.now(),
        crossedThreshold: false,
        pivotPieces: [],
        isTouch,
      };
      return;
    }

    if (this.shape === 'skewb') {
      const pieceState = pieceGroup.userData.skewbState as SkewbPieceState;
      const ax = Math.abs(_vec3A.x);
      const ay = Math.abs(_vec3A.y);
      const az = Math.abs(_vec3A.z);
      const snappedNormal = new THREE.Vector3(
        ax >= ay && ax >= az ? Math.sign(_vec3A.x) : 0,
        ay > ax && ay >= az ? Math.sign(_vec3A.y) : 0,
        az > ax && az > ay ? Math.sign(_vec3A.z) : 0,
      );
      this.drag = {
        kind: 'skewb',
        pointerId: e.pointerId,
        pieceGroup,
        pieceState,
        hitNormal: snappedNormal,
        hitPoint: hit.point.clone(),
        startX: e.clientX,
        startY: e.clientY,
        lockedAxisIndex: null,
        screenTangent: new THREE.Vector2(),
        dragAngle: 0,
        lastTickAngle: 0,
        lastMoveMs: performance.now(),
        crossedThreshold: false,
        pivotPieces: [],
        isTouch,
      };
      return;
    }

    if (this.shape === 'megaminx') {
      const pieceState = pieceGroup.userData.megaState as MegaminxPieceState;
      let bestNormal = new THREE.Vector3(...MEGAMINX_FACE_NORMALS[0]);
      let bestDot = -Infinity;
      for (const fn of MEGAMINX_FACE_NORMALS) {
        const d = _vec3A.x * fn[0] + _vec3A.y * fn[1] + _vec3A.z * fn[2];
        if (d > bestDot) {
          bestDot = d;
          bestNormal.set(fn[0], fn[1], fn[2]);
        }
      }
      this.drag = {
        kind: 'megaminx',
        pointerId: e.pointerId,
        pieceGroup,
        pieceState,
        hitNormal: bestNormal,
        hitPoint: hit.point.clone(),
        startX: e.clientX,
        startY: e.clientY,
        lockedFaceIndex: null,
        screenTangent: new THREE.Vector2(),
        dragAngle: 0,
        lastTickAngle: 0,
        lastMoveMs: performance.now(),
        crossedThreshold: false,
        pivotPieces: [],
        isTouch,
      };
      return;
    }

    const ax = Math.abs(_vec3A.x);
    const ay = Math.abs(_vec3A.y);
    const az = Math.abs(_vec3A.z);
    const snappedNormal = new THREE.Vector3(
      ax >= ay && ax >= az ? Math.sign(_vec3A.x) : 0,
      ay > ax && ay >= az ? Math.sign(_vec3A.y) : 0,
      az > ax && az > ay ? Math.sign(_vec3A.z) : 0,
    );

    this.drag = {
      kind: 'cube',
      pointerId: e.pointerId,
      pieceGroup,
      cubieCoords: [
        this.getScaledCoord(pieceGroup, 'x'),
        this.getScaledCoord(pieceGroup, 'y'),
        this.getScaledCoord(pieceGroup, 'z'),
      ],
      hitNormal: snappedNormal,
      hitPoint: hit.point.clone(),
      startX: e.clientX,
      startY: e.clientY,
      lockedAxis: null,
      lockedLayer: 0,
      lockedQuarterTurns: 1,
      screenTangent: new THREE.Vector2(),
      dragAngle: 0,
      lastTickAngle: 0,
      lastMoveMs: performance.now(),
      crossedThreshold: false,
      pivotPieces: [],
      isTouch,
    };
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      const pinchMove = this.touchPinch.onPointerMove(e.pointerId, e.clientX, e.clientY);
      if (pinchMove) {
        this.cameraTargetPos = null;
        _vec3A.copy(this.camera.position).sub(this.controls.target);
        const currDist = _vec3A.length();
        const nextDist = computeZoomDistance(
          currDist,
          pinchMove.prevDistance,
          pinchMove.nextDistance,
          this.controls.minDistance,
          this.controls.maxDistance,
        );
        if (currDist > 1e-4) {
          _vec3A.multiplyScalar(nextDist / currDist);
          this.camera.position.copy(this.controls.target).add(_vec3A);
          this.controls.update();
          this.requestRender();
        }
        return;
      }
      if (this.touchPinch.isPinching) return;
    }

    if (this.closeDrag && e.pointerId === this.closeDrag.pointerId) {
      const cd = this.closeDrag;
      if (cd.mode === 'orbit') {
        this.orbitCameraByScreenDelta(e.clientX - cd.lastX, e.clientY - cd.lastY);
        cd.lastX = e.clientX;
        cd.lastY = e.clientY;
        return;
      }
      const decision = classifyCloseDragGesture(
        e.clientX - cd.startX,
        e.clientY - cd.startY,
        performance.now() - cd.startMs,
        cd.isTouch,
      );
      if (decision === 'pending') return;
      if (decision === 'orbit') {
        cd.mode = 'orbit';
        this.drag = null;
        this.orbitCameraByScreenDelta(e.clientX - cd.lastX, e.clientY - cd.lastY);
        cd.lastX = e.clientX;
        cd.lastY = e.clientY;
        return;
      }
      // Fast swipe flick: clear closeDrag and proceed immediately with normal face rotation
      this.closeDrag = null;
    }

    if (!this.drag || e.pointerId !== this.drag.pointerId) return;

    const dx = e.clientX - this.drag.startX;
    const dy = e.clientY - this.drag.startY;
    const dist = Math.hypot(dx, dy);
    const dragLockThreshold = this.drag.isTouch ? 14 : 9;
    const rect = this.renderer.domElement.getBoundingClientRect();

    if (this.drag.kind === 'pyraminx') {
      const d = this.drag;
      if (!d.lockedAxis) {
        if (dist < dragLockThreshold) return;
        const st = d.pieceState;
        const candidates: Array<{ axis: PyraminxAxis; layer: PyraminxLayer }> = [];
        for (let i = 0; i < 4; i++) {
          const axName = PYR_INDEX_AXIS[i];
          if (st.type === 'tip' && st.axisLevel[i] >= 2) {
            candidates.push({ axis: axName, layer: 'tip' });
          } else if (st.type !== 'tip' && st.axisLevel[i] >= 1) {
            candidates.push({ axis: axName, layer: 'body' });
          }
        }
        if (candidates.length === 0) return;

        let best = candidates[0];
        let bestScore = -1;
        const bestScreenDir = new THREE.Vector2(1, 0);

        for (const cand of candidates) {
          const av = getPyrAxisVector(cand.axis, _vec3C);
          _vec3B.crossVectors(av, d.hitNormal);
          if (_vec3B.lengthSq() < 1e-4) continue;
          _vec3B.normalize();

          _vec3A.copy(d.hitPoint).project(this.camera);
          const p2 = d.hitPoint.clone().addScaledVector(_vec3B, 0.5).project(this.camera);
          const sx = ((p2.x - _vec3A.x) * rect.width) / 2;
          const sy = (-(p2.y - _vec3A.y) * rect.height) / 2;
          const sLen = Math.hypot(sx, sy);
          if (sLen < 1e-4) continue;
          const ux = sx / sLen;
          const uy = sy / sLen;
          const score = Math.abs(dx * ux + dy * uy);
          if (score > bestScore) {
            bestScore = score;
            best = cand;
            bestScreenDir.set(ux, uy);
          }
        }

        d.lockedAxis = best.axis;
        d.lockedLayer = best.layer;
        d.screenTangent.copy(bestScreenDir);
        const slicePieces = this.getPyrSlicePieces(best.axis, best.layer);
        d.pivotPieces = slicePieces;
        d.lastMoveMs = performance.now();
        this.pivotGroup.rotation.set(0, 0, 0);
        for (const p of slicePieces) this.pivotGroup.attach(p);
        this.callbacks.onDragEngage?.();
      }

      const proj = dx * d.screenTangent.x + dy * d.screenTangent.y;
      const angle = THREE.MathUtils.clamp(proj / 120, (-2 * Math.PI) / 3, (2 * Math.PI) / 3);
      const nowMs = performance.now();
      const dtSec = Math.max(0.008, (nowMs - d.lastMoveMs) / 1000);
      const speed01 = Math.min(1, Math.abs(angle - d.dragAngle) / (dtSec * 6.0));
      d.lastMoveMs = nowMs;
      d.dragAngle = angle;

      const overThreshold = Math.abs(angle) >= 0.22;
      if (overThreshold && !d.crossedThreshold) {
        d.crossedThreshold = true;
        d.lastTickAngle = angle;
        this.callbacks.onDragTick?.(speed01, true);
      } else {
        if (!overThreshold) d.crossedThreshold = false;
        if (Math.abs(angle - d.lastTickAngle) >= 0.24) {
          d.lastTickAngle = angle;
          this.callbacks.onDragTick?.(speed01, false);
        }
      }

      this.pivotGroup.rotation.set(0, 0, 0);
      this.pivotGroup.rotateOnAxis(getPyrAxisVector(d.lockedAxis, _vec3A), angle);
      this.requestRender();
      return;
    }

    if (this.drag.kind === 'skewb') {
      const d = this.drag;
      if (d.lockedAxisIndex === null) {
        if (dist < dragLockThreshold) return;
        const candidates: number[] = [];
        for (let i = 0; i < 8; i++) {
          if (isPieceInSkewbSlice(d.pieceState, i)) candidates.push(i);
        }
        if (candidates.length === 0) return;

        let bestIdx = candidates[0];
        let bestScore = -1;
        const bestScreenDir = new THREE.Vector2(1, 0);

        for (const idx of candidates) {
          const av = getSkewbAxisVector(idx, _vec3C);
          _vec3B.crossVectors(av, d.hitNormal);
          if (_vec3B.lengthSq() < 1e-4) continue;
          _vec3B.normalize();

          _vec3A.copy(d.hitPoint).project(this.camera);
          const p2 = d.hitPoint.clone().addScaledVector(_vec3B, 0.5).project(this.camera);
          const sx = ((p2.x - _vec3A.x) * rect.width) / 2;
          const sy = (-(p2.y - _vec3A.y) * rect.height) / 2;
          const sLen = Math.hypot(sx, sy);
          if (sLen < 1e-4) continue;
          const ux = sx / sLen;
          const uy = sy / sLen;
          const score = Math.abs(dx * ux + dy * uy);
          if (score > bestScore) {
            bestScore = score;
            bestIdx = idx;
            bestScreenDir.set(ux, uy);
          }
        }

        d.lockedAxisIndex = bestIdx;
        d.screenTangent.copy(bestScreenDir);
        const slicePieces = this.getSkewbSlicePieces(bestIdx);
        d.pivotPieces = slicePieces;
        d.lastMoveMs = performance.now();
        this.pivotGroup.rotation.set(0, 0, 0);
        for (const p of slicePieces) this.pivotGroup.attach(p);
        this.callbacks.onDragEngage?.();
      }

      const proj = dx * d.screenTangent.x + dy * d.screenTangent.y;
      const angle = THREE.MathUtils.clamp(proj / 120, (-2 * Math.PI) / 3, (2 * Math.PI) / 3);
      const nowMs = performance.now();
      const dtSec = Math.max(0.008, (nowMs - d.lastMoveMs) / 1000);
      const speed01 = Math.min(1, Math.abs(angle - d.dragAngle) / (dtSec * 6.0));
      d.lastMoveMs = nowMs;
      d.dragAngle = angle;

      const overThreshold = Math.abs(angle) >= 0.22;
      if (overThreshold && !d.crossedThreshold) {
        d.crossedThreshold = true;
        d.lastTickAngle = angle;
        this.callbacks.onDragTick?.(speed01, true);
      } else {
        if (!overThreshold) d.crossedThreshold = false;
        if (Math.abs(angle - d.lastTickAngle) >= 0.24) {
          d.lastTickAngle = angle;
          this.callbacks.onDragTick?.(speed01, false);
        }
      }

      this.pivotGroup.rotation.set(0, 0, 0);
      this.pivotGroup.rotateOnAxis(getSkewbAxisVector(d.lockedAxisIndex, _vec3A), angle);
      this.requestRender();
      return;
    }

    if (this.drag.kind === 'megaminx') {
      const d = this.drag;
      if (d.lockedFaceIndex === null) {
        if (dist < dragLockThreshold) return;
        const candidates = d.pieceState.faces;
        if (candidates.length === 0) return;

        let bestFace = candidates[0];
        let bestScore = -1;
        const bestScreenDir = new THREE.Vector2(1, 0);

        for (const fIdx of candidates) {
          const av = getMegaminxAxisVector(fIdx, _vec3C);
          _vec3B.crossVectors(av, d.hitNormal);
          if (_vec3B.lengthSq() < 1e-4) continue;
          _vec3B.normalize();

          _vec3A.copy(d.hitPoint).project(this.camera);
          const p2 = d.hitPoint.clone().addScaledVector(_vec3B, 0.5).project(this.camera);
          const sx = ((p2.x - _vec3A.x) * rect.width) / 2;
          const sy = (-(p2.y - _vec3A.y) * rect.height) / 2;
          const sLen = Math.hypot(sx, sy);
          if (sLen < 1e-4) continue;
          const ux = sx / sLen;
          const uy = sy / sLen;
          const score = Math.abs(dx * ux + dy * uy);
          if (score > bestScore) {
            bestScore = score;
            bestFace = fIdx;
            bestScreenDir.set(ux, uy);
          }
        }

        d.lockedFaceIndex = bestFace;
        d.screenTangent.copy(bestScreenDir);
        const slicePieces = this.getMegaminxSlicePieces(bestFace);
        d.pivotPieces = slicePieces;
        d.lastMoveMs = performance.now();
        this.pivotGroup.rotation.set(0, 0, 0);
        for (const p of slicePieces) this.pivotGroup.attach(p);
        this.callbacks.onDragEngage?.();
      }

      const proj = dx * d.screenTangent.x + dy * d.screenTangent.y;
      const angle = THREE.MathUtils.clamp(proj / 115, (-2 * Math.PI) / 5, (2 * Math.PI) / 5);
      const nowMs = performance.now();
      const dtSec = Math.max(0.008, (nowMs - d.lastMoveMs) / 1000);
      const speed01 = Math.min(1, Math.abs(angle - d.dragAngle) / (dtSec * 6.0));
      d.lastMoveMs = nowMs;
      d.dragAngle = angle;

      const overThreshold = Math.abs(angle) >= 0.18;
      if (overThreshold && !d.crossedThreshold) {
        d.crossedThreshold = true;
        d.lastTickAngle = angle;
        this.callbacks.onDragTick?.(speed01, true);
      } else {
        if (!overThreshold) d.crossedThreshold = false;
        if (Math.abs(angle - d.lastTickAngle) >= 0.22) {
          d.lastTickAngle = angle;
          this.callbacks.onDragTick?.(speed01, false);
        }
      }

      this.pivotGroup.rotation.set(0, 0, 0);
      this.pivotGroup.rotateOnAxis(getMegaminxAxisVector(d.lockedFaceIndex, _vec3A), angle);
      this.requestRender();
      return;
    }

    const d = this.drag;
    if (!d.lockedAxis) {
      if (dist < dragLockThreshold) return;
      const candidateAxes: Axis[] = (['x', 'y', 'z'] as Axis[]).filter(
        (a) => Math.abs(getAxisVector(a).dot(d.hitNormal)) < 0.5,
      );

      let bestAxis: Axis = candidateAxes[0];
      let bestScore = -1;
      const bestScreenDir = new THREE.Vector2(1, 0);

      for (const axis of candidateAxes) {
        _vec3B.copy(getAxisVector(axis)).cross(d.hitNormal).normalize();
        _vec3A.copy(d.hitPoint).project(this.camera);
        _vec3C.copy(d.hitPoint).addScaledVector(_vec3B, 0.5).project(this.camera);

        const sx = ((_vec3C.x - _vec3A.x) * rect.width) / 2;
        const sy = (-(_vec3C.y - _vec3A.y) * rect.height) / 2;
        const sLen = Math.hypot(sx, sy);
        if (sLen < 1e-4) continue;

        const ux = sx / sLen;
        const uy = sy / sLen;
        const score = Math.abs(dx * ux + dy * uy);
        if (score > bestScore) {
          bestScore = score;
          bestAxis = axis;
          bestScreenDir.set(ux, uy);
        }
      }

      d.lockedAxis = bestAxis;
      const axisIndex = bestAxis === 'x' ? 0 : bestAxis === 'y' ? 1 : 2;
      d.lockedLayer = d.cubieCoords[axisIndex];
      d.lockedQuarterTurns = this.shape === 'cuboid' && bestAxis !== 'y' ? 2 : 1;
      d.screenTangent.copy(bestScreenDir);
      d.lastMoveMs = performance.now();

      const layerPieces = this.getCubeLayerPieces(bestAxis, d.lockedLayer);
      d.pivotPieces = layerPieces;
      this.pivotGroup.rotation.set(0, 0, 0);
      for (const p of layerPieces) this.pivotGroup.attach(p);
      this.callbacks.onDragEngage?.();
    }

    const proj = dx * d.screenTangent.x + dy * d.screenTangent.y;
    const maxAngle = d.lockedQuarterTurns === 2 ? Math.PI : Math.PI / 2;
    const angle = THREE.MathUtils.clamp(proj / 135, -maxAngle, maxAngle);
    const nowMs = performance.now();
    const dtSec = Math.max(0.008, (nowMs - d.lastMoveMs) / 1000);
    const speed01 = Math.min(1, Math.abs(angle - d.dragAngle) / (dtSec * 6.0));
    d.lastMoveMs = nowMs;
    d.dragAngle = angle;

    const overThreshold = Math.abs(angle) >= 0.22;
    if (overThreshold && !d.crossedThreshold) {
      d.crossedThreshold = true;
      d.lastTickAngle = angle;
      this.callbacks.onDragTick?.(speed01, true);
    } else {
      if (!overThreshold) d.crossedThreshold = false;
      if (Math.abs(angle - d.lastTickAngle) >= 0.24) {
        d.lastTickAngle = angle;
        this.callbacks.onDragTick?.(speed01, false);
      }
    }

    this.pivotGroup.rotation.set(0, 0, 0);
    this.pivotGroup.rotateOnAxis(getAxisVector(d.lockedAxis), angle);
    this.requestRender();
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      const res = this.touchPinch.onPointerUp(e.pointerId);
      if (res.exitedPinch) {
        this.controls.enabled = true;
        this.requestRender();
        return;
      }
      if (this.touchPinch.isPinching) return;
    }

    if (this.closeDrag && e.pointerId === this.closeDrag.pointerId) {
      this.closeDrag = null;
      this.drag = null;
      this.controls.enabled = true;
      this.requestRender();
      return;
    }

    if (!this.drag || e.pointerId !== this.drag.pointerId) return;
    const d = this.drag;
    this.drag = null;
    this.controls.enabled = true;

    const isLocked =
      d.kind === 'skewb'
        ? d.lockedAxisIndex !== null
        : d.kind === 'megaminx'
          ? d.lockedFaceIndex !== null
          : d.lockedAxis !== null;

    if (!isLocked) {
      this.requestRender();
      return;
    }

    const threshold = d.kind === 'megaminx' ? 0.18 : 0.22;
    const commit = Math.abs(d.dragAngle) >= threshold;
    const dir: Direction = d.dragAngle >= 0 ? 1 : -1;

    const releaseDuration =
      d.kind === 'cube'
        ? commit
          ? d.lockedQuarterTurns === 2
            ? 0.2
            : 0.14
          : 0.12
        : commit
          ? 0.16
          : 0.12;

    if (d.kind === 'pyraminx') {
      const targetAngle = commit ? dir * ((2 * Math.PI) / 3) : 0;
      this.activeRot = {
        kind: 'pyraminx',
        axis: d.lockedAxis!,
        layer: d.lockedLayer,
        dir,
        notation: formatPyraminxNotation({
          kind: 'pyraminx',
          axis: d.lockedAxis!,
          layer: d.lockedLayer,
          dir,
        }),
        startAngle: d.dragAngle,
        targetAngle,
        duration: releaseDuration,
        elapsed: 0,
        commit,
        silent: false,
        source: 'player',
        pieces: d.pivotPieces,
      };
    } else if (d.kind === 'skewb') {
      const targetAngle = commit ? dir * ((2 * Math.PI) / 3) : 0;
      this.activeRot = {
        kind: 'skewb',
        axisIndex: d.lockedAxisIndex!,
        dir,
        notation: formatSkewbNotation({
          kind: 'skewb',
          axisIndex: d.lockedAxisIndex!,
          dir,
        }),
        startAngle: d.dragAngle,
        targetAngle,
        duration: releaseDuration,
        elapsed: 0,
        commit,
        silent: false,
        source: 'player',
        pieces: d.pivotPieces,
      };
    } else if (d.kind === 'megaminx') {
      const targetAngle = commit ? dir * ((2 * Math.PI) / 5) : 0;
      this.activeRot = {
        kind: 'megaminx',
        faceIndex: d.lockedFaceIndex!,
        dir,
        notation: formatMegaminxNotation({
          kind: 'megaminx',
          faceIndex: d.lockedFaceIndex!,
          dir,
        }),
        startAngle: d.dragAngle,
        targetAngle,
        duration: releaseDuration,
        elapsed: 0,
        commit,
        silent: false,
        source: 'player',
        pieces: d.pivotPieces,
      };
    } else {
      const targetAngle = commit ? dir * (Math.PI / 2) * d.lockedQuarterTurns : 0;
      this.activeRot = {
        kind: 'cube',
        axis: d.lockedAxis!,
        layer: d.lockedLayer,
        dir,
        quarterTurns: d.lockedQuarterTurns,
        notation: formatMoveNotation(
          { axis: d.lockedAxis!, layer: d.lockedLayer, dir, quarterTurns: d.lockedQuarterTurns },
          this.size,
          this.shape,
        ),
        startAngle: d.dragAngle,
        targetAngle,
        duration: releaseDuration,
        elapsed: 0,
        commit,
        silent: false,
        source: 'player',
        pieces: d.pivotPieces,
      };
    }
    this.callbacks.onMoveStart?.(releaseDuration, commit ? 'player' : 'cancel');
    this.requestRender();
  };

  private cancelDrag(restoreControls = true): void {
    this.closeDrag = null;
    if (!this.drag) {
      if (restoreControls) this.controls.enabled = true;
      return;
    }
    const d = this.drag;
    this.drag = null;
    if (restoreControls) this.controls.enabled = true;
    const isLocked =
      d.kind === 'skewb'
        ? d.lockedAxisIndex !== null
        : d.kind === 'megaminx'
          ? d.lockedFaceIndex !== null
          : d.lockedAxis !== null;
    if (isLocked && d.pivotPieces.length > 0) {
      this.pivotGroup.rotation.set(0, 0, 0);
      for (const p of d.pivotPieces) this.puzzleContent.attach(p);
      this.requestRender();
    }
  }

  private handleWindowBlur = (): void => {
    this.touchPinch.reset();
    this.cancelDrag(true);
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onWebGLContextLost?.();
  };

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const prevAspect = this.camera.aspect;
    const nextAspect = width / height;
    this.camera.aspect = nextAspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 3));
    this.renderer.setSize(width, height);
    if (this.outerGlassRefractRT) {
      resizeOuterGlassRenderTarget(this.outerGlassRefractRT, width, height, this.renderer.getPixelRatio(), 1.0);
      this.outerGlassRefractMat?.uniforms.uTexelSize.value.set(
        1 / Math.max(this.outerGlassRefractRT.width, 1),
        1 / Math.max(this.outerGlassRefractRT.height, 1),
      );
    }

    if ((prevAspect >= 1 && nextAspect < 1) || (prevAspect < 1 && nextAspect >= 1)) {
      const base = getBaseCameraPos(this.shape, this.phase);
      this.camera.position.copy(base);
      if (nextAspect < 1) {
        this.camera.position.multiplyScalar(Math.min(1.75, 1.02 / nextAspect));
      }
      this.controls.update();
    }
    this.requestRender();
  }

  private updateScene(dt: number): boolean {
    let keepAnimating = false;

    if (this.phase === 'title') {
      this.elapsedTitle += dt;
      this.cubeRoot.rotation.y += dt * 0.42;
      this.cubeRoot.rotation.x = Math.sin(this.elapsedTitle * 0.55) * 0.08;
      this.cubeRoot.position.y = Math.sin(this.elapsedTitle * 1.1) * 0.09;
      keepAnimating = !this.isSoftwareGl;
    }

    if (this.cameraTargetPos) {
      const k = 1 - Math.exp(-7 * dt);
      this.camera.position.lerp(this.cameraTargetPos, k);
      this.controls.target.lerp(this.targetOffset, k);
      if (
        this.camera.position.distanceTo(this.cameraTargetPos) < 0.03 &&
        this.controls.target.distanceTo(this.targetOffset) < 0.02
      ) {
        this.camera.position.copy(this.cameraTargetPos);
        this.controls.target.copy(this.targetOffset);
        this.cameraTargetPos = null;
      } else {
        keepAnimating = true;
      }
    }

    if (this.activeRot) {
      this.activeRot.elapsed += dt;
      const t = Math.min(1, this.activeRot.elapsed / Math.max(this.activeRot.duration, 0.01));
      const eased = 1 - Math.pow(1 - t, 3);
      const angle = THREE.MathUtils.lerp(this.activeRot.startAngle, this.activeRot.targetAngle, eased);

      this.pivotGroup.rotation.set(0, 0, 0);
      if (this.activeRot.kind === 'pyraminx') {
        this.pivotGroup.rotateOnAxis(getPyrAxisVector(this.activeRot.axis, _vec3A), angle);
      } else if (this.activeRot.kind === 'skewb') {
        this.pivotGroup.rotateOnAxis(getSkewbAxisVector(this.activeRot.axisIndex, _vec3A), angle);
      } else if (this.activeRot.kind === 'megaminx') {
        this.pivotGroup.rotateOnAxis(getMegaminxAxisVector(this.activeRot.faceIndex, _vec3A), angle);
      } else {
        this.pivotGroup.rotateOnAxis(getAxisVector(this.activeRot.axis), angle);
      }

      if (t >= 1) this.finishActiveRotation();
      if (this.activeRot || this.moveQueue.length > 0) keepAnimating = true;
    }

    if (this.hintVisual.update(dt)) keepAnimating = true;

    if (this.victoryBounceTime > 0) {
      this.victoryBounceTime = Math.max(0, this.victoryBounceTime - dt);
      const p = 1 - this.victoryBounceTime / 0.9;
      this.cubeRoot.position.y = Math.sin(p * Math.PI * 2) * Math.exp(-p * 2.5) * 0.35;
      if (this.victoryBounceTime === 0) this.cubeRoot.position.y = 0;
      else keepAnimating = true;
    }

    if (this.confettiActive) {
      this.confettiTime += dt;
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        const i3 = i * 3;
        this.confettiVel[i3 + 1] -= 9.5 * dt;
        this.confettiPos[i3] += this.confettiVel[i3] * dt;
        this.confettiPos[i3 + 1] += this.confettiVel[i3 + 1] * dt;
        this.confettiPos[i3 + 2] += this.confettiVel[i3 + 2] * dt;

        this.confettiRot[i3] += this.confettiSpin[i3] * dt;
        this.confettiRot[i3 + 1] += this.confettiSpin[i3 + 1] * dt;
        this.confettiRot[i3 + 2] += this.confettiSpin[i3 + 2] * dt;

        const fade = Math.max(0, 1 - Math.max(0, this.confettiTime - 1.5) / 1.2);
        _vec3A.set(this.confettiPos[i3], this.confettiPos[i3 + 1], this.confettiPos[i3 + 2]);
        _euler.set(this.confettiRot[i3], this.confettiRot[i3 + 1], this.confettiRot[i3 + 2]);
        _quat.setFromEuler(_euler);
        _vec3B.set(fade, fade, fade);
        _mat4.compose(_vec3A, _quat, _vec3B);
        this.confettiMesh.setMatrixAt(i, _mat4);
      }
      this.confettiMesh.instanceMatrix.needsUpdate = true;
      if (this.confettiTime > 2.75) {
        this.confettiActive = false;
        this.confettiMesh.visible = false;
      } else {
        keepAnimating = true;
      }
    }

    if (this.controls.update()) keepAnimating = true;
    return keepAnimating;
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  public requestRender(): void {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.frameId = requestAnimationFrame(() => {
      if (this.disposed) return;
      this.renderDirty = false;
      const now = performance.now();
      const dt = Math.min(Math.max((now - this.lastTickMs) / 1000, 0.001), 0.05);
      this.lastTickMs = now;

      const more = this.updateScene(dt);
      if (this.useDualGlassPass && this.outerGlassRefractRT && this.outerGlassRefractMat) {
        const prevHintVis = this.hintVisual.group.visible;
        const prevConfettiVis = this.confettiMesh.visible;

        // Pass 1: capture opaque speedcube internals + REAL transmissive colored crystal plates
        for (const bm of this.bodyMeshes) bm.visible = false;
        this.hintVisual.group.visible = false;
        this.confettiMesh.visible = false;
        for (const sm of this.stickerMeshes) sm.visible = true;
        if (this.coreGroup) this.coreGroup.visible = true;
        for (const ig of this.glassInternalsGroups) ig.visible = true;

        this.renderer.setRenderTarget(this.outerGlassRefractRT);
        this.renderer.clear();
        this.renderer.render(this.scene, this.camera);

        // Pass 2: render solid clear outer crystal shells refracting Pass 1 with Snell bend + RGB dispersion
        this.renderer.setRenderTarget(null);
        this.outerGlassRefractMat.uniforms.uRefractTex.value = this.outerGlassRefractRT.texture;
        for (const bm of this.bodyMeshes) bm.visible = true;
        this.hintVisual.group.visible = prevHintVis;
        this.confettiMesh.visible = prevConfettiVis;
        for (const sm of this.stickerMeshes) sm.visible = false;
        if (this.coreGroup) this.coreGroup.visible = false;
        for (const ig of this.glassInternalsGroups) ig.visible = false;

        this.renderer.render(this.scene, this.camera);

        // Restore internal mesh visibility flags for consistent raycasting & state switching
        for (const sm of this.stickerMeshes) sm.visible = true;
        if (this.coreGroup) this.coreGroup.visible = true;
        for (const ig of this.glassInternalsGroups) ig.visible = true;
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      const done = () => {
        this.renderBusy = false;
        if (this.disposed) return;
        if (this.renderDirty || more) this.requestRender();
      };

      if (this.isSoftwareGl) this.afterDraw(done);
      else done();
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown, true);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);

    this.clearPuzzleMeshes();
    this.controls.dispose();
    this.outerGlassRefractRT?.dispose();
    this.outerGlassRefractRT = null;
    this.outerGlassRefractMat?.dispose();
    this.outerGlassRefractMat = null;
    this.envRT.dispose();
    this.glassEnvRT.dispose();
    this.polymerPbr.dispose();
    this.stickerPbr.dispose();
    this.carbonPbr.dispose();
    this.woodPbr.dispose();
    this.brushedPbr.dispose();
    this.realMetalPbr?.dispose();
    this.realMetalPbr = null;
    this.realWoodPbr?.dispose();
    this.realWoodPbr = null;
    this.realHdrEnvRT = null;
    this.coreMetalPbr.dispose();
    this.tileAoTex.dispose();
    this.glassNormalTex.dispose();
    this.shadowTex.dispose();
    this.floorFadeTex.dispose();
    this.panoramaCache.forEach((tex) => tex.dispose());
    this.panoramaCache.clear();
    this.skyMat.dispose();
    this.floorMat.dispose();
    this.plinthMat.dispose();
    this.trimMat.dispose();
    this.shadowMat.dispose();
    this.bodyMaterial.dispose();
    this.hintVisual.dispose();
    disposeCoreMaterials(this.coreMaterials);
    Object.values(this.stickerMaterials).forEach((m) => m.dispose());
    this.confettiMesh.geometry.dispose();
    (this.confettiMesh.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (dom.parentNode) dom.parentNode.removeChild(dom);
  }
}
