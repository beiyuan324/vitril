# Acceptance checklist — performance-first Vue version

Rendering speed takes priority over pixel-level fidelity to React. Preserve core functionality and accessibility; simplify effects when necessary. Do not send interim archives or previews unless directly requested.

| Requirement | Acceptance |
| --- | --- |
| Vue implementation | Native Vue registry and the same 58 prerendered public URLs as React reference ce60ac1. No React runtime shipped. |
| Core interaction | Run the production component and dialog regression suites. Optional optical effects and exact appearance are not blockers if the functions still work. |
| Shipping | Iterate in the private Vue GitHub repository. Require the extended review, functional and accessibility checks, and no unresolved material UI defects. Report sync status separately. |

    npm ci
    npm run test:selfcheck
    npm run test:routes:reference

Reference-route testing requires the built pinned React sibling; it is not required for the self-check. The upstream gesture runner remains an optional comparison, not a pixel-parity or a 60 Hz acceptance test.

## Ten-hour repair and review

Log the start, stage times, revisions, build fingerprints, fixes and remaining gaps. A single run is not a ten-hour review. Across the window, rotate through light and dark themes, 320–393 px mobile layouts, tablet and desktop layouts, keyboard focus and simulated touch, and complex components (nested overlays, asynchronous search, carousel and accordion). When a defect is fixed, rerun the affected test and compare performance on the exact new build where relevant. Do not count VM contention, a passing average, or a single lucky run as proof of smoothness. At the end, re-run the full suite and record the tested revisions and any remaining limitations; if requirements are still unmet, continue fixing rather than accepting the release.
