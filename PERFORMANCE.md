# Rendering and interaction verification

## Implementation choices

- Reuse upstream WebGL2 shader programs, DOM snapshot logic, and spring integration where applicable.
- Share renderers between views. Rendering stops when unchanged, and screen visibility observers exclude offscreen canvas work. Search's height spring is driven by the same renderer clock so its canvas samples the updated geometry on the same frame.
- Vue refs carry settled values and user intent. The WebGL loop and drag springs update canvases and animation state without driving per-frame component renders.
- Route bundles for docs and the showroom are lazy. Documentation is split by slug, and the two landing routes are prerendered. The stress panel disables its moving backdrop when outside the viewport.
- Reduced motion and CSS/no-WebGL paths preserve functionality.

## Reproduce

Run `npm run build && npm run perf`. For side-by-side production comparisons, build the upstream original in `../liquid-glass-react`, then run `COMPARE_ORIGINAL=1 npm run perf`. The runner records first contentful paint, animation frame intervals on a representative slide gesture, uncaught page errors, and WebGL draw calls for a stationary segment. See `perf-report.json`.

These are cloud headless Chromium results with SwiftShader, not measurements from a phone or hardware GPU. A mobile-sized viewport checks responsive and higher-pixel-density rendering rather than reproducing mobile hardware. Compare raw samples, not just one number, and validate gesture feel on actual Android and iOS devices before treating performance as production-ready.
