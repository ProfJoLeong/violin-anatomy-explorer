import violinGlbUrl from './assets/free-violin-complete-optimized.glb?url';
import { createViolinInteractionPlugin } from './violinInteractionPlugin.js';

const CY = -29.7; // Centers local y=0..59.4 cm around world Y=0

/**
 * Complete violin instrument manifest for the reusable Instrument Anatomy Viewer.
 * Encapsulates ALL violin-specific model paths, node mappings, part descriptions,
 * camera presets, exploded offsets, See-Inside rules, guided tours, glossary, dimensions,
 * optional controls, attribution, and custom acoustic/spatial plugin factory.
 */
export const violinManifest = {
  id: 'violin-4-4-complete',

  meta: {
    pageTitle: 'Violin Anatomy Explorer',
    title: 'Violin Anatomy Explorer',
    subtitle: 'Full-size 4/4 violin · 59.4 cm scale',
    wholeLabel: 'Whole Violin',
    stageAriaLabel: 'Interactive 3D violin viewer',
    canvasAriaLabel:
      'Interactive 3D Violin. Drag to rotate, scroll to zoom, use arrow keys to orbit, or click any part to inspect.',
    loadingText: 'Loading 3D violin…',
    emptyEyebrow: 'Full-Size 4/4 Violin',
    emptyHeading: 'Select any part of the violin',
    emptyBody:
      'Click or tap directly on the 3D instrument—including while <strong>Taken Apart</strong> or in <strong>Inside Body</strong> view—or choose any part from the directory below.',
    quickActions: [
      { label: 'Start Vibration Tour', tourId: 'vibration', stepIndex: 0 },
      { label: 'Take Body Apart', preset: 'taken-apart' },
    ],
    toursHeading: 'Step-by-step acoustic & structural tours',
    toursIntro:
      'Each tour frames the violin automatically, lifts or fades the Belly when needed, and highlights the active structures.',
    glossaryEyebrow: 'Luthier & Acoustic Vocabulary',
    glossaryHeading: 'Body & setup terminology',
    glossaryIntro: 'Tap any term to frame and inspect that structure on the 3D violin.',
    brandIconSvg:
      '<svg viewBox="0 0 28 28" width="22" height="22" fill="none"><path d="M14 3.5c-2 0-3 2-3 4.3 0 1.4.9 2.3.9 3.6 0 1.4-4.2 2.2-4.2 6.2 0 4 3 6.9 6.3 6.9s6.3-2.9 6.3-6.9c0-4-4.2-4.8-4.2-6.2 0-1.3.9-2.2.9-3.6 0-2.3-1-4.3-3-4.3Z" stroke="currentColor" stroke-width="1.7"/><line x1="14" y1="2.5" x2="14" y2="23.5" stroke="currentColor" stroke-width="1.2" opacity="0.65"/></svg>',
  },

  about: {
    buttonLabel: 'About',
    buttonTitle: 'About Violin Anatomy Explorer and model credits',
    modalTitle: 'About Violin Anatomy Explorer',
    introParagraphs: [
      '<strong>Violin Anatomy Explorer</strong> is an interactive 3D learning guide that shows how a violin is built and how its external and internal structures work together to turn string vibration into sound.',
      'Modelled at <strong>full-size 4/4 scale</strong> (59.4 cm overall length, 35.6 cm body length, and 32.8 cm vibrating string length), this explorer is designed to <strong>complement hands-on instrument zoos</strong> and music classrooms—letting students safely examine delicate internal parts like the bass bar, soundpost, and corner blocks that cannot be opened up on a real violin.',
    ],
    howToUseHeading: 'How to Use This Explorer',
    howToUse: [
      {
        label: 'Parts',
        text: 'Click or tap any part on the 3D violin—or choose it from the Parts list—to highlight and focus on it and read what it does, its material, and its dimensions.',
      },
      {
        label: 'Guided Views',
        text: 'Follow step-by-step acoustic and structural tours that frame each region automatically and illustrate how vibration travels from the bowed strings through the corpus.',
      },
      {
        label: 'Taken Apart',
        text: 'Separates the top plate, bass bar, soundpost, fittings, and strings so you can inspect every layer while keeping each part selectable.',
      },
      {
        label: 'Inside Body',
        text: 'Makes the top plate translucent (or hides it with Hide Belly) to reveal the bass bar, soundpost, internal blocks, and linings.',
      },
    ],
    creditsHeading: 'Model Credits & Licence',
  },

  credits: {
    modalTitle: 'Model Attribution, Licence & Notes',
    items: [
      { label: '3D model', valueHtml: '<strong>Violin &amp; Bow: Full Size</strong>' },
      { label: 'Creator', valueHtml: '<strong>Pardon_My_Manas</strong> (BlendSwap)' },
      {
        label: 'Licence',
        valueHtml:
          '<strong>CC BY 4.0</strong> &mdash; <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">Creative Commons Attribution 4.0 International</a>',
      },
    ],
    paragraphs: [
      '<strong>Licence &amp; attribution note:</strong> This interactive explorer incorporates <em>Violin &amp; Bow: Full Size</em> by Pardon_My_Manas (BlendSwap) under the CC BY 4.0 licence. Redistribution or adaptation must retain attribution, a link to the licence, and an indication of changes made.',
      '<strong>Changes &amp; optimisation notes:</strong> The supplied GLB (<code>free-violin-complete-optimized.glb</code>, 22 named nodes, 22 meshes, 19 materials, 21 textures) is integrated unaltered in geometry and proportions. Texture images were pre-optimised as JPEG (max 2048 px) with non-image buffer views byte-identical to the original GLB. Within the viewer, the &minus;13&deg; stand-leaning tilt is cleared so the violin stands upright at 1 unit = 1 cm, the display stand is hidden, the bow is hidden by default (toggleable via Bow), the merged 176-triangle bass-bar component in the Belly&rsquo;s Bare Wood primitive is split at load time into a separate selectable <code>Bass Bar</code> node without altering vertex coordinates, UVs, or textures, and interactive Taken Apart, Inside Body, selection, labels, dimensions, and guided views are layered on top.',
    ],
  },

  features: {
    takeApart: true,
    seeInside: true,
    labels: true,
    dimensions: true,
    autoRotate: true,
    tours: true,
    glossary: true,
  },

  model: {
    url: violinGlbUrl,
    rootNodeName: 'Violin',
    clearRootTransform: true, // Clears the -13 deg display-stand tilt without altering geometry or proportions
    scale: 100, // 1 meter -> 100 cm
    centerOffset: [0, CY, 1.5], // Centers y=0..59.4 around Y=0 and rib midplane (z=-1.5 cm) at Z=0
    hiddenNodes: ['Stand'],
    raycastExcludeNodes: ['Bow', 'Bow Hair', 'Frog', 'Bow Screw'],
    varnishMaterialNames: ['Varnished Maple', 'Varnished Spruce'],
    nodeTransforms: {
      // Position the exact midpoint of the bow hair (Bow-local x = -0.3255 m, y = 0, z = 0)
      // level across the D and A strings at the bowing-zone sounding point (y = 0.188 m,
      // midpoint x = 0, z = 0.04454 m), with the hair ribbon tangent to the D/A string arch
      // (+5.19 deg around Y) and flush with the string slope (-7.65 deg around X), rotZ = 0.
      Bow: {
        position: [0.32417, 0.188, 0.01512],
        rotation: [-0.1335, 0.0905, 0],
        rotationOrder: 'XYZ',
      },
    },
    meshSplits: [
      {
        sourceNode: 'Belly',
        sourceMaterial: 'Bare Wood',
        targetNodeName: 'Bass Bar',
        match: {
          maxTriangles: 500,
          boundsMin: [-0.03, 0.03, -0.01],
          boundsMax: [0.0, 0.33, 0.02],
        },
      },
    ],
  },

  optionalToggles: [
    {
      id: 'bow',
      label: 'Bow',
      title: 'Show or hide the bow',
      location: 'dock',
      behavior: 'show-optional-node',
      nodeNames: ['Bow'],
      defaultValue: false,
      hideWhenExploded: false,
    },
    {
      id: 'hide-belly',
      label: 'Hide Belly',
      title: 'Toggle between translucent Belly and completely hidden Belly',
      location: 'inside-dock',
      behavior: 'hide-in-inside-mode',
      nodeNames: ['Belly'],
      defaultValue: false,
    },
  ],

  explode: {
    presetKey: 'taken-apart',
    // Offsets in Violin-local meters applied directly to the real GLB child nodes
    offsets: {
      'End Button': [0, -0.04, 0],
      'Sound Post': [0, 0, 0.055],
      'Bass Bar': [0, 0, 0.095],
      Belly: [0, 0, 0.225],
      'Peg G': [-0.026, 0, 0],
      'Peg D': [-0.026, 0, 0],
      'Peg E': [0.026, 0, 0],
      'Peg A': [0.026, 0, 0],
      Fingerboard: [0, 0.014, 0.27],
      Bridge: [0, 0, 0.29],
      Tailpiece: [0, -0.012, 0.285],
      'Chin Rest': [-0.056, -0.008, 0.29],
      'String G': [0, 0, 0.33],
      'String D': [0, 0, 0.33],
      'String A': [0, 0, 0.33],
      'String E': [0, 0, 0.33],
    },
  },

  insideMode: {
    presetKey: 'inside',
    cutawayToggleId: 'hide-belly',
    raycastPassThroughNodes: ['Belly'],
    transparentRules: [
      { node: 'Belly', material: 'Varnished Spruce', opacity: 0.14, skipWhenCutawayActive: true },
      { node: 'Belly', material: 'Bare Wood', opacity: 0.28, skipWhenCutawayActive: true },
      { node: 'Belly', material: 'Ebony', opacity: 0.32, skipWhenCutawayActive: true },
      { node: 'Fingerboard', opacity: 0.34 },
      { node: 'Tailpiece', opacity: 0.34 },
      { node: 'Fine Tuner', opacity: 0.34 },
      { node: 'Chin Rest', opacity: 0.34 },
    ],
  },

  nodeMapping: {
    // Declarative partId -> GLB mesh sources for highlighting
    partSources: {
      'top-plate': [{ node: 'Belly', material: 'Varnished Spruce' }],
      saddle: [{ node: 'Belly', material: 'Ebony' }],
      'bass-bar': ['Bass Bar'],
      soundpost: ['Sound Post'],
      fingerboard: ['Fingerboard'],
      bridge: ['Bridge'],
      tailpiece: [{ node: 'Tailpiece', material: 'Ebony' }],
      tailgut: [{ node: 'Tailpiece', material: 'Tail Cord' }],
      'fine-tuners': ['Fine Tuner'],
      'end-button': ['End Button'],
      chinrest: ['Chin Rest'],
      pegs: ['Peg G', 'Peg D', 'Peg A', 'Peg E'],
      'string-g': ['String G'],
      'string-d': ['String D'],
      'string-a': ['String A'],
      'string-e': ['String E'],
      // Sub-regions residing on combined GLB meshes
      scroll: [{ node: 'Violin', material: 'Varnished Maple' }],
      pegbox: [{ node: 'Violin', material: 'Varnished Maple' }],
      neck: [{ node: 'Violin', material: 'Varnished Maple' }],
      ribs: [{ node: 'Violin', material: 'Varnished Maple' }],
      'back-plate': [{ node: 'Violin', material: 'Varnished Maple' }],
      'corner-blocks': [{ node: 'Violin', material: 'Bare Wood' }],
      'end-blocks': [{ node: 'Violin', material: 'Bare Wood' }],
      linings: [{ node: 'Violin', material: 'Bare Wood' }],
      'f-holes': [{ node: 'Belly', material: 'Varnished Spruce' }],
      purfling: [{ node: 'Belly', material: 'Varnished Spruce' }],
      nut: ['Fingerboard'],
    },
    // Direct raycast hits (combined meshes are handled first by violinInteractionPlugin.resolveCombinedHit)
    hitByNodeAndMaterial: {
      'Tailpiece::Tail Cord': 'tailgut',
      'Tailpiece::Ebony': 'tailpiece',
      'Belly::Ebony': 'saddle',
      'Belly::Bare Wood': 'top-plate',
    },
    hitByNodeName: {
      Bridge: 'bridge',
      'Sound Post': 'soundpost',
      'Bass Bar': 'bass-bar',
      'Chin Rest': 'chinrest',
      'End Button': 'end-button',
      'Fine Tuner': 'fine-tuners',
      'Peg G': 'pegs',
      'Peg D': 'pegs',
      'Peg A': 'pegs',
      'Peg E': 'pegs',
      'String G': 'string-g',
      'String D': 'string-d',
      'String A': 'string-a',
      'String E': 'string-e',
    },
    combinedRegionPartIds: [
      'scroll',
      'pegbox',
      'neck',
      'ribs',
      'back-plate',
      'corner-blocks',
      'end-blocks',
      'linings',
      'f-holes',
      'purfling',
      'nut',
    ],
    partToAnchorNode: {
      scroll: 'Violin',
      pegbox: 'Violin',
      neck: 'Violin',
      ribs: 'Violin',
      'back-plate': 'Violin',
      'corner-blocks': 'Violin',
      'end-blocks': 'Violin',
      linings: 'Violin',
      'top-plate': 'Belly',
      'f-holes': 'Belly',
      purfling: 'Belly',
      saddle: 'Belly',
      'bass-bar': 'Bass Bar',
      soundpost: 'Sound Post',
      fingerboard: 'Fingerboard',
      nut: 'Fingerboard',
      bridge: 'Bridge',
      tailpiece: 'Tailpiece',
      tailgut: 'Tailpiece',
      'fine-tuners': 'Tailpiece',
      'end-button': 'End Button',
      chinrest: 'Chin Rest',
      pegs: 'Peg G',
      'string-g': 'String G',
      'string-d': 'String D',
      'string-a': 'String A',
      'string-e': 'String E',
    },
  },

  categories: [
    { id: 'head-neck', label: 'Head & Neck' },
    { id: 'corpus', label: 'Corpus (Body)' },
    { id: 'strings-fittings', label: 'Strings & Fittings' },
    { id: 'inside', label: 'Inside the Corpus' },
  ],

  parts: [
    {
      id: 'scroll',
      name: 'Scroll',
      shortLabel: 'Scroll',
      category: 'head-neck',
      material: 'Quarter-sawn flamed maple (carved from the same block as the neck and pegbox)',
      functionText:
        'Caps the top of the pegbox with a sculptural carved spiral (volute). Beyond its classic visual signature, the scroll adds balanced counterweight at the far end of the neck and showcases traditional luthier carving.',
      dimensions: 'Height ≈ 4.8 cm above the pegbox throat; width ≈ 4.2 cm across the eyes; overall violin length 59.4 cm (60.6 cm with end button).',
      modellingNotes:
        'GLB node: Violin (combined Varnished Maple mesh with back, ribs, neck, and pegbox). Mapped via spatial 3D region picking (y ≥ 54.6 cm) with a focus indicator.',
      anchor: [0, 57.3 + CY, 0.2],
      normal: [0, 0.3, 0.95],
      cameraPreset: 'scroll',
      isInternal: false,
    },
    {
      id: 'pegbox',
      name: 'Pegbox',
      shortLabel: 'Pegbox',
      category: 'head-neck',
      material: 'Flamed maple hollowed between two curved side cheeks',
      functionText:
        'Forms a hollow, open-fronted chamber between the nut and the scroll that houses the tapered shafts of the four tuning pegs and the silk-wound ends of the strings.',
      dimensions: 'Length ≈ 6.6 cm; outer width tapers from ≈ 2.46 cm near the nut to ≈ 1.93 cm at the scroll throat; depth ≈ 1.8–2.1 cm.',
      modellingNotes:
        'GLB node: Violin (combined Varnished Maple mesh). Mapped via spatial region picking (48.6–54.6 cm); the four tuning pegs pass through both cheeks as separate selectable nodes.',
      anchor: [0, 52.3 + CY, 0.6],
      normal: [0, 0, 1],
      cameraPreset: 'scroll',
      isInternal: false,
    },
    {
      id: 'pegs',
      name: 'Tuning Pegs (4)',
      shortLabel: 'Tuning Pegs',
      category: 'head-neck',
      material: 'Turned dense ebony (with silk string windings inside the pegbox)',
      functionText:
        'Turning each peg winds or unwinds its string around the tapered shaft, raising or lowering string tension to set the main pitch of G, D, A, or E. Friction between the tapered wood shaft and the pegbox holes holds the tuning steady.',
      dimensions: 'Four staggered pegs: G (left), E (right), D (left), A (right); length ≈ 5.4–5.8 cm with flattened oval/teardrop paddles ≈ 2.2 cm tall.',
      modellingNotes:
        'GLB nodes: Peg G, Peg E, Peg D, Peg A (four separate named meshes with Ebony and String Silk primitives). Slide outward cleanly in Taken Apart mode.',
      anchor: [-3.2, 52.9 + CY, -0.3],
      normal: [-0.85, 0, 0.5],
      cameraPreset: 'scroll',
      isInternal: false,
    },
    {
      id: 'nut',
      name: 'Nut (Upper Nut)',
      shortLabel: 'Nut',
      category: 'head-neck',
      material: 'Hard ebony',
      functionText:
        'A small grooved ridge at the top of the fingerboard that spaces the four strings evenly and sets their height over the fingerboard. It forms the upper boundary of the 32.8 cm vibrating string length.',
      dimensions: 'Width ≈ 2.45 cm at the top end of the fingerboard, 32.8 cm from the bridge.',
      modellingNotes:
        'GLB node: Fingerboard (modeled continuously at the upper end of the Ebony Fingerboard mesh). Mapped via spatial region picking (y ≥ 48.55 cm).',
      anchor: [0, 48.8 + CY, 1.9],
      normal: [0, 0.2, 0.98],
      cameraPreset: 'scroll',
      isInternal: false,
    },
    {
      id: 'neck',
      name: 'Neck & Heel',
      shortLabel: 'Neck',
      category: 'head-neck',
      material: 'Flamed maple (oiled bare wood along the playing surface so the left hand glides smoothly)',
      functionText:
        'Supports the fingerboard and the player’s left hand while resisting the continuous pull of the four tensioned strings. Its angled mortise into the upper block establishes the 26.8 mm fingerboard projection toward the bridge.',
      dimensions: 'Neck stop ≈ 13.0 cm; total neck + fingerboard depth ≈ 1.94 cm near the nut, thickening into a ≈ 5.3 cm deep sculpted heel meeting the back button.',
      modellingNotes:
        'GLB node: Violin (combined Varnished Maple mesh with back, ribs, pegbox, and scroll; oiled grip wear is baked into the maple texture). Mapped via spatial picking (35.6–48.6 cm).',
      anchor: [-1.1, 42.0 + CY, 0.8],
      normal: [-0.7, 0, 0.7],
      cameraPreset: 'side',
      isInternal: false,
    },
    {
      id: 'fingerboard',
      name: 'Fingerboard',
      shortLabel: 'Fingerboard',
      category: 'head-neck',
      material: 'Close-grained black ebony',
      functionText:
        'Provides a smooth, wear-resistant curved surface against which the player presses the strings to shorten their vibrating length and change pitch. Its arched profile matches the bridge curve so the bow can play one string cleanly.',
      dimensions: 'Length ≈ 27.5 cm (including upper nut); width flares from 2.45 cm at the nut to 4.24 cm at the wide end cantilevered over the top plate.',
      modellingNotes:
        'GLB node: Fingerboard (separate named Ebony mesh). Lifts forward cleanly in Taken Apart mode and turns translucent in See Inside mode.',
      anchor: [0, 34.5 + CY, 3.6],
      normal: [0, 0, 1],
      cameraPreset: 'front',
      isInternal: false,
    },
    {
      id: 'top-plate',
      name: 'Top Plate (Belly / Soundboard)',
      shortLabel: 'Top Plate',
      category: 'corpus',
      material: 'Bookmatched, straight-grained Alpine spruce (lightweight and stiff along the grain)',
      functionText:
        'Acts as the primary acoustic radiator of the corpus. Energy rocking through the bridge feet flexes this arched spruce dome, moving surrounding air and driving the internal cavity to produce the violin’s voice.',
      dimensions: 'Body length = 35.6 cm; upper bout 16.8 cm, C-bout 11.2 cm, lower bout 20.6 cm; gently arched spruce soundboard.',
      modellingNotes:
        'GLB node: Belly (separate named mesh; Varnished Spruce primitive). Lifts cleanly forward in Taken Apart mode and becomes translucent or hidden in See Inside mode.',
      anchor: [4.2, 26.8 + CY, 2.75],
      normal: [0.2, 0, 0.98],
      cameraPreset: 'front',
      isInternal: false,
    },
    {
      id: 'f-holes',
      name: 'F-Holes (Sound Holes)',
      shortLabel: 'F-Holes',
      category: 'corpus',
      material: 'Carved openings cut completely through the spruce top plate',
      functionText:
        'Serve two vital acoustic roles: they let the air inside the corpus resonate (producing the violin’s main Helmholtz air pitch near C♯4/D4), and they free the central spruce island between them so the bridge can rock more easily.',
      dimensions: 'Carved symmetrically through the top plate flanking the bridge; through the treble f-hole you can glimpse the internal soundpost.',
      modellingNotes:
        'GLB node: Belly (cutouts in the Varnished Spruce mesh). Mapped via spatial region picking around the f-hole openings on the top plate.',
      anchor: [4.1, 16.1 + CY, 3.0],
      normal: [0.35, 0, 0.94],
      cameraPreset: 'bridge',
      isInternal: false,
    },
    {
      id: 'purfling',
      name: 'Purfling & Overhanging Edges',
      shortLabel: 'Purfling',
      category: 'corpus',
      material: 'Three-ply wood inlay (two thin dark stained strips sandwiching a pale maple core)',
      functionText:
        'Inlaid around the perimeter of both the top and back plates just inside the overhanging edges. It acts as a structural crack-stopper that prevents edge knocks from splitting inward along the grain while framing the violin’s outline.',
      dimensions: 'Follows the entire 35.6 cm corpus outline inset inside the rounded plate overhang.',
      modellingNotes:
        'GLB nodes: Belly & Violin (purfling is rendered in the high-resolution spruce and maple texture maps rather than as a separate 3D mesh).',
      anchor: [-8.2, 8.6 + CY, 1.9],
      normal: [-0.45, -0.25, 0.85],
      cameraPreset: 'front',
      isInternal: false,
    },
    {
      id: 'ribs',
      name: 'Ribs (Sides / Garland)',
      shortLabel: 'Ribs',
      category: 'corpus',
      material: 'Thin heat-bent flamed maple strips',
      functionText:
        'Form the continuous side wall (rib garland) that joins the top and back plates, defining the enclosed air volume of the corpus and shaping the upper bouts, inward C-bouts (for bow clearance), and lower bouts.',
      dimensions: 'Rib height ≈ 3.0–3.2 cm recessed inside the overhanging top and back plate edges.',
      modellingNotes:
        'GLB node: Violin (combined Varnished Maple mesh with back plate, neck, pegbox, and scroll). Mapped via spatial side-normal picking along the body perimeter.',
      anchor: [6.0, 18.2 + CY, 0.0],
      normal: [1, 0, 0],
      cameraPreset: 'side',
      isInternal: false,
    },
    {
      id: 'back-plate',
      name: 'Back Plate',
      shortLabel: 'Back Plate',
      category: 'corpus',
      material: 'Bookmatched flamed maple (denser and more reflective acoustically than spruce)',
      functionText:
        'Completes the resonant corpus and reflects sound waves inside the box. Coupled to the top plate by the soundpost, the arched maple back vibrates in complementary patterns that add warmth, focus, and projection.',
      dimensions: 'Matches the 35.6 cm × 20.6 cm corpus outline with chevron bookmatched flame running outward from the center seam.',
      modellingNotes:
        'GLB node: Violin (combined Varnished Maple mesh). Mapped via spatial rear-face picking (y < 35.6 cm) and remains the structural anchor in Taken Apart view.',
      anchor: [0, 18.0 + CY, -3.05],
      normal: [0, 0, -1],
      cameraPreset: 'back',
      isInternal: false,
    },
    {
      id: 'string-g',
      name: 'G String (Lowest)',
      shortLabel: 'G String',
      category: 'strings-fittings',
      material: 'Core wound with silver wire (with silk winding at both ends)',
      functionText:
        'The thickest, heaviest, and lowest-pitched string (G3, 196 Hz). Positioned on the bass side directly above the bass bar, its broad vibrations drive the violin’s warm lower register.',
      dimensions: 'Vibrating length (nut to bridge) = 32.8 cm.',
      modellingNotes:
        'GLB node: String G (separate named mesh with Silver, String Silk, and Wound String materials). Lifts cleanly forward in Taken Apart mode.',
      anchor: [-1.18, 25.0 + CY, 4.9],
      normal: [-0.3, 0, 0.95],
      cameraPreset: 'bridge',
      isInternal: false,
    },
    {
      id: 'string-d',
      name: 'D String',
      shortLabel: 'D String',
      category: 'strings-fittings',
      material: 'Wound core with metallic wrapping and silk ends',
      functionText:
        'The second-lowest string (D4, 293.7 Hz), tuned a perfect fifth above G. It bridges the rich bass register and the singing middle voice of the instrument.',
      dimensions: 'Vibrating length = 32.8 cm.',
      modellingNotes: 'GLB node: String D (separate named mesh). Lifts cleanly forward in Taken Apart mode.',
      anchor: [-0.42, 27.5 + CY, 4.8],
      normal: [-0.1, 0, 0.99],
      cameraPreset: 'bridge',
      isInternal: false,
    },
    {
      id: 'string-a',
      name: 'A String',
      shortLabel: 'A String',
      category: 'strings-fittings',
      material: 'Wound metallic string (orchestra tuning reference)',
      functionText:
        'The orchestra tuning reference string (A4, 440 Hz), tuned a fifth above D. Violinists tune A first and then tune the other three strings in pure fifths from it.',
      dimensions: 'Vibrating length = 32.8 cm.',
      modellingNotes: 'GLB node: String A (separate named mesh). Lifts cleanly forward in Taken Apart mode.',
      anchor: [0.42, 27.5 + CY, 4.8],
      normal: [0.1, 0, 0.99],
      cameraPreset: 'bridge',
      isInternal: false,
    },
    {
      id: 'string-e',
      name: 'E String (Highest)',
      shortLabel: 'E String',
      category: 'strings-fittings',
      material: 'Unwound polished high-tensile steel',
      functionText:
        'The thinnest, tightest, and brightest string (E5, 659.3 Hz). Because solid steel responds sharply to tiny peg turns, concert violins like this model fit a dedicated fine tuner on the E string.',
      dimensions: 'Vibrating length = 32.8 cm.',
      modellingNotes:
        'GLB node: String E (separate named mesh with Polished Steel and String Silk materials), anchored to the E-string Fine Tuner.',
      anchor: [1.18, 25.0 + CY, 4.9],
      normal: [0.3, 0, 0.95],
      cameraPreset: 'bridge',
      isInternal: false,
    },
    {
      id: 'bridge',
      name: 'Bridge',
      shortLabel: 'Bridge',
      category: 'strings-fittings',
      material: 'Unvarnished quarter-sawn maple with visible ray fleck',
      functionText:
        'Holds the four strings at playing height and acts as a mechanical filter and lever. Sideways string motion rocks the bridge feet against the top plate, transferring energy into the bass bar and soundpost. Held purely by downward string pressure—never glued.',
      dimensions: 'Height = 3.5 cm (standing between the f-hole inner notches); foot span = 4.12 cm.',
      modellingNotes: 'GLB node: Bridge (separate named Bridge Maple mesh). Lifts forward cleanly in Taken Apart mode.',
      anchor: [0, 16.1 + CY, 6.35],
      normal: [0, 0.25, 0.97],
      cameraPreset: 'bridge',
      isInternal: false,
    },
    {
      id: 'tailpiece',
      name: 'Tailpiece',
      shortLabel: 'Tailpiece',
      category: 'strings-fittings',
      material: 'Carved black ebony',
      functionText:
        'Anchors the lower ends of all four strings and suspends them above the top plate. Its distance from the bridge sets the string afterlength, influencing resonance and bow response.',
      dimensions: 'Length ≈ 11.8 cm; width ≈ 4.39 cm at the string fret.',
      modellingNotes:
        'GLB node: Tailpiece (separate named mesh; Ebony primitive). Moves cleanly with its child Fine Tuner and Tail Cord in Taken Apart mode.',
      anchor: [0, 6.2 + CY, 3.8],
      normal: [0, 0, 1],
      cameraPreset: 'front',
      isInternal: false,
    },
    {
      id: 'tailgut',
      name: 'Tailgut (Tailcord)',
      shortLabel: 'Tailgut',
      category: 'strings-fittings',
      material: 'High-strength synthetic/nylon tail cord (or traditional twisted gut)',
      functionText:
        'Loops the base of the tailpiece over the ebony saddle and anchors around the end button, carrying the full combined tension of all four strings while keeping the tailpiece suspended cleanly off the spruce top.',
      dimensions: 'Runs from the lower tailpiece over the saddle crest around the end button.',
      modellingNotes:
        'GLB node: Tailpiece (separate Tail Cord primitive sub-mesh, directly selectable and highlightable on the model).',
      anchor: [0, 0.55 + CY, 2.25],
      normal: [0, -0.55, 0.83],
      cameraPreset: 'side',
      isInternal: false,
    },
    {
      id: 'fine-tuners',
      name: 'Fine Tuner (E String)',
      shortLabel: 'Fine Tuner',
      category: 'strings-fittings',
      material: 'Silver-plated metal micro-screw lever',
      functionText:
        'A small mechanical screw lever mounted on the tailpiece that lets players make tiny, precise pitch adjustments without turning the wooden friction peg. Concert violins like this model typically carry a single fine tuner on the steel E string (student outfits often carry four).',
      dimensions: 'Compact micro-tuner seated in the E-string slot of the tailpiece.',
      modellingNotes:
        'GLB node: Fine Tuner (separate named Silver mesh, child of Tailpiece). This concert-setup model includes one E-string fine tuner rather than four.',
      anchor: [1.56, 9.6 + CY, 4.15],
      normal: [0.25, 0.1, 0.96],
      cameraPreset: 'bridge',
      isInternal: false,
    },
    {
      id: 'saddle',
      name: 'Saddle',
      shortLabel: 'Saddle',
      category: 'strings-fittings',
      material: 'Hard ebony inset into the bottom edge of the spruce top plate',
      functionText:
        'Protects the soft spruce top plate from being crushed or cut by the high-tension tailgut as it bends sharply over the lower edge toward the end button.',
      dimensions: 'Width ≈ 3.5 cm set into the bottom edge of the Belly at the centreline.',
      modellingNotes:
        'GLB node: Belly (separate Ebony primitive sub-mesh, directly selectable and highlightable on the model).',
      anchor: [0, 0.35 + CY, 2.3],
      normal: [0, -0.65, 0.76],
      cameraPreset: 'side',
      isInternal: false,
    },
    {
      id: 'end-button',
      name: 'End Button (Endpin)',
      shortLabel: 'End Button',
      category: 'strings-fittings',
      material: 'Turned ebony',
      functionText:
        'A tapered wooden plug friction-fitted into the lower end block at the base of the violin. It anchors the tailgut loop and transfers full string tension safely into the heavy lower block.',
      dimensions: 'Diameter ≈ 1.40 cm centered on the rib midplane at the base of the corpus.',
      modellingNotes: 'GLB node: End Button (separate named Ebony mesh). Slides cleanly downward in Taken Apart mode.',
      anchor: [0, -0.55 + CY, 0.0],
      normal: [0, -1, 0],
      cameraPreset: 'side',
      isInternal: false,
    },
    {
      id: 'chinrest',
      name: 'Chinrest',
      shortLabel: 'Chinrest',
      category: 'strings-fittings',
      material: 'Carved ebony cup with silver-plated metal rim clamps and cork pads',
      functionText:
        'Provides a comfortable contoured cup for the player’s jaw and keeps skin moisture and pressure off the vibrating spruce top plate, allowing the violin to be held securely while the left hand shifts freely.',
      dimensions: 'Side-mounted ebony cup (≈ 7.5 cm wide) along the lower-left bout with twin cork-padded metal clamps.',
      modellingNotes:
        'GLB node: Chin Rest (separate named mesh with Ebony, Silver, and Cork material primitives). Lifts cleanly away in Taken Apart mode.',
      anchor: [-5.6, 3.8 + CY, 3.65],
      normal: [-0.35, -0.15, 0.92],
      cameraPreset: 'front',
      isInternal: false,
    },
    {
      id: 'soundpost',
      name: 'Soundpost',
      shortLabel: 'Soundpost',
      category: 'inside',
      material: 'Unvarnished straight-grained spruce dowel (held solely by friction—never glued)',
      functionText:
        'Wedged tightly between the top and back plates just behind the treble (E-string) bridge foot. It supports treble string downforce, acts as an asymmetric fulcrum so the bridge rocks, and couples treble vibrations directly into the maple back plate.',
      dimensions: 'Diameter ≈ 6.0 mm; spans ≈ 5.1 cm between the inner top and back plates just behind the E-string bridge foot.',
      modellingNotes:
        'GLB node: Sound Post (separate named Bare Wood mesh). Clearly visible through the treble f-hole, in See Inside mode, and lifted into open air in Taken Apart mode.',
      anchor: [1.76, 15.54 + CY, 0.2],
      normal: [0.3, 0, 0.95],
      cameraPreset: 'inside',
      isInternal: true,
      autoEnableCutaway: true,
    },
    {
      id: 'bass-bar',
      name: 'Bass Bar',
      shortLabel: 'Bass Bar',
      category: 'inside',
      material: 'Split vertical-grain spruce beam glued along the underside of the top plate',
      functionText:
        'Runs lengthwise under the bass (G-string) bridge foot. Structurally, it reinforces the thin spruce belly against string downforce; acoustically, it spreads low-frequency energy across the upper and lower bouts for full bass projection.',
      dimensions: 'Length ≈ 26.5 cm, width ≈ 1.0 cm, height ≈ 1.3 cm; fitted lengthwise beneath the G-string side of the top plate.',
      modellingNotes:
        'Extracted at load time from the Belly mesh’s Bare Wood primitive (176-triangle connected component, zero duplication) into a dedicated Bass Bar node preserving original geometry, UVs, and texture. Directly selectable and separately offset in Taken Apart and See Inside views.',
      anchor: [-1.57, 17.65 + CY, 1.93],
      normal: [0.35, 0, 0.94],
      cameraPreset: 'inside',
      isInternal: true,
      autoEnableCutaway: false,
    },
    {
      id: 'corner-blocks',
      name: 'Corner Blocks (4)',
      shortLabel: 'Corner Blocks',
      category: 'inside',
      material: 'Lightweight split willow or spruce',
      functionText:
        'Four shaped interior pillars glued inside the four corners where the C-bouts meet the upper and lower bouts. They reinforce the bent rib joints, anchor the linings, and stiffen the waist of the corpus.',
      dimensions: 'Four interior blocks matching the internal rib height inside the upper and lower C-bout corners.',
      modellingNotes:
        'GLB node: Violin (modeled inside the Bare Wood interior primitive of the combined Violin mesh). Fully visible in See Inside (especially with Hide Belly) and Taken Apart views.',
      anchor: [6.8, 22.3 + CY, 0.0],
      normal: [0.6, 0.1, 0.8],
      cameraPreset: 'inside',
      isInternal: true,
      autoEnableCutaway: true,
    },
    {
      id: 'end-blocks',
      name: 'Upper & Lower End Blocks',
      shortLabel: 'End Blocks',
      category: 'inside',
      material: 'Lightweight, strong spruce or willow',
      functionText:
        'Two stout internal blocks at opposite ends of the corpus. The upper block receives the mortised maple neck root; the lower block houses the end button and resists the full longitudinal pull of the tailgut and strings.',
      dimensions: 'Located inside the body at the neck root and at the end-button base.',
      modellingNotes:
        'GLB node: Violin (modeled inside the Bare Wood interior primitive of the combined Violin mesh). Visible in See Inside and Taken Apart views.',
      anchor: [0, 34.0 + CY, 0.0],
      normal: [0, -0.2, 0.98],
      cameraPreset: 'inside',
      isInternal: true,
      autoEnableCutaway: true,
    },
    {
      id: 'linings',
      name: 'Linings (Interior Rib Rim)',
      shortLabel: 'Linings',
      category: 'inside',
      material: 'Thin bent willow or spruce strips',
      functionText:
        'Narrow wooden strips glued along the top and bottom interior edges of the ribs between the blocks, widening the gluing surface that bonds the top and back plates securely to the thin maple sides.',
      dimensions: 'Run around the inner perimeter of the rib garland between the six internal blocks.',
      modellingNotes:
        'GLB node: Violin (in this model, the inner rib-to-plate perimeter is part of the combined Bare Wood interior shell rather than twelve separately separated lining strips).',
      anchor: [-7.2, 8.2 + CY, 0.8],
      normal: [-0.5, 0, 0.85],
      cameraPreset: 'inside',
      isInternal: true,
      autoEnableCutaway: true,
    },
  ],

  defaultPreset: 'front',
  cameraPresets: {
    front: {
      label: 'Whole (Front)',
      shortLabel: 'Whole',
      position: [0, -1.5, 115],
      target: [0, -1.5, 0],
      mode: 'normal',
      toggleOverrides: { 'hide-belly': false },
    },
    side: { label: 'Side / Profile', shortLabel: 'Side', position: [113, -1.5, 6], target: [0, -1.5, 1.2] },
    back: { label: 'Back', shortLabel: 'Back', position: [0, -1.5, -115], target: [0, -1.5, 0] },
    scroll: { label: 'Pegbox & Scroll', shortLabel: 'Pegbox & Scroll', position: [15.5, 24.5, 20.5], target: [0, 23.4, 0.0] },
    bridge: { label: 'Bridge & F-Holes', shortLabel: 'Bridge & F-Holes', position: [7.5, -20.5, 22.0], target: [0, -13.6, 3.2] },
    'taken-apart': {
      label: 'Taken Apart',
      shortLabel: 'Taken Apart',
      showInHeader: false,
      position: [98, 6, 110],
      target: [0, -3.5, 14.0],
      mode: 'explode',
      explodePercent: 100,
    },
    inside: {
      label: 'Inside Body',
      shortLabel: 'Inside Body',
      showInHeader: false,
      position: [23, -10.5, 72],
      target: [0, -13.5, 0.4],
      mode: 'xray',
      toggleOverrides: { 'hide-belly': false },
    },
  },

  // Reusable guided-view & mobile safe-area framing config read by the shared viewer
  guidedLayout: {
    portraitBottomSheetFraction: 0.35,
    portraitMinimizedHeightPx: 58,
    landscapeSidePanelWidthPx: 296,
    desktopCardWidthPx: 296,
    desktopOffsetXFraction: 0.08,
    mobileDistanceScale: 1.24,
    mobilePartsSheetFraction: 0.43,
    mobileCollapsedBottomPx: 108,
  },

  // Reusable geometry-aware part-focus defaults read by the shared viewer
  partFocus: {
    defaultPadding: 2.35,
    minDistance: 24,
    maxDistance: 90,
    explodeMinDistance: 46,
    defaultCombinedRadius: 7.5,
  },

  guidedTours: [
    {
      id: 'vibration',
      title: 'How Vibration Becomes Sound',
      subtitle: 'Follow acoustic energy from the bow and strings through the corpus',
      steps: [
        {
          title: '1. Bowed Strings Set the Pitch',
          partIds: ['string-g', 'string-d', 'string-a', 'string-e'],
          primaryPartId: 'string-g',
          mode: 'normal',
          explodePercent: 0,
          toggleOverrides: { 'hide-belly': false },
          pluginState: { vibrationStage: 'strings' },
          cameraPos: [15, -6.0, 36],
          cameraTarget: [0, -9.5, 4.5],
          summary:
            'Rosin on the bow hair grips and releases a string in the bowing zone between the fingerboard and bridge, setting it vibrating transversely back and forth around its resting line. The string itself moves very little air—it sounds quiet until its vibration enters the wooden corpus.',
          keyPoint:
            'Orange double-headed arrow: side-to-side string vibration in the bowing zone. Vibrating length (nut to bridge) is 32.8 cm.',
        },
        {
          title: '2. The Bridge Rocks Like a Lever',
          partIds: ['bridge'],
          primaryPartId: 'bridge',
          mode: 'normal',
          explodePercent: 0,
          toggleOverrides: { 'hide-belly': false },
          pluginState: { vibrationStage: 'bridge' },
          cameraPos: [10, -18.5, 22],
          cameraTarget: [0, -13.6, 3.5],
          summary:
            'Back-and-forth string motion rocks the carved maple bridge alternately from side to side in its own plane. Its bass and treble feet load and unload in turn, converting sideways vibration into alternating pushes on the spruce belly.',
          keyPoint:
            'Orange arc: side-to-side rocking; paired double-headed foot arrows show bass and treble feet alternating in opposite phase.',
        },
        {
          title: '3. Top Plate & F-Holes Pump Sound',
          partIds: ['top-plate', 'f-holes'],
          primaryPartId: 'top-plate',
          mode: 'normal',
          explodePercent: 0,
          toggleOverrides: { 'hide-belly': false },
          pluginState: { vibrationStage: 'top' },
          cameraPos: [14, -10, 44],
          cameraTarget: [0, -12, 2.0],
          summary:
            'The lightweight arched spruce top plate flexes like a tuned speaker cone. The two f-holes free the central spruce island under the bridge and let air pulse in and out of the hollow body.',
          keyPoint:
            'Teal double-headed arrows show air pulsing in and out of the f-holes (the main Helmholtz cavity resonance strengthening the lowest notes).',
        },
        {
          title: '4. Bass Bar Spreads Low Frequencies',
          partIds: ['bass-bar'],
          primaryPartId: 'bass-bar',
          mode: 'xray',
          explodePercent: 0,
          toggleOverrides: { 'hide-belly': false },
          pluginState: { vibrationStage: 'bass-bar' },
          cameraPos: [-19, -8, 38],
          cameraTarget: [-1.8, -11.5, 1.0],
          summary:
            'Glued beneath the G-string bridge foot on the underside of the Belly, the long curved spruce bass bar carries low-frequency vibrations lengthwise into the upper and lower bouts.',
          keyPoint:
            'Orange arrows show the acoustic energy path spreading lengthwise along the bass bar; in Taken Apart mode it separates cleanly between the soundpost and Belly.',
        },
        {
          title: '5. Soundpost Couples Top to Back',
          partIds: ['soundpost'],
          primaryPartId: 'soundpost',
          mode: 'xray',
          explodePercent: 0,
          toggleOverrides: { 'hide-belly': true },
          pluginState: { vibrationStage: 'soundpost' },
          cameraPos: [21, -13, 30],
          cameraTarget: [1.7, -14.1, 0.2],
          summary:
            'Wedged just behind the E-string bridge foot, the spruce soundpost acts as an asymmetric fulcrum for the bridge and conducts high-frequency energy straight down to the maple back plate.',
          keyPoint: 'Here the top plate is hidden so you can see the soundpost standing inside the hollow body.',
        },
        {
          title: '6. Back Plate & Corpus Resonate Together',
          partIds: ['back-plate', 'ribs'],
          primaryPartId: 'back-plate',
          mode: 'xray',
          explodePercent: 0,
          toggleOverrides: { 'hide-belly': false },
          pluginState: { vibrationStage: 'back' },
          cameraPos: [30, -8, -38],
          cameraTarget: [0, -11.5, -1.0],
          summary:
            'Energized through the soundpost and rib walls, the denser flamed maple back plate vibrates in concert with the top plate and enclosed air volume, projecting sound throughout a hall.',
          keyPoint: 'Spruce top, maple ribs and back, bass bar, and soundpost work together as one coupled acoustic system.',
        },
      ],
    },
    {
      id: 'corpus-structure',
      title: 'What Holds the Corpus Together',
      subtitle: 'Inspect the hollow body, interior blocks, and soundpost inside the violin',
      steps: [
        {
          title: '1. Lift the Belly to See Inside',
          partIds: ['top-plate', 'bass-bar'],
          primaryPartId: 'top-plate',
          mode: 'explode',
          explodePercent: 90,
          toggleOverrides: { 'hide-belly': false },
          cameraPos: [68, 6, 68],
          cameraTarget: [0, -10, 9],
          summary:
            'In Taken Apart mode, the top plate lifts off the hollow body, revealing the bass bar and the soundpost standing between the top and back plates.',
          keyPoint: 'The back plate, ribs, neck, and scroll form the rigid structural frame that supports string tension.',
        },
        {
          title: '2. Internal Corner & End Blocks',
          partIds: ['corner-blocks', 'end-blocks'],
          primaryPartId: 'corner-blocks',
          mode: 'xray',
          explodePercent: 0,
          toggleOverrides: { 'hide-belly': true },
          cameraPos: [18, -8, 56],
          cameraTarget: [0, -12, 0],
          summary:
            'Hiding the top plate reveals the bare-wood interior with the corner blocks reinforcing the sharp waist joints and the end blocks supporting the neck mortise and end button.',
          keyPoint: 'Lightweight split spruce or willow blocks withstand ~24 kg of string tension without dampening resonance.',
        },
        {
          title: '3. Soundpost & Rib Garland',
          partIds: ['soundpost', 'ribs'],
          primaryPartId: 'soundpost',
          mode: 'xray',
          explodePercent: 0,
          toggleOverrides: { 'hide-belly': true },
          cameraPos: [26, -12, 34],
          cameraTarget: [1.5, -14, 0],
          summary:
            'The un-glued spruce soundpost bridges the arched maple back and spruce top inside the rib garland, supporting treble string load right behind the E-string bridge foot.',
          keyPoint: 'Through the treble f-hole on a real violin, luthiers position the soundpost using a curved soundpost setter.',
        },
      ],
    },
    {
      id: 'head-setup',
      title: 'Head, Neck & Setup Geometry',
      subtitle: 'Examine the carved scroll, hollow pegbox, pegs, and concert tailpiece setup',
      steps: [
        {
          title: '1. Scroll, Pegbox & Four Pegs',
          partIds: ['scroll', 'pegbox', 'pegs'],
          primaryPartId: 'pegs',
          mode: 'normal',
          explodePercent: 0,
          toggleOverrides: { 'hide-belly': false },
          cameraPos: [15.5, 24.5, 20.5],
          cameraTarget: [0, 23.4, 0.0],
          summary:
            'Strings wind inside the open-fronted hollow pegbox onto four staggered ebony pegs (G, E, D, A). Friction between the tapered shafts and pegbox cheeks holds tuning tension.',
          keyPoint: 'Notice the flattened oval paddles, turned collars, and short rounded tips emerging from the opposite cheeks.',
        },
        {
          title: '2. Neck, Heel & Fingerboard Projection',
          partIds: ['neck', 'fingerboard', 'nut'],
          primaryPartId: 'neck',
          mode: 'normal',
          explodePercent: 0,
          toggleOverrides: { 'hide-belly': false },
          cameraPos: [48, 12, 18],
          cameraTarget: [0, 9.5, 1.8],
          summary:
            'The maple neck angles smoothly back at −6.7° so the cantilevered ebony fingerboard projects cleanly toward the bridge crown while the sculpted heel locks into the back plate button.',
          keyPoint: 'The neck grip is left bare and oiled rather than varnished so the player’s left hand can shift smoothly along the fingerboard.',
        },
        {
          title: '3. Tailpiece, Tailgut, Saddle & E Fine Tuner',
          partIds: ['tailpiece', 'tailgut', 'saddle', 'end-button', 'fine-tuners'],
          primaryPartId: 'tailpiece',
          mode: 'normal',
          explodePercent: 0,
          toggleOverrides: { 'hide-belly': false },
          cameraPos: [28, -23, 20],
          cameraTarget: [0, -23.5, 2.2],
          summary:
            'Strings descend gently behind the bridge to the ebony tailpiece, fitted here with a classic single concert fine tuner on the steel E string. The tailgut loops over the ebony saddle around the end button.',
          keyPoint: 'The ebony saddle is inlaid into the lower edge of the top plate to protect the softer spruce from the pressure of the tailgut.',
        },
      ],
    },
  ],

  terminology: [
    { term: 'Corpus', def: 'The hollow resonant wooden body of the violin (top plate, back plate, ribs, and internal structure), 35.6 cm long.', partId: 'top-plate' },
    { term: 'Top & Back Plates', def: 'The arched spruce front (Belly) and bookmatched flamed maple back enclosing the resonant air chamber.', partId: 'back-plate' },
    { term: 'Ribs (Garland)', def: 'Heat-bent flamed maple side walls joining the top and back plates around the bouts.', partId: 'ribs' },
    { term: 'Upper, C- & Lower Bouts', def: 'The three curved regions of the outline: upper bout (16.8 cm), inward C-bout waist (11.2 cm), and lower bout (20.6 cm).', partId: 'ribs' },
    { term: 'Corners', def: 'Four pointed projections where the C-bouts meet the upper and lower bouts, backed by interior corner blocks.', partId: 'corner-blocks' },
    { term: 'Edges & Overhang', def: 'Rounded overhanging rims where the top and back plates project past the ribs to protect the sides.', partId: 'purfling' },
    { term: 'Purfling', def: 'Inlaid dark-light-dark edge line following the corpus perimeter to arrest edge cracks.', partId: 'purfling' },
    { term: 'F-Holes', def: 'Pair of carved sound holes cut through the spruce belly flanking the bridge.', partId: 'f-holes' },
    { term: 'Soundpost', def: 'Un-glued spruce dowel wedged between top and back behind the treble (E-string) bridge foot.', partId: 'soundpost' },
    { term: 'Bass Bar', def: 'Curved spruce beam glued along the bass-side underside of the Belly beneath the G-string bridge foot.', partId: 'bass-bar' },
    { term: 'Upper, Lower & Corner Blocks', def: 'Six solid interior blocks anchoring the neck, end button, and four sharp rib corners.', partId: 'end-blocks' },
    { term: 'Linings', def: 'Thin interior perimeter strips widening the glue surface between ribs and plates.', partId: 'linings' },
    { term: 'Bridge', def: 'Un-glued carved maple support transferring string vibration into the arched spruce belly.', partId: 'bridge' },
    { term: 'Tailpiece & Tailgut', def: 'Suspended ebony string anchor tied over the saddle to the end button by the tail cord.', partId: 'tailgut' },
    { term: 'Saddle & End Button', def: 'Ebony edge guard (saddle) and turned plug (end button) carrying full string tension into the lower block.', partId: 'saddle' },
    { term: 'Chinrest & Fine Tuner', def: 'Cork-padded ebony jaw rest clamped to the lower-left bout and silver micro-tuner on the E string.', partId: 'chinrest' },
  ],

  dimensions: [
    { id: 'dim-overall', label: 'Overall length', value: '59.4 cm', start: [-15.2, 0.0 + CY, 0], end: [-15.2, 59.4 + CY, 0], tickDir: [1, 0, 0], extStartA: [-2.0, 0.0 + CY, 0], extStartB: [-1.5, 59.4 + CY, 0] },
    { id: 'dim-body', label: 'Body length', value: '35.6 cm', start: [-12.4, 0.0 + CY, 0], end: [-12.4, 35.6 + CY, 0], tickDir: [1, 0, 0], extStartA: [-3.5, 0.0 + CY, 0], extStartB: [-2.5, 35.6 + CY, 0] },
    { id: 'dim-string', label: 'Vibrating string', value: '32.8 cm', start: [12.4, 16.1 + CY, 6.3], end: [12.4, 48.65 + CY, 2.0], tickDir: [1, 0, 0], extStartA: [2.1, 16.1 + CY, 6.3], extStartB: [1.3, 48.65 + CY, 2.0], accent: true },
    { id: 'dim-upper', label: 'Upper bout', value: '16.8 cm', start: [-8.4, 28.4 + CY, 3.8], end: [8.4, 28.4 + CY, 3.8], tickDir: [0, 1, 0], extStartA: [-8.4, 28.4 + CY, 1.8], extStartB: [8.4, 28.4 + CY, 1.8] },
    { id: 'dim-cbout', label: 'C-bout', value: '11.2 cm', start: [-5.6, 18.2 + CY, 3.8], end: [5.6, 18.2 + CY, 3.8], tickDir: [0, 1, 0], extStartA: [-5.6, 18.2 + CY, 1.8], extStartB: [5.6, 18.2 + CY, 1.8] },
    { id: 'dim-lower', label: 'Lower bout', value: '20.6 cm', start: [-10.3, 7.2 + CY, 3.8], end: [10.3, 7.2 + CY, 3.8], tickDir: [0, 1, 0], extStartA: [-10.3, 7.2 + CY, 1.8], extStartB: [10.3, 7.2 + CY, 1.8] },
  ],

  createPlugin: createViolinInteractionPlugin,
};
