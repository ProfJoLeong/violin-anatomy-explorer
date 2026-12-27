import * as THREE from 'three';

/**
 * Generic config-driven 3D architectural dimension lines & tick marks.
 * Reads all measurement geometry purely from `dimensionSpecs` supplied by an instrument manifest.
 */
export function createDimensionsOverlay(dimensionSpecs = []) {
  const group = new THREE.Group();
  group.visible = false;

  const lineMat = new THREE.LineBasicMaterial({ color: 0x8b4513, transparent: true, opacity: 0.88 });
  const accentMat = new THREE.LineBasicMaterial({ color: 0x1d5f7a, transparent: true, opacity: 0.92 });
  const extMat = new THREE.LineBasicMaterial({ color: 0x8b4513, transparent: true, opacity: 0.35 });

  const badges = [];

  for (const spec of dimensionSpecs) {
    const mat = spec.accent ? accentMat : lineMat;
    const pA = new THREE.Vector3(...spec.start);
    const pB = new THREE.Vector3(...spec.end);
    const tDir = new THREE.Vector3(...spec.tickDir).normalize().multiplyScalar(spec.tickSize ?? 0.55);

    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([pA, pB]), mat));
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([pA.clone().sub(tDir), pA.clone().add(tDir)]), mat));
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([pB.clone().sub(tDir), pB.clone().add(tDir)]), mat));

    if (spec.extStartA) {
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...spec.extStartA), pA]), extMat));
    }
    if (spec.extStartB) {
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...spec.extStartB), pB]), extMat));
    }

    badges.push({
      id: spec.id,
      label: spec.label,
      value: spec.value,
      position: pA.clone().lerp(pB, 0.5),
      accent: Boolean(spec.accent),
    });
  }

  return { group, badges };
}
