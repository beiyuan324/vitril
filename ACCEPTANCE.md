# Acceptance checklist — performance-first Vue version

Rendering speed takes priority over pixel-level fidelity to React. Preserve core functionality and accessibility; simplify effects when necessary. Do not send interim archives or previews unless directly requested.

| Requirement | Acceptance |
| --- | --- |
| Vue implementation | Native Vue registry and the same 58 prerendered public URLs as React reference ce60ac1. No React runtime shipped. |
| All-component demo | Interactive standalone and production demo with keyboard/touch, nested layers, search, date controls and a 30-card animated nested-scrolling scene. |
| Core interaction | Run the production, offline, fallback, simulated touch, and dialog regression suite. Optional optical effects and exact appearance are not blockers if the functions still work. |
| Cloud cadence | Target 55–60 fps at the cloud browser’s nominal 60 Hz. Every desktop and mobile-emulated workload must independently pass the exact-build readiness check, including its one-second floor and worst-frame limit. |
| Physical Android | Deferred at the owner's request. The USB harness remains available. Do not count emulation as a physical-device pass. |
| Shipping | Iterate in the private Vue GitHub repository. Final delivery stays on hold while functional or measured performance gates are open. |

    npm ci
    npm run test:selfcheck
    npm run test:routes:reference
    npm run perf:demo
    npm run check:readiness

Reference-route testing requires the built pinned React sibling; it is not required for the self-check. The upstream gesture runner remains an optional comparison, not a pixel-parity or a 60 Hz acceptance test. See [Android real-device testing](ANDROID-TEST.md) for when a phone is available.

## Extended review after the initial repair

Start the ten-hour review window only after two full production cloud runs pass on the same build. Across the window, rotate through light and dark themes, 320–393 px mobile layouts, tablet and desktop layouts, keyboard focus and simulated touch, and complex components (nested overlays, asynchronous search, carousel and accordion, offline fallback, and 30-card scrolling). When a defect is fixed, rerun the affected test and recheck the exact new build against the cloud gate. Do not count VM contention, a passing average, or a single lucky run as proof of smoothness. At the end, re-run the full suite and record the tested revisions and any remaining limitations; if requirements are still unmet, continue fixing rather than accepting the release.

Run `npm run test:demo:layout` after the production build for the light/dark layout matrix. Set `GLASS_STYLE_SCREENSHOTS=1` to save viewport screenshots for manual style review; the automatic geometry checks are not a substitute for examining those screenshots.
