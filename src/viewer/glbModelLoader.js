import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Decodes an inlined data: URL into an ArrayBuffer offline (no fetch required on file://),
 * or fetches a standard URL in dev/web server mode.
 */
async function loadGlbArrayBuffer(url) {
  if (typeof url === 'string' && url.startsWith('data:')) {
    const commaIdx = url.indexOf(',');
    const b64 = url.slice(commaIdx + 1);
    const binStr = atob(b64);
    const len = binStr.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    return bytes.buffer;
  }
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Failed to fetch model (${resp.status})`);
  return resp.arrayBuffer();
}

const GLTF_WEBGL_FILTERS = {
  9728: THREE.NearestFilter,
  9729: THREE.LinearFilter,
  9984: THREE.NearestMipmapNearestFilter,
  9985: THREE.LinearMipmapNearestFilter,
  9986: THREE.NearestMipmapLinearFilter,
  9987: THREE.LinearMipmapLinearFilter,
};

const GLTF_WEBGL_WRAPPINGS = {
  33071: THREE.ClampToEdgeWrapping,
  33648: THREE.MirroredRepeatWrapping,
  10497: THREE.RepeatWrapping,
};

function sniffImageMimeType(bytes, declaredMime) {
  if (declaredMime && declaredMime.startsWith('image/')) return declaredMime;
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57 && bytes[9] === 0x45) return 'image/webp';
  return 'image/jpeg';
}

function bytesToBase64(bytes) {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode.apply(null, slice);
  }
  return btoa(binary);
}

function decodeHtmlImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if ((img.naturalWidth || img.width) > 0 && (img.naturalHeight || img.height) > 0) {
        resolve(img);
      } else {
        reject(new Error('Decoded image has zero dimensions'));
      }
    };
    img.onerror = () => reject(new Error('HTMLImageElement failed to decode image'));
    img.src = src;
  });
}

function isSafariBrowser() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /^((?!chrome|android).)*safari/i.test(ua);
}

/**
 * Decodes embedded GLB image bytes directly in memory without ever calling fetch('blob:...').
 * Three.js GLTFLoader's default ImageBitmapLoader calls fetch(URL.createObjectURL(blob)), which fails
 * on file:// in Safari/WebKit, Firefox, WKWebView, and sandboxed HTML previews—silently dropping all
 * textures while resolving flat white geometry.
 */
async function decodeEmbeddedImageBytes(arrayBuffer, declaredMime) {
  const bytes = new Uint8Array(arrayBuffer);
  const mimeType = sniffImageMimeType(bytes, declaredMime);
  const blob = new Blob([bytes], { type: mimeType });
  const preferDataUri = isSafariBrowser() || typeof createImageBitmap !== 'function';

  // On Safari/WebKit (where createImageBitmap options & blob: fetch on file:// are fragile),
  // decode directly via in-memory data: URI HTMLImageElement first.
  if (preferDataUri) {
    try {
      const dataUrl = `data:${mimeType};base64,${bytesToBase64(bytes)}`;
      const img = await decodeHtmlImage(dataUrl);
      return { image: img, method: 'data-uri-image', mimeType };
    } catch {
      // Fall through to createImageBitmap / objectURL
    }
  }

  // Tier 1 (Chromium / Firefox): direct in-memory createImageBitmap(blob) — zero fetch(), zero blob: URL, CSP-safe
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob, {
        premultiplyAlpha: 'none',
        colorSpaceConversion: 'none',
      });
      if (bitmap && bitmap.width > 0 && bitmap.height > 0) {
        return { image: bitmap, method: 'createImageBitmap-options', mimeType };
      }
    } catch {
      try {
        const bitmap = await createImageBitmap(blob);
        if (bitmap && bitmap.width > 0 && bitmap.height > 0) {
          return { image: bitmap, method: 'createImageBitmap-plain', mimeType };
        }
      } catch {
        // Fall through to data-URI HTMLImageElement
      }
    }
  }

  // Tier 2: in-memory data: URI HTMLImageElement (zero fetch(), zero blob: URL)
  try {
    const dataUrl = `data:${mimeType};base64,${bytesToBase64(bytes)}`;
    const img = await decodeHtmlImage(dataUrl);
    return { image: img, method: 'data-uri-image', mimeType };
  } catch {
    // Tier 3: last-resort object URL HTMLImageElement
    const URLApi = self.URL || self.webkitURL;
    const objUrl = URLApi.createObjectURL(blob);
    try {
      const img = await decodeHtmlImage(objUrl);
      return { image: img, method: 'object-url-image', mimeType };
    } finally {
      URLApi.revokeObjectURL(objUrl);
    }
  }
}

/**
 * GLTFLoader plugin that decodes embedded bufferView and data-URI images in memory
 * without invoking fetch(blobUrl), preserving all glTF 2.0 sampler, flipY, and colorSpace semantics.
 */
function createInlineGlbTexturePlugin(diagnostics) {
  return (parser) => {
    const sourcePromiseCache = new Map();
    const texturePromiseCache = new Map();

    return {
      name: 'INLINE_BUFFER_VIEW_TEXTURE_DECODER',
      loadTexture(textureIndex) {
        const json = parser.json;
        const textureDef = json.textures && json.textures[textureIndex];
        if (!textureDef || textureDef.source === undefined) return null;

        const sourceIndex = textureDef.source;
        const sourceDef = json.images && json.images[sourceIndex];
        if (!sourceDef) return null;

        const isBufferView = sourceDef.bufferView !== undefined;
        const isInlineDataUri = typeof sourceDef.uri === 'string' && sourceDef.uri.startsWith('data:image/');
        if (!isBufferView && !isInlineDataUri) return null;

        const cacheKey = `${sourceIndex}:${textureDef.sampler ?? 'default'}`;
        if (texturePromiseCache.has(cacheKey)) {
          return texturePromiseCache.get(cacheKey);
        }

        let sourcePromise = sourcePromiseCache.get(sourceIndex);
        if (!sourcePromise) {
          diagnostics.expectedImages += 1;
          sourcePromise = (async () => {
            if (isBufferView) {
              const bufferView = await parser.getDependency('bufferView', sourceDef.bufferView);
              return decodeEmbeddedImageBytes(bufferView, sourceDef.mimeType);
            }
            const img = await decodeHtmlImage(sourceDef.uri);
            return { image: img, method: 'inline-data-uri', mimeType: sourceDef.mimeType || 'image/jpeg' };
          })();
          sourcePromiseCache.set(sourceIndex, sourcePromise);
        }

        const texPromise = sourcePromise
          .then(({ image, method, mimeType }) => {
            const texture = new THREE.Texture(image);
            texture.flipY = false;
            texture.name = textureDef.name || sourceDef.name || `texture_${textureIndex}`;
            texture.userData.mimeType = mimeType;

            const samplers = json.samplers || [];
            const sampler = textureDef.sampler !== undefined ? (samplers[textureDef.sampler] || {}) : {};
            texture.magFilter = GLTF_WEBGL_FILTERS[sampler.magFilter] || THREE.LinearFilter;
            texture.minFilter = GLTF_WEBGL_FILTERS[sampler.minFilter] || THREE.LinearMipmapLinearFilter;
            texture.wrapS = GLTF_WEBGL_WRAPPINGS[sampler.wrapS] || THREE.RepeatWrapping;
            texture.wrapT = GLTF_WEBGL_WRAPPINGS[sampler.wrapT] || THREE.RepeatWrapping;
            texture.generateMipmaps =
              texture.minFilter !== THREE.NearestFilter && texture.minFilter !== THREE.LinearFilter;
            texture.needsUpdate = true;

            parser.associations.set(texture, { textures: textureIndex });
            diagnostics.decodedTextures += 1;
            diagnostics.methods[method] = (diagnostics.methods[method] || 0) + 1;
            return texture;
          })
          .catch((err) => {
            diagnostics.failedTextures.push({
              textureIndex,
              sourceIndex,
              name: sourceDef.name || `image_${sourceIndex}`,
              error: err?.message || String(err),
            });
            console.error(`Embedded GLB texture decode failed (${sourceDef.name || sourceIndex}):`, err);
            return null;
          });

        texturePromiseCache.set(cacheKey, texPromise);
        return texPromise;
      },
    };
  };
}

/**
 * Generic reusable GLB instrument loader driven entirely by an instrument manifest.
 * Preserves all original GLB geometry, materials, textures, and named nodes verbatim while supporting:
 *  - Zero-fetch in-memory GLB texture decoding (works offline on file://, Safari, Firefox, Chrome, and sandboxed previews)
 *  - Declarative root alignment & unit scaling (without modifying proportions)
 *  - Declarative hidden nodes & optional visibility toggles (e.g. stand, bow, mute, lid, cutaway cover)
 *  - Declarative node-to-part & node+material-to-part mappings
 *  - Declarative Taken-Apart node offsets & See-Inside material transparency / cutaway rules
 *  - Optional instrument-specific plugin hook (`resolveCombinedHit`) for sub-regions on combined meshes
 */
export async function loadInstrumentModel(manifest, renderer, { isMobile = false } = {}) {
  const modelCfg = manifest.model;
  const arrayBuffer = await loadGlbArrayBuffer(modelCfg.url);
  const loader = new GLTFLoader();
  const textureDiagnostics = {
    expectedImages: 0,
    decodedTextures: 0,
    methods: {},
    failedTextures: [],
    texturedMaterialCount: 0,
    uniqueLoadedTextureNames: [],
  };
  loader.register(createInlineGlbTexturePlugin(textureDiagnostics));

  const gltf = await new Promise((resolve, reject) => {
    loader.parse(arrayBuffer, '', resolve, reject);
  });

  const capAniso = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4;
  const maxAniso = Math.min(isMobile ? 2 : 4, capAniso);

  // Three.js GLTFLoader sanitizes spaces to underscores and appends _1 on collisions with gltf.scene.name,
  // while preserving the exact original glTF node name in `obj.userData.name`.
  const nodesByName = new Map();
  gltf.scene.traverse((obj) => {
    if (obj === gltf.scene) return;
    const canonicalName = obj.userData?.name || obj.name;
    if (canonicalName && !nodesByName.has(canonicalName)) {
      nodesByName.set(canonicalName, obj);
    }
  });

  // Hide excluded/stand nodes configured in manifest
  for (const hiddenName of modelCfg.hiddenNodes || []) {
    const node = nodesByName.get(hiddenName);
    if (node) node.visible = false;
  }

  const rootNode = modelCfg.rootNodeName ? nodesByName.get(modelCfg.rootNodeName) : gltf.scene;
  if (!rootNode) {
    throw new Error(`Configured rootNodeName "${modelCfg.rootNodeName}" was not found in the GLB.`);
  }

  if (modelCfg.clearRootTransform) {
    rootNode.rotation.set(0, 0, 0);
    rootNode.quaternion.identity();
    rootNode.position.set(0, 0, 0);
  }

  // Optional declarative node transform overrides configured in manifest.model.nodeTransforms
  // (e.g., natural playing/resting pose for optional accessories such as a bow or mute).
  for (const [nodeName, xform] of Object.entries(modelCfg.nodeTransforms || {})) {
    const node = nodesByName.get(nodeName);
    if (!node || !xform) continue;
    if (Array.isArray(xform.position) && xform.position.length === 3) {
      node.position.set(xform.position[0], xform.position[1], xform.position[2]);
    }
    if (Array.isArray(xform.rotation) && xform.rotation.length === 3) {
      node.rotation.order = xform.rotationOrder || 'XYZ';
      node.rotation.set(xform.rotation[0], xform.rotation[1], xform.rotation[2]);
    }
    if (Array.isArray(xform.scale) && xform.scale.length === 3) {
      node.scale.set(xform.scale[0], xform.scale[1], xform.scale[2]);
    }
    node.updateMatrix();
  }

  const scale = modelCfg.scale ?? 1;
  const centerOffset = modelCfg.centerOffset ?? [0, 0, 0];

  const root = new THREE.Group();
  root.scale.setScalar(scale);
  root.position.set(...centerOffset);
  root.add(rootNode);

  // Generic declarative connected-component mesh splitting (configured in manifest.model.meshSplits).
  // Extracts matching sub-component(s) out of a merged GLB primitive into a dedicated sibling node
  // while removing those triangles from the source mesh (zero duplication) and preserving all vertex
  // attributes, UVs, normals, and materials.
  const meshSplitDiagnostics = applyMeshSplits(nodesByName, modelCfg.meshSplits || []);

  // Determine the set of named child glTF nodes to treat as distinct ownership boundaries
  const namedNodeSet = new Set(nodesByName.keys());
  if (modelCfg.rootNodeName) namedNodeSet.delete(modelCfg.rootNodeName);

  const varnishMatNames = new Set(modelCfg.varnishMaterialNames || []);
  const meshBaseMaterials = new Map();
  const nodeMeshes = new Map();
  const seenTexNames = new Set();

  rootNode.traverse((obj) => {
    if (!obj.isMesh) return;

    let owner = obj;
    while (owner && owner !== rootNode) {
      const cName = owner.userData?.name;
      if (cName && namedNodeSet.has(cName)) break;
      owner = owner.parent;
    }
    const ownerName =
      owner && owner !== rootNode ? (owner.userData?.name || owner.name) : (modelCfg.rootNodeName || 'Root');
    obj.userData.glbNodeName = ownerName;
    obj.userData.glbMatName = obj.material?.name || '';

    if (obj.material) {
      const cloned = obj.material.clone();
      cloned.userData.origOpacity = cloned.opacity;
      cloned.userData.origTransparent = cloned.transparent;
      cloned.userData.origDepthWrite = cloned.depthWrite;
      let hasAnyMap = false;
      for (const texKey of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) {
        const tex = cloned[texKey];
        if (tex) {
          hasAnyMap = true;
          tex.anisotropy = maxAniso;
          tex.flipY = false;
          if (texKey === 'map') {
            tex.colorSpace = THREE.SRGBColorSpace;
          } else {
            tex.colorSpace = THREE.NoColorSpace;
          }
          tex.needsUpdate = true;
          if (tex.name) seenTexNames.add(tex.name);
        }
      }
      if (hasAnyMap) textureDiagnostics.texturedMaterialCount += 1;
      if (varnishMatNames.has(cloned.name)) {
        cloned.envMapIntensity = 1.05;
      }
      cloned.needsUpdate = true;
      obj.material = cloned;
      meshBaseMaterials.set(obj, cloned);
    }

    obj.castShadow = !isMobile;
    obj.receiveShadow = !isMobile;

    if (!nodeMeshes.has(ownerName)) nodeMeshes.set(ownerName, []);
    nodeMeshes.get(ownerName).push(obj);
  });

  textureDiagnostics.uniqueLoadedTextureNames = Array.from(seenTexNames).sort();

  function findMeshes(nodeName, matName = null) {
    const list = nodeMeshes.get(nodeName) || [];
    if (!matName) return [...list];
    return list.filter((m) => m.userData.glbMatName === matName);
  }

  // Build partId -> Mesh[] map declaratively from manifest.nodeMapping.partSources
  const mapping = manifest.nodeMapping || {};
  const partMeshes = new Map();
  for (const [partId, sources] of Object.entries(mapping.partSources || {})) {
    const collected = [];
    for (const src of sources) {
      if (typeof src === 'string') {
        collected.push(...findMeshes(src));
      } else {
        collected.push(...findMeshes(src.node, src.material || null));
      }
    }
    partMeshes.set(partId, collected);
  }

  const combinedRegionPartIds = new Set(mapping.combinedRegionPartIds || []);

  // Build partId -> GLB node map so labels & focus rings track node-based Taken Apart motion live
  const partToNode = new Map();
  for (const [partId, nodeName] of Object.entries(mapping.partToAnchorNode || {})) {
    const node = nodesByName.get(nodeName);
    if (node) partToNode.set(partId, node);
  }

  // Declarative Taken-Apart offsets (in rootNode-local coordinates)
  const explodeEntries = [];
  for (const [nodeName, offsetArr] of Object.entries(manifest.explode?.offsets || {})) {
    const node = nodesByName.get(nodeName);
    if (node) {
      explodeEntries.push({
        node,
        initialPos: node.position.clone(),
        offset: new THREE.Vector3(...offsetArr),
      });
    }
  }

  // Declarative optional visibility toggles (e.g. Bow, Mute, Cutaway Cover / Hide Belly)
  const toggleStates = new Map();
  const optionalToggles = manifest.optionalToggles || [];
  for (const tog of optionalToggles) {
    toggleStates.set(tog.id, Boolean(tog.defaultValue));
  }

  // Generic 3D Region Focus Ring for sub-parts sharing a combined GLB mesh
  const focusRingGroup = new THREE.Group();
  focusRingGroup.visible = false;
  const focusRingMat = new THREE.MeshBasicMaterial({
    color: 0xd9661a,
    transparent: true,
    opacity: 0.92,
    depthTest: false,
  });
  const focusRingMesh = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.09, 12, 36), focusRingMat);
  const focusDotMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), focusRingMat);
  focusRingGroup.add(focusRingMesh, focusDotMesh);
  focusRingGroup.renderOrder = 25;

  let isInsideMode = false;
  let explodeAmount = 0;

  const insideCfg = manifest.insideMode || {};
  const insidePassThroughNodes = new Set(insideCfg.raycastPassThroughNodes || []);
  const raycastExcludeNodes = new Set(modelCfg.raycastExcludeNodes || []);

  function syncNodeAndMaterialState() {
    // 1. Apply optional visibility toggles (both show-toggle and hide-when-inside cutaway toggles)
    for (const tog of optionalToggles) {
      const active = Boolean(toggleStates.get(tog.id));
      for (const nName of tog.nodeNames || []) {
        const node = nodesByName.get(nName);
        if (!node) continue;
        if (tog.behavior === 'hide-in-inside-mode') {
          node.visible = !(isInsideMode && active);
        } else if (tog.behavior === 'show-optional-node') {
          node.visible = active && !(tog.hideWhenExploded && explodeAmount >= 0.04);
        }
      }
    }

    // 2. Apply See-Inside translucent material rules from manifest.insideMode.transparentRules
    const cutawayActive = Boolean(insideCfg.cutawayToggleId && toggleStates.get(insideCfg.cutawayToggleId));
    for (const rule of insideCfg.transparentRules || []) {
      const meshes = findMeshes(rule.node, rule.material || null);
      const skipBecauseHidden = rule.skipWhenCutawayActive && cutawayActive;
      for (const m of meshes) {
        const mat = meshBaseMaterials.get(m);
        if (!mat) continue;
        if (isInsideMode && !skipBecauseHidden) {
          mat.transparent = true;
          mat.opacity = rule.opacity;
          mat.depthWrite = false;
        } else {
          mat.transparent = mat.userData.origTransparent;
          mat.opacity = mat.userData.origOpacity;
          mat.depthWrite = mat.userData.origDepthWrite;
        }
        mat.needsUpdate = true;
      }
    }
  }

  // Apply initial default toggle visibility immediately on load
  syncNodeAndMaterialState();

  function setInsideMode(enabled) {
    isInsideMode = Boolean(enabled);
    syncNodeAndMaterialState();
  }

  function setOptionalToggle(toggleId, value) {
    toggleStates.set(toggleId, Boolean(value));
    syncNodeAndMaterialState();
  }

  function getOptionalToggle(toggleId) {
    return Boolean(toggleStates.get(toggleId));
  }

  function setExplodeAmount(amount) {
    explodeAmount = Math.max(0, Math.min(1, amount));
    for (const entry of explodeEntries) {
      entry.node.position.copy(entry.initialPos).addScaledVector(entry.offset, explodeAmount);
    }
    syncNodeAndMaterialState();
  }

  function resolveHitToPartId(hit, plugin) {
    const obj = hit.object;
    const nodeName = obj.userData.glbNodeName;
    const matName = obj.userData.glbMatName;

    // 1. Allow instrument-specific plugin to resolve sub-regions on combined meshes first
    if (plugin && typeof plugin.resolveCombinedHit === 'function') {
      const pluginPart = plugin.resolveCombinedHit(hit, { nodeName, matName, modelCfg, root });
      if (pluginPart) return pluginPart;
    }

    // 2. Direct node + material map
    const matKey = `${nodeName}::${matName}`;
    if (mapping.hitByNodeAndMaterial && mapping.hitByNodeAndMaterial[matKey]) {
      return mapping.hitByNodeAndMaterial[matKey];
    }

    // 3. Direct node map
    if (mapping.hitByNodeName && mapping.hitByNodeName[nodeName]) {
      return mapping.hitByNodeName[nodeName];
    }

    return null;
  }

  function getRaycastTargets() {
    const targets = [];
    rootNode.traverse((obj) => {
      if (!obj.isMesh || !obj.visible) return;
      const nn = obj.userData.glbNodeName;
      if (raycastExcludeNodes.has(nn)) return;
      if (isInsideMode && insidePassThroughNodes.has(nn)) return;
      targets.push(obj);
    });
    return targets;
  }

  function getPartWorldOffset(partId) {
    const node = partToNode.get(partId);
    if (!node || node === rootNode) return new THREE.Vector3();
    const entry = explodeEntries.find((e) => e.node === node);
    if (!entry) return new THREE.Vector3();
    return entry.offset.clone().multiplyScalar(explodeAmount * scale);
  }

  function setFocusMarker(worldPos, normalVec, visible) {
    focusRingGroup.visible = Boolean(visible);
    if (!visible || !worldPos) return;
    focusRingGroup.position.copy(worldPos);
    if (normalVec && normalVec.lengthSq() > 0.001) {
      focusRingGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normalVec.clone().normalize());
    }
  }

  function updateFocusMarker(timeSec) {
    if (!focusRingGroup.visible) return;
    focusRingMesh.scale.setScalar(1.0 + 0.12 * Math.sin(timeSec * 3.6));
  }

  function computeVisibleBounds() {
    const box = new THREE.Box3();
    rootNode.traverse((obj) => {
      if (obj.isMesh && obj.visible && !raycastExcludeNodes.has(obj.userData.glbNodeName)) {
        box.expandByObject(obj);
      }
    });
    return box.getSize(new THREE.Vector3());
  }

  function getMaterialTextureSummary() {
    const out = [];
    for (const [mesh, mat] of meshBaseMaterials.entries()) {
      out.push({
        node: mesh.userData.glbNodeName,
        material: mat.name,
        hasUv: Boolean(mesh.geometry?.attributes?.uv),
        map: mat.map ? { name: mat.map.name, w: mat.map.image?.width || 0, h: mat.map.image?.height || 0, colorSpace: mat.map.colorSpace, flipY: mat.map.flipY } : null,
        normalMap: mat.normalMap ? { name: mat.normalMap.name, w: mat.normalMap.image?.width || 0, h: mat.normalMap.image?.height || 0, colorSpace: mat.normalMap.colorSpace, flipY: mat.normalMap.flipY } : null,
        roughnessMap: mat.roughnessMap ? { name: mat.roughnessMap.name, w: mat.roughnessMap.image?.width || 0, h: mat.roughnessMap.image?.height || 0, colorSpace: mat.roughnessMap.colorSpace, flipY: mat.roughnessMap.flipY } : null,
        emissiveHex: mat.emissive ? mat.emissive.getHexString() : null,
        emissiveIntensity: mat.emissiveIntensity ?? 0,
      });
    }
    return out;
  }

  return {
    root,
    rootNode,
    nodesByName,
    partMeshes,
    combinedRegionPartIds,
    focusRingGroup,
    textureDiagnostics,
    meshSplitDiagnostics,
    getMaterialTextureSummary,
    setInsideMode,
    setOptionalToggle,
    getOptionalToggle,
    setExplodeAmount,
    getExplodeAmount: () => explodeAmount,
    getInsideMode: () => isInsideMode,
    getRaycastTargets,
    resolveHitToPartId,
    getPartWorldOffset,
    setFocusMarker,
    updateFocusMarker,
    computeVisibleBounds,
    getMeshBaseMaterial: (m) => meshBaseMaterials.get(m),
  };
}

/**
 * Builds a compacted BufferGeometry containing only the triangles listed in `triIndices`,
 * preserving every vertex attribute (position, normal, uv, etc.) without altering vertex data.
 */
function buildCompactedSubGeometry(sourceGeo, triIndices) {
  const remap = new Map();
  const oldVertices = [];
  const newIndices = new Array(triIndices.length);

  for (let i = 0; i < triIndices.length; i++) {
    const oldIdx = triIndices[i];
    let mapped = remap.get(oldIdx);
    if (mapped === undefined) {
      mapped = oldVertices.length;
      remap.set(oldIdx, mapped);
      oldVertices.push(oldIdx);
    }
    newIndices[i] = mapped;
  }

  const out = new THREE.BufferGeometry();
  const vertCount = oldVertices.length;

  for (const [attrName, attr] of Object.entries(sourceGeo.attributes)) {
    const itemSize = attr.itemSize;
    const TypedArrayCtor = attr.array.constructor;
    const dst = new TypedArrayCtor(vertCount * itemSize);
    const src = attr.array;
    for (let v = 0; v < vertCount; v++) {
      const srcOff = oldVertices[v] * itemSize;
      const dstOff = v * itemSize;
      for (let k = 0; k < itemSize; k++) {
        dst[dstOff + k] = src[srcOff + k];
      }
    }
    out.setAttribute(attrName, new THREE.BufferAttribute(dst, itemSize, attr.normalized));
  }

  const IndexArrayCtor = vertCount > 65535 ? Uint32Array : Uint16Array;
  out.setIndex(new THREE.BufferAttribute(new IndexArrayCtor(newIndices), 1));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

/**
 * Applies manifest.model.meshSplits rules by finding connected components (welded by quantized
 * vertex position) on a target mesh primitive, extracting matching component triangles into a
 * dedicated sibling node, and removing them from the source mesh so there is zero duplication.
 */
function applyMeshSplits(nodesByName, rules) {
  const diagnostics = [];
  if (!rules || rules.length === 0) return diagnostics;

  for (const rule of rules) {
    const sourceNode = nodesByName.get(rule.sourceNode);
    if (!sourceNode || !sourceNode.parent) {
      diagnostics.push({ targetNodeName: rule.targetNodeName, status: 'source-node-not-found' });
      continue;
    }

    let targetMesh = null;
    sourceNode.traverse((obj) => {
      if (targetMesh || !obj.isMesh) return;
      if (!rule.sourceMaterial || obj.material?.name === rule.sourceMaterial) {
        targetMesh = obj;
      }
    });

    if (!targetMesh || !targetMesh.geometry?.attributes?.position) {
      diagnostics.push({ targetNodeName: rule.targetNodeName, status: 'source-mesh-not-found' });
      continue;
    }

    const geo = targetMesh.geometry;
    const pos = geo.attributes.position;
    const vertCount = pos.count;
    const rawIdx = geo.index ? geo.index.array : null;
    const idxCount = rawIdx ? rawIdx.length : vertCount;

    // Weld vertices by quantized position so UV/normal seams within one physical piece stay connected
    const quant = rule.weldPrecision ?? 1e6;
    const posKeyMap = new Map();
    const weld = new Int32Array(vertCount);
    for (let v = 0; v < vertCount; v++) {
      const k = `${Math.round(pos.getX(v) * quant)},${Math.round(pos.getY(v) * quant)},${Math.round(pos.getZ(v) * quant)}`;
      let id = posKeyMap.get(k);
      if (id === undefined) {
        id = posKeyMap.size;
        posKeyMap.set(k, id);
      }
      weld[v] = id;
    }

    const parent = new Int32Array(posKeyMap.size);
    for (let i = 0; i < parent.length; i++) parent[i] = i;
    const find = (x) => {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    };

    for (let t = 0; t < idxCount; t += 3) {
      const i0 = rawIdx ? rawIdx[t] : t;
      const i1 = rawIdx ? rawIdx[t + 1] : t + 1;
      const i2 = rawIdx ? rawIdx[t + 2] : t + 2;
      const r0 = find(weld[i0]);
      const r1 = find(weld[i1]);
      const r2 = find(weld[i2]);
      parent[r1] = r0;
      parent[find(r2)] = find(r0);
    }

    const comps = new Map();
    for (let t = 0; t < idxCount; t += 3) {
      const i0 = rawIdx ? rawIdx[t] : t;
      const i1 = rawIdx ? rawIdx[t + 1] : t + 1;
      const i2 = rawIdx ? rawIdx[t + 2] : t + 2;
      const r = find(weld[i0]);
      let comp = comps.get(r);
      if (!comp) {
        comp = {
          tris: [],
          triCount: 0,
          min: [Infinity, Infinity, Infinity],
          max: [-Infinity, -Infinity, -Infinity],
        };
        comps.set(r, comp);
      }
      comp.tris.push(i0, i1, i2);
      comp.triCount += 1;
      for (const vi of [i0, i1, i2]) {
        const vx = pos.getX(vi);
        const vy = pos.getY(vi);
        const vz = pos.getZ(vi);
        if (vx < comp.min[0]) comp.min[0] = vx;
        if (vy < comp.min[1]) comp.min[1] = vy;
        if (vz < comp.min[2]) comp.min[2] = vz;
        if (vx > comp.max[0]) comp.max[0] = vx;
        if (vy > comp.max[1]) comp.max[1] = vy;
        if (vz > comp.max[2]) comp.max[2] = vz;
      }
    }

    const match = rule.match || {};
    const extractedTris = [];
    const remainingTris = [];
    let matchedCount = 0;

    for (const comp of comps.values()) {
      let isMatch = true;
      if (match.minTriangles != null && comp.triCount < match.minTriangles) isMatch = false;
      if (match.maxTriangles != null && comp.triCount > match.maxTriangles) isMatch = false;
      if (isMatch && match.boundsMin) {
        for (let j = 0; j < 3; j++) {
          if (comp.min[j] < match.boundsMin[j]) isMatch = false;
        }
      }
      if (isMatch && match.boundsMax) {
        for (let j = 0; j < 3; j++) {
          if (comp.max[j] > match.boundsMax[j]) isMatch = false;
        }
      }

      if (isMatch) {
        matchedCount += 1;
        for (let i = 0; i < comp.tris.length; i++) extractedTris.push(comp.tris[i]);
      } else {
        for (let i = 0; i < comp.tris.length; i++) remainingTris.push(comp.tris[i]);
      }
    }

    if (extractedTris.length === 0 || remainingTris.length === 0) {
      diagnostics.push({
        targetNodeName: rule.targetNodeName,
        status: 'no-split-matched',
        totalComponents: comps.size,
        matchedCount,
      });
      continue;
    }

    const extractedGeo = buildCompactedSubGeometry(geo, extractedTris);
    const remainingGeo = buildCompactedSubGeometry(geo, remainingTris);
    targetMesh.geometry = remainingGeo;
    geo.dispose();

    const extractedMesh = new THREE.Mesh(extractedGeo, targetMesh.material);
    extractedMesh.name = `${rule.targetNodeName}_mesh`;
    if (targetMesh !== sourceNode) {
      extractedMesh.position.copy(targetMesh.position);
      extractedMesh.quaternion.copy(targetMesh.quaternion);
      extractedMesh.scale.copy(targetMesh.scale);
    }

    const extractedGroup = new THREE.Group();
    extractedGroup.name = rule.targetNodeName;
    extractedGroup.userData.name = rule.targetNodeName;
    extractedGroup.position.copy(sourceNode.position);
    extractedGroup.quaternion.copy(sourceNode.quaternion);
    extractedGroup.scale.copy(sourceNode.scale);
    extractedGroup.add(extractedMesh);

    sourceNode.parent.add(extractedGroup);
    nodesByName.set(rule.targetNodeName, extractedGroup);

    const bb = extractedGeo.boundingBox;
    diagnostics.push({
      targetNodeName: rule.targetNodeName,
      sourceNode: rule.sourceNode,
      sourceMaterial: rule.sourceMaterial || null,
      status: 'split',
      extractedTriangles: extractedTris.length / 3,
      remainingTriangles: remainingTris.length / 3,
      boundsMin: bb ? [bb.min.x, bb.min.y, bb.min.z].map((v) => Number(v.toFixed(4))) : null,
      boundsMax: bb ? [bb.max.x, bb.max.y, bb.max.z].map((v) => Number(v.toFixed(4))) : null,
    });
  }

  return diagnostics;
}

