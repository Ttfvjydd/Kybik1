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

  // 4 narrow, modest architectural softbox strips for crisp thin reflections (never blinding white)
  addPanel(6.2, 0.72, 0xeaf5ff, 1.65, [0.0, 6.2, 2.4], [0, 0, 0]);     // Overhead cool strip
  addPanel(0.68, 5.2, 0xcbe8ff, 1.4, [-6.0, 1.5, 2.8], [0, 0, 0]);     // Left narrow key strip
  addPanel(0.75, 4.4, 0xfff0dc, 1.2, [6.2, 2.0, 1.6], [0, 0, 0]);      // Right warm accent strip
  addPanel(5.4, 0.65, 0x9cd8f0, 1.05, [0.4, 2.2, -6.2], [0, 0, 0]);    // Rear subtle rim strip

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromScene(detachedScene, 0.03);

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
  mat.customProgramCacheKey = () => 'optical-glass-body-clean-v7';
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
          float _fres = _om * _om;

          // Subtle cool green-cyan borosilicate glass tint stronger at grazing angles
          vec3 _glassTint = vec3(0.56, 0.78, 0.80);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, _glassTint, _fres * 0.28);

          // Strict reflection/Fresnel ceiling prevents blinding white flashes while rotating
          gl_FragColor.rgb = clamp(gl_FragColor.rgb, vec3(0.0), vec3(0.85));

          // Opacity: ~0.09 face-on -> ~0.33 grazing angle
          gl_FragColor.a = clamp(0.09 + _fres * 0.24, 0.07, 0.36);
        }
        #include <dithering_fragment>
        `,
      );
  };
}
