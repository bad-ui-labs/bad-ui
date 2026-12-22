# Baseline requirements

These are acceptance criteria for Bad UI controls. They describe intended
behavior, not a claim that components have shipped. The [constitution](constitution.md)
explains the goals and the [roadmap](../ROADMAP.md) tracks sequencing.

For each control, specify the task, value type, empty and reset values,
commit point and supported interactions. Reference the IDs below in its
specification and tests. Explain any inapplicable requirement, such as form
submission for a button that only triggers an action. Keep IDs stable.

## Functional requirements

See the [draft form control contract](component-contract.md) for interaction
semantics and shared verification scenarios.

| ID     | Required behavior                                                                                                             | Verification example                                                                                                                                                   |
| ------ | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001 | By default, users can deliberately reach every valid result in a finite sequence of actions without waiting for a lucky draw. | Select each digit from 0 to 9 on demand, then enter a predetermined number with repeated digits. If randomness is present, repeat with consistently unfavorable draws. |
| FR-002 | On commit, the displayed result and the value reported to the host agree.                                                     | Dial a phone number beginning with zero and verify the leading zero survives submission.                                                                               |
| FR-003 | Host writes update the control without echoing a user change.                                                                 | Set a value twice through the host and observe zero user change events.                                                                                                |
| FR-004 | A disabled control rejects user input, including a gesture already in progress. Host writes still work.                       | Disable mid-drag, release and press an arrow key. Verify no user commit, then set a value from the host.                                                               |
| FR-005 | Reset restores the specified reset state and cancels stale work.                                                              | Reset during an animation and wait past its expected end. Verify the reset value remains.                                                                              |
| FR-006 | Supported form integrations honor the host's validation and submission rules.                                                 | With a required field empty, verify the host reports invalid. Supply a valid value and check the submitted result.                                                     |
| FR-007 | Integrations that track touched state respect the host's focus semantics.                                                     | Move focus between internal parts, then outside the control. Verify the host sees the expected transition.                                                             |
| FR-008 | A newer host value takes precedence over an earlier pending interaction.                                                      | Set a new value during inertial motion. Verify the old animation cannot overwrite it.                                                                                  |

### Future exceptions to FR-001

Consider chance-based or deliberately unwinnable modes only after standard
controls have demonstrated reliable completion. Specify the opt-in setting,
the probability or failure rule and whether success is guaranteed. Test the
default path separately from forced success and failure cases where applicable.
For example, a dodging CAPTCHA might always escape at its highest setting.
This exception concerns the outcome only. Users must still be able to
understand the challenge, operate it and leave it.

## Non-functional requirements

| ID      | Required property                                                                                                                                    | Verification example                                                                                                                                                                                                    |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-001 | Public APIs have strict TypeScript types and documented value and event semantics.                                                                   | Compile a usage example in a strict consumer and verify an invalid value type is rejected.                                                                                                                              |
| NFR-002 | Provide accessible names, roles, values and errors, visible focus and keyboard operation without focus traps. Preserve feedback with reduced motion. | Use a keyboard and screen reader to choose a value, hear an error and correct it. Tab away and repeat with reduced motion enabled.                                                                                      |
| NFR-003 | Removing a control releases its listeners, timers and animation callbacks.                                                                           | Remove it mid-interaction, advance time and dispatch input. Verify no callbacks run and no events escape.                                                                                                               |
| NFR-004 | Each released control has repeatable tests for applicable behavior and failure cases.                                                                | Run the control's tests in a clean checkout, including interrupted interaction and reset where applicable.                                                                                                              |
| NFR-005 | Documented package entry points work outside the monorepo.                                                                                           | Install the packed artifact in a clean consumer and run the documented import without workspace aliases.                                                                                                                |
| NFR-006 | Adapt layout and input to supported devices, browsers and platforms. Keep actions reachable without hover or precise dragging.                       | Repeat the same task on a touch phone in both orientations and a desktop browser with a mouse and keyboard. At 200% zoom, verify controls and feedback remain visible and usable. Record platforms tested and any gaps. |

## Decisions still open

The architecture spike will test a Web Component against native forms and
Angular and React consumers. Compare direct use with adapters before deciding
which integrations to ship. A public core package, rendering library and
minimum framework versions remain open. Storybook is planned for interactive
examples and review. Its renderer and hosting are undecided.
