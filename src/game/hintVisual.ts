import * as THREE from 'three';

const HINT_DURATION = 1.85;

/**
 * Upgraded 3D directional turn indicator shown on hints:
 * - Soft additive slice aura ring
 * - Crisp glowing core ring hugging the active layer
 * - Two curved 3D ribbon arrow arcs (TubeGeometry) with sculpted conical arrowheads
 *   pointing in the exact rotation direction (and sweeping wider for 180° half-turns)
 * - Smooth fade-in, rotational slide sweep along the turn direction, and fade-out
 */
export class HintArrowVisual {
  public readonly group: THREE.Group;

  private coreRing: THREE.Mesh;
  private auraRing: THREE.Mesh;
  private arrowsPivot: THREE.Group;
  private arrowMeshes: THREE.Mesh[] = [];
  private coreMat: THREE.MeshBasicMaterial;
  private auraMat: THREE.MeshBasicMaterial;
  private arrowMat: THREE.MeshBasicMaterial;
  private arrowGlowMat: THREE.MeshBasicMaterial;

  private activeTimer = 0;
  private duration = HINT_DURATION;
  private slideDir: 1 | -1 = 1;
  private slideSpan = 0.52;
  private isHalfTurn = false;
  private dynamicGeos: THREE.BufferGeometry[] = [];

  constructor() {
    this.group = new THREE.Group();
    this.group.visible = false;
    this.group.renderOrder = 20;

    // Bright cyan-white core ring + wider electric azure additive aura halo
    this.coreMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });
    this.auraMat = new THREE.MeshBasicMaterial({
      color: 0x2563eb,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });
    this.arrowMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: false,
    });
    this.arrowGlowMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });

    const coreGeo = new THREE.RingGeometry(0.96, 1.0, 64);
    const auraGeo = new THREE.RingGeometry(0.89, 1.07, 64);
    this.coreRing = new THREE.Mesh(coreGeo, this.coreMat);
    this.auraRing = new THREE.Mesh(auraGeo, this.auraMat);
    this.coreRing.renderOrder = 21;
    this.auraRing.renderOrder = 20;
    this.group.add(this.auraRing, this.coreRing);

    this.arrowsPivot = new THREE.Group();
    this.arrowsPivot.renderOrder = 22;
    this.group.add(this.arrowsPivot);
  }

  private clearArrows(): void {
    for (const m of this.arrowMeshes) {
      this.arrowsPivot.remove(m);
    }
    this.arrowMeshes = [];
    for (const g of this.dynamicGeos) g.dispose();
    this.dynamicGeos = [];
  }

  private rebuildArrows(radius: number, dir: 1 | -1, halfTurn: boolean): void {
    this.clearArrows();

    const arrowCount = 2;
    const arcSpan = halfTurn ? Math.PI * 0.54 : Math.PI * 0.36;
    const tubeRadius = Math.max(0.056, radius * 0.032);
    const headRadius = tubeRadius * 3.0;
    const headLength = tubeRadius * 5.8;

    for (let i = 0; i < arrowCount; i++) {
      const baseAngle = i * Math.PI + (halfTurn ? 0.25 : 0.4);
      const pts: THREE.Vector3[] = [];
      const steps = 20;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const ang = baseAngle + dir * t * arcSpan;
        pts.push(new THREE.Vector3(Math.cos(ang) * radius, Math.sin(ang) * radius, 0));
      }
      const curve = new THREE.CatmullRomCurve3(pts);

      // Crisp inner solid ribbon tube
      const tubeGeo = new THREE.TubeGeometry(curve, 24, tubeRadius, 12, false);
      // Soft outer additive glow tube
      const glowGeo = new THREE.TubeGeometry(curve, 24, tubeRadius * 1.95, 10, false);

      const tubeMesh = new THREE.Mesh(tubeGeo, this.arrowMat);
      const glowMesh = new THREE.Mesh(glowGeo, this.arrowGlowMat);
      tubeMesh.renderOrder = 23;
      glowMesh.renderOrder = 22;

      // Sculpted arrowhead cone aligned to exact curve tangent at tip
      const endAngle = baseAngle + dir * arcSpan;
      const tipPos = new THREE.Vector3(Math.cos(endAngle) * radius, Math.sin(endAngle) * radius, 0);
      const tangent = new THREE.Vector3(-Math.sin(endAngle) * dir, Math.cos(endAngle) * dir, 0).normalize();

      const headGeo = new THREE.ConeGeometry(headRadius, headLength, 16);
      const headGlowGeo = new THREE.ConeGeometry(headRadius * 1.45, headLength * 1.25, 14);
      const headMesh = new THREE.Mesh(headGeo, this.arrowMat);
      const headGlowMesh = new THREE.Mesh(headGlowGeo, this.arrowGlowMat);
      const up = new THREE.Vector3(0, 1, 0);
      headMesh.quaternion.setFromUnitVectors(up, tangent);
      headGlowMesh.quaternion.setFromUnitVectors(up, tangent);
      headMesh.position.copy(tipPos).addScaledVector(tangent, headLength * 0.36);
      headGlowMesh.position.copy(headMesh.position);
      headMesh.renderOrder = 23;
      headGlowMesh.renderOrder = 22;

      this.dynamicGeos.push(tubeGeo, glowGeo, headGeo, headGlowGeo);
      this.arrowMeshes.push(tubeMesh, glowMesh, headMesh, headGlowMesh);
      this.arrowsPivot.add(glowMesh, tubeMesh, headGlowMesh, headMesh);
    }
  }

  /**
   * Positions and triggers the animated hint indicator around an arbitrary 3D axis.
   * Local +Z of `group` aligns with `axisDir`, so positive `dir` = CCW around +Z (right-hand rule).
   */
  public show(options: {
    axisDir: THREE.Vector3;
    position: THREE.Vector3;
    radius: number;
    dir: 1 | -1;
    halfTurn?: boolean;
  }): void {
    const { axisDir, position, radius, dir, halfTurn = false } = options;

    this.group.position.copy(position);
    this.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axisDir.clone().normalize());

    this.coreRing.scale.set(radius, radius, 1);
    this.auraRing.scale.set(radius, radius, 1);

    this.slideDir = dir;
    this.isHalfTurn = halfTurn;
    this.slideSpan = halfTurn ? 0.9 : 0.56;
    this.rebuildArrows(radius, dir, halfTurn);

    this.arrowsPivot.rotation.z = 0;
    this.activeTimer = this.duration;
    this.group.visible = true;
    this.applyProgress(0);
  }

  private applyProgress(p: number): void {
    // Immediate crisp visibility from frame 1, steady hold, smooth decay after 0.6
    const fadeIn = Math.min(1, 0.72 + p * 3.2);
    const fadeOut = p < 0.6 ? 1 : Math.max(0, 1 - (p - 0.6) / 0.4);
    const env = fadeIn * fadeOut;

    const pulse = 1 + Math.sin(p * Math.PI * 3.2) * 0.08;
    this.auraMat.opacity = Math.min(0.65, env * 0.48 * pulse);
    this.coreMat.opacity = env * 0.92;
    this.arrowGlowMat.opacity = Math.min(0.72, env * 0.58 * pulse);
    this.arrowMat.opacity = env * 1.0;

    // Smooth ease-out rotational sweep in exact turn direction
    const eased = 1 - Math.pow(1 - Math.min(1, p * 1.1), 2.5);
    this.arrowsPivot.rotation.z = this.slideDir * eased * this.slideSpan;
    if (this.isHalfTurn) {
      this.coreMat.color.setHex(0xfbbf24);
      this.auraMat.color.setHex(0xf59e0b);
      this.arrowGlowMat.color.setHex(0xfbbf24);
    } else {
      this.coreMat.color.setHex(0x38bdf8);
      this.auraMat.color.setHex(0x0284c7);
      this.arrowGlowMat.color.setHex(0x0ea5e9);
    }
  }

  /** Advances the hint animation; returns true while still visible. */
  public update(dt: number): boolean {
    if (this.activeTimer <= 0) return false;
    this.activeTimer = Math.max(0, this.activeTimer - dt);
    if (this.activeTimer === 0) {
      this.group.visible = false;
      return false;
    }
    const p = 1 - this.activeTimer / this.duration;
    this.applyProgress(p);
    return true;
  }

  public dispose(): void {
    this.clearArrows();
    this.coreRing.geometry.dispose();
    this.auraRing.geometry.dispose();
    this.coreMat.dispose();
    this.auraMat.dispose();
    this.arrowMat.dispose();
    this.arrowGlowMat.dispose();
  }
}
