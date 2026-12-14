# Rendering and interaction verification

## Implementation choices

- Reuse upstream WebGL2 shader programs, DOM snapshot logic, and spring integration where applicable.
- Share renderers between views. Rendering stops when unchanged, and screen visibility observers exclude offscreen canvas work. Search's height spring is driven by the same renderer clock so its canvas samples the updated geometry on the same frame.
- Vue refs carry settled values and user intent. The WebGL loop and drag springs update canvases and animation state without driving per-frame component renders.
- Route bundles for docs and the showroom are lazy. Documentation is split by slug, and all 58 localized production pages are prerendered. The stress panel disables its moving backdrop when outside the viewport.
- Reduced motion and CSS/no-WebGL paths preserve functionality.

## Reproduce

Run `npm run build && npm run perf`. For side-by-side production comparisons, build the upstream original in `../liquid-glass-react`, then run `COMPARE_ORIGINAL=1 npm run perf`. The runner records first contentful paint, animation frame intervals on a representative slide gesture, uncaught page errors, and WebGL draw calls for a stationary segment. See `perf-report.json`.

These are cloud headless Chromium results with SwiftShader, not measurements from a phone or hardware GPU. A mobile-sized viewport checks responsive and higher-pixel-density rendering rather than reproducing mobile hardware. Compare raw samples, not just one number, and validate gesture feel on actual Android and iOS devices before treating performance as production-ready.


## Recorded comparison

Three local page loads per variant; medians shown. The drag test is one automated representative gesture per viewport, so tail times are descriptive and not a statistical guarantee.

| Production metric | Vue | Upstream React |
| --- | ---: | ---: |
| Direct initial HTML-referenced JS/CSS, gzip | 153 KiB | 560 KiB |
| Desktop FCP, median | 140 ms | 284 ms |
| Phone-sized viewport FCP, median | 180 ms | 136 ms |
| Desktop slide frame interval, P95 | 100.1 ms | 83.4 ms |
| Phone-sized slide frame interval, P95 | 150 ms | 250 ms |
| Stationary WebGL draws in 600 ms on button page | 0 | 0 |

The entry-size count excludes runtime-discovered chunks. The results are mixed: the Vue entry is smaller, but it did not reliably match desktop gesture timing or the phone-sized FCP in this sample. Neither build sustained 60 fps on this software renderer during the tested slides; hardware testing is still needed. The stationary condition applies to a still scene, not a deliberately moving backdrop or flowing badge.

## Dense demo behavior

The first cloud software-GPU stress pass (see `perf-demo-before-budget.json`) showed very long frame gaps with every visible glass surface active. The final demo therefore defaults to a rendering budget: at 30-card density it selects two sufficiently visible cards for WebGL, uses live backdrop capture for the lead card, and gives the remaining cards a CSS glass fallback. The live backdrop and its capture stop when the scene is offscreen. **Full glass** is available as an explicit stress mode. The standalone browser test verifies both the low canvas count in the budgeted mode and that full mode actually enables the full scene. An improvement in draw workload is not equivalent to a real-device frame-rate promise.

The follow-up run is saved as `perf-demo-report.json`. The 30-card animated trace still dropped frames substantially under SwiftShader in both modes (P95 frame gap about 1.13 s budgeted vs. 1.88 s full glass in this short run). These contain only a few samples, so they identify a real cloud stress bottleneck but do not provide a reliable speedup percentage. In particular, the complex scene has **not passed** a 60 fps acceptance criterion on this environment.


### Follow-up after the adaptive tier and software raster cap

The operating-system/browser capability check only changes the showcase’s default quality tier on identified software renderers or after sustained observed slow frames. Full glass remains an explicit stress choice. Hardware rendering keeps the upstream pixel-ratio ceiling, while known software rasterizers cap backing canvases at a 0.8 raster scale to reduce fragment and copy work; the shader and motion equations are unchanged. The latest recorded SwiftShader desktop run (perf-demo-report.json) observed a P95 frame interval of **16.7 ms** for 30 cards with a moving background in the lightweight tier and **16.8 ms** after making that scene static. The state-checked five-second full-optical 30-card run reported **683.3 ms** P95 with only 11 frame intervals, all above 33.4 ms. Previous shorter runs varied substantially. These are severe stalls in the software path, not enough samples to estimate a stable P95 or compare versions. This clears no physical-device or full-optical readiness gate.
