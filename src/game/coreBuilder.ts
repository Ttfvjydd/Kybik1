import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PYR_VERTEX_DIRS } from './pyraminxLogic';
import { PbrTextureSet } from './pbrTextures';

export interface CoreMaterialSet {
  hub: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  spring: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  darkScrew: THREE.MeshStandardMaterial;
  track: THREE.MeshStandardMaterial;
  magnet: THREE.MeshStandardMaterial;
}

export function createCoreMaterials(machinedPbr?: PbrTextureSet): CoreMaterialSet {
  const metalProps = machinedPbr
    ? {
        normalMap: machinedPbr.normalMap,
        roughnessMap: machinedPbr.roughnessMap,
      }
    : {};

  return {
    // Anodized CNC-machined dark titanium hub
    hub: new THREE.MeshStandardMaterial({
      color: 0x1b222e,
      roughness: 0.38,
      metalness: 0.86,
      normalScale: new THREE.Vector2(0.28, 0.28),
      envMapIntensity: 1.05,
      ...metalProps,
    }),
    // Precision lathe-ground chrome steel shafts
    steel: new THREE.MeshStandardMaterial({
      color: 0xd0dae6,
      roughness: 0.18,
      metalness: 0.96,
      normalScale: new THREE.Vector2(0.18, 0.18),
      envMapIntensity: 1.3,
      ...metalProps,
    }),
    // Polished coiled spring steel
    spring: new THREE.MeshStandardMaterial({
      color: 0xe2e9f2,
      roughness: 0.19,
      metalness: 0.96,
      envMapIntensity: 1.25,
    }),
    // CNC-turned brass / gold tension washers & hex nuts
    brass: new THREE.MeshStandardMaterial({
      color: 0xd8a846,
      roughness: 0.26,
      metalness: 0.93,
      normalScale: new THREE.Vector2(0.22, 0.22),
      envMapIntensity: 1.2,
      ...metalProps,
    }),
    // Black-oxide center tension screw caps
    darkScrew: new THREE.MeshStandardMaterial({
      color: 0x262d38,
      roughness: 0.3,
      metalness: 0.88,
      normalScale: new THREE.Vector2(0.22, 0.22),
      envMapIntensity: 1.0,
      ...metalProps,
    }),
    // Anti-pop gunmetal guide track rings
    track: new THREE.MeshStandardMaterial({
      color: 0x353f4e,
      roughness: 0.4,
      metalness: 0.8,
      normalScale: new THREE.Vector2(0.24, 0.24),
      envMapIntensity: 0.9,
      ...metalProps,
    }),
    // Nickel-plated neodymium corner magnet capsules
    magnet: new THREE.MeshStandardMaterial({
      color: 0xe8eff7,
      roughness: 0.08,
      metalness: 0.99,
      envMapIntensity: 1.4,
    }),
  };
}

export function disposeCoreMaterials(mats: CoreMaterialSet): void {
  Object.values(mats).forEach((m) => m.dispose());
}

/** Custom 3D helical curve for real coiled tension springs along +Y. */
class HelixCurve extends THREE.Curve<THREE.Vector3> {
  private radius: number;
  private length: number;
  private turns: number;

  constructor(radius: number, length: number, turns: number) {
    super();
    this.radius = radius;
    this.length = length;
    this.turns = turns;
  }

  getPoint(t: number, optionalTarget = new THREE.Vector3()): THREE.Vector3 {
    const angle = t * Math.PI * 2 * this.turns;
    return optionalTarget.set(
      Math.cos(angle) * this.radius,
      t * this.length,
      Math.sin(angle) * this.radius,
    );
  }
}

/** Builds a high-detail CNC axis arm (+Y local): flange collar, threaded shaft, smooth coil spring, washers, hex nut, slotted screw head. */
function buildAxisArm(
  mats: CoreMaterialSet,
  reach: number,
  radiusScale: number,
): THREE.Group {
  const arm = new THREE.Group();
  const r = radiusScale;

  // 1. Machined hub socket collar with chamfered base flange
  const socketGeo = new THREE.CylinderGeometry(0.14 * r, 0.175 * r, 0.115 * r, 32);
  const socket = new THREE.Mesh(socketGeo, mats.hub);
  socket.position.y = reach * 0.24;
  socket.renderOrder = 0;
  arm.add(socket);

  const flangeGeo = new THREE.TorusGeometry(0.168 * r, 0.016 * r, 12, 32);
  flangeGeo.rotateX(Math.PI / 2);
  const flange = new THREE.Mesh(flangeGeo, mats.track);
  flange.position.y = reach * 0.24 - 0.048 * r;
  flange.renderOrder = 0;
  arm.add(flange);

  // 2. Precision chrome threaded center shaft
  const shaftLen = reach * 0.72;
  const shaftGeo = new THREE.CylinderGeometry(0.052 * r, 0.052 * r, shaftLen, 24);
  const shaft = new THREE.Mesh(shaftGeo, mats.steel);
  shaft.position.y = reach * 0.25 + shaftLen * 0.5;
  shaft.renderOrder = 0;
  arm.add(shaft);

  // Micro-machined thread rings along the lower visible shaft
  const threadGeo = new THREE.TorusGeometry(0.056 * r, 0.008 * r, 8, 24);
  threadGeo.rotateX(Math.PI / 2);
  for (let t = 0; t < 4; t++) {
    const ring = new THREE.Mesh(threadGeo, mats.track);
    ring.position.y = reach * 0.36 + t * reach * 0.095;
    ring.renderOrder = 0;
    arm.add(ring);
  }

  // 3. Inner beveled brass thrust washer
  const innerWasherGeo = new THREE.CylinderGeometry(0.138 * r, 0.138 * r, 0.03 * r, 36);
  const innerWasher = new THREE.Mesh(innerWasherGeo, mats.brass);
  innerWasher.position.y = reach * 0.34;
  innerWasher.renderOrder = 0;
  arm.add(innerWasher);

  // 4. High-tessellation coiled steel tension spring (real 3D smooth helix)
  const springStart = reach * 0.36;
  const springLen = reach * 0.42;
  const helix = new HelixCurve(0.105 * r, springLen, 5.25);
  const springGeo = new THREE.TubeGeometry(helix, 128, 0.0175 * r, 14, false);
  const spring = new THREE.Mesh(springGeo, mats.spring);
  spring.position.y = springStart;
  spring.renderOrder = 0;
  arm.add(spring);

  // 5. Outer brass tensioning collar & chamfered hexagonal locking nut
  const outerWasherGeo = new THREE.CylinderGeometry(0.14 * r, 0.14 * r, 0.032 * r, 36);
  const outerWasher = new THREE.Mesh(outerWasherGeo, mats.brass);
  outerWasher.position.y = springStart + springLen + 0.015 * r;
  outerWasher.renderOrder = 0;
  arm.add(outerWasher);

  const nutGeo = new THREE.CylinderGeometry(0.114 * r, 0.114 * r, 0.068 * r, 6);
  const nut = new THREE.Mesh(nutGeo, mats.brass);
  nut.position.y = springStart + springLen + 0.06 * r;
  nut.renderOrder = 0;
  arm.add(nut);

  // 6. Slotted center tension screw cap with beveled rim lip
  const headY = springStart + springLen + 0.12 * r;
  const headGeo = new THREE.CylinderGeometry(0.118 * r, 0.105 * r, 0.062 * r, 36);
  const head = new THREE.Mesh(headGeo, mats.darkScrew);
  head.position.y = headY;
  head.renderOrder = 0;
  arm.add(head);

  const headLipGeo = new THREE.TorusGeometry(0.112 * r, 0.009 * r, 10, 32);
  headLipGeo.rotateX(Math.PI / 2);
  const headLip = new THREE.Mesh(headLipGeo, mats.steel);
  headLip.position.y = headY + 0.026 * r;
  headLip.renderOrder = 0;
  arm.add(headLip);

  // Phillips cross recess bars
  const slotA = new THREE.Mesh(new THREE.BoxGeometry(0.128 * r, 0.016 * r, 0.022 * r), mats.steel);
  slotA.position.y = headY + 0.032 * r;
  slotA.renderOrder = 0;
  const slotB = new THREE.Mesh(new THREE.BoxGeometry(0.022 * r, 0.016 * r, 0.128 * r), mats.steel);
  slotB.position.y = headY + 0.032 * r;
  slotB.renderOrder = 0;
  arm.add(slotA, slotB);

  return arm;
}

/** Disposes every geometry created inside a core group cleanly. */
export function disposeCoreGroup(group: THREE.Group): void {
  const seen = new Set<THREE.BufferGeometry>();
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry && !seen.has(obj.geometry)) {
      seen.add(obj.geometry);
      obj.geometry.dispose();
    }
  });
}

/**
 * Builds an authentic high-detail 6-axis CNC speedcube core with coiled helical springs,
 * brass tension nuts, threaded shafts, slotted center screws, anti-pop guide rings, and corner magnets.
 */
export function buildCubeCore(
  mats: CoreMaterialSet,
  reachXZ: number,
  reachY: number,
  radiusScale = 1.0,
): THREE.Group {
  const core = new THREE.Group();

  // Central chamfered titanium spider hub (smooth 6-segment fillet)
  const hubSize = Math.min(reachXZ, reachY) * 0.56;
  const hubGeo = new RoundedBoxGeometry(hubSize, hubSize, hubSize, 6, hubSize * 0.28);
  const hub = new THREE.Mesh(hubGeo, mats.hub);
  hub.renderOrder = 0;
  core.add(hub);

  // Central inner bearing sphere peeking between arms
  const ballGeo = new THREE.SphereGeometry(hubSize * 0.56, 36, 28);
  const ball = new THREE.Mesh(ballGeo, mats.track);
  ball.renderOrder = 0;
  core.add(ball);

  // 6-axis tensioned arms (±X, ±Y, ±Z)
  const dirs: Array<{ dir: THREE.Vector3; reach: number }> = [
    { dir: new THREE.Vector3(1, 0, 0), reach: reachXZ },
    { dir: new THREE.Vector3(-1, 0, 0), reach: reachXZ },
    { dir: new THREE.Vector3(0, 1, 0), reach: reachY },
    { dir: new THREE.Vector3(0, -1, 0), reach: reachY },
    { dir: new THREE.Vector3(0, 0, 1), reach: reachXZ },
    { dir: new THREE.Vector3(0, 0, -1), reach: reachXZ },
  ];
  const up = new THREE.Vector3(0, 1, 0);
  for (const { dir, reach } of dirs) {
    const arm = buildAxisArm(mats, reach, radiusScale);
    arm.quaternion.setFromUnitVectors(up, dir);
    core.add(arm);
  }

  // Smooth orthogonal machined anti-pop track rings
  const ringR = Math.min(reachXZ, reachY) * 0.62;
  const ringGeo = new THREE.TorusGeometry(ringR, 0.026 * radiusScale, 20, 80);
  const rXY = new THREE.Mesh(ringGeo, mats.track);
  const rYZ = new THREE.Mesh(ringGeo, mats.track);
  rYZ.rotation.y = Math.PI / 2;
  const rXZ = new THREE.Mesh(ringGeo, mats.track);
  rXZ.rotation.x = Math.PI / 2;
  rXY.renderOrder = 0;
  rYZ.renderOrder = 0;
  rXZ.renderOrder = 0;
  if (Math.abs(reachXZ - reachY) > 0.05) {
    const wideGeo = new THREE.TorusGeometry(reachXZ * 0.56, 0.024 * radiusScale, 20, 80);
    rXZ.geometry = wideGeo;
    rXY.scale.set((reachXZ / ringR) * 0.56, 1, 1);
    rYZ.scale.set((reachXZ / ringR) * 0.56, 1, 1);
  }
  core.add(rXY, rYZ, rXZ);

  // Smooth nickel neodymium corner magnet capsules
  const magDist = ringR * 1.12;
  const magGeo = new THREE.SphereGeometry(0.056 * radiusScale, 24, 20);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const mag = new THREE.Mesh(magGeo, mats.magnet);
        const v = new THREE.Vector3(sx, sy, sz).normalize();
        mag.position.set(v.x * magDist, v.y * Math.min(magDist, reachY * 0.72), v.z * magDist);
        mag.renderOrder = 0;
        core.add(mag);
      }
    }
  }

  return core;
}

/**
 * Builds an authentic high-detail 4-axis tetrahedral Pyraminx internal spider core with
 * smooth coiled tension springs, brass washers/nuts, slotted screws, and ball magnets.
 */
export function buildPyraminxCore(mats: CoreMaterialSet, reach = 0.92): THREE.Group {
  const core = new THREE.Group();

  // Central machined core sphere hub
  const hubGeo = new THREE.SphereGeometry(reach * 0.34, 36, 28);
  const hub = new THREE.Mesh(hubGeo, mats.hub);
  hub.renderOrder = 0;
  core.add(hub);

  const up = new THREE.Vector3(0, 1, 0);
  for (const [vx, vy, vz] of PYR_VERTEX_DIRS) {
    const arm = buildAxisArm(mats, reach, 0.85);
    arm.quaternion.setFromUnitVectors(up, new THREE.Vector3(vx, vy, vz));
    core.add(arm);
  }

  // 4 nickel neodymium alignment magnets opposite each vertex
  const magGeo = new THREE.SphereGeometry(0.052, 24, 20);
  for (const [vx, vy, vz] of PYR_VERTEX_DIRS) {
    const mag = new THREE.Mesh(magGeo, mats.magnet);
    mag.position.set(-vx * reach * 0.44, -vy * reach * 0.44, -vz * reach * 0.44);
    mag.renderOrder = 0;
    core.add(mag);
  }

  // Smooth precision guide rings around core equator
  const ringGeo = new THREE.TorusGeometry(reach * 0.4, 0.022, 20, 72);
  const ringA = new THREE.Mesh(ringGeo, mats.track);
  ringA.rotation.x = Math.PI / 2;
  const ringB = new THREE.Mesh(ringGeo, mats.track);
  ringB.rotation.set(0.35, 0.8, 0);
  ringA.renderOrder = 0;
  ringB.renderOrder = 0;
  core.add(ringA, ringB);

  return core;
}
