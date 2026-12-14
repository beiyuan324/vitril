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

For a targeted diagnostic (not an acceptance run), use `npm run perf:trace:scroll` on a built tree. It records eight seconds of Chromium tracing and saves the full trace under the ignored `.visual` directory. By default it traces desktop nested scrolling. Set `GLASS_TRACE_PROFILE=mobile-emulation` for the phone viewport, and optionally `GLASS_TRACE_SCENARIO=tab-interaction` or `dynamic-background`. Use a different `GLASS_TRACE_PATH` to preserve each raw trace. For frame gaps of 35 ms or more, the summary lists overlapping renderer/compositor work and whether a separate Node timer also paused. Overlap is a diagnostic clue, not proof of cause. Run tracing separately from acceptance because it adds overhead.

The scroll investigation separated the fixed tab controls from the native scrollport and removed per-card optical and alpha layers from the stress tiles. In desktop CDP traces, the largest observed `Layerize` task changed from about 58 ms in the first candidate to about 19 ms in the flatter candidate. This did **not** establish a cadence pass; the VM delayed both Chromium and a separate Node timer during some of the same samples, and browser controls also showed stalls. The optional timer witness and guest CPU steal metrics are diagnostic only. No missed frame is removed from the release check.

The layout matrix also found an input clipped by its narrow grid track and oversize, unused optical canvases on CSS controls. The demo now constrains the input, shares native light/dark theme state with the rest of the app, and omits those canvases in performance mode. The automated 320/393/768/1280 px matrix checks four sections in both themes; supplementary tests cover the title clear button, retained theme on reload, and keyboard and wheel scrolling.

The form-and-theme build before restoring the sticky scroller passed the responsive layout matrix but the cloud performance gate is still **HOLD**: sustained rates ranged from 39.18 to 59.50 fps. Desktop nested scrolling was the worst sustained workload (39.18 fps, 133.3 ms largest gap); the desktop and mobile blank controls also had individual 49.9/66.6 ms gaps. A same-session alternating diagnostic did not show a repeatable benefit from turning per-tile content visibility back on, so it remains disabled. Do not start the extended acceptance window from this run.

An alternating desktop comparison (flat → sticky → sticky → flat) used the same Chromium session and 636 px scroll travel each time; the responsive/theme fixes were present in both builds. The flat tiles with an external fixed header measured 40.83 and 38.73 fps (116.7 and 133.2 ms worst gaps). Restoring the earlier sticky-in-scrollport layout and card styling measured 59.01 and 60.00 fps (83.4 and 16.8 ms), with nearby blank-control maxima of 16.8 ms for both sticky samples. CPU steal varied between samples, and several structural details changed together, so this identifies the stronger candidate rather than a single cause. The 83.4 ms sample is still a failure; the full-suite gate is unchanged.

Two complete sticky-layout runs against the same build are still **HOLD**. Desktop nested scrolling sustained 58.67 and 59.17 fps with worst gaps of 83.4 and 50.0 ms, respectively. The most difficult remaining scenario was desktop tab selection: 55.51 and 57.51 fps with long gaps of 166.7 and 116.7 ms. The second run passed two mobile workloads, not the whole suite. The later of these two samples is retained in the local diagnostics.

Range-tab selection now lives in a child component so selecting a tab does not invalidate its parent’s 30-card render. A desktop alternating probe used 14 tab changes per sample: parent-held state measured 58.51/60.00 fps (83.4/16.8 ms maximum); isolated state measured 59.50/57.68 fps (50.0/50.1 ms maximum). This does not establish a repeatable speedup. The latest full isolated-build report remains **HOLD**: all workload averages were 57.84–59.34 fps, but the worst gaps were 83.3 ms on desktop tab selection and 150.1 ms on mobile-emulated nested scrolling. Blank controls also showed 66.7/49.9 ms gaps. No frame was excluded. Selection persistence, keyboard/wheel interaction, and narrow dark-mode behavior are covered by the browser regression.
