# Shared form control contract

**Draft for the architecture spike.** This document describes observable
behavior across renderers and form integrations. The names below describe
concepts. Specific event names, classes and package boundaries remain open.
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

| Elastic slider example          | value | previewValue | Host notification |
| ------------------------------- | ----- | ------------ | ----------------- |
| Idle                            | 50    | absent       | None              |
| Drag                            | 50    | 85           | Optional preview  |
| Release while still oscillating | 50    | 72           | Optional preview  |
| Settle                          | 67    | absent       | One commit of 67  |

Interaction starts from idle. On release, commit immediately if the result
is known. Otherwise enter a settling phase until the result is determined.
Decorative motion must not delay a commit. Clear the preview on commit or
cancellation and return to idle. A cancelled gesture preserves the last value.
Notify the host once per changed result. Returning to the original value
does not produce a duplicate change.

## Interruptions and availability

Cancel pending work before applying a host write, reset or interaction lock.
Release pointer capture and invalidate stale callbacks. No old animation may
overwrite a newer value, even if it completes after the control is enabled again.

- **Host write:** display the supplied value immediately without echoing a user
  change. The host controls its own notifications and form flags.
- **Reset:** use the host's reset value when supplied, otherwise restore the
  default. Clear transient state without emitting a user commit.
- **Disabled:** prevent user edits and focus, retain the committed value and
  accept host writes. Exclude disabled fields from native submission.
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
Chance-based exceptions follow the separate FR-001 policy and are outside
this spike.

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

## Questions for the spike

- Which events expose preview and commit without double notifications?
- Would an opt-in live update mode belong in the control or an adapter?
  How would cancellation work after the host has observed a live update?
- How should submission during settling and a second gesture during motion behave?
- Which scenarios merit reusable contract tests after the first implementation?

Defer global configuration, shared base classes and a public core package
until a concrete use case justifies them.
