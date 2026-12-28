# Slingshot Slider accessibility and responsive checks

[Issue #49](https://github.com/bad-ui-labs/bad-ui/issues/49) covers the Lit
library element. Run `pnpm exec nx run components:e2e` from the repository
root with Google Chrome installed. The [accessibility suite](../../libs/components/tests/accessibility.pw.ts)
and [interaction suite](../../libs/components/tests/slider.pw.ts) use the built package.

## Chrome results

Test environment: headless Google Chrome 159.0.8154.113 on macOS 26.6.2
(Apple silicon). Playwright supplied keyboard, mouse and emulated touch input.

- **FR-001, NFR-002.** Both axes support keyboard aiming, precise steps,
  cancellation and launch. With a committed value of 50 and a forecast of
  100, Chrome exposed a slider named Volume with value 50, its orientation,
  instructions and custom error. A separate polite status held the preview.
  Clearing the error removed it from the description. Reduced motion kept
  feedback and committed without waiting for a flight.
- **FR-004, FR-007.** Tab moved from the rail through Decrease, Launch and
  Increase with visible outlines. Only leaving the control emitted a focus
  exit. Disabling discarded the aim and removed all internal tab stops.
- **NFR-003.** Removing and reinserting the control during motion cleared
  the preview. Advancing beyond the old deadline produced no stale commit.
- **NFR-006.** Both axes accepted touch drags and separate button taps
  at 320 × 640 and 640 × 320 CSS pixels. A fresh Chrome profile at 200%
  zoom reported a 640 CSS pixel viewport in a 1280 pixel window. A 160px
  field kept its error and button labels within bounds. The circular thumb
  and dashed target aligned within half a CSS pixel of expected positions
  without an offset shadow.

## Defects reproduced and corrected

A long unbroken error took 330px in a 240px field. The Launch label also
overflowed at 160px. Feedback now wraps and the action row wraps before
shrinking the label. Chrome's forced-colors emulation painted the track
and thumb white against white. Both now use the user's system text color
against the canvas. The dashed forecast and numeric status distinguish the
target independently of color.

## Remaining manual checks

No physical touch device or screen reader was tested. Chrome's accessibility
tree confirms exposed semantics only. Speech, announcement timing and
interaction modes remain unverified. Safari, Firefox and mobile browsers
also remain unverified.

1. With VoiceOver or NVDA, focus the named rail. Check that the committed
   value, axis, instructions and error are understandable. Aim, cancel,
   launch and clear the error. Listen for repeated or stale announcements.
2. On physical iOS and Android devices, repeat in portrait and landscape
   with and without a screen reader. Verify scrolling near the rail, drag
   cancellation, button-only completion and readable feedback at 200% zoom.
3. Record the OS, browser, device, assistive technology versions and outcomes
   before extending support claims.
