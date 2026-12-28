import * as THREE from 'three';
import { FACE_NORMALS } from './cubeLogic';
import { FaceKey } from './types';
import { CoreMaterialSet } from './coreBuilder';

export interface GlassInternalsResult {
  group: THREE.Group;
  disposableGeos: THREE.BufferGeometry[];
}

/**
 * Builds shared opaque internal speedcube anatomy for a Cube piece (GAN / MoYu inspired):
 * - Sleek CNC anodized dark-titanium frame ribs & compact anchor hub
 * - COMPLETELY OPEN hollow metallic bezel frames seated behind each colored crystal glass plate
 *   so light refracts straight through the colored glass right onto the magnets, brass collars, and springs!
 * - Nickel-plated neodymium magnet capsules in turned brass retaining collars on internal mating faces
 * - Lathe-ground steel core stalk + brass tension ring reaching toward the central spring spider core
 *
 * Strictly uses opaque materials from `CoreMaterialSet` so Three.js `transmission`
 * captures and physically refracts every capsule, collar, frame, rib, and stalk through the colored crystal plates.
 */
export function createGlassCubieInternalsFactory(
  cubieSize: number,
  mats: CoreMaterialSet,
): {
  buildForCubie: (x: number, y: number, z: number, exteriorFaces: FaceKey[]) => THREE.Group;
  dispose: () => void;
} {
  const disposableGeos: THREE.BufferGeometry[] = [];

  // Sleek CNC-machined structural frame ribs (open skeletal cage inside colored crystal glass)
  const barLen = cubieSize * 0.68;
  const barThick = cubieSize * 0.038;
  const ribGeo = new THREE.BoxGeometry(barLen, barThick, barThick);

  // Compact inner corner anchor hub
  const innerHubSize = cubieSize * 0.2;
  const innerHubGeo = new THREE.OctahedronGeometry(innerHubSize * 0.66, 0);

  // Open hollow bezel perimeter rails seated behind each colored transmissive glass plate
  // Center is 100% OPEN so internal brass collars, magnets, ribs, and spring core show right through the color!
  const bezelSpan = cubieSize * 0.8;
  const railThick = cubieSize * 0.024;
  const railDepth = cubieSize * 0.026;
  const rimBarGeo = new THREE.BoxGeometry(bezelSpan, railThick, railDepth);

  // Thin gleaming steel inner highlight strip on each open bezel rail
  const accentBarGeo = new THREE.BoxGeometry(bezelSpan * 0.94, railThick * 0.45, railDepth * 0.55);

  // Prominent neodymium magnet capsule + turned brass retaining collar on internal mating faces
  const magRadius = cubieSize * 0.072;
  const magLen = cubieSize * 0.12;
  const magGeo = new THREE.CylinderGeometry(magRadius, magRadius, magLen, 20);
  const collarGeo = new THREE.TorusGeometry(magRadius * 1.24, magRadius * 0.26, 12, 28);
  collarGeo.rotateX(Math.PI / 2);

  // Anti-pop foot / structural stalk reaching inward toward the central spring spider core
  const stalkLen = cubieSize * 0.46;
  const stalkGeo = new THREE.CylinderGeometry(cubieSize * 0.048, cubieSize * 0.07, stalkLen, 18);
  const stalkRingGeo = new THREE.TorusGeometry(cubieSize * 0.088, cubieSize * 0.02, 10, 24);
  stalkRingGeo.rotateX(Math.PI / 2);

  disposableGeos.push(
    ribGeo,
    innerHubGeo,
    rimBarGeo,
    accentBarGeo,
    magGeo,
    collarGeo,
    stalkGeo,
    stalkRingGeo,
  );

  const ALL_FACES: FaceKey[] = ['px', 'nx', 'py', 'ny', 'pz', 'nz'];
  const up = new THREE.Vector3(0, 1, 0);
  const dirVec = new THREE.Vector3();
  const faceNormal = new THREE.Vector3();
  // Nestled right behind the inner face of the thick colored crystal plate (0.435 - 0.054 = 0.381)
  const socketOffset = cubieSize * 0.372;
  const rimHalf = bezelSpan * 0.485;

  const orientFaceObject = (obj: THREE.Object3D, fk: FaceKey) => {
    if (fk === 'px') obj.rotation.y = Math.PI / 2;
    else if (fk === 'nx') obj.rotation.y = -Math.PI / 2;
    else if (fk === 'py') obj.rotation.x = -Math.PI / 2;
    else if (fk === 'ny') obj.rotation.x = Math.PI / 2;
    else if (fk === 'nz') obj.rotation.y = Math.PI;
  };

  const buildForCubie = (x: number, y: number, z: number, exteriorFaces: FaceKey[]): THREE.Group => {
    const group = new THREE.Group();
    const extSet = new Set<FaceKey>(exteriorFaces);

    // 1) Compact CNC brushed-steel inner anchor hub (avoids dark silhouette blob through crystal)
    const hub = new THREE.Mesh(innerHubGeo, mats.steel);
    group.add(hub);

    // 2) Refined skeletal titanium cross-ribs
    const ribOffset = cubieSize * 0.255;
    const addRib = (px: number, py: number, pz: number, rx: number, ry: number, rz: number) => {
      const m = new THREE.Mesh(ribGeo, mats.track);
      m.position.set(px, py, pz);
      m.rotation.set(rx, ry, rz);
      group.add(m);
    };
    addRib(0, ribOffset, ribOffset, 0, 0, 0);
    addRib(0, -ribOffset, -ribOffset, 0, 0, 0);
    addRib(ribOffset, 0, -ribOffset, 0, 0, Math.PI / 2);
    addRib(-ribOffset, 0, ribOffset, 0, 0, Math.PI / 2);
    addRib(ribOffset, -ribOffset, 0, 0, Math.PI / 2, 0);
    addRib(-ribOffset, ribOffset, 0, 0, Math.PI / 2, 0);

    // 3) Exterior faces: OPEN hollow machined bezel frame (zero solid center occlusion!)
    for (const fk of exteriorFaces) {
      const [nx, ny, nz] = FACE_NORMALS[fk];
      const frameGroup = new THREE.Group();
      frameGroup.position.set(nx * socketOffset, ny * socketOffset, nz * socketOffset);
      orientFaceObject(frameGroup, fk);

      const addFrameSide = (px: number, py: number, rz: number) => {
        const rail = new THREE.Mesh(rimBarGeo, mats.track);
        rail.position.set(px, py, 0);
        rail.rotation.z = rz;
        frameGroup.add(rail);

        const accent = new THREE.Mesh(accentBarGeo, mats.steel);
        accent.position.set(px, py, railDepth * 0.42);
        accent.rotation.z = rz;
        frameGroup.add(accent);
      };

      addFrameSide(0, rimHalf, 0);
      addFrameSide(0, -rimHalf, 0);
      addFrameSide(-rimHalf, 0, Math.PI / 2);
      addFrameSide(rimHalf, 0, Math.PI / 2);

      group.add(frameGroup);
    }

    // 4) Internal mating faces: neodymium magnet capsules + turned brass collars
    const magInset = cubieSize * 0.36;
    for (const fk of ALL_FACES) {
      if (extSet.has(fk)) continue;
      const [nx, ny, nz] = FACE_NORMALS[fk];
      faceNormal.set(nx, ny, nz);

      const capsule = new THREE.Mesh(magGeo, mats.magnet);
      capsule.position.copy(faceNormal).multiplyScalar(magInset);
      capsule.quaternion.setFromUnitVectors(up, faceNormal);
      group.add(capsule);

      const collar = new THREE.Mesh(collarGeo, mats.brass);
      collar.position.copy(faceNormal).multiplyScalar(magInset);
      collar.quaternion.setFromUnitVectors(up, faceNormal);
      group.add(collar);
    }

    // 5) Structural stalk reaching inward toward the central spring spider core
    const distFromCenter = Math.hypot(x, y, z);
    if (distFromCenter > 0.01) {
      dirVec.set(-x, -y, -z).normalize();
      const stalk = new THREE.Mesh(stalkGeo, mats.steel);
      stalk.position.copy(dirVec).multiplyScalar(cubieSize * 0.28);
      stalk.quaternion.setFromUnitVectors(up, dirVec);
      group.add(stalk);

      const ring = new THREE.Mesh(stalkRingGeo, mats.brass);
      ring.position.copy(dirVec).multiplyScalar(cubieSize * 0.42);
      ring.quaternion.setFromUnitVectors(up, dirVec);
      group.add(ring);
    }

    return group;
  };

  const dispose = () => {
    for (const g of disposableGeos) g.dispose();
  };

  return { buildForCubie, dispose };
}
