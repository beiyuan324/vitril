# Acceptance checklist — internal working copy

Delivery is gated by the owner's instruction: do not send an intermediate demo, archive, or progress update.

| Requirement | Evidence | Gate |
| --- | --- | --- |
| Vue-native implementation on Dot cloud computer | Local Vue git checkout; separate upstream React checkout remains clean at ce60ac1. Production source registry test rejects React imports. | Pass |
| Production routes and render structure | 58 prerendered English/Turkish pages, HTML present without client JavaScript; local fonts and no external analytics. Private development labs stay out of production as in upstream. | Path and render checks pass; screenshot and full behavior parity not signed off |
| All component families in one interactive demo | Demo coverage matrix; grouped and nested states, async results, keyboard/focus, date drum, moving background, dense scene. | Pass for named family presence and tested interactions; remaining upstream variant/API audit |
| Motion behavior | Native accordion upstream geometry, popup renderer, search ranking and lens/geometry, shared date drum clock, toast lean/ripple, slide-to-confirm and button optics. | Main workflows tested; all variants not signed off |
| Mobile/touch | Desktop Chromium in phone viewport: early touch release returns; full slide confirms; range drag updates. | Mobile emulation passes; 320px offline no-WebGL fallback also passes; actual Android/iOS devices not exercised |
| Performance | Original/Vue comparison and complexity reports. Desktop first paint and JS/CSS entry sizes recorded. Shared WebGL renderer stops drawing on still small scenes; full-optical high-density software tests have visible slow frames. Automatic tier limits optical capture and can fall back to translucent CSS on weak renderers. | Latest lightweight 30-card moving background P95 16.7 ms / SwiftShader; full-optical 683.3 ms over 11 intervals in five seconds and not accepted. True-device motion and high-density parity remain unverified. |
| Delivery | Do not replace the older attached stage files or send new attachments while any user acceptance item remains open. | Hold |

For Android hardware, follow [the USB test runbook](ANDROID-TEST.md) and require `npm run check:android` to pass for the same production build. The Android gate is a separate result from the cloud stress check and does not replace feature or visual parity checks.

Until a phone is available, `npm run test:selfcheck` is the repeatable code-only check. It does not require USB and does not generate a hardware report. Continue to record software performance and parity holds separately.

## Reproduction

```sh
npm ci
npm run typecheck
npm run build
npm run test:static
npm test
npm run build:demo
npm run test:offline
npm run test:touch
npm run test:fallback
COMPARE_ORIGINAL=1 npm run perf
npm run perf:demo
PARITY_FALLBACK=1 npm run test:upstream
npm run test:upstream
```

Treat recorded frame-gap tails on SwiftShader as evidence of cloud rendering limits. It is not a physical Android GPU. A lightweight CSS result is not proof that the WebGL path meets the same frame budget.

The last two commands require the untouched upstream sibling checkout at `ce60ac1`, with its production output built. They use the upstream finger gestures and Escape key for both builds at the same phone viewport and DPR. The fallback run disables WebGL and enables reduced motion to check behavior separately; all eight build/scenario combinations passed at 393×852, DPR 2. The default run verifies all expected states, then alternates builds for frame timing; if a state or scenario is missing it fails rather than interpreting absent motion as fast rendering. Reports stay under the ignored `.visual/upstream/` directory. `PARITY_SCREENSHOTS=1` adds checkpoint snapshots, not pixel or frame-by-frame approval: external fonts and analytics are blocked in this local comparison, so the React build may use substitute fonts. The experimental Carousel remains available in the Vue demo but not in the public docs routes, matching the reference's public registry.
