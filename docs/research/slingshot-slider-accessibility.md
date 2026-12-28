# Slingshot Slider accessibility and responsive checks

[Issue #49](https://github.com/bad-ui-labs/bad-ui/issues/49) covers the Lit
library element. Run `pnpm exec nx run components:e2e` from the repository
root after [browser setup](../../CONTRIBUTING.md#components-library). The [accessibility suite](../../libs/components/tests/accessibility.pw.ts)
and [interaction suite](../../libs/components/tests/slider.pw.ts) use the built package.

## Desktop browser results

On macOS 26.6.2 (Apple silicon), the built library passed 43 cases in
Google Chrome 159.0.8154.113 and 42 each in Playwright Firefox 162.0.1 and
WebKit 27.2. All three ran headlessly. The shared suite covers form
submission, upgrade, keyboard and pointer input, touch taps, forced colors
and reduced motion. Chrome adds a profile-based browser zoom test and uses
the DevTools protocol for accessibility tree inspection and touch drags.

- **FR-001, NFR-002.** Both axes support keyboard aiming, precise steps,
  cancellation and launch. With a committed value of 50 and a forecast of
  100, Chrome exposed a slider named Volume with value 50, its orientation,
  instructions and custom error. A separate polite status held the preview.
  Clearing the error removed it from the description. Reduced motion kept
  feedback and committed without waiting for a flight.
- **FR-004, FR-007.** Keyboard focus moved from the rail through Decrease,
  Launch and Increase with visible outlines. WebKit on macOS needed Option+Tab
  to include native buttons. Only leaving the control emitted a focus
  exit. Disabling discarded the aim and removed all internal tab stops.
- **NFR-003.** Removing and reinserting the control during motion cleared
  the preview. Advancing beyond the old deadline produced no stale commit.
- **NFR-006.** Both axes accepted drags and separate touch taps at 320 × 640
  and 640 × 320 CSS pixels. Chrome used touch drags, Firefox and WebKit used
  mouse drags. A fresh Chrome profile at 200%
  zoom reported a 640 CSS pixel viewport in a 1280 pixel window. A 160px
  field kept its error and button labels within bounds. The circular thumb
  and dashed target aligned within half a CSS pixel of expected positions
  without an offset shadow.

## Defects reproduced and corrected

On the white fixture, the original track had 1.35:1 contrast and the pull
band had 1.94:1 against the track. The default palette now meets the
[3:1 non-text contrast threshold](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
for these adjacent colors. The browser regression checks computed colors
without rounding. Ratios below are rounded for display.

| Adjacent colors                        | Contrast |
| -------------------------------------- | -------: |
| Track against white                    |   3.18:1 |
| Pull band against white                |  10.12:1 |
| Pull band against track                |   3.18:1 |
| Purple thumb against its white outline |   7.39:1 |

The thumb and anchor have a 2px outline to separate them from both rail
fills. Custom host backgrounds and color overrides need separate checks.

A long unbroken error took 330px in a 240px field. The Launch label also
overflowed at 160px. Feedback now wraps and the action row wraps before
shrinking the label. Chrome's forced-colors emulation painted the track
and thumb white against white. Both now use the user's system text color
against the canvas. The dashed forecast and numeric status distinguish the
target independently of color.

## Remaining manual checks

No physical touch device or screen reader was tested. Chrome's accessibility
tree confirms exposed semantics only. Speech, announcement timing and
interaction modes remain unverified. Playwright WebKit coverage does not
establish results for Apple Safari or physical mobile browsers.

1. With VoiceOver or NVDA, focus the named rail. Check that the committed
   value, axis, instructions and error are understandable. Aim, cancel,
   launch and clear the error. Listen for repeated or stale announcements.
2. On physical iOS and Android devices, repeat in portrait and landscape
   with and without a screen reader. Verify scrolling near the rail, drag
   cancellation, button-only completion and readable feedback at 200% zoom.
3. Record the OS, browser, device, assistive technology versions and outcomes
   before extending support claims.
