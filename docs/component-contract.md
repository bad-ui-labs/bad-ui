# Shared form control contract

This contract describes observable behavior across the Web Component and
its form integrations. See the [architecture](architecture.md) for ownership.
The names below describe concepts. Public event and class names remain open.
See the [constitution](constitution.md) and [baseline requirements](requirements.md).

## Who receives a change?

The host is the consumer that owns or observes the field. It might be a
parent component, a form model or a native HTML form. A commit reports the
user's choice to the host. It does not submit the form or send a request.

- **Angular:** the adapter reports the commit to the form control. The form
  decides when to apply it under its configured update policy.
- **React:** a controlled parent receives a callback and supplies the accepted
  value back through props. An uncontrolled field keeps its own value.
- **HTML:** the field updates its submission value. A later form submission
  uses that value if the field is eligible for submission.

## Value and interaction

Each control specifies its value type, empty value, equality rule, reset
behavior and commit point. Preserve valid values such as zero and empty strings.

- `value` is the last committed value or the latest value supplied by the host.
- `previewValue` is a tentative result during an interaction. Controls without
  intermediate states can omit it. Distinguish an absent preview from a valid
  empty value such as `null`.
- `defaultValue` supplies the reset baseline when the host provides no override.

**By default, only a commit updates the form.** A parent can observe previews
separately, for example to display a moving slider label. A preview alone
must not trigger a form value change, validation request or dirty transition.

During settling, submission uses the last committed value. On landing or
host write, synchronize the value, native submission entry and validity
before notifying observers, including listeners for a cleared preview.
If a controlled parent rejects a commit, restore its accepted value silently
even when the bound property has not changed.

| Elastic slider example          | value | previewValue | Host notification |
| ------------------------------- | ----- | ------------ | ----------------- |
| Idle                            | 50    | absent       | None              |
| Drag                            | 50    | 85           | Optional preview  |
| Release while still oscillating | 50    | 72           | Optional preview  |
| Settle                          | 67    | absent       | One commit of 67  |

Commit on release when release makes the result final. If the result is
undetermined or the interaction remains cancellable, enter settling instead.
For example, Slingshot Slider predicts the landing on release, but the user
can still cancel the flight. Keep the previous commit until landing.
Decorative motion such as restoring the thumb's shape after impact must
never delay a commit or reopen the interaction.

Clear the preview on commit or cancellation and return to idle.
A cancelled gesture preserves the last value.
Notify the host once per changed result. Returning to the original value
does not produce a duplicate change.

## Interruptions and availability

Cancel pending work before applying a host write, reset or interaction lock.
Release pointer capture and invalidate stale callbacks. No old animation may
overwrite a newer value, even if it completes after the control is enabled again.

- **Host write:** display the supplied value immediately without echoing a user
  change. The host controls its own notifications and form flags. An explicit
  same-value write or reset must still interrupt motion. Where a binding skips
  equal values, provide a command or signal that conveys the interruption.
- **Related inputs:** when a value or reset baseline depends on a new range,
  use the control's atomic update operation if available. For example, slider
  adapters call [`configure()`](specs/slingshot-slider.md#atomic-configuration)
  once per related update. Normalize against the accepted new range. A rejected
  transaction leaves the ongoing interaction untouched. Standalone value
  writes retain the immediate interruption behavior above.
- **Reset:** use the host's reset value when supplied, otherwise restore the
  default. Clear transient state without emitting a user commit.
- **Disabled:** clear existing focus and prevent keyboard, pointer and
  programmatic focus synchronously. Block edits, retain the committed value
  and accept host writes. Exclude disabled fields from native submission.
- **Read-only, where supported:** prevent user edits while retaining focusability,
  host writes and normal submission eligibility.
- **Removal:** release listeners, observers, timers and animation resources.
  Reconnecting must not duplicate handlers or revive an interrupted gesture.

## Focus, validation and accessibility

Treat the control as one focus boundary. Moving between its internal parts
does not count as leaving it. Report a boundary exit separately from a value
commit. Adapters translate it to the host's touched semantics. The host owns
dirty, touched, pending and business validation state.

The control enforces interaction constraints and exposes applicable built-in
constraints and errors. The integration connects these to the host's validation
and submission rules. A commit can be invalid, for example an incomplete
phone number. Preserve the entered value so the user can correct it.

Provide an accessible name, role, value, errors and visible focus. Support
keyboard completion and exit, touch and pointer input, responsive layout and
reduced motion. Preserve feedback when motion is reduced. Apply NFR-002,
NFR-003 and NFR-006 across supported environments.

## Optional difficulty

Offer difficulty levels only when they change a meaningful part of the
interaction. For example, a slider could vary its damping. Document the
default and supported levels per control. Every standard level must preserve
the value domain, deliberate completion, accessibility and form semantics.
Chance-based exceptions follow the separate FR-001 policy.

## Shared verification scenarios

Run applicable scenarios against the same control in each host. Record both
the visible result and the sequence of notifications. Explain any exclusions.

| Requirement | Scenario and expected result                                                                                           |
| ----------- | ---------------------------------------------------------------------------------------------------------------------- |
| FR-001      | Reach a chosen value twice at every supported difficulty without relying on luck.                                      |
| FR-002      | Drag from 50 through 85 and settle at 67. Observe one commit of 67. Cancel a second drag and verify 67 remains.        |
| FR-003      | Write 0 twice from the host. The display shows 0 and no user change is emitted.                                        |
| FR-004      | Disable mid-drag, release and press an arrow key. No edit commits. A host write still updates the display.             |
| FR-005      | Reset during settling. Wait past the animation deadline and verify the reset value persists.                           |
| FR-006      | Submit an empty required field, correct the error and verify the submitted value matches the commit.                   |
| FR-007      | Move focus between internal parts and then outside. Only the exit signals a boundary blur to the adapter.              |
| FR-008      | Write 10 while the slider is moving toward 67. Wait for pending callbacks and verify 10 remains without a late commit. |

## Integration checks

Repeat the scenarios in each supported host. Check the native form entry
inside the preview-clear callback, interrupt a flight with the current value,
reject a controlled change and try to refocus a disabled field immediately.
Define gesture replacement in each component specification.
Any future live update mode needs explicit cancellation semantics.

Before shipping each framework integration, test the actual adapter and
form-associated element together in a native form in a browser.

The [Slingshot Slider browser suite](../libs/components/tests/slider.pw.ts)
checks the standalone Lit element in Chrome, Firefox and WebKit. Run it with
`pnpm exec nx run components:e2e`. Angular and React still need the combined
checks below with their own form models. Include internal focus transfers
and one boundary exit (FR-007) to verify when the adapter marks a field touched.

- **Reset (FR-003, FR-005, FR-008).** Give the element a default of 50 and
  the host a reset value of 25. Start at 75. Exercise both a native reset
  button and the framework reset API, first at rest and then during flight.
  After the original flight deadline, the model and display must still show
  25, `FormData` must contain one entry of `"25"` for the field, and the
  preview must be clear. Neither reset may emit a user commit.
- **Disabled (FR-004, FR-006).** Disable the field through both the host
  and an enclosing `fieldset`. Test both orders of clearing the flags. While
  either remains set, reject input and focus, accept host writes and omit
  the field from `FormData`. Once both clear, restore interaction and submit
  the latest value once.
- **Validation (FR-006).** Test a built-in constraint owned by the element
  and a business rule owned by the host. Fail each independently, then both.
  If normalization prevents every intrinsic failure, use an explicit
  element error instead, as in the [slider validation checks](specs/slingshot-slider.md#validation-checks).
  Verify native validity reflects the element error and the framework
  blocks submission for either failure. Correcting one error must preserve
  the other. Correct both and verify submission succeeds.
- **Changes and submission (FR-002, FR-003, FR-006).** For a named, enabled
  slider, verify one `FormData` entry with the previous value during flight
  and the accepted value after landing. A changed landing reports one user
  change. Writing the accepted value back reports none.
