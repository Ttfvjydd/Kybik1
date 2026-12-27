import * as THREE from 'three';

export interface PbrTextureSet {
  /** Subtle neutral-white albedo modulation map (SRGBColorSpace) to multiply with material.color */
  map: THREE.CanvasTexture | null;
  /** Seamless tangent-space normal map (NoColorSpace) */
  normalMap: THREE.CanvasTexture;
  /** Linear roughness variation map (NoColorSpace): 0 = mirror smooth, 1 = matte */
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

/** Deterministic PRNG (Mulberry32) so textures look crisp and identical every load. */
function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth periodic value noise for seamless organic textures. */
function makePeriodicNoise(gridSize: number, seed: number): (u: number, v: number) => number {
  const rng = makeRng(seed);
  const grid = new Float32Array(gridSize * gridSize);
  for (let i = 0; i < grid.length; i++) grid[i] = rng();

  const at = (ix: number, iy: number) => {
    const x = ((ix % gridSize) + gridSize) % gridSize;
    const y = ((iy % gridSize) + gridSize) % gridSize;
    return grid[y * gridSize + x];
  };

  return (u: number, v: number) => {
    const gx = u * gridSize;
    const gy = v * gridSize;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const tx = gx - x0;
    const ty = gy - y0;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const n00 = at(x0, y0);
    const n10 = at(x0 + 1, y0);
    const n01 = at(x0, y0 + 1);
    const n11 = at(x0 + 1, y0 + 1);
    const nx0 = n00 + (n10 - n00) * sx;
    const nx1 = n01 + (n11 - n01) * sx;
    return nx0 + (nx1 - nx0) * sy;
  };
}

function buildNormalFromHeight(
  height: Float32Array,
  size: number,
  strength: number,
  repeat: number,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      // 3x3 Sobel-like weighted gradient for cleaner, less noisy tangent normals
      const dx =
        (height[ym * size + xp] + 2 * height[y * size + xp] + height[yp * size + xp] -
          (height[ym * size + xm] + 2 * height[y * size + xm] + height[yp * size + xm])) *
        (strength * 0.25);
      const dy =
        (height[yp * size + xm] + 2 * height[yp * size + x] + height[yp * size + xp] -
          (height[ym * size + xm] + 2 * height[ym * size + x] + height[ym * size + xp])) *
        (strength * 0.25);
      const invLen = 1.0 / Math.hypot(dx, dy, 1.0);
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function buildGrayscaleTexture(
  values: Float32Array,
  size: number,
  isSRGB: boolean,
  repeat: number,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let i = 0; i < values.length; i++) {
    const v = Math.max(0, Math.min(255, Math.round(values[i] * 255)));
    const idx = i * 4;
    img.data[idx] = v;
    img.data[idx + 1] = v;
    img.data[idx + 2] = v;
    img.data[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Injection-molded bead-blasted matte ABS polymer PBR set (for cube bodies & bevels).
 * Includes faint mold-flow variation so dark frames feel tactile rather than flat plastic.
 */
export function createPolymerPbrSet(maxAniso: number, size = 512): PbrTextureSet {
  const nFlow = makePeriodicNoise(8, 97);
  const nCoarse = makePeriodicNoise(20, 101);
  const nMid = makePeriodicNoise(56, 202);
  const nFine = makePeriodicNoise(144, 303);
  const rng = makeRng(404);

  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const albedo = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const flow = nFlow(u, v);
      const h =
        flow * 0.14 +
        nCoarse(u, v) * 0.24 +
        nMid(u, v) * 0.34 +
        nFine(u, v) * 0.2 +
        rng() * 0.08;
      height[i] = h;
      rough[i] = 0.72 + (1.0 - h) * 0.26;
      albedo[i] = 0.9 + h * 0.1;
    }
  }

  const map = buildGrayscaleTexture(albedo, size, true, 2, maxAniso);
  const normalMap = buildNormalFromHeight(height, size, 2.7, 2, maxAniso);
  const roughnessMap = buildGrayscaleTexture(rough, size, false, 2, maxAniso);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Dedicated satin frosted-tile PBR set for Classic, Pastel, and Stickerless tiles.
 * Gives colored tiles a delicate soft-touch speedcube micro-grain distinct from the dark frame.
 */
export function createStickerPbrSet(maxAniso: number, size = 512): PbrTextureSet {
  const nSoft = makePeriodicNoise(14, 151);
  const nMicro = makePeriodicNoise(64, 257);
  const nGrain = makePeriodicNoise(160, 353);
  const rng = makeRng(457);

  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const albedo = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const soft = nSoft(u, v);
      const micro = nMicro(u, v);
      const grain = nGrain(u, v);
      const h = soft * 0.22 + micro * 0.4 + grain * 0.28 + rng() * 0.1;
      height[i] = h;
      rough[i] = 0.66 + (1.0 - h) * 0.3;
      // Clean high-value subtle tonal micro-variation keeps Rubik's hues pure & vivid
      albedo[i] = 0.94 + h * 0.06;
    }
  }

  const map = buildGrayscaleTexture(albedo, size, true, 1.5, maxAniso);
  const normalMap = buildNormalFromHeight(height, size, 1.9, 1.5, maxAniso);
  const roughnessMap = buildGrayscaleTexture(rough, size, false, 1.5, maxAniso);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Soft rounded-square ambient occlusion map (applied on uv1) that subtly grounds
 * every tile bevel against the puzzle frame with zero hue distortion.
 */
export function createTileEdgeAoTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const ny = Math.abs((y + 0.5) / size * 2 - 1);
    for (let x = 0; x < size; x++) {
      const nx = Math.abs((x + 0.5) / size * 2 - 1);
      // Rounded-box signed distance approximation from tile center to bevel rim
      const qx = Math.max(nx - 0.52, 0);
      const qy = Math.max(ny - 0.52, 0);
      const dist = Math.hypot(qx, qy) / 0.52;
      const edge = Math.min(1, Math.max(0, (dist - 0.38) / 0.62));
      const ao = 1.0 - edge * edge * 0.34;
      const v = Math.round(ao * 255);
      const idx = (y * size + x) * 4;
      img.data[idx] = v;
      img.data[idx + 1] = v;
      img.data[idx + 2] = v;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/**
 * Authentic lacquered 2x2 twill carbon fiber weave PBR set.
 * Crisp rounded tow crowns, deep woven crevices, directional filament grooves,
 * and strong alternating roughness shimmer when turning the puzzle.
 */
export function createCarbonPbrSet(maxAniso: number, size = 512): PbrTextureSet {
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const albedo = new Float32Array(size * size);

  const cells = 16;
  const cellPx = size / cells;
  const rng = makeRng(505);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = Math.floor(x / cellPx);
      const cy = Math.floor(y / cellPx);
      const lx = (x % cellPx) / cellPx;
      const ly = (y % cellPx) / cellPx;

      // 2x2 diagonal twill weave
      const twill = (cx + cy) % 4;
      const isHorizontal = twill < 2;

      const across = isHorizontal ? ly : lx;
      const along = isHorizontal ? lx : ly;

      // Plump pillowed tow crown with crisp inter-bundle crease
      const rawCrown = Math.sin(across * Math.PI);
      const crown = Math.pow(Math.max(rawCrown, 0), 0.72);
      const arch = Math.sin(along * Math.PI) * 0.42 + 0.58;
      // Parallel carbon micro-filaments running along each tow
      const strand = Math.sin(across * Math.PI * 22.0) * 0.08 + Math.sin(across * Math.PI * 44.0) * 0.03;
      // Crisp weave crease occlusion
      const seam = Math.min(rawCrown * 4.5, 1.0);
      const microNoise = (rng() - 0.5) * 0.02;

      const i = y * size + x;
      height[i] = crown * arch * 0.88 + strand * seam + microNoise;

      // Signature checkerboard specular contrast between orthogonal woven bundles
      const baseRough = isHorizontal ? 0.40 : 0.84;
      rough[i] = Math.min(1.0, baseRough + (1.0 - crown) * 0.28 + Math.abs(strand) * 0.16);

      const dirTone = isHorizontal ? 0.16 : 0.02;
      const val = (0.72 + dirTone + crown * 0.14) * (0.78 + seam * 0.22);
      albedo[i] = Math.max(0.54, Math.min(1.0, val + strand * 0.26));
    }
  }

  const map = buildGrayscaleTexture(albedo, size, true, 1.5, maxAniso);
  const normalMap = buildNormalFromHeight(height, size, 5.4, 1.5, maxAniso);
  const roughnessMap = buildGrayscaleTexture(rough, size, false, 1.5, maxAniso);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/** Periodic 2D gradient (Perlin) noise for organic, seamless wood grain FBM. */
function makePeriodicPerlin2D(periodX: number, periodY: number, seed: number): (u: number, v: number) => number {
  const rng = makeRng(seed);
  const grads = new Float32Array(periodX * periodY * 2);
  for (let i = 0; i < periodX * periodY; i++) {
    const a = rng() * Math.PI * 2;
    grads[i * 2] = Math.cos(a);
    grads[i * 2 + 1] = Math.sin(a);
  }

  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const gradDot = (ix: number, iy: number, dx: number, dy: number) => {
    const px = ((ix % periodX) + periodX) % periodX;
    const py = ((iy % periodY) + periodY) % periodY;
    const idx = (py * periodX + px) * 2;
    return grads[idx] * dx + grads[idx + 1] * dy;
  };

  return (u: number, v: number) => {
    const gx = u * periodX;
    const gy = v * periodY;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const fx = gx - x0;
    const fy = gy - y0;
    const sx = fade(fx);
    const sy = fade(fy);

    const n00 = gradDot(x0, y0, fx, fy);
    const n10 = gradDot(x0 + 1, y0, fx - 1, fy);
    const n01 = gradDot(x0, y0 + 1, fx, fy - 1);
    const n11 = gradDot(x0 + 1, y0 + 1, fx - 1, fy - 1);

    const nx0 = n00 + (n10 - n00) * sx;
    const nx1 = n01 + (n11 - n01) * sx;
    // Map roughly [-0.7, 0.7] -> [0, 1]
    return Math.max(0, Math.min(1, 0.5 + (nx0 + (nx1 - nx0) * sy) * 0.78));
  };
}

export interface WoodPbrSet {
  /** Clean stained-ready neutral open-pore oak/ash albedo (SRGBColorSpace) */
  map: THREE.CanvasTexture;
  /** Clean warm ivory/maple open-pore albedo for white tile (SRGBColorSpace) */
  whiteMap: THREE.CanvasTexture;
  /** Tangent-space normal map derived from fine fibers & open vessel pores (NoColorSpace) */
  normalMap: THREE.CanvasTexture;
  /** Linear roughness map for dark walnut frame: smooth ridges ~0.58-0.66, matte pores ~0.84-0.90 (NoColorSpace) */
  bodyRoughnessMap: THREE.CanvasTexture;
  /** Linear roughness map for stained tiles: satin ridges ~0.50-0.60, matte pores ~0.78-0.86 (NoColorSpace) */
  tileRoughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * 1024x1024 seamless open-pore stained hardwood PBR set (oak/ash/walnut macro look):
 * - Dense, razor-straight fine parallel wood vessels with tiny waviness
 * - Thousands of crisp seamless elongated dash/slit open pores
 * - Real tangent-space normalMap so beveled pore edges catch natural specular glints
 * - Synchronously emits map, whiteMap (SRGBColorSpace), normalMap, bodyRoughnessMap, tileRoughnessMap (NoColorSpace)
 */
export function createWoodPbrSet(maxAniso: number, size = 1024): WoodPbrSet {
  const rng = makeRng(1337);
  // Subtle micro-waviness keeps fibers dead-straight with organic feel
  const wSlow = makePeriodicPerlin2D(2, 2, 701);
  // Dense straight longitudinal fibers along U
  const f1 = makePeriodicPerlin2D(3, 56, 733);
  const f2 = makePeriodicPerlin2D(6, 128, 743);
  const f3 = makePeriodicPerlin2D(12, 224, 757);
  const toneVar = makePeriodicPerlin2D(2, 8, 797);

  // Float height field [0..1] combining fine ridges + crisp open-pore slits
  const heightField = new Float32Array(size * size);
  const poreField = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const warpV = (wSlow(u, v) - 0.5) * 0.008;
      const wv = (v + warpV + 2.0) % 1.0;

      const fiber = f1(u, wv) * 0.45 + f2(u, wv) * 0.35 + f3(u, wv) * 0.2;
      // Subtle micro-streaks running horizontally
      const h = 0.78 + (fiber - 0.5) * 0.16;
      heightField[idx] = Math.max(0.0, Math.min(1.0, h));
    }
  }

  // Stamp seamless elongated open-pore vessel slits matching real stained oak/ash macro photo
  const poreCount = 3400;
  for (let i = 0; i < poreCount; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    // Mix of short fine dashes and longer thin wood vessels
    const longVessel = rng() > 0.74;
    const halfLen = longVessel ? 16 + rng() * 38 : 4 + rng() * 14;
    const halfW = longVessel ? 0.75 + rng() * 0.95 : 0.55 + rng() * 0.7;
    const depth = (longVessel ? 0.38 : 0.24) + rng() * 0.34;

    const minX = Math.floor(cx - halfLen - 1);
    const maxX = Math.ceil(cx + halfLen + 1);
    const minY = Math.floor(cy - halfW - 1);
    const maxY = Math.ceil(cy + halfW + 1);

    for (let py = minY; py <= maxY; py++) {
      const dy = (py - cy) / halfW;
      const dy2 = dy * dy;
      if (dy2 >= 1.0) continue;
      const wy = ((py % size) + size) % size;
      const rowOffset = wy * size;

      for (let px = minX; px <= maxX; px++) {
        const dx = (px - cx) / halfLen;
        const d2 = dx * dx + dy2;
        if (d2 >= 1.0) continue;
        // Crisp slit profile: steep walls, narrow dark trough
        const profile = Math.pow(1.0 - d2, 0.75) * depth;
        const wx = ((px % size) + size) % size;
        const idx = rowOffset + wx;
        if (profile > poreField[idx]) poreField[idx] = profile;
      }
    }
  }

  // Add subtle continuous ultra-thin horizontal grain grooves (~260 full-width lines)
  const grooveCount = 260;
  for (let g = 0; g < grooveCount; g++) {
    const gy = rng() * size;
    const halfW = 0.45 + rng() * 0.65;
    const gDepth = 0.08 + rng() * 0.14;
    const phase = rng() * Math.PI * 2;
    const freq = 1 + Math.floor(rng() * 3);
    const y0 = Math.floor(gy - halfW - 1);
    const y1 = Math.ceil(gy + halfW + 1);
    for (let py = y0; py <= y1; py++) {
      const dy = (py - gy) / halfW;
      if (Math.abs(dy) >= 1.0) continue;
      const wy = ((py % size) + size) % size;
      const rowOffset = wy * size;
      const edge = 1.0 - dy * dy;
      for (let px = 0; px < size; px++) {
        const mod = 0.5 + 0.5 * Math.sin((px / size) * Math.PI * 2 * freq + phase);
        const val = edge * gDepth * (0.45 + 0.55 * mod);
        const idx = rowOffset + px;
        if (val > poreField[idx]) poreField[idx] = val;
      }
    }
  }

  // Subtract carved pores from height field
  for (let i = 0; i < size * size; i++) {
    heightField[i] = Math.max(0.0, heightField[i] - poreField[i] * 0.72);
  }

  const makeImage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const img = ctx.createImageData(size, size);
    return { canvas, ctx, img };
  };

  const albedo = makeImage();
  const whiteAlbedo = makeImage();
  const normalImg = makeImage();
  const bodyRough = makeImage();
  const tileRough = makeImage();

  // Compute albedo, whiteAlbedo, roughness maps, and tangent-space normal map synchronously
  const normalStrength = 4.6;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const i = y * size + x;
      const idx = i * 4;

      const pore = poreField[i];
      const h = heightField[i];
      const plank = toneVar(u, v) - 0.5;
      const fiberShade = (h - 0.78) * 0.25;

      // Neutral stained-ready albedo: vivid clean wood surface (~0.92–1.0) with crisp dark open pores (~0.56–0.78)
      const lum = Math.max(
        0.54,
        Math.min(1.0, 0.96 + plank * 0.05 + fiberShade * 0.24 - pore * 0.44),
      );
      albedo.img.data[idx] = Math.round(lum * 255);
      albedo.img.data[idx + 1] = Math.round(lum * 0.985 * 255);
      albedo.img.data[idx + 2] = Math.round(lum * 0.955 * 255);
      albedo.img.data[idx + 3] = 255;

      // Clean warm maple/ivory albedo strictly for white side (bright surface, fine soft pale pores)
      const wLum = Math.max(
        0.84,
        Math.min(1.0, 0.988 + plank * 0.015 + fiberShade * 0.08 - pore * 0.14),
      );
      whiteAlbedo.img.data[idx] = Math.round(wLum * 255);
      whiteAlbedo.img.data[idx + 1] = Math.round(wLum * 0.985 * 255);
      whiteAlbedo.img.data[idx + 2] = Math.round(wLum * 0.955 * 255);
      whiteAlbedo.img.data[idx + 3] = 255;

      // Tangent-space normal map from seamless central differences
      const dx = (heightField[y * size + xp] - heightField[y * size + xm]) * normalStrength;
      const dy = (heightField[yp * size + x] - heightField[ym * size + x]) * normalStrength;
      const invLen = 1.0 / Math.hypot(dx, dy, 1.0);
      normalImg.img.data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      normalImg.img.data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      normalImg.img.data[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      normalImg.img.data[idx + 3] = 255;

      // Dark walnut frame roughness: warm oiled-wood bevels (~0.66-0.74), matte open pores (~0.88-0.92)
      const bRough = Math.max(
        0.66,
        Math.min(0.92, 0.72 + pore * 0.24 - (h - 0.78) * 0.14),
      );
      const brv = Math.round(bRough * 255);
      bodyRough.img.data[idx] = brv;
      bodyRough.img.data[idx + 1] = brv;
      bodyRough.img.data[idx + 2] = brv;
      bodyRough.img.data[idx + 3] = 255;

      // Stained wood tile roughness: crisp satin varnish on flats (~0.50-0.60), matte inside pores (~0.78-0.86)
      const tRough = Math.max(
        0.50,
        Math.min(0.86, 0.56 + pore * 0.32 - (h - 0.78) * 0.16),
      );
      const trv = Math.round(tRough * 255);
      tileRough.img.data[idx] = trv;
      tileRough.img.data[idx + 1] = trv;
      tileRough.img.data[idx + 2] = trv;
      tileRough.img.data[idx + 3] = 255;
    }
  }

  albedo.ctx.putImageData(albedo.img, 0, 0);
  whiteAlbedo.ctx.putImageData(whiteAlbedo.img, 0, 0);
  normalImg.ctx.putImageData(normalImg.img, 0, 0);
  bodyRough.ctx.putImageData(bodyRough.img, 0, 0);
  tileRough.ctx.putImageData(tileRough.img, 0, 0);

  const configure = (canvas: HTMLCanvasElement, colorSpace: THREE.ColorSpace) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = colorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  };

  const map = configure(albedo.canvas, THREE.SRGBColorSpace);
  const whiteMap = configure(whiteAlbedo.canvas, THREE.SRGBColorSpace);
  const normalMap = configure(normalImg.canvas, THREE.NoColorSpace);
  const bodyRoughnessMap = configure(bodyRough.canvas, THREE.NoColorSpace);
  const tileRoughnessMap = configure(tileRough.canvas, THREE.NoColorSpace);

  return {
    map,
    whiteMap,
    normalMap,
    bodyRoughnessMap,
    tileRoughnessMap,
    dispose: () => {
      map.dispose();
      whiteMap.dispose();
      normalMap.dispose();
      bodyRoughnessMap.dispose();
      tileRoughnessMap.dispose();
    },
  };
}

/**
 * Multi-layered precision CNC anodized brushed metal PBR set.
 * Overlapping fine directional hairline grooves + faint cross-buff micro-sheen.
 */
export function createBrushedMetalPbrSet(maxAniso: number, size = 512): PbrTextureSet {
  const rng = makeRng(808);
  const nBroad = makePeriodicNoise(8, 809);
  const nSheen = makePeriodicNoise(18, 821);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const albedo = new Float32Array(size * size);

  const rowBase = new Float32Array(size);
  const rowFine = new Float32Array(size);
  const rowFreq = new Float32Array(size);
  for (let y = 0; y < size; y++) {
    rowBase[y] = rng();
    rowFine[y] = rng();
    rowFreq[y] = 2 + Math.floor(rng() * 6);
  }

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const base = rowBase[y];
    const fine = rowFine[y];
    const prev = rowFine[(y - 1 + size) % size];
    const freq = rowFreq[y];
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const primary =
        base * 0.48 +
        (0.5 + 0.5 * Math.sin(u * Math.PI * 2 * freq + base * 6.283)) * 0.22;
      const microLine = (fine * 0.65 + prev * 0.35) * 0.16;
      const crossBuff = Math.sin((u * 1.0 + v * 0.35) * Math.PI * 16 + nSheen(u, v) * 4.0) * 0.035;
      const broad = nBroad(u, v) * 0.14;
      const h = primary + microLine + broad + crossBuff;
      height[i] = h;
      rough[i] = Math.max(0.36, Math.min(0.98, 0.48 + (1.0 - h) * 0.44));
      albedo[i] = Math.max(0.78, Math.min(1.0, 0.82 + h * 0.18));
    }
  }

  const map = buildGrayscaleTexture(albedo, size, true, 1.5, maxAniso);
  const normalMap = buildNormalFromHeight(height, size, 3.4, 1.5, maxAniso);
  const roughnessMap = buildGrayscaleTexture(rough, size, false, 1.5, maxAniso);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/** Fine CNC lathe-turned concentric brushing texture for internal core metals. */
export function createMachinedCorePbrSet(maxAniso: number, size = 256): PbrTextureSet {
  const rng = makeRng(909);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  const rowShade = new Float32Array(size);
  for (let y = 0; y < size; y++) {
    rowShade[y] = 0.35 + rng() * 0.65;
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const lathe = rowShade[y] * 0.72 + Math.sin((y / size) * Math.PI * 64) * 0.14 + 0.14;
      height[i] = lathe;
      rough[i] = 0.52 + (1.0 - lathe) * 0.36;
    }
  }

  const normalMap = buildNormalFromHeight(height, size, 2.5, 2, maxAniso);
  const roughnessMap = buildGrayscaleTexture(rough, size, false, 2, maxAniso);

  return {
    map: null,
    normalMap,
    roughnessMap,
    dispose: () => {
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}
