# Accessibility and responsive interaction

[Issue #26](https://github.com/bad-ui-labs/bad-ui/issues/26) covers the
[comparison page](index.html) and both renderers. Run
`pnpm --filter slider-spike e2e` from the root with Chrome installed.
The [interaction tests](slider.e2e.ts), [accessibility tests](accessibility.e2e.ts)
and [native form tests](native.e2e.ts) run together.

## Chrome on macOS

| Requirement | Check and result                                                                                                                                                                                                          |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001      | With reduced motion, Home and repeated Shift+Right followed by Enter reach all 101 integer values at each of the five forces.                                                                                             |
| NFR-002     | The rails expose slider roles, distinct names, bounds 0–100, orientation and committed value. End previews 100 while 50 remains invalid. Enter commits 100 immediately under reduced motion and clears the minimum error. |
| NFR-002     | The keyboard focus outline is visible. Tab visits Decrease, Launch and Increase. Only the next Tab marks the field touched. The native form also focuses the invalid rail on submission.                                  |
| NFR-006     | In 360×800 and 800×360 viewports, mouse and emulated touch drags of one fifth of the track reach 70 from 50 on both axes without horizontal page overflow.                                                                |
| NFR-006     | At 200% browser zoom, a 1280 px window provides 640 CSS pixels. Both sliders reach 51 using Increase and Launch without horizontal page overflow.                                                                         |

The zoom test uses an isolated Chrome profile and checks the effective viewport
and device pixel ratio. Chrome preference storage is version-specific. The
separate CSS zoom test covers reconnecting a control. The touch test uses
Chrome's input emulation. Physical touch devices, mobile screen readers,
Safari and Firefox remain unverified.

## Shadow DOM trade-offs

Both renderers remove the rail's tabindex and disable the internal buttons
synchronously when disabled, including before Lit renders its next update.
Disabling clears existing focus. Tab, pointer clicks and focus() cannot move
focus back to the disabled rail. It remains exposed as a disabled slider.
Read-only keeps the rail focusable and blocks editing.

Vanilla and Lit both use open shadow roots. A document rule changes the
ordinary Reset both button but leaves internal buttons unchanged. This
isolates the controls from host resets. It also blocks ordinary theme
selectors. Shared custom properties or explicitly exposed parts could allow
targeted styling. Light DOM would allow direct selectors at the cost of
protecting internal layout from host CSS.

With rail focus, document.activeElement identifies the host and
shadowRoot.activeElement identifies the rail. A light DOM button is directly
visible to document focus queries. Use focus-exit for touched state. The
native trial explicitly forwards focus to the rail. A stable focus method
would spare framework adapters from querying private markup.

The error and instructions share the rail's shadow root so local
aria-describedby references resolve. The minimum of 60 is a validation rule,
not the lower bound of the slider. The comparison uses static demo labels and
minimums. Framework-specific validation and dynamic label APIs need separate
integration work.

## Screen reader coverage

Playwright checked computed names and descriptions, roles and DOM states.
No VoiceOver, NVDA or TalkBack speech was verified. Screen reader support
remains unconfirmed, particularly for the unusual arrow direction and
preview announcements during dragging.

For a manual pass, run `pnpm --filter slider-spike dev`. With a screen reader
enabled, focus each rail and check its name, 50, the minimum error and key
instructions. Compare the spoken preview after End with the committed value.
Cancel with Escape, then repeat and confirm with Enter. Check for duplicate
or stale announcements, verify that the error clears and Tab out through
the buttons. Repeat with the native form and verify error focus after Submit.
