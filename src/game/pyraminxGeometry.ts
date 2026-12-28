import * as THREE from 'three';
import {
  Bary4,
  PYR_FACE_NORMALS,
  PYR_RADIUS,
  PyraminxPieceDef,
  baryToWorld,
} from './pyraminxLogic';

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _ab = new THREE.Vector3();
const _ac = new THREE.Vector3();
const _n = new THREE.Vector3();
const _tc = new THREE.Vector3();

function pushOutwardTri(
  positions: number[],
  uvs: number[],
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3,
  centroid: THREE.Vector3,
  uvBasisU?: THREE.Vector3,
  uvBasisV?: THREE.Vector3,
  uvOrigin?: THREE.Vector3,
  uvScale = 1,
): void {
  _ab.subVectors(b, a);
  _ac.subVectors(c, a);
  _n.crossVectors(_ab, _ac);
  _tc.copy(a).add(b).add(c).divideScalar(3).sub(centroid);

  const flip = _n.dot(_tc) < 0;
  const p1 = a;
  const p2 = flip ? c : b;
  const p3 = flip ? b : c;
  positions.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z);

  if (uvBasisU && uvBasisV && uvOrigin) {
    for (const p of [p1, p2, p3]) {
      _tc.subVectors(p, uvOrigin);
      uvs.push(_tc.dot(uvBasisU) * uvScale + 0.5, _tc.dot(uvBasisV) * uvScale + 0.5);
    }
  } else {
    uvs.push(p1.x * 0.5 + 0.5, p1.y * 0.5 + 0.5, p2.x * 0.5 + 0.5, p2.y * 0.5 + 0.5, p3.x * 0.5 + 0.5, p3.y * 0.5 + 0.5);
  }
}

function makePlanarBasis(normal: THREE.Vector3): { u: THREE.Vector3; v: THREE.Vector3 } {
  const ref = Math.abs(normal.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(ref, normal).normalize();
  const v = new THREE.Vector3().crossVectors(normal, u).normalize();
  return { u, v };
}

/**
 * Computes outward triangle face index triples for a convex polyhedron given its vertex list.
 */
function computeConvexFaces(verts: THREE.Vector3[]): [number, number, number][] {
  if (verts.length === 4) {
    return [
      [0, 1, 2],
      [0, 2, 3],
      [0, 3, 1],
      [1, 3, 2],
    ];
  }
  const faces: [number, number, number][] = [];
  const eps = 1e-4;
  for (let i = 0; i < verts.length; i++) {
    for (let j = i + 1; j < verts.length; j++) {
      for (let k = j + 1; k < verts.length; k++) {
        _ab.subVectors(verts[j], verts[i]);
        _ac.subVectors(verts[k], verts[i]);
        _n.crossVectors(_ab, _ac);
        const len = _n.length();
        if (len < 1e-5) continue;
        _n.divideScalar(len);

        let pos = 0;
        let neg = 0;
        for (let m = 0; m < verts.length; m++) {
          if (m === i || m === j || m === k) continue;
          const d = _n.dot(_tc.subVectors(verts[m], verts[i]));
          if (d > eps) pos++;
          else if (d < -eps) neg++;
        }
        if (pos === 0 || neg === 0) {
          faces.push([i, j, k]);
        }
      }
    }
  }
  return faces;
}

/**
 * Builds a high-detail beveled convex body for a Pyraminx piece (tetrahedron or octahedron).
 * Each face is inset slightly and connected across chamfered edge quads + corner bevel caps
 * so studio light catches crisp machined bevel highlights on every edge.
 */
export function buildPyraminxPieceBodyGeometry(
  def: PyraminxPieceDef,
  shrinkFactor = 0.955,
  radius: number = PYR_RADIUS,
): THREE.BufferGeometry {
  const raw = def.vertices.map((b) => {
    const [x, y, z] = baryToWorld(b, radius);
    return new THREE.Vector3(x, y, z);
  });
  const centroid = new THREE.Vector3();
  for (const v of raw) centroid.add(v);
  centroid.divideScalar(raw.length);

  const verts = raw.map((v) => v.clone().sub(centroid).multiplyScalar(shrinkFactor).add(centroid));
  const faces = computeConvexFaces(verts);

  const positions: number[] = [];
  const uvs: number[] = [];

  // Inset factor controls crisp bevel chamfer width
  const insetRatio = 0.885;
  const pullBack = 0.048 * shrinkFactor;

  // Store each face's inset corner points mapped by original vertex index
  const faceInsetVerts: Array<Map<number, THREE.Vector3>> = [];
  const edgeMap = new Map<string, Array<{ fi: number; iA: number; iB: number }>>();
  const vertexRings = new Map<number, THREE.Vector3[]>();

  faces.forEach(([ia, ib, ic], fi) => {
    _a.copy(verts[ia]);
    _b.copy(verts[ib]);
    _c.copy(verts[ic]);

    const fc = new THREE.Vector3().copy(_a).add(_b).add(_c).divideScalar(3);
    const fn = new THREE.Vector3()
      .crossVectors(_ab.subVectors(_b, _a), _ac.subVectors(_c, _a))
      .normalize();
    if (fn.dot(_tc.subVectors(fc, centroid)) < 0) fn.negate();

    // Inset vertices slightly toward face centroid & lift marginally outward for plump bevel profile
    const map = new Map<number, THREE.Vector3>();
    for (const vi of [ia, ib, ic]) {
      const p = verts[vi].clone().lerp(fc, 1 - insetRatio).addScaledVector(fn, pullBack * 0.22);
      map.set(vi, p);
      if (!vertexRings.has(vi)) vertexRings.set(vi, []);
      vertexRings.get(vi)!.push(p);
    }
    faceInsetVerts.push(map);

    // Emit main inset flat face with clean planar UVs
    const { u, v } = makePlanarBasis(fn);
    pushOutwardTri(
      positions,
      uvs,
      map.get(ia)!,
      map.get(ib)!,
      map.get(ic)!,
      centroid,
      u,
      v,
      fc,
      1.15,
    );

    // Register undirected edges for chamfer bridging
    for (const [e0, e1] of [
      [ia, ib],
      [ib, ic],
      [ic, ia],
    ] as [number, number][]) {
      const key = e0 < e1 ? `${e0}_${e1}` : `${e1}_${e0}`;
      if (!edgeMap.has(key)) edgeMap.set(key, []);
      edgeMap.get(key)!.push({ fi, iA: e0 < e1 ? e0 : e1, iB: e0 < e1 ? e1 : e0 });
    }
  });

  // Bridge adjacent face inset edges with beveled chamfer quads
  for (const pair of edgeMap.values()) {
    if (pair.length !== 2) continue;
    const [f0, f1] = pair;
    const a0 = faceInsetVerts[f0.fi].get(f0.iA)!;
    const b0 = faceInsetVerts[f0.fi].get(f0.iB)!;
    const a1 = faceInsetVerts[f1.fi].get(f1.iA)!;
    const b1 = faceInsetVerts[f1.fi].get(f1.iB)!;

    pushOutwardTri(positions, uvs, a0, b0, b1, centroid);
    pushOutwardTri(positions, uvs, a0, b1, a1, centroid);
  }

  // Cap each original corner with a convex bevel fan sorted around its outward corner normal
  for (const [vi, ring] of vertexRings.entries()) {
    if (ring.length < 3) continue;
    const cornerNorm = verts[vi].clone().sub(centroid).normalize();
    const center = new THREE.Vector3();
    for (const p of ring) center.add(p);
    center.divideScalar(ring.length);

    const { u, v } = makePlanarBasis(cornerNorm);
    const sorted = [...ring].sort((p, q) => {
      const angP = Math.atan2(_tc.subVectors(p, center).dot(v), _tc.dot(u));
      const angQ = Math.atan2(_ab.subVectors(q, center).dot(v), _ab.dot(u));
      return angP - angQ;
    });

    for (let i = 0; i < sorted.length; i++) {
      const p0 = sorted[i];
      const p1 = sorted[(i + 1) % sorted.length];
      pushOutwardTri(positions, uvs, center, p0, p1, centroid, u, v, center, 2.0);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a multi-tier beveled 3D triangular sticker tile with rounded corners and clean planar UVs,
 * sitting flush on outer face `faceIdx` of a Pyraminx piece.
 */
export function buildPyraminxStickerGeometry(
  def: PyraminxPieceDef,
  faceIdx: number,
  bodyShrink = 0.955,
  inset = 0.78,
  thickness = 0.044,
  radius: number = PYR_RADIUS,
): { geometry: THREE.BufferGeometry; center: THREE.Vector3 } {
  const raw = def.vertices.map((b) => {
    const [x, y, z] = baryToWorld(b, radius);
    return new THREE.Vector3(x, y, z);
  });
  const pieceCentroid = new THREE.Vector3();
  for (const v of raw) pieceCentroid.add(v);
  pieceCentroid.divideScalar(raw.length);

  const faceVerts: THREE.Vector3[] = [];
  def.vertices.forEach((b: Bary4, idx: number) => {
    if (b[faceIdx] === 0) {
      faceVerts.push(
        raw[idx].clone().sub(pieceCentroid).multiplyScalar(bodyShrink).add(pieceCentroid),
      );
    }
  });

  const triCenter = new THREE.Vector3();
  for (const v of faceVerts) triCenter.add(v);
  triCenter.divideScalar(faceVerts.length);

  const normal = new THREE.Vector3(...PYR_FACE_NORMALS[faceIdx]).normalize();
  const { u: basisU, v: basisV } = makePlanarBasis(normal);

  // Create a smooth rounded-corner triangular outline in local 3D plane (18 points)
  const rawLocal = faceVerts.map((v) => v.clone().sub(triCenter).multiplyScalar(inset));
  const outline: THREE.Vector3[] = [];
  const cornerSegs = 8;
  const cornerTrim = 0.16;

  for (let i = 0; i < 3; i++) {
    const prev = rawLocal[(i + 2) % 3];
    const curr = rawLocal[i];
    const next = rawLocal[(i + 1) % 3];
    const pStart = curr.clone().lerp(prev, cornerTrim);
    const pEnd = curr.clone().lerp(next, cornerTrim);

    for (let s = 0; s <= cornerSegs; s++) {
      const t = s / cornerSegs;
      const it = 1 - t;
      // Quadratic bezier rounding each corner smoothly
      const pt = new THREE.Vector3()
        .addScaledVector(pStart, it * it)
        .addScaledVector(curr, 2 * it * t)
        .addScaledVector(pEnd, t * t);
      outline.push(pt);
    }
  }

  // 4-ring smooth pillowed bevel profile from base to top face
  const profile: Array<{ scale: number; h: number }> = [
    { scale: 1.0, h: 0.0 },
    { scale: 0.99, h: thickness * 0.34 },
    { scale: 0.955, h: thickness * 0.72 },
    { scale: 0.905, h: thickness * 0.95 },
    { scale: 0.85, h: thickness },
  ];

  const rings = profile.map(({ scale, h }) =>
    outline.map((p) => p.clone().multiplyScalar(scale).addScaledVector(normal, h)),
  );

  const n = outline.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const localCentroid = new THREE.Vector3().addScaledVector(normal, thickness * 0.45);
  const uvOrigin = new THREE.Vector3(0, 0, 0);
  const uvScale = 1.15;

  // Base cap (hidden against body)
  const baseCenter = new THREE.Vector3(0, 0, 0);
  for (let i = 0; i < n; i++) {
    pushOutwardTri(
      positions,
      uvs,
      baseCenter,
      rings[0][(i + 1) % n],
      rings[0][i],
      localCentroid,
      basisU,
      basisV,
      uvOrigin,
      uvScale,
    );
  }

  // Side beveled skirts
  for (let r = 0; r < rings.length - 1; r++) {
    const r0 = rings[r];
    const r1 = rings[r + 1];
    for (let i = 0; i < n; i++) {
      const ni = (i + 1) % n;
      pushOutwardTri(positions, uvs, r0[i], r0[ni], r1[ni], localCentroid, basisU, basisV, uvOrigin, uvScale);
      pushOutwardTri(positions, uvs, r0[i], r1[ni], r1[i], localCentroid, basisU, basisV, uvOrigin, uvScale);
    }
  }

  // Top flat cap
  const topRing = rings[rings.length - 1];
  const topCenter = new THREE.Vector3().addScaledVector(normal, thickness * 1.015);
  for (let i = 0; i < n; i++) {
    pushOutwardTri(
      positions,
      uvs,
      topCenter,
      topRing[i],
      topRing[(i + 1) % n],
      localCentroid,
      basisU,
      basisV,
      uvOrigin,
      uvScale,
    );
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));

  // Build radial uv1 coordinates so tile-edge aoMap grounds triangular bevels smoothly
  let maxDist = 0.001;
  const localRadii = new Float32Array(positions.length / 3);
  for (let i = 0; i < localRadii.length; i++) {
    const px = positions[i * 3];
    const py = positions[i * 3 + 1];
    const pz = positions[i * 3 + 2];
    const du = px * basisU.x + py * basisU.y + pz * basisU.z;
    const dv = px * basisV.x + py * basisV.y + pz * basisV.z;
    const r = Math.hypot(du, dv);
    localRadii[i] = r;
    if (r > maxDist) maxDist = r;
  }
  const uv1 = new Float32Array(localRadii.length * 2);
  for (let i = 0; i < localRadii.length; i++) {
    const normR = Math.min(1, localRadii[i] / maxDist);
    // Map center -> (0.5, 0.5) and outer rim -> (0.5 + 0.49, 0.5)
    uv1[i * 2] = 0.5 + normR * 0.49;
    uv1[i * 2 + 1] = 0.5;
  }
  geometry.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
  geometry.computeVertexNormals();

  // Slightly proud of beveled body face to avoid Z-fighting
  const center = triCenter.clone().addScaledVector(normal, 0.014);
  return { geometry, center };
}
