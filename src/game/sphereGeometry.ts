import * as THREE from 'three';
import { FaceKey } from './types';

export const SPHERE_OUTER_RADIUS = 1.66;
export const SPHERE_INNER_RADIUS = 1.12;
export const SPHERE_STICKER_THICKNESS = 0.036;

interface FaceBasis {
  n: THREE.Vector3;
  u: THREE.Vector3;
  v: THREE.Vector3;
}

const FACE_BASIS: Record<FaceKey, FaceBasis> = {
  px: { n: new THREE.Vector3(1, 0, 0), u: new THREE.Vector3(0, 0, -1), v: new THREE.Vector3(0, 1, 0) },
  nx: { n: new THREE.Vector3(-1, 0, 0), u: new THREE.Vector3(0, 0, 1), v: new THREE.Vector3(0, 1, 0) },
  py: { n: new THREE.Vector3(0, 1, 0), u: new THREE.Vector3(1, 0, 0), v: new THREE.Vector3(0, 0, -1) },
  ny: { n: new THREE.Vector3(0, -1, 0), u: new THREE.Vector3(1, 0, 0), v: new THREE.Vector3(0, 0, 1) },
  pz: { n: new THREE.Vector3(0, 0, 1), u: new THREE.Vector3(1, 0, 0), v: new THREE.Vector3(0, 1, 0) },
  nz: { n: new THREE.Vector3(0, 0, -1), u: new THREE.Vector3(-1, 0, 0), v: new THREE.Vector3(0, 1, 0) },
};

/** Maps a cube-face cell [u0,u1]x[v0,v1] (in [-1,1]) onto a spherical shell patch (outer cap + inner cap + side walls). */
export function buildSphericalPatchGeometry(
  faceKey: FaceKey,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  rInner: number,
  rOuter: number,
  segments = 12,
): THREE.BufferGeometry {
  const { n, u, v } = FACE_BASIS[faceKey];
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  const sample = (su: number, sv: number, rad: number): THREE.Vector3 => {
    return new THREE.Vector3()
      .addScaledVector(n, 1)
      .addScaledVector(u, su)
      .addScaledVector(v, sv)
      .normalize()
      .multiplyScalar(rad);
  };

  const pushTri = (
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    na: THREE.Vector3,
    nb: THREE.Vector3,
    nc: THREE.Vector3,
    ua: [number, number],
    ub: [number, number],
    uc: [number, number],
  ) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    normals.push(na.x, na.y, na.z, nb.x, nb.y, nb.z, nc.x, nc.y, nc.z);
    uvs.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  };

  // Outer spherical surface (exact analytical outward unit normals for zero faceting)
  for (let i = 0; i < segments; i++) {
    const tu0 = i / segments;
    const tu1 = (i + 1) / segments;
    const su0 = THREE.MathUtils.lerp(u0, u1, tu0);
    const su1 = THREE.MathUtils.lerp(u0, u1, tu1);
    for (let j = 0; j < segments; j++) {
      const tv0 = j / segments;
      const tv1 = (j + 1) / segments;
      const sv0 = THREE.MathUtils.lerp(v0, v1, tv0);
      const sv1 = THREE.MathUtils.lerp(v0, v1, tv1);

      const p00 = sample(su0, sv0, rOuter);
      const p10 = sample(su1, sv0, rOuter);
      const p11 = sample(su1, sv1, rOuter);
      const p01 = sample(su0, sv1, rOuter);

      const n00 = p00.clone().normalize();
      const n10 = p10.clone().normalize();
      const n11 = p11.clone().normalize();
      const n01 = p01.clone().normalize();

      pushTri(p00, p10, p11, n00, n10, n11, [tu0, tv0], [tu1, tv0], [tu1, tv1]);
      pushTri(p00, p11, p01, n00, n11, n01, [tu0, tv0], [tu1, tv1], [tu0, tv1]);
    }
  }

  // Inner surface (facing origin, reversed winding + exact inward unit normals)
  for (let i = 0; i < segments; i++) {
    const tu0 = i / segments;
    const tu1 = (i + 1) / segments;
    const su0 = THREE.MathUtils.lerp(u0, u1, tu0);
    const su1 = THREE.MathUtils.lerp(u0, u1, tu1);
    for (let j = 0; j < segments; j++) {
      const tv0 = j / segments;
      const tv1 = (j + 1) / segments;
      const sv0 = THREE.MathUtils.lerp(v0, v1, tv0);
      const sv1 = THREE.MathUtils.lerp(v0, v1, tv1);

      const p00 = sample(su0, sv0, rInner);
      const p10 = sample(su1, sv0, rInner);
      const p11 = sample(su1, sv1, rInner);
      const p01 = sample(su0, sv1, rInner);

      const n00 = p00.clone().normalize().negate();
      const n10 = p10.clone().normalize().negate();
      const n11 = p11.clone().normalize().negate();
      const n01 = p01.clone().normalize().negate();

      pushTri(p00, p11, p10, n00, n11, n10, [tu0, tv0], [tu1, tv1], [tu1, tv0]);
      pushTri(p00, p01, p11, n00, n01, n11, [tu0, tv0], [tu0, tv1], [tu1, tv1]);
    }
  }

  // 4 side walls closing the spherical wedge with crisp flat edge normals
  const addWall = (aFn: (t: number) => [number, number], bFn: (t: number) => [number, number]) => {
    for (let i = 0; i < segments; i++) {
      const t0 = i / segments;
      const t1 = (i + 1) / segments;
      const [au0, av0] = aFn(t0);
      const [au1, av1] = aFn(t1);
      const [bu0, bv0] = bFn(t0);
      const [bu1, bv1] = bFn(t1);
      const o0 = sample(au0, av0, rOuter);
      const o1 = sample(au1, av1, rOuter);
      const i0 = sample(bu0, bv0, rInner);
      const i1 = sample(bu1, bv1, rInner);
      const wn = new THREE.Vector3()
        .subVectors(i1, i0)
        .cross(new THREE.Vector3().subVectors(o1, i0))
        .normalize();
      pushTri(i0, i1, o1, wn, wn, wn, [t0, 0], [t1, 0], [t1, 1]);
      pushTri(i0, o1, o0, wn, wn, wn, [t0, 0], [t1, 1], [t0, 1]);
    }
  };

  // Bottom (sv = v0), Right (su = u1), Top (sv = v1), Left (su = u0)
  addWall(
    (t) => [THREE.MathUtils.lerp(u0, u1, t), v0],
    (t) => [THREE.MathUtils.lerp(u0, u1, t), v0],
  );
  addWall(
    (t) => [u1, THREE.MathUtils.lerp(v0, v1, t)],
    (t) => [u1, THREE.MathUtils.lerp(v0, v1, t)],
  );
  addWall(
    (t) => [THREE.MathUtils.lerp(u1, u0, t), v1],
    (t) => [THREE.MathUtils.lerp(u1, u0, t), v1],
  );
  addWall(
    (t) => [u0, THREE.MathUtils.lerp(v1, v0, t)],
    (t) => [u0, THREE.MathUtils.lerp(v1, v0, t)],
  );

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('uv1', new THREE.Float32BufferAttribute(uvs.slice(), 2));
  return geo;
}

/**
 * Given a cubie coordinate in {-2, 0, +2}^3 on a 3x3 grid and one of its outer faces,
 * returns the exact cube-face UV bounds [u0, u1, v0, v1] in [-1, 1].
 */
export function getSphereCellBounds(
  cx: number,
  cy: number,
  cz: number,
  faceKey: FaceKey,
  insetRatio = 0.94,
): [number, number, number, number] {
  const { u, v } = FACE_BASIS[faceKey];
  const cellU = (cx * u.x + cy * u.y + cz * u.z) / 2; // -1, 0, +1
  const cellV = (cx * v.x + cy * v.y + cz * v.z) / 2;
  const centerU = cellU * (2 / 3);
  const centerV = cellV * (2 / 3);
  const half = (1 / 3) * insetRatio;
  return [centerU - half, centerU + half, centerV - half, centerV + half];
}
