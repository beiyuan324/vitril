# Performance-first rendering

The public Vue pages and offline showcase use translucent CSS surfaces and a composited ambient background, without WebGL backdrop reads, per-surface optical passes, or full-page optical warps. Keyboard focus, gestures, core states, and the 30-card nested-scrolling demo remain. The default profile deliberately simplifies refraction. The 30-card scene keeps its tab state local, moves only a small background ribbon while it is onscreen, and uses solid surfaces where the underlying scroll pane is already opaque.

The optional optical API is for controlled, benchmarked uses. It is not a showcase toggle, does not gate delivery, and carries no 60 fps assurance. The old SwiftShader full-optical baseline (30 cards with a dynamic backdrop) produced 11 intervals in 5.126 seconds, all above 33.4 ms. That result is not representative of the new profile or of physical GPUs.

## Reproduce

    npm ci
    npm run build
    npm run perf:demo
    npm run check:readiness

The runner verifies the exact built files, uses the released demo and confirms its rendering mode and 30 cards, then refuses any WebGL initialization. On a 1280×800 desktop and a 393×852/DPR 2 mobile viewport it measures three six-second workloads: the animated scene, nested scrolling, and repeated tab interaction. Default cloud Chromium was measured at approximately 60 Hz (16.7 ms median) in a minimal animation test. Changing Chromium’s scheduling flags increased callback frequency, so the default cadence is not a machine-wide hardware cap. Benchmarks retain the stock flags. The cloud gate requires ≥55 fps sustained and in every measured one-second window, P95 ≤34 ms, and no frame gap ≥35 ms. This permits a single skipped 60 Hz refresh but rejects stalls spanning two or more refreshes. A failing workload cannot be averaged away; the separate Android gate retains nominal 60 Hz.

These are browser animation callback timings, not a compositor trace or evidence on an untested device. Real hardware is deferred. Cold load and network timing are separate. Hardware, thermal conditions, background load and the actual display refresh limit the achievable rate. Use `GLASS_PERF_DIAGNOSTICS=1 npm run perf:demo` to collect Chromium long-animation-frame entries and Linux VM CPU steal percentage alongside cadence. CPU steal is aggregate across guest CPUs; it shows contention but does not attribute a specific frame. An empty long-frame list does not rule out compositor or host-side delays.

## Earlier controlled cloud run

For the current performance-first branch, all six workloads had P95 frame gaps around 16.8 ms, but sustained rates were 58.34–59.84 fps and some gaps reached 116.6 ms. That build did **not** pass, and its longest gaps would also fail the updated cloud gate. The blank desktop control measured 60 fps; the blank mobile-emulation control measured 59.67 fps with an isolated 50 ms interval. Provisioning jitter is therefore measurable as well as application cost; it is not subtracted from the reported result.

## Latest exact-build cloud runs

Two serial runs of the same build (SHA-256 recorded in [the latest report](perf-demo-report.json)) stayed on **HOLD**:

| Run | Sustained FPS across workloads | Longest frame gap | Cloud result |
| --- | --- | --- | --- |
| First | 49.86–60.00 | 183.4 ms | 1 of 6 passed |
| Repeat | 58.51–60.00 | 100.0 ms | 2 of 6 passed |

The repeat cleared the sustained FPS floor across all six workloads, but nested scrolling and other isolated frame gaps still failed the smoothness check. The first run's mobile-emulation workloads also coincided with 7.91–13.55% aggregate CPU steal, against 0.68% in its blank control. The repeat had less contention (0.55% in the controls and up to 5.87% during a workload). This variation is not a basis for subtracting frame gaps or claiming a physical-device pass. The production, offline, simulated-touch and 58-route parity checks passed.
