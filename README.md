# Violin Anatomy Explorer

An interactive 3D Violin Anatomy Explorer built on a reusable, config-driven **Instrument Anatomy Viewer** architecture, featuring the complete textured 4/4 violin model **Violin & Bow: Full Size** by **Pardon_My_Manas** (CC BY 4.0, via BlendSwap).

- **Live GitHub Pages Demo:** `https://profjoleong.github.io/violin-anatomy-explorer/`

---

## 1. Key Features

- **Complete 4/4 Textured Violin Model:** Real wood grain (spruce top, flamed maple back/ribs/neck/scroll, ebony fingerboard/pegs/tailpiece/chinrest, maple bridge, silver fine tuner/clamp) loaded from embedded GLB textures using a zero-fetch, in-memory image decoder (`createImageBitmap` → `data:` URI fallback) that works reliably offline, on mobile browsers, and in sandboxed previews.
- **Taken Apart & See Inside Modes:** Smoothly separates the top plate, extracted **Bass Bar**, **Soundpost**, fingerboard, bridge, tailpiece, chinrest, tuning pegs, end button, and strings—or fades/hides the top plate to inspect internal blocks, linings, soundpost, and bass bar.
- **Geometry-Aware Part Selection & Focus:** Selecting any of the 27 anatomy parts from the 3D model, **Parts** directory, or **Terms** glossary smoothly frames that part’s actual 3D geometry in the unobstructed viewport safe area, automatically reveals internal structures when needed, highlights the part, and anchors its label.
- **Guided Educational Views:** Three step-by-step tours (*How Vibration Becomes Sound*, *What Holds the Corpus Together*, *Head, Neck & Setup Geometry*) with physically accurate bidirectional oscillation indicators (double-headed transverse string vibration in the bowing zone, curved rocking bridge arc + opposite-phase alternating bridge-foot arrows, in/out f-hole air pulsing, bidirectional soundpost coupling) and `prefers-reduced-motion` support.
- **Responsive Mobile & Desktop UX:** On mobile portrait, Guided Views use a frosted translucent (~90% opacity) bottom sheet (~35% height) with drag handle, internal scroll, and a compact minimise bar; the Parts/Guided Views/Terms drawer caps at ~43% height and auto-collapses when a part is selected. Landscape phones use a side panel; desktop uses a right-hand study sidebar and narrower left-anchored frosted guided card.
- **Student-Friendly Copy & About Modal:** All student-facing part cards, tours, and glossary entries use plain musical/anatomical language (developer node-mapping notes remain in the source manifest only). Purpose, how-to-use guidance, full model attribution, CC BY 4.0 licence link, and optimisation/change notes are accessible via the **About** button.

---

## 2. Folder Structure & Viewer/Config Boundary

```text
violin-anatomy-explorer/
├── .github/workflows/deploy-pages.yml            # GitHub Actions build & GitHub Pages deployment
├── index.html                                    # Generic mount shell (<div id="app">)
├── package.json                                  # Dependencies (three, vite, vite-plugin-singlefile)
├── package-lock.json                             # Locked dependency tree for reproducible CI builds
├── vite.config.js                                # Subpath-safe single-file static bundle config
├── server.js                                     # Optional local static preview server
├── README.md                                     # Architecture, manifest schema, attribution & build guide
└── src/
    ├── main.js                                   # Entry point: mounts createInstrumentViewer(app, violinManifest)
    ├── viewer/                                   # REUSABLE SHARED INSTRUMENT VIEWER (zero violin hard-coding)
    │   ├── createInstrumentViewer.js             # Shared UI shell, Three.js stage, orbit/zoom/reset, raycasting,
    │   │                                         #   geometry-aware part focus, safe-area framing, labels,
    │   │                                         #   guided tours, glossary, About/Credits modal & keyboard a11y
    │   ├── glbModelLoader.js                     # Generic GLB loader, zero-fetch embedded texture decoder,
    │   │                                         #   manifest-configured connected-component meshSplits,
    │   │                                         #   canonical node mapping, Taken Apart & Inside Body rules
    │   ├── dimensionsOverlay.js                  # Config-driven 3D dimension lines & badges
    │   └── styles.css                            # Responsive desktop, landscape side-panel & mobile bottom-sheet CSS
    └── instruments/
        └── violin/                               # ISOLATED VIOLIN CONFIG, ASSETS & OPTIONAL PLUGIN
            ├── assets/
            │   ├── free-violin-complete-optimized.glb
            │   └── README-complete-model.md
            ├── violinManifest.js                 # Complete declarative violin manifest (all violin data & config)
            └── violinInteractionPlugin.js        # Violin-only plugin: 6-stage bidirectional vibration overlay +
                                                  #   spatial sub-region picker for combined GLB meshes
```

### Shared Viewer vs. Instrument Config Boundary
- **`src/viewer/` (Reusable Shared Core)** contains **zero violin-specific logic**. It handles GLB loading, in-memory texture decoding, declarative connected-component mesh splitting (`model.meshSplits`), studio lighting, orbit/zoom/reset, geometry-aware part focusing, safe-area camera framing (`camera.setViewOffset`), raycasting, highlighting, labels, 3D dimensions, guided tours, glossary, responsive sheets, and the About/Credits modal.
- **`src/instruments/<instrument>/` (Instrument-Specific Package)** supplies the GLB asset, declarative `<instrument>Manifest.js`, and an optional `<instrument>InteractionPlugin.js` only when custom animations or combined-mesh spatial picking are needed.

---

## 3. Manifest Schema

An instrument manifest passed to `createInstrumentViewer(mountEl, manifest)` uses this top-level shape:

| Field | Required | Purpose |
|---|---|---|
| `id` | Yes | Unique instrument slug (e.g. `'violin-4-4-complete'`, `'bb-trumpet'`). |
| `meta` | Yes | UI titles, subtitles, `wholeLabel`, ARIA labels, loading text, empty-state copy, `quickActions[]`, `brandIconSvg`. |
| `about` | Recommended | `buttonLabel`, `modalTitle`, `introParagraphs[]`, `howToUse[]`, and `creditsHeading` rendered in the About modal. |
| `credits` | Recommended | `modalTitle`, structured `items[]` (`{ label, valueHtml }`), and `paragraphs[]` rendered at the bottom of the About modal. |
| `features` | Optional | Feature flags: `takeApart`, `seeInside`, `labels`, `dimensions`, `autoRotate`, `tours`, `glossary`. |
| `model` | Yes | `url`, `rootNodeName`, `clearRootTransform`, `scale`, `centerOffset`, `hiddenNodes[]`, `raycastExcludeNodes[]`, `varnishMaterialNames[]`, optional `meshSplits[]`. |
| `optionalToggles` | Optional | Declarative node visibility toggles (`{ id, label, location: 'header' \| 'dock' \| 'inside-dock', behavior: 'show-optional-node' \| 'hide-in-inside-mode', nodeNames[], defaultValue, hideWhenExploded? }`). |
| `explode` | Optional | `{ presetKey, offsets: { [glbNodeName]: [dx, dy, dz] } }` in root-node local units. |
| `insideMode` | Optional | `{ presetKey, cutawayToggleId, raycastPassThroughNodes[], transparentRules: [{ node, material?, opacity, skipWhenCutawayActive? }] }`. |
| `nodeMapping` | Yes | `{ partSources, hitByNodeName, hitByNodeAndMaterial, combinedRegionPartIds[], partToAnchorNode }`. |
| `categories` | Yes | Logical part groups (`{ id, label }[]`). |
| `parts` | Yes | Selectable anatomy entries (`id`, `name`, `shortLabel`, `category`, `material`, `functionText`, `dimensions`, developer-only `modellingNotes`, `anchor`, `normal`, `cameraPreset`, `isInternal`, `autoEnableCutaway?`). |
| `defaultPreset` & `cameraPresets` | Yes | Named camera views (`{ label, shortLabel, showInHeader?, position, target, mode?, explodePercent?, toggleOverrides? }`). |
| `guidedLayout` & `partFocus` | Optional | Safe-area bottom-sheet/side-panel fractions and geometry-aware part-focus padding/distance bounds. |
| `guidedTours` | Optional | Multi-step tours (`{ id, title, subtitle, steps: [{ title, partIds, primaryPartId, mode, explodePercent?, toggleOverrides?, pluginState?, safeArea?, cameraPos, cameraTarget, summary, keyPoint }] }`). |
| `terminology` | Optional | Clickable glossary (`{ term, def, partId }[]`). |
| `dimensions` | Optional | Config-driven 3D measurement lines (`{ id, label, value, start, end, tickDir, extStartA?, extStartB?, accent? }[]`). |
| `createPlugin` | Optional | Factory `({ scene, manifest }) => { resolveCombinedHit?, onTourStep?, onTourExit?, onUpdate?, isAnimating? }`. |

---

## 4. How to Add Another Instrument

1. Create `src/instruments/<name>/assets/<model>.glb` and `src/instruments/<name>/<name>Manifest.js`.
2. Map the GLB’s named nodes in `nodeMapping`, `explode.offsets`, `insideMode.transparentRules`, `cameraPresets`, `parts`, `guidedTours`, `terminology`, and `dimensions` (and use `model.meshSplits` if any merged sub-component needs load-time separation).
3. Mount it in `src/main.js` (or dynamically by route):
   ```js
   createInstrumentViewer(document.getElementById('app'), myInstrumentManifest);
   ```
4. Add an optional `<name>InteractionPlugin.js` only if the instrument needs custom mechanics (e.g., brass valves/slides, woodwind keywork/reed, harp pedals/discs, piano action, or percussion nodal vibration).

---

## 5. Build, Local Development & GitHub Pages Deployment

```bash
npm install
npm run dev       # Local Vite dev server
npm run build     # Generates self-contained dist/index.html
npm run preview   # Preview built dist/index.html locally
```

- **Standalone bundle policy:** `dist/index.html` is **generated** on build (`npm run build`) rather than committed to git, avoiding duplicate multi-megabyte build artifacts alongside the source GLB.
- **GitHub Pages:** `.github/workflows/deploy-pages.yml` builds `dist/index.html` automatically on every push to `main` and publishes `dist/` to GitHub Pages. Because `vite.config.js` uses `base: './'` and `vite-plugin-singlefile`, the published site loads cleanly under the `/violin-anatomy-explorer/` repository subpath with zero external asset requests.

---

## 6. Model Attribution, Licence & Changes

- **3D Model:** *Violin & Bow: Full Size*
- **Creator:** **Pardon_My_Manas** (BlendSwap)
- **Licence:** **Creative Commons Attribution 4.0 International (CC BY 4.0)** — https://creativecommons.org/licenses/by/4.0/
- **Optimisation & App Changes:**
  - The supplied GLB (`src/instruments/violin/assets/free-violin-complete-optimized.glb`, 4,539,884 bytes, SHA-256 `a27aa62ac7d49769a81912c79b42c7ca80e57a1f5012c9aa6217f49c4e536d96`) preserves all 22 named nodes, 22 meshes, 19 materials, and 21 textures. Every non-image buffer view is byte-identical to the original GLB and geometry was not altered; only texture images were recompressed as JPEG and the largest resized to a maximum dimension of 2048 px.
  - At load time inside the viewer, the −13° display-stand tilt is cleared so the violin stands upright (`1 unit = 1 cm`), the `Stand` is hidden, the `Bow` is hidden by default (toggleable in the bottom dock), and the merged 176-triangle bass-bar connected component in the `Belly` mesh’s `Bare Wood` primitive is split into a dedicated selectable `Bass Bar` node with zero vertex/UV/texture alteration or duplication.
  - Interactive Taken Apart, Inside Body, selection/highlighting, labels, 3D dimensions, guided tours, and the **About** modal (including full model credits) are layered on top.

---

## 7. Known Limitations

- **Combined GLB meshes:** In the source GLB, `Violin` combines the back plate, ribs, neck, pegbox, scroll, and bare-wood interior blocks/linings into one mesh; `Fingerboard` includes the upper nut. Those sub-regions are selected via spatial coordinate picking and a 3D focus ring rather than separating independently in Taken Apart mode.
- **Factor-only materials:** Strings, chinrest metal clamp, tailgut, fine tuner, and bone parts use flat PBR base-colour factors (no image textures) by design of the source GLB.
- **Shared viewer defaults:** The studio lighting rig and warm Cremona palette in `src/viewer/styles.css` are shared defaults that can be overridden per instrument as additional instruments are added.
