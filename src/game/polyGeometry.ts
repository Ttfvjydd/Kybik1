import * as THREE from 'three';

export interface PolyFace {
  normal: THREE.Vector3;
  verts: THREE.Vector3[];
  /** Optional semantic tag (e.g. outer face key / megaminx face index) */
  tag?: string | number;
}

const EPS = 1e-5;

function signedDist(p: THREE.Vector3, n: THREE.Vector3, d: number): number {
  return p.dot(n) - d;
}

function dedupePolygon(pts: THREE.Vector3[]): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (const p of pts) {
    if (out.length === 0 || out[out.length - 1].distanceToSquared(p) > EPS * EPS) {
      out.push(p);
    }
  }
  if (out.length > 1 && out[0].distanceToSquared(out[out.length - 1]) <= EPS * EPS) {
    out.pop();
  }
  return out;
}

function sortCoplanarCCW(pts: THREE.Vector3[], normal: THREE.Vector3): THREE.Vector3[] {
  if (pts.length < 3) return pts;
  const center = new THREE.Vector3();
  for (const p of pts) center.add(p);
  center.divideScalar(pts.length);

  const up = Math.abs(normal.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const u = new THREE.Vector3().crossVectors(up, normal).normalize();
  const v = new THREE.Vector3().crossVectors(normal, u).normalize();

  return [...pts].sort((a, b) => {
    const da = a.clone().sub(center);
    const db = b.clone().sub(center);
    return Math.atan2(da.dot(v), da.dot(u)) - Math.atan2(db.dot(v), db.dot(u));
  });
}

function clipPolygonByPlane(
  verts: THREE.Vector3[],
  normal: THREE.Vector3,
  d: number,
  capPoints: THREE.Vector3[],
): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  const n = verts.length;
  for (let i = 0; i < n; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % n];
    const da = signedDist(a, normal, d);
    const db = signedDist(b, normal, d);
    const inA = da <= EPS;
    const inB = db <= EPS;

    if (inA) out.push(a.clone());

    if (inA !== inB) {
      const t = da / (da - db);
      const inter = a.clone().lerp(b, t);
      out.push(inter);
      capPoints.push(inter.clone());
    } else if (Math.abs(da) <= EPS) {
      capPoints.push(a.clone());
    }
  }
  return dedupePolygon(out);
}

/**
 * Clips a convex polyhedron to the half-space dot(p, normal) <= d,
 * preserving face tags on surviving outer faces and capping the cut cleanly.
 */
export function clipPolyhedronByPlane(
  faces: PolyFace[],
  normalRaw: THREE.Vector3,
  d: number,
  capTag?: string | number,
): PolyFace[] {
  const normal = normalRaw.clone().normalize();
  const nextFaces: PolyFace[] = [];
  const capPoints: THREE.Vector3[] = [];

  for (const face of faces) {
    const clipped = clipPolygonByPlane(face.verts, normal, d, capPoints);
    if (clipped.length >= 3) {
      nextFaces.push({ normal: face.normal.clone(), verts: clipped, tag: face.tag });
    }
  }

  // Deduplicate & order cap polygon points lying on the cutting plane
  const uniqueCap: THREE.Vector3[] = [];
  for (const p of capPoints) {
    if (!uniqueCap.some((q) => q.distanceToSquared(p) < 1e-6)) {
      uniqueCap.push(p);
    }
  }
  if (uniqueCap.length >= 3) {
    nextFaces.push({
      normal: normal.clone(),
      verts: sortCoplanarCCW(uniqueCap, normal),
      tag: capTag,
    });
  }

  return nextFaces;
}

/** Creates an initial large axis-aligned bounding box as PolyFace[]. */
export function createBoxPolyhedron(halfExtent: number, tagFaces = false): PolyFace[] {
  const h = halfExtent;
  const defs: Array<{ n: [number, number, number]; v: [number, number, number][]; tag: string }> = [
    { n: [1, 0, 0], v: [[h, -h, h], [h, -h, -h], [h, h, -h], [h, h, h]], tag: 'px' },
    { n: [-1, 0, 0], v: [[-h, -h, -h], [-h, -h, h], [-h, h, h], [-h, h, -h]], tag: 'nx' },
    { n: [0, 1, 0], v: [[-h, h, h], [h, h, h], [h, h, -h], [-h, h, -h]], tag: 'py' },
    { n: [0, -1, 0], v: [[-h, -h, -h], [h, -h, -h], [h, -h, h], [-h, -h, h]], tag: 'ny' },
    { n: [0, 0, 1], v: [[-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h]], tag: 'pz' },
    { n: [0, 0, -1], v: [[h, -h, -h], [-h, -h, -h], [-h, h, -h], [h, h, -h]], tag: 'nz' },
  ];
  return defs.map((f) => ({
    normal: new THREE.Vector3(...f.n),
    verts: f.v.map((p) => new THREE.Vector3(...p)),
    tag: tagFaces ? f.tag : undefined,
  }));
}

export function computePolyhedronCentroid(faces: PolyFace[]): THREE.Vector3 {
  const pts: THREE.Vector3[] = [];
  for (const f of faces) {
    for (const v of f.verts) {
      if (!pts.some((q) => q.distanceToSquared(v) < 1e-6)) pts.push(v);
    }
  }
  const c = new THREE.Vector3();
  if (pts.length === 0) return c;
  for (const p of pts) c.add(p);
  return c.divideScalar(pts.length);
}

/**
 * Converts a convex polyhedron into a centered or origin-relative BufferGeometry
 * with flat crisp normals and planar UVs (including uv1 for aoMap).
 */
export function buildPolyhedronGeometry(
  faces: PolyFace[],
  shrinkFactor = 0.96,
  shrinkCenter?: THREE.Vector3,
): THREE.BufferGeometry {
  const center = shrinkCenter ? shrinkCenter.clone() : computePolyhedronCentroid(faces);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  for (const face of faces) {
    const n = face.normal;
    if (face.verts.length < 3) continue;
    const up = Math.abs(n.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const uAxis = new THREE.Vector3().crossVectors(up, n).normalize();
    const vAxis = new THREE.Vector3().crossVectors(n, uAxis).normalize();

    const scaled = face.verts.map((v) =>
      v.clone().sub(center).multiplyScalar(shrinkFactor).add(center),
    );
    const fc = new THREE.Vector3();
    for (const p of scaled) fc.add(p);
    fc.divideScalar(scaled.length);

    let maxSpan = 0.001;
    for (const p of scaled) {
      const d = p.clone().sub(fc);
      maxSpan = Math.max(maxSpan, Math.abs(d.dot(uAxis)), Math.abs(d.dot(vAxis)));
    }
    const inv = 0.5 / maxSpan;

    for (let i = 1; i < scaled.length - 1; i++) {
      const tri = [scaled[0], scaled[i], scaled[i + 1]];
      for (const p of tri) {
        positions.push(p.x, p.y, p.z);
        normals.push(n.x, n.y, n.z);
        const rel = p.clone().sub(fc);
        uvs.push(rel.dot(uAxis) * inv + 0.5, rel.dot(vAxis) * inv + 0.5);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('uv1', new THREE.Float32BufferAttribute(uvs.slice(), 2));
  return geo;
}

/**
 * Builds a slightly raised beveled planar sticker prism geometry from a polygon face
 * (inset toward the face centroid and extruded outward cleanly along `face.normal`).
 */
export function buildPolygonStickerGeometry(
  face: PolyFace,
  bodyShrink = 0.96,
  shrinkCenter: THREE.Vector3,
  inset = 0.8,
  thickness = 0.032,
): THREE.BufferGeometry {
  const n = face.normal.clone().normalize();
  const baseVerts = face.verts.map((v) =>
    v.clone().sub(shrinkCenter).multiplyScalar(bodyShrink).add(shrinkCenter),
  );
  const fc = new THREE.Vector3();
  for (const p of baseVerts) fc.add(p);
  fc.divideScalar(baseVerts.length);

  // Pull sticker verts gently inward from body face boundary for crisp dark border
  const innerVerts = baseVerts.map((v) => v.clone().sub(fc).multiplyScalar(inset).add(fc));
  const lift = n.clone().multiplyScalar(thickness);
  const topVerts = innerVerts.map((v) => v.clone().add(lift));
  const botVerts = innerVerts.map((v) => v.clone().addScaledVector(n, 0.002));

  const up = Math.abs(n.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const uAxis = new THREE.Vector3().crossVectors(up, n).normalize();
  const vAxis = new THREE.Vector3().crossVectors(n, uAxis).normalize();

  let maxSpan = 0.001;
  for (const p of innerVerts) {
    const d = p.clone().sub(fc);
    maxSpan = Math.max(maxSpan, Math.abs(d.dot(uAxis)), Math.abs(d.dot(vAxis)));
  }
  const inv = 0.5 / maxSpan;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  // Top face
  for (let i = 1; i < topVerts.length - 1; i++) {
    const tri = [topVerts[0], topVerts[i], topVerts[i + 1]];
    for (const p of tri) {
      positions.push(p.x, p.y, p.z);
      normals.push(n.x, n.y, n.z);
      const rel = p.clone().sub(fc).sub(lift);
      uvs.push(rel.dot(uAxis) * inv + 0.5, rel.dot(vAxis) * inv + 0.5);
    }
  }

  // Side bevel skirt
  const count = topVerts.length;
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    const b0 = botVerts[i];
    const b1 = botVerts[j];
    const t0 = topVerts[i];
    const t1 = topVerts[j];
    const sideN = new THREE.Vector3()
      .subVectors(b1, b0)
      .cross(new THREE.Vector3().subVectors(t0, b0))
      .normalize();

    const quad = [b0, b1, t1, b0, t1, t0];
    for (const p of quad) {
      positions.push(p.x, p.y, p.z);
      normals.push(sideN.x, sideN.y, sideN.z);
      uvs.push(0.1, 0.1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('uv1', new THREE.Float32BufferAttribute(uvs.slice(), 2));
  return geo;
}
