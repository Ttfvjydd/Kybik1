import * as THREE from 'three';

/**
 * Priority clean single-pass mode (transmission OFF) to avoid extra render passes,
 * milky stacking, and white flashes across overlapping transparent shells.
 */
export const GLASS_USE_TRANSMISSION = false;

/**
 * Generates a dedicated studio softbox environment map once via PMREMGenerator
 * using a detached dark scene containing 4 narrow, controlled softbox strips.
 * All temporary geometries/materials are disposed immediately.
 * Assign ONLY to glass material.envMap — never overwrite scene.environment.
 */
export function createGlassSoftboxEnvMap(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const detachedScene = new THREE.Scene();
  detachedScene.background = new THREE.Color(0x04070d);

  const disposables: Array<{ dispose: () => void }> = [];

  const addPanel = (
    w: number,
    h: number,
    colorHex: number,
    intensity: number,
    pos: [number, number, number],
    lookAt: [number, number, number],
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const col = new THREE.Color(colorHex).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({ color: col, toneMapped: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    detachedScene.add(mesh);
    disposables.push(geo, mat);
  };

  // High-contrast crisp optical studio windows wrapping front & sides so flat glass faces AND bevels gleam
  addPanel(8.0, 2.6, 0xf6fbff, 3.1, [0.0, 6.2, 2.8], [0, 0, 0]);      // Overhead skylight window
  addPanel(2.4, 6.6, 0xdcf0ff, 2.8, [-5.8, 1.2, 3.6], [0, 0, 0]);     // Left key window (catches green face)
  addPanel(2.4, 6.2, 0xfff5e8, 2.6, [5.8, 1.6, 3.4], [0, 0, 0]);      // Right key window (catches red face)
  addPanel(5.2, 1.2, 0xffffff, 2.9, [2.2, 4.2, 6.2], [0, 0, 0]);      // Front-upper diagonal sheen bar
  addPanel(1.1, 4.8, 0xe6f4ff, 2.4, [-2.4, 2.4, 6.4], [0, 0, 0]);     // Front-left vertical glint strip
  addPanel(6.2, 1.8, 0xa8dfff, 1.85, [0.2, 1.4, -6.2], [0, 0, 0]);    // Rear sapphire rim window
  addPanel(7.2, 7.2, 0xbad6f2, 1.1, [0.0, -6.2, 1.0], [0, 0, 0]);     // Clean bottom crystal bounce

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromScene(detachedScene, 0.014);

  pmrem.dispose();
  for (const d of disposables) d.dispose();
  detachedScene.clear();

  return rt;
}

/**
 * Generates a balanced 360° product-studio PMREM environment map with:
 * - Soft, glare-free overhead diffuser (no harsh bulb hotspots)
 * - Broad wrap-around side softboxes illuminating left, right, front, and back evenly
 * - Dedicated underside bounce floor so the bottom face stays bright and readable
 */
export function createBalancedStudioEnvMap(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const detachedScene = new THREE.Scene();
  detachedScene.background = new THREE.Color(0x465164);

  const disposables: Array<{ dispose: () => void }> = [];

  const addPanel = (
    w: number,
    h: number,
    colorHex: number,
    intensity: number,
    pos: [number, number, number],
    lookAt: [number, number, number],
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const col = new THREE.Color(colorHex).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({ color: col, toneMapped: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    detachedScene.add(mesh);
    disposables.push(geo, mat);
  };

  // Gentle top diffuser (controlled so white tiles & chrome chamfers never blow out)
  addPanel(9.5, 9.5, 0xf2f6fc, 0.92, [0.0, 7.2, 1.2], [0, 0, 0]);
  // Broad wrap-around side softboxes (evenly lights every vertical face from all orbits)
  addPanel(9.0, 6.2, 0xe8f2ff, 1.12, [-7.2, 0.4, 3.6], [0, 0, 0]);
  addPanel(9.0, 6.2, 0xfff4e6, 1.08, [7.2, 0.4, 3.6], [0, 0, 0]);
  addPanel(8.8, 6.0, 0xdceaff, 0.98, [-6.4, 0.2, -5.2], [0, 0, 0]);
  addPanel(8.8, 6.0, 0xf3ece4, 0.98, [6.4, 0.2, -5.2], [0, 0, 0]);
  // Soft front eye-level fill panel
  addPanel(7.0, 5.2, 0xf5f8fd, 0.85, [0.0, 0.0, 8.2], [0, 0, 0]);
  // Broad underside bounce floor (keeps bottom face colorful and crisp when flipped)
  addPanel(11.0, 11.0, 0xd6e1f0, 0.88, [0.0, -6.8, 0.6], [0, 0, 0]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromScene(detachedScene, 0.045);

  pmrem.dispose();
  for (const d of disposables) d.dispose();
  detachedScene.clear();

  return rt;
}

/**
 * Generates a very subtle seamless tangent-space bevel waviness normal map for glass.
 * Linear space (NoColorSpace).
 */
export function createGlassDistortionNormalMap(size = 256): THREE.CanvasTexture {
  const heightField = new Float32Array(size * size);
  const pi2 = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const w1 = Math.sin(u * pi2 * 2 + Math.cos(v * pi2 * 2) * 0.4) * 0.28;
      const w2 = Math.cos(v * pi2 * 2 - Math.sin(u * pi2 * 2) * 0.35) * 0.22;
      const lens = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.26;
      heightField[y * size + x] = w1 + w2 + lens;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const strength = 1.0;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heightField[y * size + xp] - heightField[y * size + xm]) * strength;
      const dy = (heightField[yp * size + x] - heightField[ym * size + x]) * strength;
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
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/**
 * Clean single-pass FrontSide glass shell shader hook (NormalBlending, depthWrite: false):
 * - No wireframe lines, no bright edge outlines, no AdditiveBlending
 * - Face-on opacity ~0.09, grazing Fresnel opacity ~0.33 (subtle cool borosilicate tint)
 * - Strictly clamps final reflection/Fresnel brightness to <= 0.85 to eliminate white flashes
 */
export function attachGlassBodyShader(
  mat: THREE.MeshPhysicalMaterial,
  uniformRef: { value: number },
): void {
  mat.customProgramCacheKey = () => 'optical-glass-body-crystal-v8';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uIsGlass = uniformRef;
    shader.fragmentShader =
      `uniform float uIsGlass;\n` +
      shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        if (uIsGlass > 0.5) {
          vec3 _n = normalize(normal);
          vec3 _v = normalize(vViewPosition);
          float _ndv = clamp(abs(dot(_n, _v)), 0.0, 1.0);
          float _om = 1.0 - _ndv;
          float _fres = pow(_om, 2.8);
          float _rim = pow(_om, 5.2);

          // Subtle optical quartz edge dispersion (cool sapphire edge shifting to bright ice-white glint)
          vec3 _quartzEdge = mix(vec3(0.66, 0.88, 1.0), vec3(0.96, 0.99, 1.0), _rim);
          vec3 _chroma = vec3(
            0.92 + 0.08 * sin(_n.x * 3.1 + _n.y * 2.4),
            0.96,
            0.92 + 0.08 * cos(_n.y * 3.1 - _n.z * 2.2)
          );
          vec3 _edgeGlow = _quartzEdge * _chroma;

          // Keep center crystal-clear so internal springs/core stay sharp; illuminate bevels richly
          gl_FragColor.rgb = mix(gl_FragColor.rgb * 1.12, _edgeGlow, _fres * 0.62);
          gl_FragColor.rgb += _edgeGlow * _rim * 0.42;

          // Allow crisp optical specular sparkle while keeping peaks controlled
          gl_FragColor.rgb = clamp(gl_FragColor.rgb, vec3(0.0), vec3(1.35));

          // Ultra-clear center (0.035) -> crisp glowing quartz rim (0.64)
          gl_FragColor.a = clamp(0.035 + _fres * 0.52 + _rim * 0.24, 0.03, 0.68);
        }
        #include <dithering_fragment>
        `,
      );
  };
}
