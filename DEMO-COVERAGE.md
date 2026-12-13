# Demo map

| Panel | Vue APIs used in the live showroom |
| --- | --- |
| Basics | `GlassButton`, `GlassActionButton`, `GlassBadge`, `GlassButtonGroup`, item, separator, text, `GlassTabs`, `GlassCounter`, clear and tinted `GlassCard` |
| Forms and gestures | `Switch`, `Checkbox`, `RangeSlider`, `GlassSlideToConfirm`, `GlassInput` with validation and clear button, asynchronous `GlassSearch`, `GlassSelect`, `GlassDateReel` |
| Layers and content | `GlassDropdownMenu`, `GlassMenu` with submenu, checkbox and radio rows, `GlassPopover` with nested menu, `GlassDialog` with nested select, `GlassAccordion`, `GlassToaster`, `GlassCarousel`, page `sweepPage` |
| Stress scene | 8 or 30 cards with real nested scroll, sticky tabs, changing background, some live and some stationary surfaces. Offscreen/hidden background work is paused. The default limits glass canvases to a few visible controls; full-glass mode disables that budget for stress testing. |
| Shared primitives exercised | `GlassLayer` via most glass controls, `GlassLens` via tabs and carousel controls, popup anchor and surface via menus, select and popover, `GlassSwap` via button labels. |

## Suggested manual checks on an Android or iOS phone

1. Drag the slide-to-confirm track short of its end, then release. Verify it goes back; repeat to the end and watch the pending and success states.
2. Drag the range slider gently and flick the switch in both directions. Try fast scrolling past the pressure scene.
3. Open the dialog, then its dropdown. Choose a value, close the dialog, and verify focus returns to its trigger.
4. Switch the stress panel to 30 cards, turn background motion on, and scroll the inner panel for several seconds. Repeat with motion off and with your device's reduced-motion preference.
5. Use a device's real browser for these checks; opening an HTML document as text in a file-preview app will not run JavaScript.
