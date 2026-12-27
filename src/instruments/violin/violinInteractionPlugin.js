import * as THREE from 'three';

/**
 * Violin-specific interaction plugin for the reusable Instrument Anatomy Viewer.
 * Isolates all violin-specific mechanics out of the shared viewer:
 *  1. 6-stage animated 3D acoustic vibration flow overlay (strings -> bridge -> top/f-holes -> bass bar -> soundpost -> back)
 *     - Bidirectional double-headed indicators for transverse string vibration, bridge rocking,
 *       alternating bridge-foot loading, f-hole air pulsing, and top-to-back soundpost coupling
 *     - Distinct single-headed bow-stroke direction indicator in Stage 0
 *     - Respects `prefers-reduced-motion` with clean static double-headed fallback
 *  2. Spatial 3D sub-region hit resolver for combined GLB meshes (`Violin`, `Belly`, `Fingerboard`)
 */
export function createViolinInteractionPlugin({ scene, manifest }) {
  const cy = manifest.model.centerOffset[1]; // -29.7 cm
  const bridgeY = 16.1;
  const topB = 3.05;

  const root = new THREE.Group();
  root.position.set(0, cy, 0);
  root.visible = false;
  scene.add(root);

  const goldMat = new THREE.MeshBasicMaterial({ color: 0xd97718, transparent: true, opacity: 0.9, depthTest: true });
  const tealMat = new THREE.MeshBasicMaterial({ color: 0x1d6b87, transparent: true, opacity: 0.88, depthTest: true });

  const reducedMotionQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
  let prefersReducedMotion = Boolean(reducedMotionQuery?.matches);
  if (reducedMotionQuery && typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', (e) => {
      prefersReducedMotion = e.matches;
      if (prefersReducedMotion) resetOscillatorsToRest();
    });
  }

  const stageGroups = new Map();
  const animatedRings = [];
  const oscillators = [];

  function makeStage(key) {
    const g = new THREE.Group();
    g.visible = false;
    root.add(g);
    stageGroups.set(key, g);
    return g;
  }

  /** Single-headed directional arrow (used only for bow travel direction and acoustic energy path). */
  function makeSingleArrow(from, to, mat, { shaftRadius = 0.068, headRadius = 0.21, headLen = 0.5 } = {}) {
    const dir = new THREE.Vector3().subVectors(to, from);
    const len = dir.length();
    const g = new THREE.Group();
    const shaftLen = Math.max(0.2, len - headLen);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(shaftRadius, shaftRadius, shaftLen, 10), mat);
    shaft.position.y = shaftLen * 0.5;
    g.add(shaft);
    const head = new THREE.Mesh(new THREE.ConeGeometry(headRadius, headLen, 12), mat);
    head.position.y = shaftLen + headLen * 0.45;
    g.add(head);
    g.position.copy(from);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    return g;
  }

  /** Straight double-headed bidirectional arrow centered between `from` and `to`. */
  function makeDoubleArrow(from, to, mat, { shaftRadius = 0.068, headRadius = 0.21, headLen = 0.46 } = {}) {
    const dir = new THREE.Vector3().subVectors(to, from);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);
    const g = new THREE.Group();
    const shaftLen = Math.max(0.2, len - headLen * 2);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(shaftRadius, shaftRadius, shaftLen, 10), mat);
    g.add(shaft);

    const headPos = new THREE.Mesh(new THREE.ConeGeometry(headRadius, headLen, 12), mat);
    headPos.position.y = shaftLen * 0.5 + headLen * 0.45;
    g.add(headPos);

    const headNeg = new THREE.Mesh(new THREE.ConeGeometry(headRadius, headLen, 12), mat);
    headNeg.position.y = -(shaftLen * 0.5 + headLen * 0.45);
    headNeg.rotation.z = Math.PI;
    g.add(headNeg);

    g.position.copy(mid);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    return g;
  }

  /**
   * Curved double-headed rocking arc above the bridge crown, arching gently across X
   * with a slight Z/Y curvature so both arrowheads stay in crisp side profile from 3/4 views.
   */
  function makeDoubleArcArrowBridge(center, spanX, archZ, mat, { tubeRadius = 0.068, headRadius = 0.22, headLen = 0.5 } = {}) {
    const g = new THREE.Group();
    g.position.copy(center);

    const pts = [];
    const segs = 28;
    for (let i = 0; i <= segs; i++) {
      const u = -1 + (2 * i) / segs; // -1 .. +1
      const x = u * spanX;
      const z = (1 - u * u) * archZ;
      const y = (1 - u * u) * 0.42;
      pts.push(new THREE.Vector3(x, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, tubeRadius, 10, false), mat);
    g.add(tube);

    const up = new THREE.Vector3(0, 1, 0);
    const endPos = pts[segs];
    const tanPos = new THREE.Vector3().subVectors(pts[segs], pts[segs - 1]).normalize();
    const headPos = new THREE.Mesh(new THREE.ConeGeometry(headRadius, headLen, 12), mat);
    headPos.position.copy(endPos).addScaledVector(tanPos, headLen * 0.35);
    headPos.quaternion.setFromUnitVectors(up, tanPos);
    g.add(headPos);

    const endNeg = pts[0];
    const tanNeg = new THREE.Vector3().subVectors(pts[0], pts[1]).normalize();
    const headNeg = new THREE.Mesh(new THREE.ConeGeometry(headRadius, headLen, 12), mat);
    headNeg.position.copy(endNeg).addScaledVector(tanNeg, headLen * 0.35);
    headNeg.quaternion.setFromUnitVectors(up, tanNeg);
    g.add(headNeg);

    return g;
  }

  function makePulseRing(radius, pos, rotX, mat, phase = 0) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.055, 10, 32), mat.clone());
    ring.position.set(...pos);
    ring.rotation.x = rotX;
    animatedRings.push({ mesh: ring, phase });
    return ring;
  }

  function registerOscillator(obj, { axis = 'x', amplitude = 0.35, rotAxis = null, rotAmplitude = 0, phase = 0, speed = 3.6 }) {
    oscillators.push({
      obj,
      basePos: obj.position.clone(),
      baseRot: obj.rotation.clone(),
      axis,
      amplitude,
      rotAxis,
      rotAmplitude,
      phase,
      speed,
    });
  }

  function resetOscillatorsToRest() {
    for (const o of oscillators) {
      o.obj.position.copy(o.basePos);
      o.obj.rotation.copy(o.baseRot);
    }
    for (const item of animatedRings) {
      item.mesh.scale.setScalar(1.0);
      item.mesh.material.opacity = 0.62;
    }
  }

  // ── Stage 0: Bowed Strings (single clear bidirectional transverse arrow in the bowing zone) ──
  // Fingerboard ends at y = 21.6 cm; Bridge stands at y = 16.1 cm -> bowing/sounding point at y = 18.8 cm
  const sStrings = makeStage('strings');
  const strVib = makeDoubleArrow(new THREE.Vector3(-2.55, 18.8, 6.35), new THREE.Vector3(2.55, 18.8, 6.35), goldMat, {
    shaftRadius: 0.064,
    headRadius: 0.21,
    headLen: 0.46,
  });
  sStrings.add(strVib);
  registerOscillator(strVib, { axis: 'x', amplitude: 0.42, phase: 0, speed: 4.0 });

  // ── Stage 1: Bridge Rocking & Alternating Foot Loading ──
  const sBridge = makeStage('bridge');
  // Curved double-headed rocking arc above the bridge crown (both arrowheads crisp in side profile)
  const bridgeRockArc = makeDoubleArcArrowBridge(new THREE.Vector3(0, bridgeY + 0.55, topB + 4.35), 1.95, 0.38, goldMat, {
    tubeRadius: 0.068,
    headRadius: 0.22,
    headLen: 0.5,
  });
  sBridge.add(bridgeRockArc);
  registerOscillator(bridgeRockArc, { axis: null, amplitude: 0, rotAxis: 'y', rotAmplitude: 0.08, phase: 0, speed: 3.4 });

  // Paired alternating double-headed vertical (Z) arrows outside the bass and treble bridge feet
  const bassFootArrow = makeDoubleArrow(
    new THREE.Vector3(-2.35, bridgeY, topB + 0.25),
    new THREE.Vector3(-2.35, bridgeY, topB + 2.25),
    goldMat,
    { shaftRadius: 0.06, headRadius: 0.2, headLen: 0.42 }
  );
  sBridge.add(bassFootArrow);
  registerOscillator(bassFootArrow, { axis: 'z', amplitude: 0.34, phase: 0, speed: 3.4 });

  const trebleFootArrow = makeDoubleArrow(
    new THREE.Vector3(2.35, bridgeY, topB + 0.25),
    new THREE.Vector3(2.35, bridgeY, topB + 2.25),
    tealMat,
    { shaftRadius: 0.06, headRadius: 0.2, headLen: 0.42 }
  );
  sBridge.add(trebleFootArrow);
  // Opposite phase (Math.PI): as bass foot pushes down, treble foot unloads/lifts
  registerOscillator(trebleFootArrow, { axis: 'z', amplitude: 0.34, phase: Math.PI, speed: 3.4 });

  // ── Stage 2: Top Plate Flexing & F-Holes Air Pulsing (in & out) ──
  const sTop = makeStage('top');
  for (let i = 0; i < 3; i++) {
    sTop.add(makePulseRing(1.8 + i * 1.4, [0, bridgeY, topB + 0.15], 0, goldMat, i * 0.9));
  }
  const fHoleLeft = makeDoubleArrow(
    new THREE.Vector3(-4.0, bridgeY, topB - 0.35),
    new THREE.Vector3(-4.3, bridgeY, topB + 2.35),
    tealMat,
    { shaftRadius: 0.06, headRadius: 0.2, headLen: 0.44 }
  );
  const fHoleRight = makeDoubleArrow(
    new THREE.Vector3(4.0, bridgeY, topB - 0.35),
    new THREE.Vector3(4.3, bridgeY, topB + 2.35),
    tealMat,
    { shaftRadius: 0.06, headRadius: 0.2, headLen: 0.44 }
  );
  sTop.add(fHoleLeft, fHoleRight);
  registerOscillator(fHoleLeft, { axis: 'z', amplitude: 0.32, phase: 0, speed: 3.2 });
  registerOscillator(fHoleRight, { axis: 'z', amplitude: 0.32, phase: 0, speed: 3.2 });

  // ── Stage 3: Bass Bar Longitudinal Energy Path (spreading up & down from bridge foot) ──
  const sBassBar = makeStage('bass-bar');
  sBassBar.add(makeSingleArrow(new THREE.Vector3(-1.57, bridgeY, 2.0), new THREE.Vector3(-1.5, 29.5, 1.5), goldMat));
  sBassBar.add(makeSingleArrow(new THREE.Vector3(-1.57, bridgeY, 2.0), new THREE.Vector3(-1.75, 5.5, 1.5), goldMat));
  sBassBar.add(makePulseRing(0.85, [-1.57, bridgeY, 1.9], 0, goldMat, 0.3));

  // ── Stage 4: Soundpost Bidirectional Vertical Coupling (GLB soundpost center at x = +1.76, y = 15.54) ──
  const sSoundpost = makeStage('soundpost');
  const spX = 1.76;
  const spY = 15.54;
  // Offset slightly below the soundpost cylinder so the double-headed arrow is unobstructed
  const spCoupling = makeDoubleArrow(new THREE.Vector3(spX, spY - 0.85, 2.45), new THREE.Vector3(spX, spY - 0.85, -2.35), tealMat, {
    shaftRadius: 0.064,
    headRadius: 0.21,
    headLen: 0.46,
  });
  sSoundpost.add(spCoupling);
  registerOscillator(spCoupling, { axis: 'z', amplitude: 0.24, phase: 0, speed: 3.4 });
  sSoundpost.add(makePulseRing(0.75, [spX, spY, 1.3], 0, tealMat, 0));
  sSoundpost.add(makePulseRing(0.75, [spX, spY, -1.3], 0, tealMat, Math.PI));

  // ── Stage 5: Back Plate & Corpus Resonance ──
  const sBack = makeStage('back');
  for (let i = 0; i < 3; i++) {
    sBack.add(makePulseRing(1.9 + i * 1.5, [0, bridgeY, -3.15], 0, tealMat, i * 0.95));
  }
  const backCoupling = makeDoubleArrow(new THREE.Vector3(spX, spY - 0.85, 2.25), new THREE.Vector3(spX, spY - 0.85, -2.65), tealMat, {
    shaftRadius: 0.064,
    headRadius: 0.21,
    headLen: 0.46,
  });
  sBack.add(backCoupling);
  registerOscillator(backCoupling, { axis: 'z', amplitude: 0.24, phase: 0, speed: 3.4 });

  function setVibrationStage(stageKey) {
    root.visible = Boolean(stageKey);
    for (const [k, g] of stageGroups.entries()) {
      g.visible = k === stageKey;
    }
    if (prefersReducedMotion) resetOscillatorsToRest();
  }

  /**
   * Resolves raycast hits on the combined GLB meshes (`Violin`, `Belly`, `Fingerboard`)
   * using upright violin cm coordinates (y = 0..59.4 cm).
   */
  function resolveCombinedHit(hit, { nodeName, matName }) {
    const xCm = hit.point.x;
    const yCm = hit.point.y - cy;

    if (nodeName === 'Fingerboard') {
      return yCm >= 48.55 ? 'nut' : 'fingerboard';
    }

    if (nodeName === 'Belly' && matName === 'Varnished Spruce') {
      if (Math.abs(xCm) >= 2.2 && Math.abs(xCm) <= 5.2 && yCm >= 12.2 && yCm <= 20.0) {
        return 'f-holes';
      }
      return 'top-plate';
    }

    if (nodeName === 'Violin') {
      if (matName === 'Bare Wood') {
        if (yCm < 3.0 || yCm > 32.8) return 'end-blocks';
        if ((yCm >= 11.8 && yCm <= 15.2) || (yCm >= 20.8 && yCm <= 24.4)) return 'corner-blocks';
        return 'linings';
      }
      if (yCm >= 54.6) return 'scroll';
      if (yCm >= 48.6) return 'pegbox';
      if (yCm >= 35.6) return 'neck';
      if (hit.face) {
        const wNorm = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
        if (Math.abs(wNorm.z) < 0.55) return 'ribs';
      }
      return 'back-plate';
    }

    return null;
  }

  function onTourStep(step) {
    setVibrationStage(step?.pluginState?.vibrationStage || null);
  }

  function onTourExit() {
    setVibrationStage(null);
  }

  function onUpdate(timeSec) {
    if (!root.visible) return;
    if (prefersReducedMotion) {
      resetOscillatorsToRest();
      return;
    }
    for (const o of oscillators) {
      if (!o.obj.parent?.visible) continue;
      const s = Math.sin(timeSec * o.speed + o.phase);
      o.obj.position.copy(o.basePos);
      o.obj.rotation.copy(o.baseRot);
      if (o.axis && o.amplitude) {
        o.obj.position[o.axis] += s * o.amplitude;
      }
      if (o.rotAxis && o.rotAmplitude) {
        o.obj.rotation[o.rotAxis] += s * o.rotAmplitude;
      }
    }
    for (const item of animatedRings) {
      if (!item.mesh.parent?.visible) continue;
      const wave = 0.5 + 0.5 * Math.sin(timeSec * 3.0 + item.phase);
      item.mesh.scale.setScalar(0.92 + 0.18 * wave);
      item.mesh.material.opacity = 0.35 + 0.45 * (1 - wave * 0.45);
    }
  }

  return {
    resolveCombinedHit,
    onTourStep,
    onTourExit,
    onUpdate,
    isAnimating: () => root.visible && !prefersReducedMotion,
  };
}
