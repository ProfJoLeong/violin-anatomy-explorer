import { createInstrumentViewer } from './viewer/createInstrumentViewer.js';
import { violinManifest } from './instruments/violin/violinManifest.js';

// Mount the reusable Instrument Anatomy Viewer with the violin manifest.
// To mount another instrument (brass, woodwind, harp, piano, percussion),
// supply that instrument's manifest instead.
createInstrumentViewer(document.getElementById('app'), violinManifest);
