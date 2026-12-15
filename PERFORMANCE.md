# Performance-first rendering

The public Vue pages and offline showcase use translucent CSS surfaces and a composited ambient background, without WebGL backdrop reads, per-surface optical passes, or full-page optical warps. Keyboard focus, gestures, core states, and the 30-card nested-scrolling demo remain. The default profile deliberately simplifies refraction. The 30-card scene keeps its tab state local, moves only a small background ribbon while it is onscreen, and uses solid surfaces where the underlying scroll pane is already opaque.

The optional optical API is for controlled, benchmarked uses. It is not a showcase toggle, does not gate delivery, and carries no 60 fps assurance. The old SwiftShader full-optical baseline (30 cards with a dynamic backdrop) produced 11 intervals in 5.126 seconds, all above 33.4 ms. That result is not representative of the new profile or of physical GPUs.

**Review policy (2026-12-15, UTC+08:00).** Cloud frame timings are evidence for optimization, not a release gate or a prerequisite for starting the [ten-hour review](ACCEPTANCE.md). Keep the same workloads, reference values and blank controls. Report misses and any app regressions; meeting the reference does not certify hardware performance or functional readiness. Older **HOLD** labels below refer to the decision at that revision under the previous policy. They are not retroactive passes.

## Reproduce

    npm ci
    npm run build
    npm run perf:demo
    npm run check:readiness

`check:readiness` exits zero for a complete report and prints the number of workloads within the reference, explicitly listing any misses. It does not print a release verdict. A stale fingerprint, malformed data, missing controls, invalid workload, or recorded page errors still produce a nonzero exit: these are invalid measurements, not slow-but-valid runs. `npm run test:cloud:report` covers both paths. To preserve a series, set `GLASS_PERF_REPORT` to a distinct path for each pair of commands.

The runner verifies the exact built files, uses the released demo and confirms its rendering mode and 30 cards, then refuses any WebGL initialization. On a 1280×800 desktop and a 393×852/DPR 2 mobile viewport it measures three six-second workloads: the animated scene, nested scrolling, and repeated tab interaction. Default cloud Chromium was measured at approximately 60 Hz (16.7 ms median) in a minimal animation test. Changing Chromium’s scheduling flags increased callback frequency, so the default cadence is not a machine-wide hardware cap. Benchmarks retain the stock flags. The unchanged cloud reference is ≥55 fps sustained and in every measured one-second window, P95 ≤34 ms, and no frame gap ≥35 ms. This permits a single skipped 60 Hz refresh but rejects stalls spanning two or more refreshes. An out-of-budget workload cannot be averaged away; the separate Android gate retains nominal 60 Hz.

These are browser animation callback timings, not a compositor trace or evidence on an untested device. Real hardware is deferred. Cold load and network timing are separate. Hardware, thermal conditions, background load and the actual display refresh limit the achievable rate. Use `GLASS_PERF_DIAGNOSTICS=1 npm run perf:demo` to collect Chromium long-animation-frame entries and Linux VM CPU steal percentage alongside cadence. CPU steal is aggregate across guest CPUs; it shows contention but does not attribute a specific frame. An empty long-frame list does not rule out compositor or host-side delays.

## Review baseline: 5320b2e

Build SHA-256 `ef5a15de40bd678e227aa07f7f56d9979919a09a8fc6acfe6082fb81fe0dceaf`, Chromium 158.0.8127.0. Both runs predate the policy change. The old reference was met in **0/6** and **1/6** workloads. No gaps were subtracted. Each cell below shows run 1 / run 2; controls are not counted as workloads.

| Profile / scene | Mean fps | Lowest one-second fps | Worst interval (ms) |
| --- | ---: | ---: | ---: |
| Desktop / background | 59.17 / 58.84 | 55.99 / 53.99 | 83.4 / 50 |
| Desktop / nested scroll | 58.84 / 59.50 | 55.99 / 56.99 | 66.7 / 33.4 |
| Desktop / tabs | 58.51 / 59.34 | 54.99 / 56.99 | 83.3 / 66.7 |
| Mobile emulation / background | 59.17 / 58.67 | 56.99 / 55.99 | 66.8 / 83.4 |
| Mobile emulation / nested scroll | 59.00 / 59.01 | 53.99 / 55.99 | 50 / 66.7 |
| Mobile emulation / tabs | 58.84 / 57.51 | 56.99 / 50.00 | 66.7 / 100 |
| Desktop / blank | 58.84 / 57.84 | 56.00 / 50.99 | 83.3 / 116.6 |
| Mobile emulation / blank | 59.67 / 59.67 | 57.99 / 58.03 | 50 / 50 |

## 30-card lifecycle probe on 5320b2e

Run `node scripts/stress-lifecycle-test.mjs` after building. It exercises both viewports, keeping the selected tab and first eight tiles through 32 combined motion/density switches. It checks that the moving ribbon and its compositor hint stop offscreen and under a live reduced-motion preference, restart when eligible, and retire on route change. It is a functional regression, not a cadence test.

Separate exploratory measurements on the baseline build above:

- At each viewport, 64 motion switches, 64 density switches, 64 tab selections and 32 viewport transitions ended with 30 tiles, 666 document elements and 302 CDP-counted event listeners. No page errors. The offscreen scene had zero running animations, and the page scheduled no additional frame callbacks over 2.5 seconds. A 4.2-second slide-hint timer remained active but checked visibility before doing animation work.
- In a separate desktop run, 45 round trips from the demo to Sponsors and back restored the dense scene each time. After forced garbage collection at trips 5, 15, 25, 35 and 45, CDP counted 1,588 nodes and 289 listeners at every checkpoint. Used heap was 6,776,556 / 7,780,148 / 7,854,412 / 7,955,188 / 7,990,848 bytes. V8 instruction streams and trusted byte arrays grew by 808,384 and 169,760 bytes respectively between snapshots 5 and 45. No increasing DOM or listener count was reproduced; this does not exclude JS retention.
- In a separate CSS comparison, five variations of outer/ribbon clipping and ribbon size were each sampled twice alongside the original in reverse order on the second pass (24 × 2.3-second windows across both profiles). None consistently lowered matched Chromium process CPU time in both profiles. The original appearance was retained. These short exploratory windows do not replace the six-second reference reports.

### Page lifetime diagnostics

Two separate checks run after a production build:

- `node scripts/demo-disposal-test.mjs` starts Save, Publish and Send together, navigates away before the simulated work finishes, and checks a fresh mount can still complete all three. A separate real-time probe repeated four paths (control, Publish, Send, both) three times at 393×852. On build `86c04ec5`, all 12 in-flight Publish/Send callbacks ran after disposal and scheduled 12 five-second dismissals. On `f7187ae8` both counts were zero.
- `node scripts/stress-lifecycle-test.mjs` also simulates document visibility changes with the ribbon inside and outside the viewport. Playwright normally keeps the page visible even when another headless tab is brought forward. A separate Chromium 158 lifecycle probe used a real hidden-document signal after freezing and resuming, then a visible signal via focus emulation. On `f7187ae8` the hidden ribbon's CSS timeline advanced 1,150 ms in 1.15 s. On `2e453c9e` it had no active animation, computed `will-change: auto` and restarted on both visible signals. CDP still showed the prior layer ID and compositing reasons while hidden. Document visibility listener counts were 3 on the demo and 1 after exiting in each of 12 route cycles. This checks CSS lifecycle, not GPU memory reclamation or a physical phone.

At 568×320 (builds `ef5a15de` → `de419b68`) the narrow glow itself could previously be entirely above the viewport while the taller toolbar still intersected it. After capping the observed clip rather than its child, the offscreen animation stops. Matched Chromium-process CPU totals (ms) during the first 1.5-second observation window were 60/60/90/50 before and 190/260/130/180 after (ABBA BAAB, A = before). In a separate six-second BAAB check the first windows were 50/50 before and 50/320 after; totals for the following 4.5 seconds were 170/120 before and 20/30 after. In the 320 ms window the time was in the browser process, with no measured layout or style recomputation. These noisy exploratory observations do not establish an overall performance gain or a cause for the startup spike.

## Earlier controlled cloud run

On an earlier performance-first build, all six workloads had P95 frame gaps around 16.8 ms, but sustained rates were 58.34–59.84 fps and some gaps reached 116.6 ms. That build did **not** pass, and its longest gaps would also miss the cloud reference. The blank desktop control measured 60 fps; the blank mobile-emulation control measured 59.67 fps with an isolated 50 ms interval. Provisioning jitter is therefore measurable as well as application cost; it is not subtracted from the reported result.

## Historical exact-build cloud runs

### 0b33301: HOLD

Git `0b33301` produced build SHA-256 `2837df0b5bb4619b03bdb141551dcfdbf233fc20db54e93e811d55a38f223f69`. Code self-check, 58 reference routes and the layout matrix passed. Neither full run met the target. At that time this prevented starting the ten-hour review.

| Revision | Passed (run 1, run 2) | Windows with ≥35 ms gap | Windows below 55 fps in worst second | Lowest second | Longest gap |
| --- | --- | ---: | ---: | ---: | ---: |
| `93de86f` | 2/6, 1/6 | 9/12 | 3/12 | 51.99 fps | 100.0 ms |
| `8d1b346` | 1/6, 2/6 | 9/12 | 8/12 | 47.22 fps | 100.1 ms |
| `0b33301` | 3/6, 1/6 | 8/12 | 5/12 | 36.00 fps | 283.3 ms |

In six stock Chromium 158 runs, every failed workload had a ≥35 ms gap (26/36). Only two averaged below 55 fps; all P95s were ≤16.8 ms. Blank controls also saw long gaps (7/12), not a waiver. These are **window counts**: the reports count individual intervals at ≥25 ms (`missedVsyncs`: 109/12,708 app intervals), not at ≥35 ms.

Prioritize mobile-emulated nested scrolling: 5/6 long-gap windows, 4/6 below the one-second floor, 1,483 px travel every time. Desktop background also had 5/6 long-gap windows. The largest spike occurred during mobile tab selection (283.3 ms, 40 fps worst second), while the lowest second was mobile background (36 fps, 183.4 ms). The summaries do not identify the cause of each stall.

To repeat, use [Reproduce](#reproduce) at each revision, running both performance commands twice without rebuilding. Set `GLASS_PERF_REPORT` to a distinct filename for each run and use that same filename for its readiness check. Compare only reports matching that revision’s build fingerprint.

### Runner comparison on 8d1b346

The two stock reports on build `770d002175c70856e03e420f9e6d5aa973fea0f5f22bcdbaf0f17ac46eb0e817` passed 1/6 and 2/6 workloads. **HOLD**. The following separate desktop diagnostic measures the runner, not acceptance.

On Linux, Playwright 1.66.0 launched the same Chromium 158.0.8127.0 binary six times in order A, B, B, A, C, C. An earlier pair was interrupted by a cloud reconnect and is excluded in full. Each fresh browser measured a blank page, then the stock animated background and native nested scroll for six seconds each at 1280×800. All scroll samples traversed 636 px with 30 cards, the live ribbon, and no app WebGL contexts. CDP verified separate browser and renderer processes in **all** modes, with ANGLE SwiftShader software rendering rather than a physical GPU.

- **A**: stock packaged arguments. GPU work in the browser process; GPU compositing and rasterization enabled.
- **B**: Playwright defaults, no additional arguments. Separate GPU process; compositing and rasterization both `disabled_software` in Chrome's GPU feature report. This changes multiple flags, not just process placement.
- **C**: stock arguments minus only `--in-process-gpu`. Separate GPU process; compositing and rasterization still enabled.

| Mode | Blank worst ms | Background worst ms | Scroll worst ms | Background CPU s | Scroll CPU s | Scroll guest busy |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 83.4 / 83.2 | 83.3 / 16.8 | 16.8 / 99.9 | 2.92 / 5.16 | 18.33 / 23.76 | 29.04 / 28.37% |
| B | 83.3 / 50.0 | 50.0 / 116.6 | 16.8 / 33.3 | 1.23 / 1.42 | 1.78 / 2.67 | 3.31 / 3.96% |
| C | 133.3 / 83.3 | 16.8 / 83.3 | 100.0 / 83.4 | 3.50 / 8.20 | 24.14 / 25.78 | 27.29 / 27.29% |

Each cell lists both trials, never a chosen best run. CPU seconds sum the per-process CDP `SystemInfo.getProcessInfo` cumulative CPU deltas across threads and matched process IDs, not elapsed wall time. Guest busy is from aggregate Linux counters as explained below, not the CDP counter. CPU samples were taken at window boundaries, with no tracing or periodic polling.

Moving GPU work out of the browser process did **not** remove the heavy cost: C's GPU process alone used 23.65 / 25.32 CPU seconds per scroll while its renderer used 0.48 / 0.46. In A the browser process used 17.94 / 23.34 seconds and its renderer used 0.39 / 0.42. The much lower total for B is consistent with a different software compositing path, not proof of a single flag's effect. B still showed a 116.6 ms background stall, and even the empty controls stalled. This small runner comparison neither establishes a frame guarantee nor justifies changing the official runtime. Target compositing work, not only page JavaScript, when testing further changes.

Reproduce with a production build and the pinned Linux dependencies, one pair at a time:

    sha=$(node --input-type=module -e "import {fingerprintBuild} from './scripts/android-build-fingerprint.mjs'; console.log(await fingerprintBuild('dist'))")
    for pair in AB BA CC; do
      flock /tmp/lg-vue-browser-serial.lock node scripts/diagnose-renderer.mjs "$pair" "$sha" || break
    done

Use only complete pairs with the same build and binary fingerprints. The script writes frame intervals, CPU snapshots and observed process configuration to separate `.visual/browser-*` directories. It does not write a readiness report or change release criteria.

### Resource attribution on 93de86f

Both stock 6-scenario suites on Chromium 158 (build `9c8ddf7f84a2b979a82e413b3ebc943d47c7a859300cba75858c834ccee70d56`) remained **HOLD**, with 2/6 and 1/6 passing. Each had a 100 ms maximum; the second run also had 83.3 ms gaps on both blank controls. These results are unadjusted.

A separate diagnostic after a cloud reconnect sampled four consecutive six-second windows on that same build, with the normal browser flags, 30 cards, live background, and stock workload functions for the two app cases. CDP reported compositing enabled with **ANGLE SwiftShader** (software), not a physical GPU. The controls used an empty page in the matching viewport.

| Window | fps / worst ms | Guest busy / steal | Runnable >9 / polls |
| --- | ---: | ---: | ---: |
| Desktop blank | 54.35 / 83.4 | 1.58% / 7.37% | 0 / 363 |
| Desktop scroll, 636 px travel | 58.17 / 66.7 | 34.18% / 25.43% | 123 / 374 |
| Mobile-emulated blank | 58.51 / 83.3 | 0.71% / 1.82% | 0 / 391 |
| Mobile-emulated tabs, 14 actions | 57.51 / 83.3 | 5.23% / 3.33% | 11 / 398 |

Busy = user + nice + system + IRQ + softIRQ, divided by the first eight aggregate `/proc/stat` counter deltas; steal uses the same denominator and is not application CPU time. `procs_running` is a guest-wide snapshot, including the observer. Even allowing for one polling process, desktop scrolling exceeded ten runnable tasks in 53/374 polls versus zero in the control. The 15 ms polling loop was not free: the **whole** Node process including CDP reported 432/441 ms of CPU for desktop blank/scroll, with median counter read/parse time 0.105/0.123 ms respectively (P95 0.461/0.886 ms). This small difference does not explain the observed increase in total guest demand, but tracing and polling can perturb individual frames. Linux CPU quota, throttling and pressure counters were unavailable; these readings cannot establish a fixed quota. No swap traffic was recorded and available memory was above 8 GiB at every window boundary.

A blank-page compositor event lasted 83.10 ms wall time but advanced the thread clock by only 0.13 ms. Seven of nine desktop blank gaps overlapped an overdue external timer. The two desktop scroll gaps covered only 0.53 and 2.22 ms of recorded main-thread scopes; the second also overlapped 57.30 ms of timer lateness. Chrome's in-process GPU thread had a 32.55 ms event with 8.96 ms of reported thread time elsewhere in that scroll trace. No main-thread `Paint` event was recorded during the scroll sample. This supports comparing the cost of compositing the visible scrollport under software rendering, **not** blaming all stalls on JavaScript, the GPU thread, or the host. Preserve the same sticky controls, card count and scroll travel when comparing alternatives.

In the mobile tab trace only one of the four ≥35 ms intervals overlapped a click (the eighth). That 66.6 ms interval covered a 5.50 ms main frame, including 3.06 ms of layerization. All 14 click dispatches were at most 0.40 ms each. Another 50.0 ms gap overlapped a 50.15 ms main frame with no click. No tab gap overlapped an overdue Node timer. Chromium reported zero layout duration and 25.53/24.84 ms total script duration for scroll/tabs, respectively. There is no evidence here for replacing the click handler. Elapsed time, browser thread ticks and VM counters are different measurements; do not sum them or subtract any delay from the release gate.

### Earlier form and tab-highlight build

The combined form and tab-highlight build was marked **HOLD**. The [full repeat report](perf-demo-report.json) records build SHA-256 `d404779ad907391800aba10c215a508d3c2a4bef96ff61ff8c4305dacbcee7ae`. Two complete runs of this exact build passed 2/6 and 0/6 workloads, respectively. Their longest frame gaps were 66.7 and 100 ms. The corresponding desktop blank controls had longest gaps of 66.7 and 50 ms; the mobile-emulation controls reached 66.7 and 33.4 ms. No frame was excluded and the 10-hour review window had not started at that time. Production, offline, simulated-touch, four-width/two-theme layout and 58-route parity checks passed.

In an isolated tab-highlight crossover with the same form changes on both branches, each of four stock runs recorded 14 layout events for 14 tab selections, and each of four reuse-candidate runs recorded zero. All twelve light/dark, desktop/mobile, and selection screenshots matched pairwise. Both candidate desktop observations met the cadence cutoffs; neither candidate mobile observation did. Eight of ten long frame intervals coincided with a pause on the external Node timer; their starts shared a narrow phase of a 500 ms wall-clock cycle in this sample. That is a clue, not attribution or grounds to discard gaps. In a follow-up that relaunched Chromium for every sample, two mobile blank pages and two 30-card animated pages on the same build were sampled for eight seconds each. Four of six long gaps overlapped the independent timer: two on blank pages and two on the animated page. Their timing fit the earlier drift estimate, rather than an unchanging time-of-second. Other gaps did not overlap, so the trace does not rule out application costs or establish a host cause.

For the slider-linked counter, a 12-change 46→58 interaction formerly removed and reinserted 24 drum-column DOM nodes; the counter-reuse build removes and inserts zero. A same-Chromium 158 crossover ran six paired observations per viewport without changing the input or the render profile. During input, layout duration declined in all 12 pairs (paired median differences: −9.7 ms desktop and −17.1 ms mobile emulation). In the complete window including animation settling, layout duration dropped in 11 of 12 pairs (median 26.87→12.05 ms desktop and 25.66→7.05 ms mobile emulation). Script duration and cadence did not improve consistently, and no long frame was dropped. This is component-level diagnostic evidence, not a full-page cadence pass or physical-device performance.

For a targeted diagnostic (not an acceptance run), use `npm run perf:trace:scroll` on a built tree. It records eight seconds of Chromium tracing and saves the full trace under the ignored `.visual` directory. By default it traces desktop nested scrolling. Set `GLASS_TRACE_PROFILE=mobile-emulation` for the phone viewport, and optionally `GLASS_TRACE_SCENARIO=tab-interaction` or `dynamic-background`. Use a different `GLASS_TRACE_PATH` to preserve each raw trace. For frame gaps of 35 ms or more, the summary lists overlapping renderer/compositor work and whether a separate Node timer also paused. Overlap is a diagnostic clue, not proof of cause. Run tracing separately from standard sampling because it adds overhead.

### Investigating missed frames without changing the reference

Use `GLASS_TRACE_SCENARIO=blank-control` with the same `GLASS_TRACE_PROFILE` as the suspect workload. Change `GLASS_TRACE_PATH` per run, e.g.:

    GLASS_TRACE_PROFILE=desktop GLASS_TRACE_SCENARIO=blank-control GLASS_TRACE_PATH=.visual/blank.json npm run perf:trace:scroll
    GLASS_TRACE_PROFILE=desktop GLASS_TRACE_SCENARIO=tab-interaction GLASS_TRACE_PATH=.visual/tabs.json npm run perf:trace:scroll
    node --test scripts/test-stall-evidence.mjs

Run one Chromium workload at a time. `GLASS_TRACE_PORT` overrides loopback port 4212. Each raw trace now has a `.summary.json` sidecar with the exact production fingerprint, browser, all frame intervals, timestamp anchors, long gaps, timer observations and page workload checks. For the blank page the fingerprint identifies the comparison build, not a loaded application.

Check `anchorDriftMs` (CDP duration minus page marker duration) before interpreting fine-grained overlaps. For each ≥35 ms gap:

- `outsideBrowserOverlap` marks any overlap with a Node timer interval ≥35 ms; `timerOverdueOverlapMs` counts only the part *after* the expected 15 ms firing time, clipped to the gap. This distinguishes planned waiting from late delivery. A late timer is an independent observation, not proof of VM preemption.
- `main`, `script` and `compositor` give the longest overlapping trace events by elapsed time and by reported thread time. The latter includes Viz and in-process GPU threads. `ms` and `threadMs` describe each complete event; `overlapMs` is its wall-clock intersection with the gap. A missing thread measurement is null, not zero. `traceSpanMs` merges overlapping trace scopes rather than summing nested durations; `longestUncoveredMs` is the longest interval without such a scope. Neither measures actual CPU use or proves the thread was idle. Browser timing in a guest is not a host scheduler trace.
- `callbacks` separates URL-backed functions from unnamed-source functions named `step` or `onScroll` (probe candidates) and other functions. These labels are hints, not definitive attribution. Trace overhead changes results. Use `perf:demo` and `check:readiness` to compare unmodified timings against the reference.

### Reproduction on the form and tab-highlight build

A separate diagnostic run of the production gate on Chromium 158, build `d404779ad907391800aba10c215a508d3c2a4bef96ff61ff8c4305dacbcee7ae`, passed **3/6** workloads, still **HOLD**. Only the local preview port changed; the Linux timer/counter probe ran alongside the stock workloads. Desktop dynamic/scroll/tab worst intervals were 16.8/50.0/133.4 ms, with an individual one-second tab minimum of 52.99 fps. Mobile-emulated dynamic/scroll/tab maxima were 16.8/83.3/33.4 ms; the two blank controls measured 16.8/83.2 ms. These are diagnostic observations, not Android hardware results.

In a separate eight-second desktop trace, the tenth of 18 tab clicks overlapped a 66.7 ms rAF gap with no overdue external timer overlap. Chromium reported a 67.77 ms main frame that included 38.56 ms of layerization, 10.53 ms of painting and 10.21 ms of style updates. The 0.225 ms synchronous function call was part of a 6.83 ms animation-frame dispatch, not a total JavaScript measurement. The same-build desktop blank trace, taken before a cloud reconnect, had a 49.9 ms gap with 30.61 ms timer lateness overlap and a 43.69 ms Viz compositor task. These are not a paired speed comparison. They motivate investigating tab paint scope as well as external jitter rather than assuming all misses share one cause.

In the paired mobile-emulation traces the blank page reached 100.1 ms (86.02 ms timer lateness overlap), while the 1,483 px nested scroll had 50.1/66.7/83.3 ms gaps (36.35/57.38/57.63 ms overlaps). The longest main-thread event overlapping each of those three scroll gaps was at most 1.16 ms, although two also overlapped long compositor tasks. No overlap exempts a frame. `script` describes only traced `FunctionCall` events, not all JavaScript or microtask work.

### Earlier implementation experiments

The scroll investigation separated the fixed tab controls from the native scrollport and removed per-card optical and alpha layers from the stress tiles. In desktop CDP traces, the largest observed `Layerize` task changed from about 58 ms in the first candidate to about 19 ms in the flatter candidate. This did **not** establish a cadence pass; the VM delayed both Chromium and a separate Node timer during some of the same samples, and browser controls also showed stalls. The optional timer witness and guest CPU steal metrics are diagnostic only. No missed frame is removed from the reference check.

The layout matrix also found an input clipped by its narrow grid track and oversize, unused optical canvases on CSS controls. The demo now constrains the input, shares native light/dark theme state with the rest of the app, and omits those canvases in performance mode. The automated 320/393/768/1280 px matrix checks four sections in both themes; supplementary tests cover the title clear button, retained theme on reload, and keyboard and wheel scrolling.

The form-and-theme build before restoring the sticky scroller passed the responsive layout matrix but the historical cloud decision was **HOLD**: sustained rates ranged from 39.18 to 59.50 fps. Desktop nested scrolling was the worst sustained workload (39.18 fps, 133.3 ms largest gap); the desktop and mobile blank controls also had individual 49.9/66.6 ms gaps. A same-session alternating diagnostic did not show a repeatable benefit from turning per-tile content visibility back on, so it remains disabled.

An alternating desktop comparison (flat → sticky → sticky → flat) used the same Chromium session and 636 px scroll travel each time; the responsive/theme fixes were present in both builds. The flat tiles with an external fixed header measured 40.83 and 38.73 fps (116.7 and 133.2 ms worst gaps). Restoring the earlier sticky-in-scrollport layout and card styling measured 59.01 and 60.00 fps (83.4 and 16.8 ms), with nearby blank-control maxima of 16.8 ms for both sticky samples. CPU steal varied between samples, and several structural details changed together, so this identifies the stronger candidate rather than a single cause. The 83.4 ms sample is still a failure; the reference comparison is unchanged.

Two complete sticky-layout runs against the same build were marked **HOLD**. Desktop nested scrolling sustained 58.67 and 59.17 fps with worst gaps of 83.4 and 50.0 ms, respectively. The most difficult remaining scenario was desktop tab selection: 55.51 and 57.51 fps with long gaps of 166.7 and 116.7 ms. The second run passed two mobile workloads, not the whole suite. The later of these two samples is retained in the local diagnostics.

Range-tab selection now lives in a child component so selecting a tab does not invalidate its parent’s 30-card render. A desktop alternating probe used 14 tab changes per sample: parent-held state measured 58.51/60.00 fps (83.4/16.8 ms maximum); isolated state measured 59.50/57.68 fps (50.0/50.1 ms maximum). This does not establish a repeatable speedup. The full isolated-build report was marked **HOLD**: all workload averages were 57.84–59.34 fps, but the worst gaps were 83.3 ms on desktop tab selection and 150.1 ms on mobile-emulated nested scrolling. Blank controls also showed 66.7/49.9 ms gaps. No frame was excluded. Selection persistence, keyboard/wheel interaction, and narrow dark-mode behavior are covered by the browser regression.
