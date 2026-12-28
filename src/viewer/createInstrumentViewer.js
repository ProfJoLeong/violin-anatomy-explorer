import './styles.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { loadInstrumentModel } from './glbModelLoader.js';
import { createDimensionsOverlay } from './dimensionsOverlay.js';

/**
 * Reusable, manifest-driven 3D Instrument Anatomy Viewer shell.
 * Contains zero instrument-specific part names, coordinates, guided steps, or mechanics;
 * any instrument can be mounted by supplying an instrument manifest + optional interaction plugin.
 */
export async function createInstrumentViewer(mountEl, manifest) {
  const features = {
    takeApart: true,
    seeInside: true,
    labels: true,
    dimensions: true,
    autoRotate: true,
    tours: true,
    glossary: true,
    ...manifest.features,
  };

  const parts = manifest.parts || [];
  const partsById = new Map(parts.map((p) => [p.id, p]));
  const categories = manifest.categories || [];
  const presets = manifest.cameraPresets || {};
  const presetEntries = Object.entries(presets);
  const headerPresetEntries = presetEntries.filter(([, cfg]) => cfg.showInHeader !== false);
  const defaultPresetKey = manifest.defaultPreset || (headerPresetEntries[0]?.[0] ?? presetEntries[0]?.[0] ?? 'front');
  const defaultPreset = presets[defaultPresetKey] || { position: [0, 0, 100], target: [0, 0, 0], mode: 'normal' };
  const tours = manifest.guidedTours || [];
  const terminology = manifest.terminology || [];
  const optionalToggles = manifest.optionalToggles || [];
  const headerToggles = optionalToggles.filter((t) => t.location === 'header');
  const dockToggles = optionalToggles.filter((t) => t.location === 'dock');
  const insideDockToggles = optionalToggles.filter((t) => t.location === 'inside-dock');
  const hasAboutModal = Boolean(manifest.about || manifest.credits);

  if (manifest.meta?.pageTitle) {
    document.title = manifest.meta.pageTitle;
  }

  // Build generic UI shell dynamically from manifest
  mountEl.className = 'app-shell';
  mountEl.innerHTML = `
    <header class="top-bar" role="banner">
      <div class="brand">
        <div class="brand-mark" aria-hidden="true">${manifest.meta?.brandIconSvg || ''}</div>
        <div class="brand-text">
          <h1>${manifest.meta?.title || 'Instrument Anatomy Explorer'}</h1>
          <p class="subtitle">${manifest.meta?.subtitle || ''}</p>
        </div>
      </div>

      <nav class="preset-nav" aria-label="Camera views">
        ${headerPresetEntries
          .map(
            ([key, cfg]) =>
              `<button type="button" class="pill-btn${key === defaultPresetKey ? ' is-active' : ''}" data-preset="${key}">${cfg.shortLabel || cfg.label}</button>`
          )
          .join('')}
      </nav>

      <div class="utility-actions">
        ${headerToggles
          .map(
            (t) =>
              `<button type="button" class="util-btn" data-opt-toggle="${t.id}" aria-pressed="${Boolean(t.defaultValue)}" title="${t.title || t.label}">${t.label}</button>`
          )
          .join('')}
        ${
          features.autoRotate
            ? `<button type="button" id="btn-autorotate" class="util-btn" aria-pressed="false" title="Toggle gentle rotation"><span class="dot" aria-hidden="true"></span>Auto-Rotate</button>`
            : ''
        }
        ${
          hasAboutModal
            ? `<button type="button" id="btn-about" class="util-btn" title="${manifest.about?.buttonTitle || 'About this explorer and model credits'}">${manifest.about?.buttonLabel || 'About'}</button>`
            : ''
        }
      </div>
    </header>

    <div class="workspace">
      <main class="stage" id="stage" aria-label="${manifest.meta?.stageAriaLabel || 'Interactive 3D instrument viewer'}">
        <canvas class="stage-canvas" id="viewer-canvas" tabindex="0" aria-label="${manifest.meta?.canvasAriaLabel || '3D instrument model. Drag to rotate, scroll to zoom, use arrow keys to orbit, or click any part to inspect.'}"></canvas>
        <svg id="leader-svg" class="leader-svg" aria-hidden="true"></svg>
        <div id="labels-layer" class="labels-layer" aria-hidden="true"></div>

        <div id="loading-veil" class="loading-veil" role="status" aria-live="polite">
          <div class="loading-card">
            <div class="spinner" aria-hidden="true"></div>
            <span>${manifest.meta?.loadingText || 'Loading 3D instrument model…'}</span>
          </div>
        </div>

        <div id="tour-banner" class="tour-banner" hidden role="region" aria-label="Guided tour step" aria-live="polite">
          <div id="tour-drag-handle" class="tour-drag-handle" role="button" tabindex="0" aria-expanded="true" aria-controls="tour-banner-body" aria-label="Drag or tap to minimise guided card">
            <span class="tour-drag-pill" aria-hidden="true"></span>
          </div>
          <div class="tour-banner-top">
            <div class="tour-banner-top-main">
              <span id="tour-banner-badge" class="tour-badge">Guided Tour</span>
              <span id="tour-mini-progress" class="tour-mini-progress">1 / 1</span>
              <span id="tour-mini-title" class="tour-mini-title"></span>
            </div>
            <div class="tour-banner-top-actions">
              <button type="button" id="tour-mini-next-btn" class="pill-btn is-active tour-mini-next-btn">Next &rarr;</button>
              <button type="button" id="tour-minimize-btn" class="tour-icon-btn" aria-expanded="true" aria-controls="tour-banner-body" aria-label="Minimise guided card" title="Minimise guided card">&minus;</button>
              <button type="button" id="tour-banner-close" class="tour-icon-btn tour-close-btn" aria-label="Exit guided tour" title="Exit guided tour">&times;</button>
            </div>
          </div>
          <div id="tour-banner-body" class="tour-banner-body">
            <h2 id="tour-banner-title"></h2>
            <p id="tour-banner-summary"></p>
            <p id="tour-banner-keypoint" class="tour-keypoint"></p>
          </div>
          <div class="tour-banner-nav">
            <button type="button" id="tour-prev-btn" class="util-btn">&larr; Previous</button>
            <span id="tour-step-counter" class="tour-step-counter">1 / 1</span>
            <button type="button" id="tour-next-btn" class="pill-btn is-active">Next &rarr;</button>
          </div>
        </div>

        <div class="stage-zoom" aria-label="Zoom controls">
          <button type="button" id="btn-zoom-in" class="zoom-btn" aria-label="Zoom in" title="Zoom in (+)">+</button>
          <button type="button" id="btn-zoom-out" class="zoom-btn" aria-label="Zoom out" title="Zoom out (-)">&minus;</button>
        </div>

        <div class="stage-hint">
          Drag to orbit &middot; Scroll / pinch to zoom &middot; Click any part to inspect &middot; Arrows orbit
        </div>

        <div class="mode-dock" role="toolbar" aria-label="Display modes and toggles">
          <div class="mode-group">
            ${features.takeApart ? `<button type="button" class="mode-btn" data-mode="explode" aria-pressed="false">Taken Apart</button>` : ''}
            ${features.seeInside ? `<button type="button" class="mode-btn" data-mode="xray" aria-pressed="false">Inside Body</button>` : ''}
          </div>

          <div class="explode-slider-wrap" id="explode-slider-wrap" hidden>
            <label for="explode-slider">Separation</label>
            <input id="explode-slider" type="range" min="0" max="100" value="100" aria-label="Taken apart separation percentage" />
            <span id="explode-value" class="explode-value">100%</span>
          </div>

          <div class="inside-sub-wrap" id="inside-sub-wrap" hidden>
            ${insideDockToggles
              .map(
                (t) =>
                  `<button type="button" class="toggle-btn" data-opt-toggle="${t.id}" aria-pressed="${Boolean(t.defaultValue)}" title="${t.title || t.label}">${t.label}</button>`
              )
              .join('')}
          </div>

          <div class="toggle-group">
            ${dockToggles
              .map(
                (t) =>
                  `<button type="button" class="toggle-btn" data-opt-toggle="${t.id}" aria-pressed="${Boolean(t.defaultValue)}" title="${t.title || t.label}">${t.label}</button>`
              )
              .join('')}
            ${features.labels ? `<button type="button" id="btn-labels" class="toggle-btn" aria-pressed="false">All Labels</button>` : ''}
            ${features.dimensions ? `<button type="button" id="btn-dimensions" class="toggle-btn" aria-pressed="false">Dimensions</button>` : ''}
          </div>

          <div class="dock-reset-group">
            <button type="button" id="btn-reset" class="util-btn reset-btn" title="Reset camera, modes, toggles, and selection (R)">Reset</button>
          </div>
        </div>
      </main>

      <aside class="anatomy-panel" id="anatomy-panel" aria-label="Anatomy information and guided tours">
        <div class="sheet-handle-wrap">
          <button type="button" class="sheet-handle" id="sheet-handle" aria-expanded="false" aria-controls="panel-body">
            <span class="handle-bar" aria-hidden="true"></span>
            <span class="handle-row">
              <span class="handle-text" id="sheet-handle-text">Explore Parts &amp; Guided Views</span>
              <span class="handle-chevron" id="sheet-handle-chevron" aria-hidden="true">&#9652;</span>
            </span>
          </button>
          <button type="button" class="sheet-clear-btn" id="sheet-clear-btn" hidden aria-label="Clear selected part" title="Clear selection">&times;</button>
        </div>

        <div class="panel-tabs" role="tablist" aria-label="Study sections">
          <button type="button" class="tab-btn is-active" role="tab" id="tab-parts" aria-selected="true" aria-controls="pane-parts" data-tab="parts">
            Parts (${parts.length})
          </button>
          ${
            features.tours
              ? `<button type="button" class="tab-btn" role="tab" id="tab-tours" aria-selected="false" aria-controls="pane-tours" data-tab="tours">Guided Views</button>`
              : ''
          }
          ${
            features.glossary
              ? `<button type="button" class="tab-btn" role="tab" id="tab-glossary" aria-selected="false" aria-controls="pane-glossary" data-tab="glossary">Terms</button>`
              : ''
          }
        </div>

        <div class="panel-body" id="panel-body">
          <section id="pane-parts" class="tab-pane is-active" role="tabpanel" aria-labelledby="tab-parts">
            <div id="part-detail" class="part-detail" aria-live="polite"></div>
            <div id="parts-directory" class="parts-directory" role="region" aria-label="Instrument parts directory"></div>
          </section>

          <section id="pane-tours" class="tab-pane" role="tabpanel" aria-labelledby="tab-tours" hidden>
            <div class="pane-intro">
              <p class="eyebrow">Guided Educational Views</p>
              <h2>${manifest.meta?.toursHeading || 'Step-by-step guided tours'}</h2>
              <p>${manifest.meta?.toursIntro || 'Each tour frames the instrument automatically and highlights the active parts.'}</p>
            </div>
            <div id="tours-list" class="tours-list"></div>
          </section>

          <section id="pane-glossary" class="tab-pane" role="tabpanel" aria-labelledby="tab-glossary" hidden>
            <div class="pane-intro">
              <p class="eyebrow">${manifest.meta?.glossaryEyebrow || 'Terminology'}</p>
              <h2>${manifest.meta?.glossaryHeading || 'Anatomy terminology'}</h2>
              <p>${manifest.meta?.glossaryIntro || 'Tap any term to frame and inspect that structure on the 3D model.'}</p>
            </div>
            <div id="glossary-list" class="glossary-list"></div>
          </section>
        </div>
      </aside>
    </div>

    ${
      hasAboutModal
        ? `<div id="about-modal" class="modal-backdrop" hidden role="dialog" aria-modal="true" aria-labelledby="about-title">
             <div class="modal-card">
               <div class="modal-header">
                 <h2 id="about-title">${manifest.about?.modalTitle || manifest.credits?.modalTitle || 'About'}</h2>
                 <button type="button" id="about-close" class="tour-icon-btn tour-close-btn" aria-label="Close about">&times;</button>
               </div>
               <div class="modal-body">
                 ${(manifest.about?.introParagraphs || []).map((p) => `<p>${p}</p>`).join('')}
                 ${
                   manifest.about?.howToUse && manifest.about.howToUse.length
                     ? `<section class="about-how-section">
                          <h3>${manifest.about.howToUseHeading || 'How to Use'}</h3>
                          <ul class="about-how-list">
                            ${manifest.about.howToUse
                              .map((item) => `<li><strong>${item.label}:</strong> ${item.text}</li>`)
                              .join('')}
                          </ul>
                        </section>`
                     : ''
                 }
                 ${
                   manifest.about?.disclaimer
                     ? `<p class="about-disclaimer">${manifest.about.disclaimer}</p>`
                     : ''
                 }
                 ${
                   manifest.credits
                     ? `<section class="about-credits-section">
                          <h3>${manifest.about?.creditsHeading || manifest.credits.modalTitle || 'Model Credits & Licence'}</h3>
                          ${
                            manifest.credits.items && manifest.credits.items.length
                              ? `<dl class="credit-meta">${manifest.credits.items
                                  .map((it) => `<div class="credit-meta-row"><dt>${it.label}</dt><dd>${it.valueHtml}</dd></div>`)
                                  .join('')}</dl>`
                              : ''
                          }
                          ${(manifest.credits.paragraphs || []).map((p) => `<p>${p}</p>`).join('')}
                        </section>`
                     : ''
                 }
               </div>
             </div>
           </div>`
        : ''
    }
  `;

  // Query DOM elements scoped to mountEl
  const q = (sel) => mountEl.querySelector(sel);
  const qAll = (sel) => Array.from(mountEl.querySelectorAll(sel));

  const stageEl = q('#stage');
  const canvas = q('#viewer-canvas');
  const leaderSvg = q('#leader-svg');
  const labelsLayer = q('#labels-layer');
  const loadingVeil = q('#loading-veil');
  const presetButtons = qAll('[data-preset]');
  const modeButtons = qAll('[data-mode]');
  const tabButtons = qAll('[data-tab]');
  const optToggleButtons = qAll('[data-opt-toggle]');
  const btnAutoRotate = q('#btn-autorotate');
  const btnReset = q('#btn-reset');
  const btnAbout = q('#btn-about');
  const aboutModal = q('#about-modal');
  const aboutClose = q('#about-close');
  const btnLabels = q('#btn-labels');
  const btnDimensions = q('#btn-dimensions');
  const btnZoomIn = q('#btn-zoom-in');
  const btnZoomOut = q('#btn-zoom-out');
  const explodeWrap = q('#explode-slider-wrap');
  const insideSubWrap = q('#inside-sub-wrap');
  const explodeSlider = q('#explode-slider');
  const explodeValue = q('#explode-value');
  const partDetailEl = q('#part-detail');
  const partsDirectoryEl = q('#parts-directory');
  const toursListEl = q('#tours-list');
  const glossaryListEl = q('#glossary-list');
  const anatomyPanel = q('#anatomy-panel');
  const sheetHandle = q('#sheet-handle');
  const sheetHandleText = q('#sheet-handle-text');
  const sheetHandleChevron = q('#sheet-handle-chevron');
  const sheetClearBtn = q('#sheet-clear-btn');
  const tourBanner = q('#tour-banner');
  const tourDragHandle = q('#tour-drag-handle');
  const tourBannerBadge = q('#tour-banner-badge');
  const tourMiniProgress = q('#tour-mini-progress');
  const tourMiniTitle = q('#tour-mini-title');
  const tourMiniNextBtn = q('#tour-mini-next-btn');
  const tourMinimizeBtn = q('#tour-minimize-btn');
  const tourBannerBody = q('#tour-banner-body');
  const tourBannerTitle = q('#tour-banner-title');
  const tourBannerSummary = q('#tour-banner-summary');
  const tourBannerKeypoint = q('#tour-banner-keypoint');
  const tourStepCounter = q('#tour-step-counter');
  const tourPrevBtn = q('#tour-prev-btn');
  const tourNextBtn = q('#tour-next-btn');
  const tourCloseBtn = q('#tour-banner-close');

  // ── Shared Three.js Stage & Phone-Friendly Renderer ──────────────────
  const isPhone = window.innerWidth <= 960;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: isPhone ? 'default' : 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isPhone ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = manifest.lighting?.exposure ?? 1.08;
  renderer.shadowMap.enabled = !isPhone;
  if (!isPhone) renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = manifest.lighting?.environmentIntensity ?? 0.68;

  const camera = new THREE.PerspectiveCamera(manifest.camera?.fov ?? 34, 1, 0.5, 480);
  camera.position.set(...defaultPreset.position);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.enablePan = true;
  controls.minDistance = manifest.camera?.minDistance ?? 12;
  controls.maxDistance = manifest.camera?.maxDistance ?? 195;
  controls.target.set(...defaultPreset.target);
  controls.autoRotate = false;
  controls.autoRotateSpeed = 0.85;

  // Neutral studio lighting
  scene.add(new THREE.HemisphereLight(0xfffaf2, 0xcabca6, 0.85));
  const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.65);
  keyLight.position.set(28, 42, 48);
  if (!isPhone) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 160;
    const d = 38;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
  }
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xdfeaf7, 0.75);
  fillLight.position.set(-34, 18, 34);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xffecd1, 1.05);
  rimLight.position.set(14, 24, -48);
  scene.add(rimLight);

  const dimensionsOverlay = createDimensionsOverlay(manifest.dimensions || []);
  scene.add(dimensionsOverlay.group);

  // Initialize optional instrument-specific interaction plugin
  const plugin = typeof manifest.createPlugin === 'function' ? manifest.createPlugin({ scene, manifest }) : null;

  let model = null;
  let cameraAnim = null;
  let needsRenderFrames = 4;

  const state = {
    selectedPartId: null,
    highlightedPartIds: [],
    viewMode: 'normal',
    targetExplode: 0,
    currentExplode: 0,
    showAllLabels: false,
    showDimensions: false,
    activePreset: defaultPresetKey,
    activeTab: 'parts',
    activeTour: null,
    tourMinimized: false,
    renderPaused: false,
  };

  // Reusable manifest-configured safe-area & part-focus framing
  const guidedLayoutCfg = {
    portraitBottomSheetFraction: 0.35,
    portraitMinimizedHeightPx: 58,
    landscapeSidePanelWidthPx: 296,
    desktopCardWidthPx: 296,
    desktopOffsetXFraction: 0.08,
    mobileDistanceScale: 1.24,
    mobilePartsSheetFraction: 0.43,
    mobileCollapsedBottomPx: 108,
    ...(manifest.guidedLayout || {}),
  };

  const partFocusCfg = {
    defaultPadding: 2.35,
    minDistance: 22,
    maxDistance: 92,
    explodeMinDistance: 46,
    defaultCombinedRadius: 7.5,
    ...(manifest.partFocus || {}),
  };

  function getGuidedViewportMode() {
    const vw = window.innerWidth || stageEl.clientWidth || 1024;
    const vh = window.innerHeight || stageEl.clientHeight || 768;
    const isShortLandscape = vh <= 540 && vw > vh;
    const isCompactWidth = vw <= 960;
    if (isShortLandscape || (isCompactWidth && vw > vh)) return 'landscape-side';
    if (isCompactWidth) return 'portrait-sheet';
    return 'desktop-side';
  }

  function getSafeViewportSize() {
    const w = Math.max(1, stageEl.clientWidth);
    const h = Math.max(1, stageEl.clientHeight);
    const mode = getGuidedViewportMode();
    if (state.activeTour) {
      if (mode === 'portrait-sheet') {
        const occ = state.tourMinimized ? guidedLayoutCfg.portraitMinimizedHeightPx + 12 : h * guidedLayoutCfg.portraitBottomSheetFraction + 12;
        return { safeW: w, safeH: Math.max(120, h - occ) };
      }
      if (mode === 'landscape-side' && !state.tourMinimized) {
        const panelW = Math.min(guidedLayoutCfg.landscapeSidePanelWidthPx, w * 0.42);
        return { safeW: Math.max(160, w - panelW - 12), safeH: h };
      }
      return { safeW: w, safeH: h };
    }
    if (window.innerWidth <= 960) {
      const sheetOpen = anatomyPanel.classList.contains('is-open');
      if (sheetOpen) {
        const rectH = anatomyPanel.getBoundingClientRect().height;
        const occ = rectH > 80 ? rectH : h * guidedLayoutCfg.mobilePartsSheetFraction;
        return { safeW: w, safeH: Math.max(140, h - occ) };
      }
      return { safeW: w, safeH: Math.max(180, h - guidedLayoutCfg.mobileCollapsedBottomPx) };
    }
    return { safeW: w, safeH: h };
  }

  function applyGuidedCameraViewOffset() {
    const w = Math.max(1, stageEl.clientWidth);
    const h = Math.max(1, stageEl.clientHeight);
    let offsetX = 0;
    let offsetY = 0;

    if (state.activeTour) {
      const tour = tours.find((t) => t.id === state.activeTour.tourId);
      const step = tour?.steps?.[state.activeTour.stepIndex];
      const stepSafe = step?.safeArea || {};
      const mode = getGuidedViewportMode();

      if (mode === 'portrait-sheet') {
        if (state.tourMinimized) {
          offsetY = guidedLayoutCfg.portraitMinimizedHeightPx * 0.42;
        } else {
          const frac = stepSafe.portraitY ?? guidedLayoutCfg.portraitBottomSheetFraction * 0.54;
          offsetY = frac * h;
        }
      } else if (mode === 'landscape-side') {
        if (!state.tourMinimized) {
          const panelW = Math.min(guidedLayoutCfg.landscapeSidePanelWidthPx, w * 0.42);
          const frac = stepSafe.landscapeX ?? (panelW / w) * 0.52;
          offsetX = -frac * w;
        }
      } else if (!state.tourMinimized) {
        const frac = stepSafe.desktopX ?? guidedLayoutCfg.desktopOffsetXFraction;
        offsetX = -frac * w;
      }
    } else if (window.innerWidth <= 960) {
      const sheetOpen = anatomyPanel.classList.contains('is-open');
      if (sheetOpen) {
        const rectH = anatomyPanel.getBoundingClientRect().height;
        const sheetH = rectH > 80 ? rectH : h * guidedLayoutCfg.mobilePartsSheetFraction;
        offsetY = sheetH * 0.48;
      } else {
        offsetY = guidedLayoutCfg.mobileCollapsedBottomPx * 0.38;
      }
    }

    if (Math.abs(offsetX) < 0.5 && Math.abs(offsetY) < 0.5) {
      if (camera.view) camera.clearViewOffset();
    } else {
      camera.setViewOffset(w, h, offsetX, offsetY, w, h);
    }
  }

  function requestRender(frames = 4) {
    needsRenderFrames = Math.max(needsRenderFrames, frames);
  }
  controls.addEventListener('change', () => requestRender(6));

  // ── Highlighting ─────────────────────────────────────────────────────
  const highlightedMeshes = new Set();
  const highlightColor = new THREE.Color(0xc95a1c);

  function clearHighlights() {
    if (model) {
      for (const mesh of highlightedMeshes) {
        const mat = model.getMeshBaseMaterial(mesh);
        if (mat && mat.emissive) {
          mat.emissive.setRGB(0, 0, 0);
          mat.emissiveIntensity = 0;
          mat.needsUpdate = true;
        }
      }
      model.setFocusMarker(null, null, false);
    }
    highlightedMeshes.clear();
    state.highlightedPartIds = [];
  }

  function applyHighlights(partIds) {
    clearHighlights();
    if (!model || !partIds || partIds.length === 0) return;

    state.highlightedPartIds = [...partIds];
    for (const partId of partIds) {
      const isCombined = model.combinedRegionPartIds.has(partId);
      const meshes = model.partMeshes.get(partId) || [];
      for (const mesh of meshes) {
        const mat = model.getMeshBaseMaterial(mesh);
        if (mat && mat.emissive) {
          mat.emissive.copy(highlightColor);
          mat.emissiveIntensity = isCombined ? 0.16 : 0.42;
          mat.needsUpdate = true;
          highlightedMeshes.add(mesh);
        }
      }
    }

    const primaryId = state.selectedPartId || partIds[0];
    if (primaryId && model.combinedRegionPartIds.has(primaryId)) {
      const part = partsById.get(primaryId);
      if (part) {
        const pos = new THREE.Vector3(...part.anchor).add(model.getPartWorldOffset(primaryId));
        model.setFocusMarker(pos, new THREE.Vector3(...part.normal), true);
      }
    }
    requestRender(6);
  }

  // ── Camera, Mode & Optional Toggle Controls ──────────────────────────
  function animateCameraTo(posArr, targetArr, durationMs = 520, instant = false) {
    const toPos = new THREE.Vector3(...posArr);
    const toTarget = new THREE.Vector3(...targetArr);
    if (instant) {
      cameraAnim = null;
      camera.position.copy(toPos);
      controls.target.copy(toTarget);
      controls.update();
      requestRender(4);
      return;
    }
    cameraAnim = {
      startPos: camera.position.clone(),
      startTarget: controls.target.clone(),
      endPos: toPos,
      endTarget: toTarget,
      startTime: performance.now(),
      duration: durationMs,
    };
    requestRender(40);
  }

  function syncOptionalToggleButtons() {
    if (!model) return;
    for (const btn of optToggleButtons) {
      const active = model.getOptionalToggle(btn.dataset.optToggle);
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  }

  function setOptionalToggle(toggleId, value) {
    if (!model) return;
    model.setOptionalToggle(toggleId, value);
    syncOptionalToggleButtons();
    requestRender(6);
  }

  function setViewMode(mode, { explodePercent = null, toggleOverrides = null, animateExplode = true } = {}) {
    state.viewMode = mode;

    for (const btn of modeButtons) {
      const active = btn.dataset.mode === mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

    insideSubWrap.hidden = mode !== 'xray' || insideDockToggles.length === 0;

    if (model) {
      if (toggleOverrides) {
        for (const [tid, val] of Object.entries(toggleOverrides)) {
          model.setOptionalToggle(tid, val);
        }
        syncOptionalToggleButtons();
      }
      model.setInsideMode(mode === 'xray');
    }

    if (mode === 'explode') {
      const pct = explodePercent !== null ? explodePercent : Math.max(15, Number(explodeSlider.value) || 100);
      explodeSlider.value = String(pct);
      explodeValue.textContent = `${pct}%`;
      explodeWrap.hidden = false;
      state.targetExplode = pct / 100;
      if (!animateExplode && model) {
        state.currentExplode = state.targetExplode;
        model.setExplodeAmount(state.currentExplode);
      }
    } else {
      explodeWrap.hidden = true;
      state.targetExplode = 0;
      if (!animateExplode && model) {
        state.currentExplode = 0;
        model.setExplodeAmount(0);
      }
    }

    if (state.highlightedPartIds.length > 0) {
      applyHighlights([...state.highlightedPartIds]);
    }
    requestRender(25);
  }

  function setPreset(presetKey, { instant = false } = {}) {
    const preset = presets[presetKey];
    if (!preset) return;
    state.activePreset = presetKey;

    if (state.activeTour) exitTour({ keepCamera: true });

    for (const btn of presetButtons) {
      btn.classList.toggle('is-active', btn.dataset.preset === presetKey);
    }

    if (preset.mode !== undefined) {
      const mode = preset.mode;
      const overrides =
        preset.toggleOverrides ||
        (mode === 'normal' && manifest.insideMode?.cutawayToggleId
          ? { [manifest.insideMode.cutawayToggleId]: false }
          : null);
      setViewMode(mode, {
        explodePercent: mode === 'explode' ? (preset.explodePercent ?? 100) : 0,
        toggleOverrides: overrides,
        animateExplode: !instant,
      });
    }
    animateCameraTo(preset.position, preset.target, 560, instant);
  }

  // ── Part Selection, Geometry-Aware Focus & Sidebar Detail Card ───────
  function syncSheetHandleText() {
    const isOpen = anatomyPanel.classList.contains('is-open');
    const part = state.selectedPartId ? partsById.get(state.selectedPartId) : null;
    if (part) {
      sheetHandleText.textContent = isOpen ? `${part.name} · Hide panel` : `Selected: ${part.name} · Info`;
      sheetClearBtn.hidden = false;
    } else {
      sheetHandleText.textContent = isOpen ? 'Hide Parts & Guided Views' : 'Explore Parts & Guided Views';
      sheetClearBtn.hidden = true;
    }
    if (sheetHandleChevron) {
      sheetHandleChevron.innerHTML = isOpen ? '&#9662;' : '&#9652;';
    }
  }

  function focusCameraOnPart(partId, { instant = false } = {}) {
    const part = partsById.get(partId);
    if (!part) return;

    const target = new THREE.Vector3(...part.anchor);
    let radius = part.focusRadius ?? partFocusCfg.defaultCombinedRadius;

    if (model) {
      model.root.updateWorldMatrix(true, true);
      const meshes = model.partMeshes.get(partId) || [];
      const isDedicatedMesh = meshes.length > 0 && !model.combinedRegionPartIds.has(partId);

      if (isDedicatedMesh) {
        const box = new THREE.Box3();
        for (const m of meshes) {
          if (m.visible) box.expandByObject(m);
        }
        if (!box.isEmpty()) {
          box.getCenter(target);
          const size = box.getSize(new THREE.Vector3());
          radius = Math.max(size.length() * 0.5, 2.5);
        } else {
          target.add(model.getPartWorldOffset(partId));
        }
      } else {
        target.add(model.getPartWorldOffset(partId));
      }
    }

    // Choose viewing direction from manifest part.focusViewDir, part.normal, or preset direction
    let viewDir = null;
    if (part.focusViewDir) {
      viewDir = new THREE.Vector3(...part.focusViewDir);
    } else if (part.normal) {
      viewDir = new THREE.Vector3(...part.normal);
      // Add a subtle 3/4 angle when normal is nearly pure +/-Z so depth & surrounding context read clearly
      if (Math.abs(viewDir.x) < 0.12 && Math.abs(viewDir.y) < 0.12) {
        viewDir.x = viewDir.z >= 0 ? 0.28 : -0.22;
        viewDir.y = 0.06;
      }
    } else if (part.cameraPreset && presets[part.cameraPreset]) {
      const p = presets[part.cameraPreset];
      viewDir = new THREE.Vector3(...p.position).sub(new THREE.Vector3(...p.target));
    }
    if (!viewDir || viewDir.lengthSq() < 0.0001) {
      viewDir = new THREE.Vector3(0.28, 0.06, 0.96);
    }
    viewDir.normalize();

    // Compute camera distance from actual unobstructed safe viewport size (vertical + horizontal FOV)
    const { safeW, safeH } = getSafeViewportSize();
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const effAspect = Math.max(0.35, safeW / Math.max(1, safeH));
    const hFov = 2 * Math.atan(Math.tan(vFov * 0.5) * effAspect);
    const minHalfFov = Math.min(vFov * 0.5, hFov * 0.5);

    const padding = part.focusPadding ?? partFocusCfg.defaultPadding;
    const minDist = part.minFocusDistance ?? partFocusCfg.minDistance;
    const maxDist = part.maxFocusDistance ?? partFocusCfg.maxDistance;
    let dist = (radius * padding) / Math.max(0.12, Math.sin(minHalfFov));
    if (state.viewMode === 'explode') {
      dist = Math.max(dist, partFocusCfg.explodeMinDistance);
    }
    dist = Math.max(minDist, Math.min(maxDist, dist));

    const camPos = target.clone().addScaledVector(viewDir, dist);
    applyGuidedCameraViewOffset();
    animateCameraTo([camPos.x, camPos.y, camPos.z], [target.x, target.y, target.z], 560, instant);
  }

  function selectPart(
    partId,
    { focusCamera = false, openMobileSheet = false, collapseMobileSheet = false, fromTour = false, instant = false } = {}
  ) {
    if (!fromTour && state.activeTour) exitTour({ keepCamera: true });

    if (!partId || !partsById.has(partId)) {
      state.selectedPartId = null;
      clearHighlights();
      renderPartDetail(null);
      syncDirectorySelection();
      syncSheetHandleText();
      requestRender(4);
      return;
    }

    const part = partsById.get(partId);
    state.selectedPartId = partId;

    const cutawayId = manifest.insideMode?.cutawayToggleId;
    if (part.isInternal && features.seeInside) {
      if (state.viewMode !== 'explode') {
        const overrides = cutawayId && part.autoEnableCutaway !== undefined ? { [cutawayId]: part.autoEnableCutaway } : null;
        setViewMode('xray', { toggleOverrides: overrides, animateExplode: !instant });
      }
    } else if (!part.isInternal && state.viewMode === 'xray') {
      // Ensure external parts (especially on the cutaway cover) are clearly visible when selected
      const overrides = cutawayId ? { [cutawayId]: false } : null;
      setViewMode('normal', { toggleOverrides: overrides, animateExplode: !instant });
    }

    applyHighlights([partId]);
    renderPartDetail(part);
    syncDirectorySelection();

    if (window.innerWidth <= 960) {
      if (collapseMobileSheet) {
        setMobileSheetOpen(false, { reframeSelected: false });
      } else if (openMobileSheet) {
        setMobileSheetOpen(true, { reframeSelected: false });
      }
    }

    syncSheetHandleText();

    if (focusCamera) {
      focusCameraOnPart(partId, { instant });
    }

    requestRender(10);
  }

  function renderPartDetail(part) {
    if (!part) {
      syncSheetHandleText();
      const quickBtns = (manifest.meta?.quickActions || [])
        .map((qa, i) => `<button type="button" class="quick-chip" data-quick-idx="${i}">${qa.label}</button>`)
        .join('');
      partDetailEl.innerHTML = `
        <div class="empty-detail">
          <p class="eyebrow">${manifest.meta?.emptyEyebrow || 'Interactive 3D Model'}</p>
          <h2>${manifest.meta?.emptyHeading || 'Select any part of the instrument'}</h2>
          <p>${manifest.meta?.emptyBody || 'Click or tap directly on the 3D model, or choose any part from the directory below.'}</p>
          ${quickBtns ? `<div class="quick-launch-row">${quickBtns}</div>` : ''}
        </div>
      `;
      for (const btn of partDetailEl.querySelectorAll('[data-quick-idx]')) {
        btn.addEventListener('click', () => {
          const qa = manifest.meta.quickActions[Number(btn.dataset.quickIdx)];
          if (qa?.tourId) {
            switchTab('tours');
            startTourStep(qa.tourId, qa.stepIndex ?? 0);
          } else if (qa?.preset) {
            setPreset(qa.preset);
          }
        });
      }
      return;
    }

    if (partDetailEl.parentElement?.parentElement) {
      partDetailEl.parentElement.parentElement.scrollTop = 0;
    }

    const catObj = categories.find((c) => c.id === part.category);
    const catLabel = catObj ? catObj.label : part.category;
    const explodePresetKey = manifest.explode?.presetKey || 'taken-apart';

    partDetailEl.innerHTML = `
      <div class="detail-header">
        <div>
          <div class="detail-badges">
            <span class="cat-badge">${catLabel}</span>
            ${part.isInternal ? '<span class="cat-badge is-internal">Internal Structure</span>' : ''}
          </div>
          <h2>${part.name}</h2>
        </div>
        <button type="button" class="detail-clear-btn" id="detail-clear-btn" aria-label="Clear selection">Clear</button>
      </div>
      <div class="detail-section">
        <h3>What It Does</h3>
        <p>${part.functionText}</p>
      </div>
      <div class="detail-section">
        <h3>Material</h3>
        <p>${part.material}</p>
      </div>
      <div class="detail-section">
        <h3>Dimensions &amp; Position</h3>
        <p>${part.dimensions}</p>
      </div>
      <div class="detail-actions">
        <button type="button" class="quick-chip" id="detail-focus-btn">Frame This Part</button>
        ${
          part.isInternal && features.takeApart && presets[explodePresetKey]
            ? '<button type="button" class="quick-chip" id="detail-explode-btn">Inspect Taken Apart</button>'
            : ''
        }
      </div>
    `;

    partDetailEl.querySelector('#detail-clear-btn')?.addEventListener('click', () => selectPart(null));
    partDetailEl.querySelector('#detail-focus-btn')?.addEventListener('click', () => {
      if (window.innerWidth <= 960) setMobileSheetOpen(false, { reframeSelected: false });
      focusCameraOnPart(part.id);
    });
    partDetailEl.querySelector('#detail-explode-btn')?.addEventListener('click', () => {
      if (window.innerWidth <= 960) setMobileSheetOpen(false, { reframeSelected: false });
      setPreset(explodePresetKey);
    });
  }

  function buildDirectoryUI() {
    partsDirectoryEl.innerHTML = '';
    for (const cat of categories) {
      const catParts = parts.filter((p) => p.category === cat.id);
      const groupEl = document.createElement('div');
      groupEl.className = 'parts-group';
      groupEl.innerHTML = `<h3 class="parts-group-title"><span>${cat.label}</span><span>${catParts.length}</span></h3>`;
      const grid = document.createElement('div');
      grid.className = 'parts-grid';

      for (const part of catParts) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'part-btn';
        btn.dataset.partId = part.id;
        btn.innerHTML = `<span>${part.shortLabel}</span>${part.isInternal ? '<span class="internal-dot" title="Internal part"></span>' : ''}`;
        btn.addEventListener('click', () => selectPart(part.id, { focusCamera: true, collapseMobileSheet: true }));
        grid.appendChild(btn);
      }

      groupEl.appendChild(grid);
      partsDirectoryEl.appendChild(groupEl);
    }
  }

  function syncDirectorySelection() {
    for (const btn of partsDirectoryEl.querySelectorAll('.part-btn')) {
      const isSel = btn.dataset.partId === state.selectedPartId;
      btn.classList.toggle('is-selected', isSel);
      btn.setAttribute('aria-pressed', String(isSel));
    }
  }

  // ── Guided Tours & Glossary ──────────────────────────────────────────
  function buildToursUI() {
    toursListEl.innerHTML = '';
    for (const tour of tours) {
      const card = document.createElement('article');
      card.className = 'tour-card';
      card.dataset.tourId = tour.id;
      card.innerHTML = `<h3>${tour.title}</h3><p class="tour-sub">${tour.subtitle}</p><div class="tour-steps-mini"></div>`;
      const stepsWrap = card.querySelector('.tour-steps-mini');
      tour.steps.forEach((step, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tour-step-btn';
        btn.dataset.tourId = tour.id;
        btn.dataset.stepIndex = String(idx);
        btn.textContent = step.title;
        btn.addEventListener('click', () => startTourStep(tour.id, idx));
        stepsWrap.appendChild(btn);
      });
      toursListEl.appendChild(card);
    }
  }

  function syncToursUI() {
    for (const card of toursListEl.querySelectorAll('.tour-card')) {
      card.classList.toggle('is-active', Boolean(state.activeTour && state.activeTour.tourId === card.dataset.tourId));
    }
    for (const btn of toursListEl.querySelectorAll('.tour-step-btn')) {
      const active = Boolean(
        state.activeTour &&
        state.activeTour.tourId === btn.dataset.tourId &&
        state.activeTour.stepIndex === Number(btn.dataset.stepIndex)
      );
      btn.classList.toggle('is-active', active);
    }
  }

  function setTourMinimized(minimized) {
    state.tourMinimized = Boolean(minimized);
    tourBanner.classList.toggle('is-minimized', state.tourMinimized);
    const expanded = !state.tourMinimized;
    tourMinimizeBtn.setAttribute('aria-expanded', String(expanded));
    tourMinimizeBtn.setAttribute('aria-label', expanded ? 'Minimise guided card' : 'Expand guided card');
    tourMinimizeBtn.setAttribute('title', expanded ? 'Minimise guided card' : 'Expand guided card');
    tourMinimizeBtn.innerHTML = expanded ? '&minus;' : '+';
    tourDragHandle.setAttribute('aria-expanded', String(expanded));
    tourDragHandle.setAttribute('aria-label', expanded ? 'Drag or tap to minimise guided card' : 'Drag or tap to expand guided card');
    applyGuidedCameraViewOffset();
    requestRender(6);
  }

  function startTourStep(tourId, stepIndex, { instant = false } = {}) {
    const tour = tours.find((t) => t.id === tourId);
    if (!tour) return;
    const clamped = Math.max(0, Math.min(tour.steps.length - 1, stepIndex));
    const step = tour.steps[clamped];

    state.activeTour = { tourId, stepIndex: clamped };
    mountEl.classList.add('is-tour-active');
    setMobileSheetOpen(false);
    for (const btn of presetButtons) btn.classList.remove('is-active');

    setViewMode(step.mode || 'normal', {
      explodePercent: step.explodePercent ?? 0,
      toggleOverrides: step.toggleOverrides || null,
      animateExplode: !instant,
    });

    state.selectedPartId = step.primaryPartId;
    applyHighlights(step.partIds);
    renderPartDetail(partsById.get(step.primaryPartId));
    syncDirectorySelection();

    if (plugin && typeof plugin.onTourStep === 'function') {
      plugin.onTourStep(step, { model, scene });
    }

    // Recompute renderer dimensions after collapsing mobile chrome, then apply safe-area camera offset
    resizeRenderer();

    let camPos = step.cameraPos;
    const camTarget = step.cameraTarget;
    const mode = getGuidedViewportMode();
    if (mode === 'portrait-sheet') {
      const distScale = step.safeArea?.mobileDistanceScale ?? guidedLayoutCfg.mobileDistanceScale ?? 1.24;
      if (distScale !== 1) {
        const tVec = new THREE.Vector3(...camTarget);
        const pVec = new THREE.Vector3(...camPos);
        pVec.sub(tVec).multiplyScalar(distScale).add(tVec);
        camPos = [pVec.x, pVec.y, pVec.z];
      }
    }
    animateCameraTo(camPos, camTarget, 620, instant);

    tourBanner.hidden = false;
    tourBannerBadge.textContent = tour.title;
    tourBannerTitle.textContent = step.title;
    tourBannerSummary.textContent = step.summary;
    tourBannerKeypoint.textContent = step.keyPoint;
    if (tourBannerBody) tourBannerBody.scrollTop = 0;

    const progressText = `${clamped + 1} / ${tour.steps.length}`;
    tourStepCounter.textContent = progressText;
    tourMiniProgress.textContent = progressText;
    tourMiniTitle.textContent = step.title;

    const isLast = clamped === tour.steps.length - 1;
    const nextLabel = isLast ? 'Finish' : 'Next →';
    tourPrevBtn.disabled = clamped === 0;
    tourNextBtn.textContent = nextLabel;
    tourMiniNextBtn.textContent = nextLabel;

    setTourMinimized(state.tourMinimized);
    syncToursUI();
    requestRender(30);
  }

  function exitTour({ keepCamera = false } = {}) {
    state.activeTour = null;
    state.tourMinimized = false;
    tourBanner.hidden = true;
    tourBanner.classList.remove('is-minimized');
    mountEl.classList.remove('is-tour-active');
    if (camera.view) camera.clearViewOffset();
    resizeRenderer();
    if (plugin && typeof plugin.onTourExit === 'function') plugin.onTourExit();
    syncToursUI();
    if (!keepCamera) setPreset(defaultPresetKey);
    requestRender(6);
  }

  function buildGlossaryUI() {
    glossaryListEl.innerHTML = '';
    for (const entry of terminology) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'glossary-item';
      btn.innerHTML = `<span class="glossary-term">${entry.term}</span><span class="glossary-def">${entry.def}</span>`;
      btn.addEventListener('click', () => {
        switchTab('parts');
        selectPart(entry.partId, { focusCamera: true, collapseMobileSheet: true });
      });
      glossaryListEl.appendChild(btn);
    }
  }

  function switchTab(tabId) {
    state.activeTab = tabId;
    for (const btn of tabButtons) {
      const active = btn.dataset.tab === tabId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    }
    for (const id of ['parts', 'tours', 'glossary']) {
      const pane = q(`#pane-${id}`);
      if (pane) pane.hidden = id !== tabId;
    }
  }

  function setMobileSheetOpen(open, { reframeSelected = false } = {}) {
    const wasOpen = anatomyPanel.classList.contains('is-open');
    const nextOpen = Boolean(open);
    anatomyPanel.classList.toggle('is-open', nextOpen);
    mountEl.classList.toggle('is-mobile-sheet-open', nextOpen);
    sheetHandle.setAttribute('aria-expanded', String(nextOpen));
    syncSheetHandleText();
    resizeRenderer();
    if (reframeSelected && wasOpen && !nextOpen && state.selectedPartId && !state.activeTour) {
      focusCameraOnPart(state.selectedPartId, { instant: false });
    }
    requestRender(10);
  }

  // ── 3D Labels & Dimension Badges Projection ──────────────────────────
  const labelElements = new Map();
  const leaderHalos = new Map();
  const leaderLines = new Map();
  const anchorDots = new Map();
  const dimBadgeElements = new Map();

  function initLabelElements() {
    labelsLayer.innerHTML = '';
    leaderSvg.innerHTML = '';

    for (const part of parts) {
      const tag = document.createElement('button');
      tag.type = 'button';
      tag.className = 'label-tag';
      tag.dataset.partId = part.id;
      tag.textContent = part.shortLabel;
      tag.style.display = 'none';
      tag.addEventListener('click', (e) => {
        e.stopPropagation();
        switchTab('parts');
        selectPart(part.id, { openMobileSheet: true });
      });
      labelsLayer.appendChild(tag);
      labelElements.set(part.id, tag);

      const halo = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      halo.setAttribute('stroke', 'rgba(252, 249, 243, 0.88)');
      halo.setAttribute('stroke-width', '3.4');
      halo.setAttribute('stroke-linecap', 'round');
      halo.style.display = 'none';
      leaderSvg.appendChild(halo);
      leaderHalos.set(part.id, halo);

      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('stroke', '#8f3b16');
      line.setAttribute('stroke-width', '1.6');
      line.setAttribute('stroke-linecap', 'round');
      line.style.display = 'none';
      leaderSvg.appendChild(line);
      leaderLines.set(part.id, line);

      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('r', '3.6');
      dot.setAttribute('fill', '#c94a14');
      dot.setAttribute('stroke', '#fffaf4');
      dot.setAttribute('stroke-width', '1.6');
      dot.style.display = 'none';
      leaderSvg.appendChild(dot);
      anchorDots.set(part.id, dot);
    }

    for (const badge of dimensionsOverlay.badges) {
      const el = document.createElement('div');
      el.className = `dim-badge${badge.accent ? ' is-accent' : ''}`;
      el.textContent = `${badge.label}: ${badge.value}`;
      el.style.display = 'none';
      labelsLayer.appendChild(el);
      dimBadgeElements.set(badge.id, el);
    }
  }

  const tmpAnchor = new THREE.Vector3();
  const tmpSidePt = new THREE.Vector3();
  const tmpSideProj = new THREE.Vector3();
  const tmpNormal = new THREE.Vector3();
  const tmpToCam = new THREE.Vector3();
  const tmpProj = new THREE.Vector3();
  const labelUiState = new Map();
  let backViewActive = false;

  const SIDE_DEADBAND_PX = 34;
  const DOT_SHOW_THRESHOLD = -0.14;
  const DOT_HIDE_THRESHOLD = -0.24;

  function hidePartLabel(partId) {
    const tag = labelElements.get(partId);
    const halo = leaderHalos.get(partId);
    const line = leaderLines.get(partId);
    const dot = anchorDots.get(partId);
    if (tag) tag.style.display = 'none';
    if (halo) halo.style.display = 'none';
    if (line) line.style.display = 'none';
    if (dot) dot.style.display = 'none';
    const prev = labelUiState.get(partId);
    if (prev) prev.wasShown = false;
  }

  function updateLabels() {
    const width = stageEl.clientWidth;
    const height = stageEl.clientHeight;
    if (!model || width === 0 || height === 0) return;

    const showInternal = state.viewMode === 'xray' || state.currentExplode > 0.08;
    const occupiedBoxes = [];
    // Place selected part first, then parts with explicit fixed labelSide so their horizontal alignment is preserved
    const orderedParts = [...parts].sort((a, b) => {
      const pa = a.id === state.selectedPartId ? 0 : a.labelSide ? 1 : 2;
      const pb = b.id === state.selectedPartId ? 0 : b.labelSide ? 1 : 2;
      return pa - pb;
    });

    const isNarrow = width <= 520;
    // Hysteresis on back-view mirroring so orbiting near side view never flips fixed-side labels
    if (!backViewActive && camera.position.z < -12 && Math.abs(camera.position.z) > Math.abs(camera.position.x) * 0.6) {
      backViewActive = true;
    } else if (backViewActive && (camera.position.z > -4 || Math.abs(camera.position.z) < Math.abs(camera.position.x) * 0.4)) {
      backViewActive = false;
    }

    for (const part of orderedParts) {
      const tag = labelElements.get(part.id);
      const halo = leaderHalos.get(part.id);
      const line = leaderLines.get(part.id);
      const dotEl = anchorDots.get(part.id);
      const isSelected = part.id === state.selectedPartId;
      const isVisible = isSelected || (state.showAllLabels && (!part.isInternal || showInternal));

      if (!isVisible) {
        hidePartLabel(part.id);
        continue;
      }

      tmpAnchor.set(...part.anchor).add(model.getPartWorldOffset(part.id));
      tmpNormal.set(...part.normal).normalize();
      tmpToCam.subVectors(camera.position, tmpAnchor).normalize();
      const dot = tmpNormal.dot(tmpToCam);

      const prevState = labelUiState.get(part.id);
      const dotThreshold = prevState?.visibleByDot ? DOT_HIDE_THRESHOLD : DOT_SHOW_THRESHOLD;
      const passesDot = isSelected || showInternal || dot >= dotThreshold;
      if (prevState) prevState.visibleByDot = passesDot;

      if (!passesDot) {
        hidePartLabel(part.id);
        continue;
      }

      tmpProj.copy(tmpAnchor).project(camera);
      if (tmpProj.z > 1 || tmpProj.z < -1) {
        hidePartLabel(part.id);
        continue;
      }

      const bottomSafe =
        state.activeTour && getGuidedViewportMode() === 'portrait-sheet'
          ? state.tourMinimized
            ? guidedLayoutCfg.portraitMinimizedHeightPx + 18
            : Math.round(height * guidedLayoutCfg.portraitBottomSheetFraction) + 22
          : !state.activeTour && window.innerWidth <= 960
            ? anatomyPanel.classList.contains('is-open')
              ? Math.round(anatomyPanel.getBoundingClientRect().height || height * guidedLayoutCfg.mobilePartsSheetFraction) + 18
              : guidedLayoutCfg.mobileCollapsedBottomPx + 10
            : 76;

      const sx = (tmpProj.x * 0.5 + 0.5) * width;
      const sy = (-tmpProj.y * 0.5 + 0.5) * height;
      if (sx < 12 || sx > width - 12 || sy < 12 || sy > height - bottomSafe + 12) {
        hidePartLabel(part.id);
        continue;
      }

      let sideDir;
      let outsetPx;
      if (part.labelSide === 'left' || part.labelSide === 'right') {
        const instSign = part.labelSide === 'left' ? -1 : 1;
        const clearanceCm = part.labelClearanceCm ?? 9.0;
        tmpSidePt.copy(tmpAnchor);
        tmpSidePt.x += instSign * clearanceCm;
        tmpSideProj.copy(tmpSidePt).project(camera);
        const bx = (tmpSideProj.x * 0.5 + 0.5) * width;
        const projDx = bx - sx;

        // Pin strictly to fixed side in front/tilted/side views; mirror only in back view
        sideDir = backViewActive ? -instSign : instSign;
        const minOutset = isNarrow ? 58 : 88;
        const maxOutset = isNarrow ? Math.max(72, width * 0.34) : Math.max(118, width * 0.28);
        const desired = Math.abs(projDx) >= 24 ? Math.abs(projDx) : minOutset;
        outsetPx = Math.max(minOutset, Math.min(maxOutset, desired));
      } else {
        // Hysteresis / deadband around screen center so labels never oscillate during slight tilts or orbit damping
        const centerX = width * 0.5;
        if (prevState && prevState.sideDir) {
          if (prevState.sideDir === 1 && sx < centerX - SIDE_DEADBAND_PX) {
            sideDir = -1;
          } else if (prevState.sideDir === -1 && sx > centerX + SIDE_DEADBAND_PX) {
            sideDir = 1;
          } else {
            sideDir = prevState.sideDir;
          }
        } else if (Math.abs(part.anchor[0]) > 0.5) {
          sideDir = (part.anchor[0] < 0 ? -1 : 1) * (backViewActive ? -1 : 1);
        } else {
          sideDir = sx >= centerX ? 1 : -1;
        }
        outsetPx = isSelected ? 52 : 34;
      }

      const edgePad = isNarrow ? 46 : 58;
      let lx = Math.max(edgePad, Math.min(width - edgePad, sx + sideDir * outsetPx));
      let ly = Math.max(22, Math.min(height - bottomSafe, sy + (isSelected && !part.labelSide ? -24 : 0)));

      if (!isSelected) {
        const baseLy = ly;
        let overlaps = true;
        let attempts = 0;
        while (overlaps && attempts < 8) {
          overlaps = occupiedBoxes.some((b) => Math.abs(b.x - lx) < 84 && Math.abs(b.y - ly) < 25);
          if (overlaps) {
            const step = Math.floor(attempts / 2) + 1;
            ly = baseLy + (attempts % 2 === 0 ? 1 : -1) * step * 25;
            attempts++;
          }
        }
        if (overlaps || ly < 18 || ly > height - bottomSafe) {
          hidePartLabel(part.id);
          continue;
        }
      }

      // Suppress sub-pixel jitter on settled label pills while keeping anchor dot exact on 3D geometry
      if (prevState && prevState.wasShown && prevState.sideDir === sideDir && Math.hypot(lx - prevState.lx, ly - prevState.ly) < 1.25) {
        lx = prevState.lx;
        ly = prevState.ly;
      }

      labelUiState.set(part.id, { sideDir, visibleByDot: true, wasShown: true, lx, ly });
      occupiedBoxes.push({ x: lx, y: ly });
      const opacity = isSelected ? 1 : dot < 0.05 && !showInternal ? 0.45 : 0.98;

      tag.style.display = 'block';
      tag.style.left = `${lx}px`;
      tag.style.top = `${ly}px`;
      tag.style.opacity = String(opacity);
      tag.classList.toggle('is-selected', isSelected);

      halo.style.display = 'block';
      halo.setAttribute('x1', String(sx));
      halo.setAttribute('y1', String(sy));
      halo.setAttribute('x2', String(lx));
      halo.setAttribute('y2', String(ly));
      halo.setAttribute('stroke-opacity', String(isSelected ? 0.92 : opacity * 0.78));

      line.style.display = 'block';
      line.setAttribute('x1', String(sx));
      line.setAttribute('y1', String(sy));
      line.setAttribute('x2', String(lx));
      line.setAttribute('y2', String(ly));
      line.setAttribute('stroke', isSelected ? '#b84412' : '#7c3212');
      line.setAttribute('stroke-width', isSelected ? '2.1' : '1.55');
      line.setAttribute('stroke-opacity', String(isSelected ? 0.98 : opacity * 0.85));

      dotEl.style.display = 'block';
      dotEl.setAttribute('cx', String(sx));
      dotEl.setAttribute('cy', String(sy));
      dotEl.setAttribute('r', isSelected ? '4.8' : '3.6');
      dotEl.setAttribute('fill', isSelected ? '#e05315' : '#b84412');
      dotEl.setAttribute('opacity', String(opacity));
    }

    for (const badge of dimensionsOverlay.badges) {
      const el = dimBadgeElements.get(badge.id);
      if (!el) continue;
      if (!state.showDimensions) {
        el.style.display = 'none';
        continue;
      }
      tmpProj.copy(badge.position).project(camera);
      if (tmpProj.z > 1 || tmpProj.z < -1) {
        el.style.display = 'none';
        continue;
      }
      const bx = (tmpProj.x * 0.5 + 0.5) * width;
      const by = (-tmpProj.y * 0.5 + 0.5) * height;
      el.style.display = 'block';
      el.style.left = `${Math.max(66, Math.min(width - 66, bx))}px`;
      el.style.top = `${Math.max(18, Math.min(height - 76, by))}px`;
    }
  }

  // ── Raycasting & Interaction Listeners ───────────────────────────────
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownPos = null;

  canvas.addEventListener('pointerdown', (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
    cameraAnim = null;
    requestRender(8);
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!pointerDownPos || !model) return;
    const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    pointerDownPos = null;
    if (dist > 6) return;

    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    const hits = raycaster.intersectObjects(model.getRaycastTargets(), false);
    if (hits.length > 0) {
      const partId = model.resolveHitToPartId(hits[0], plugin);
      if (partId) {
        switchTab('parts');
        selectPart(partId, { openMobileSheet: false });
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (pointerDownPos || !model) return;
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(model.getRaycastTargets(), false);
    canvas.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  });

  for (const btn of presetButtons) {
    btn.addEventListener('click', () => setPreset(btn.dataset.preset));
  }

  for (const btn of modeButtons) {
    btn.addEventListener('click', () => {
      if (state.activeTour) exitTour({ keepCamera: true });
      const mode = btn.dataset.mode;
      if (state.viewMode === mode) {
        // Clicking the active display mode toggles it off and returns to complete instrument
        const cutawayId = manifest.insideMode?.cutawayToggleId;
        setViewMode('normal', {
          explodePercent: 0,
          toggleOverrides: cutawayId ? { [cutawayId]: false } : null,
        });
        return;
      }
      setViewMode(mode, { explodePercent: mode === 'explode' ? 100 : 0 });
      const explodeKey = manifest.explode?.presetKey || 'taken-apart';
      const insideKey = manifest.insideMode?.presetKey || 'inside';
      if (mode === 'explode' && presets[explodeKey]) {
        for (const pBtn of presetButtons) pBtn.classList.remove('is-active');
        animateCameraTo(presets[explodeKey].position, presets[explodeKey].target, 560);
      } else if (mode === 'xray' && presets[insideKey]) {
        for (const pBtn of presetButtons) pBtn.classList.remove('is-active');
        animateCameraTo(presets[insideKey].position, presets[insideKey].target, 560);
      }
    });
  }

  for (const btn of optToggleButtons) {
    btn.addEventListener('click', () => {
      if (!model) return;
      const tid = btn.dataset.optToggle;
      setOptionalToggle(tid, !model.getOptionalToggle(tid));
    });
  }

  explodeSlider.addEventListener('input', () => {
    const pct = Number(explodeSlider.value);
    explodeValue.textContent = `${pct}%`;
    state.targetExplode = pct / 100;
    state.currentExplode = state.targetExplode;
    if (model) model.setExplodeAmount(state.currentExplode);
    if (state.selectedPartId && model?.combinedRegionPartIds.has(state.selectedPartId)) {
      applyHighlights([...state.highlightedPartIds]);
    }
    requestRender(4);
  });

  btnLabels?.addEventListener('click', () => {
    state.showAllLabels = !state.showAllLabels;
    btnLabels.classList.toggle('is-active', state.showAllLabels);
    btnLabels.setAttribute('aria-pressed', String(state.showAllLabels));
    updateLabels();
    requestRender(4);
  });

  btnDimensions?.addEventListener('click', () => {
    state.showDimensions = !state.showDimensions;
    dimensionsOverlay.group.visible = state.showDimensions;
    btnDimensions.classList.toggle('is-active', state.showDimensions);
    btnDimensions.setAttribute('aria-pressed', String(state.showDimensions));
    updateLabels();
    requestRender(4);
  });

  btnAutoRotate?.addEventListener('click', () => {
    controls.autoRotate = !controls.autoRotate;
    btnAutoRotate.classList.toggle('is-active', controls.autoRotate);
    btnAutoRotate.setAttribute('aria-pressed', String(controls.autoRotate));
    requestRender(6);
  });

  btnReset?.addEventListener('click', () => {
    exitTour({ keepCamera: true });
    selectPart(null);
    state.showAllLabels = false;
    btnLabels?.classList.remove('is-active');
    btnLabels?.setAttribute('aria-pressed', 'false');
    state.showDimensions = false;
    dimensionsOverlay.group.visible = false;
    btnDimensions?.classList.remove('is-active');
    btnDimensions?.setAttribute('aria-pressed', 'false');
    for (const tog of optionalToggles) {
      if (model) model.setOptionalToggle(tog.id, Boolean(tog.defaultValue));
    }
    syncOptionalToggleButtons();
    controls.autoRotate = false;
    btnAutoRotate?.classList.remove('is-active');
    btnAutoRotate?.setAttribute('aria-pressed', 'false');
    setPreset(defaultPresetKey);
  });

  function setAboutOpen(open) {
    if (aboutModal) aboutModal.hidden = !open;
  }
  btnAbout?.addEventListener('click', () => setAboutOpen(true));
  aboutClose?.addEventListener('click', () => setAboutOpen(false));
  aboutModal?.addEventListener('click', (e) => {
    if (e.target === aboutModal) setAboutOpen(false);
  });

  function zoomByFactor(factor) {
    const offset = camera.position.clone().sub(controls.target);
    const newLen = Math.max(controls.minDistance, Math.min(controls.maxDistance, offset.length() * factor));
    offset.setLength(newLen);
    camera.position.copy(controls.target).add(offset);
    controls.update();
    requestRender(6);
  }
  btnZoomIn.addEventListener('click', () => zoomByFactor(0.84));
  btnZoomOut.addEventListener('click', () => zoomByFactor(1.18));

  for (const btn of tabButtons) {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  }
  sheetHandle.addEventListener('click', () => {
    setMobileSheetOpen(!anatomyPanel.classList.contains('is-open'), { reframeSelected: true });
  });
  sheetClearBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    selectPart(null);
  });

  function advanceTourNext() {
    if (!state.activeTour) return;
    const tour = tours.find((t) => t.id === state.activeTour.tourId);
    if (!tour) return;
    if (state.activeTour.stepIndex >= tour.steps.length - 1) exitTour({ keepCamera: false });
    else startTourStep(state.activeTour.tourId, state.activeTour.stepIndex + 1);
  }

  tourPrevBtn.addEventListener('click', () => {
    if (state.activeTour) startTourStep(state.activeTour.tourId, state.activeTour.stepIndex - 1);
  });
  tourNextBtn.addEventListener('click', advanceTourNext);
  tourMiniNextBtn.addEventListener('click', advanceTourNext);
  tourMinimizeBtn.addEventListener('click', () => setTourMinimized(!state.tourMinimized));
  tourCloseBtn.addEventListener('click', () => exitTour({ keepCamera: true }));

  // Drag handle: supports tap/keyboard toggle and vertical swipe to minimise/expand
  let handleDragStartY = null;
  let handleSwiped = false;
  tourDragHandle.addEventListener('pointerdown', (e) => {
    handleDragStartY = e.clientY;
    handleSwiped = false;
    try {
      tourDragHandle.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture unsupported
    }
  });
  tourDragHandle.addEventListener('pointermove', (e) => {
    if (handleDragStartY === null) return;
    const dy = e.clientY - handleDragStartY;
    if (Math.abs(dy) >= 24) {
      handleSwiped = true;
      handleDragStartY = null;
      setTourMinimized(dy > 0);
    }
  });
  tourDragHandle.addEventListener('pointerup', () => {
    handleDragStartY = null;
  });
  tourDragHandle.addEventListener('click', () => {
    if (handleSwiped) {
      handleSwiped = false;
      return;
    }
    setTourMinimized(!state.tourMinimized);
  });
  tourDragHandle.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setTourMinimized(!state.tourMinimized);
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'Escape') {
      if (aboutModal && !aboutModal.hidden) setAboutOpen(false);
      else if (state.activeTour) exitTour({ keepCamera: true });
      else selectPart(null);
      return;
    }
    if (e.key === 'r' || e.key === 'R') {
      btnReset?.click();
      return;
    }
    if (e.key === '+' || e.key === '=') {
      zoomByFactor(0.88);
      return;
    }
    if (e.key === '-' || e.key === '_') {
      zoomByFactor(1.14);
      return;
    }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      const offset = camera.position.clone().sub(controls.target);
      const sph = new THREE.Spherical().setFromVector3(offset);
      if (e.key === 'ArrowLeft') sph.theta -= 0.14;
      if (e.key === 'ArrowRight') sph.theta += 0.14;
      if (e.key === 'ArrowUp') sph.phi = Math.max(0.18, sph.phi - 0.12);
      if (e.key === 'ArrowDown') sph.phi = Math.min(Math.PI - 0.18, sph.phi + 0.12);
      offset.setFromSpherical(sph);
      camera.position.copy(controls.target).add(offset);
      controls.update();
      requestRender(6);
    }
  });

  // ── Resize & On-Demand Render Loop ───────────────────────────────────
  function resizeRenderer() {
    const w = Math.max(1, stageEl.clientWidth);
    const h = Math.max(1, stageEl.clientHeight);
    camera.aspect = w / h;
    applyGuidedCameraViewOffset();
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    requestRender(4);
  }
  const resizeObserver = new ResizeObserver(resizeRenderer);
  resizeObserver.observe(stageEl);
  resizeRenderer();

  function renderOneFrame(nowMs = performance.now()) {
    if (cameraAnim) {
      const t = Math.min(1, (nowMs - cameraAnim.startTime) / cameraAnim.duration);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      camera.position.lerpVectors(cameraAnim.startPos, cameraAnim.endPos, ease);
      controls.target.lerpVectors(cameraAnim.startTarget, cameraAnim.endTarget, ease);
      if (t >= 1) cameraAnim = null;
    }

    if (model && Math.abs(state.currentExplode - state.targetExplode) > 0.002) {
      state.currentExplode += (state.targetExplode - state.currentExplode) * 0.16;
      if (Math.abs(state.currentExplode - state.targetExplode) <= 0.003) {
        state.currentExplode = state.targetExplode;
      }
      model.setExplodeAmount(state.currentExplode);
      if (state.selectedPartId && model.combinedRegionPartIds.has(state.selectedPartId)) {
        const part = partsById.get(state.selectedPartId);
        if (part) {
          const pos = new THREE.Vector3(...part.anchor).add(model.getPartWorldOffset(state.selectedPartId));
          model.setFocusMarker(pos, new THREE.Vector3(...part.normal), true);
        }
      }
    }

    const timeSec = nowMs * 0.001;
    if (plugin && typeof plugin.onUpdate === 'function') plugin.onUpdate(timeSec, { model, scene });
    if (model) model.updateFocusMarker(timeSec);
    controls.update();
    renderer.render(scene, camera);
    updateLabels();
  }

  function animate(now) {
    requestAnimationFrame(animate);
    if (state.renderPaused) return;
    const continuousNeeded =
      Boolean(cameraAnim) ||
      controls.autoRotate ||
      Boolean(plugin && typeof plugin.isAnimating === 'function' && plugin.isAnimating()) ||
      Boolean(model && model.focusRingGroup.visible) ||
      Math.abs(state.currentExplode - state.targetExplode) > 0.002;
    if (continuousNeeded || needsRenderFrames > 0) {
      if (needsRenderFrames > 0) needsRenderFrames--;
      renderOneFrame(now);
    }
  }

  // Build static UI panels before awaiting GLB parse
  renderPartDetail(null);
  buildDirectoryUI();
  buildToursUI();
  buildGlossaryUI();
  initLabelElements();

  // Load GLB model
  try {
    model = await loadInstrumentModel(manifest, renderer, { isMobile: isPhone });
    scene.add(model.root);
    scene.add(model.focusRingGroup);
    syncOptionalToggleButtons();
    renderOneFrame();

    loadingVeil.classList.add('is-hidden');
    setTimeout(() => {
      loadingVeil.style.display = 'none';
    }, 280);

    const api = {
      setRenderPaused(paused) {
        state.renderPaused = Boolean(paused);
        if (!paused) requestRender(4);
      },
      renderNow: () => renderOneFrame(),
      setCameraPreset(key) {
        setPreset(key, { instant: true });
        renderOneFrame();
      },
      setCameraOrbit(pos, target) {
        animateCameraTo(pos, target, 0, true);
        renderOneFrame();
      },
      setViewMode(mode, explodePct = 100, toggleOverrides = null) {
        setViewMode(mode, { explodePercent: explodePct, toggleOverrides, animateExplode: false });
        renderOneFrame();
      },
      setOptionalToggle(id, val) {
        setOptionalToggle(id, val);
        renderOneFrame();
      },
      setLabels(enabled) {
        state.showAllLabels = Boolean(enabled);
        btnLabels?.classList.toggle('is-active', state.showAllLabels);
        btnLabels?.setAttribute('aria-pressed', String(state.showAllLabels));
        renderOneFrame();
      },
      setDimensions(enabled) {
        state.showDimensions = Boolean(enabled);
        dimensionsOverlay.group.visible = state.showDimensions;
        btnDimensions?.classList.toggle('is-active', state.showDimensions);
        btnDimensions?.setAttribute('aria-pressed', String(state.showDimensions));
        renderOneFrame();
      },
      selectPart(partId, opts = {}) {
        if (partId) switchTab('parts');
        selectPart(partId, {
          focusCamera: Boolean(opts.focusCamera),
          openMobileSheet: Boolean(opts.openMobileSheet),
          collapseMobileSheet: Boolean(opts.collapseMobileSheet),
          instant: opts.instant !== undefined ? Boolean(opts.instant) : true,
        });
        renderOneFrame();
      },
      focusPart(partId, instant = true) {
        focusCameraOnPart(partId, { instant });
        renderOneFrame();
      },
      startTourStep(tourId, stepIdx) {
        switchTab('tours');
        startTourStep(tourId, stepIdx, { instant: true });
        renderOneFrame();
      },
      exitTour() {
        exitTour({ keepCamera: true });
        renderOneFrame();
      },
      setTourMinimized(minimized) {
        setTourMinimized(Boolean(minimized));
        renderOneFrame();
      },
      setAboutOpen(open) {
        setAboutOpen(Boolean(open));
      },
      setCreditsOpen(open) {
        setAboutOpen(Boolean(open));
      },
      setMobileSheet(open, opts = {}) {
        setMobileSheetOpen(Boolean(open), { reframeSelected: Boolean(opts.reframeSelected) });
        renderOneFrame();
      },
      getMaterialTextures() {
        return model.getMaterialTextureSummary();
      },
      getMetrics() {
        const size = model.computeVisibleBounds();
        const toggleSnapshot = {};
        for (const t of optionalToggles) {
          toggleSnapshot[t.id] = model.getOptionalToggle(t.id);
        }
        return {
          instrumentId: manifest.id,
          glbNodes: model.nodesByName.size,
          anatomyParts: parts.length,
          selectedPartId: state.selectedPartId,
          viewMode: state.viewMode,
          explodeAmount: model.getExplodeAmount(),
          optionalToggles: toggleSnapshot,
          textures: model.textureDiagnostics,
          meshSplits: model.meshSplitDiagnostics,
          widthCm: Number(size.x.toFixed(2)),
          heightCm: Number(size.y.toFixed(2)),
          depthCm: Number(size.z.toFixed(2)),
          activeTour: state.activeTour,
        };
      },
    };

    window.__INSTRUMENT_VIEWER_READY__ = true;
    window.__INSTRUMENT_VIEWER_DEBUG__ = api;
    requestAnimationFrame(animate);
    return api;
  } catch (err) {
    console.error('Failed to load instrument model:', err);
    loadingVeil.innerHTML = `<div class="loading-card"><span>Failed to load 3D instrument model: ${err.message}</span></div>`;
    throw err;
  }
}
