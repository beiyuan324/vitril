# Performance-first rendering

The public Vue pages and offline showcase use translucent CSS surfaces and a composited ambient background, without WebGL backdrop reads, per-surface optical passes, or full-page optical warps. Keyboard focus, gestures, core states, and the 30-card nested-scrolling demo remain. The default profile deliberately simplifies refraction.

The optional optical API is for controlled, benchmarked uses. It is not a showcase toggle, does not gate delivery, and carries no 60 fps assurance. The old SwiftShader full-optical baseline (30 cards with a dynamic backdrop) produced 11 intervals in 5.126 seconds, all above 33.4 ms. That result is not representative of the new profile or of physical GPUs.

## Reproduce

    npm ci
    npm run build
    npm run perf:demo
    npm run check:readiness

The runner verifies the exact built files, uses the released demo and confirms its rendering mode and 30 cards, then refuses any WebGL initialization. On a 1280×800 desktop and a 393×852/DPR 2 mobile viewport it measures three six-second workloads: the animated scene, nested scrolling, and repeated tab interaction. The nominal 60 Hz gate allows timestamp quantization and 59.94 Hz (sustained ≥59.5, worst one-second window ≥59) but rejects any frame gap of at least 25 ms. A failing workload cannot be averaged away.

These are browser animation callback timings, not a compositor trace or evidence on an untested device. Real hardware is deferred. Cold load and network timing are separate. Hardware, thermal conditions, background load and the actual display refresh limit the achievable rate.

## Latest controlled cloud run

For the current performance-first branch, all six workloads had P95 frame gaps around 16.8 ms, but sustained rates were 58.34–59.84 fps and some gaps reached 116.6 ms. The gate did **not** pass. The blank desktop control measured 60 fps; the blank mobile-emulation control measured 59.67 fps with an isolated 50 ms interval. Provisioning jitter is therefore measurable as well as application cost; it is not subtracted from the reported result. See the build-addressed perf-demo-report.json.
