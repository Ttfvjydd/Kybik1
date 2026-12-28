import * as THREE from 'three';

/**
 * Creates a linear HDR render target used to capture Pass 1 (opaque speedcube internals
 * plus transmissive colored crystal plates) so Pass 2 can physically refract them through
 * the solid clear outer glass cubie shells.
 * Uses 4x MSAA on WebGL2 real GPUs to keep every refracted bevel edge razor-smooth.
 */
export function createOuterGlassRenderTarget(
  width: number,
  height: number,
  dpr: number,
  scale: number,
  samples = 0,
): THREE.WebGLRenderTarget {
  const rw = Math.max(256, Math.round(width * dpr * scale));
  const rh = Math.max(256, Math.round(height * dpr * scale));
  return new THREE.WebGLRenderTarget(rw, rh, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    depthBuffer: true,
    stencilBuffer: false,
    samples,
  });
}

export function resizeOuterGlassRenderTarget(
  rt: THREE.WebGLRenderTarget,
  width: number,
  height: number,
  dpr: number,
  scale: number,
): void {
  const rw = Math.max(256, Math.round(width * dpr * scale));
  const rh = Math.max(256, Math.round(height * dpr * scale));
  if (rt.width !== rw || rt.height !== rh) {
    rt.setSize(rw, rh);
  }
}

/**
 * Pass 2 outer crystal cubie shader material:
 * - Physically refracts the Pass 1 render target (colored transmissive crystal plates + opaque internals)
 *   using view-space normal Snell displacement on every rounded bevel, corner, and side wall.
 * - Applies true R/G/B chromatic dispersion along grazing crystal chamfers.
 * - Includes lightweight sub-pixel luminance edge smoothing (FXAA-style) to eliminate jagged stair-steps
 *   even on high-contrast refracted plate borders.
 * - Adds Schlick Fresnel + crisp studio softbox reflections so clear glass edges look solid, thick, and alive.
 * - Uses Three.js tonemapping & colorspace includes to match the linear HDR -> ACES -> sRGB pipeline exactly.
 */
export function createOuterGlassRefractMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 'dual-pass-outer-crystal-glass',
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
    uniforms: {
      uRefractTex: { value: null },
      uTexelSize: { value: new THREE.Vector2(1 / 800, 1 / 800) },
      uRefractStrength: { value: 0.015 },
      uDispersion: { value: 0.18 },
      uIorF0: { value: 0.045 },
      uBorosilicateTint: { value: new THREE.Color('#e2f3ff') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vViewNormal;
      varying vec3 vWorldPos;
      varying vec3 vViewPos;
      varying vec4 vClipPos;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vec4 mvPos = viewMatrix * worldPos;
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewNormal = normalize(normalMatrix * normal);
        vViewPos = -mvPos.xyz;
        vClipPos = projectionMatrix * mvPos;
        gl_Position = vClipPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uRefractTex;
      uniform vec2 uTexelSize;
      uniform float uRefractStrength;
      uniform float uDispersion;
      uniform float uIorF0;
      uniform vec3 uBorosilicateTint;

      varying vec3 vWorldNormal;
      varying vec3 vViewNormal;
      varying vec3 vWorldPos;
      varying vec3 vViewPos;
      varying vec4 vClipPos;

      float studioWindow(vec3 r, vec3 dir, float sharpness) {
        return pow(max(dot(r, normalize(dir)), 0.0), sharpness);
      }

      vec3 sampleSmooth(vec2 uv) {
        vec2 t = uTexelSize * 0.65;
        vec3 c  = texture2D(uRefractTex, clamp(uv, vec2(0.002), vec2(0.998))).rgb;
        vec3 nw = texture2D(uRefractTex, clamp(uv + vec2(-t.x, -t.y), vec2(0.002), vec2(0.998))).rgb;
        vec3 ne = texture2D(uRefractTex, clamp(uv + vec2( t.x, -t.y), vec2(0.002), vec2(0.998))).rgb;
        vec3 sw = texture2D(uRefractTex, clamp(uv + vec2(-t.x,  t.y), vec2(0.002), vec2(0.998))).rgb;
        vec3 se = texture2D(uRefractTex, clamp(uv + vec2( t.x,  t.y), vec2(0.002), vec2(0.998))).rgb;

        vec3 avg = (nw + ne + sw + se) * 0.25;
        float lumC = dot(c, vec3(0.299, 0.587, 0.114));
        float lumMin = min(lumC, min(min(dot(nw, vec3(0.299,0.587,0.114)), dot(ne, vec3(0.299,0.587,0.114))),
                                     min(dot(sw, vec3(0.299,0.587,0.114)), dot(se, vec3(0.299,0.587,0.114)))));
        float lumMax = max(lumC, max(max(dot(nw, vec3(0.299,0.587,0.114)), dot(ne, vec3(0.299,0.587,0.114))),
                                     max(dot(sw, vec3(0.299,0.587,0.114)), dot(se, vec3(0.299,0.587,0.114)))));
        float contrast = lumMax - lumMin;
        // Blend only across high-contrast aliased edges so flat areas & specular highlights stay crisp
        float blend = smoothstep(0.06, 0.26, contrast) * 0.42;
        return mix(c, avg, blend);
      }

      void main() {
        vec2 uv = (vClipPos.xy / vClipPos.w) * 0.5 + 0.5;
        vec3 n = normalize(vViewNormal);
        vec3 v = normalize(vViewPos);
        float ndv = clamp(dot(n, v), 0.0, 1.0);
        float om = 1.0 - ndv;

        // Snell bevel bend: sharp straight-on center, strong solid-crystal lensing along rounded corners & edges
        float edgeCurve = 0.28 + 0.72 * smoothstep(0.08, 0.85, om);
        vec2 bend = -n.xy * uRefractStrength * edgeCurve;
        vec2 d = bend * uDispersion;

        vec3 refracted;
        refracted.r = sampleSmooth(uv + bend - d).r;
        refracted.g = sampleSmooth(uv + bend).g;
        refracted.b = sampleSmooth(uv + bend + d).b;

        // Slight Beer-Lambert borosilicate tint thickening only on edges/corners
        float rimMask = pow(om, 2.0);
        float edgeMask = pow(om, 4.2);
        refracted = mix(refracted, refracted * uBorosilicateTint * 1.03, rimMask * 0.55);

        // Internal solid-glass rim light so rounded crystal corners never read empty or flat
        vec3 worldN = normalize(vWorldNormal);
        vec3 worldV = normalize(cameraPosition - vWorldPos);
        vec3 refl = reflect(-worldV, worldN);

        vec3 envRefl = vec3(0.0);
        // Controlled studio softbox windows (matches balanced 360° rig)
        envRefl += vec3(0.96, 0.98, 1.00) * studioWindow(refl, vec3(0.0, 0.92, 0.38), 28.0) * 1.45;
        envRefl += vec3(0.86, 0.94, 1.00) * studioWindow(refl, vec3(-0.82, 0.25, 0.52), 18.0) * 1.15;
        envRefl += vec3(1.00, 0.95, 0.88) * studioWindow(refl, vec3(0.84, 0.28, 0.46), 20.0) * 1.10;
        envRefl += vec3(1.00, 1.00, 1.00) * studioWindow(refl, vec3(0.32, 0.62, 0.72), 64.0) * 1.85;
        envRefl += vec3(0.72, 0.88, 1.00) * studioWindow(refl, vec3(-0.22, 0.35, -0.91), 14.0) * 0.85;
        envRefl += vec3(0.78, 0.86, 0.96) * studioWindow(refl, vec3(0.0, -0.95, 0.30), 6.0) * 0.55;

        // Schlick Fresnel (crystal crown glass F0 ~0.045)
        float fres = uIorF0 + (1.0 - uIorF0) * pow(om, 4.2);
        vec3 col = mix(refracted, envRefl, clamp(fres * 0.66, 0.0, 0.6));

        // Crisp subtle optical quartz glint on tightest chamfer edge
        col += vec3(0.84, 0.94, 1.00) * edgeMask * 0.18;
        // Very subtle physical prism sheen strictly on sharpest beveled corners
        vec3 prism = vec3(
          0.5 + 0.5 * sin(n.x * 4.5 + n.y * 2.5),
          0.5 + 0.5 * sin(n.x * 4.5 + n.y * 2.5 + 2.094),
          0.5 + 0.5 * sin(n.x * 4.5 + n.y * 2.5 + 4.188)
        );
        col += prism * edgeMask * 0.045;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
