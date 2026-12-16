// Standalone entry for the VFX gallery page (built by the vfx agent's test script; not part of the game bundle).
import { initRenderer } from '../render.js';
import { runGallery } from './gallery.js';
initRenderer(document.getElementById('gl'));
runGallery();
