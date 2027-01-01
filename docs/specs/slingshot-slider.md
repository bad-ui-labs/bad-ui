# Slingshot Slider

**Library specification · [#45](https://github.com/bad-ui-labs/bad-ui/issues/45)**

Pull away from the desired value and release to launch the thumb. For precise
control, adjust the target one step at a time and press Launch.

## Decisions and feedback

Build one form-associated Lit element following [ADR-0003](../decisions/0003-component-architecture.md)
and the [control contract](../component-contract.md). Angular and React adapters
use the same element. A browser import registers the control automatically.
Keep the [original comparison](slingshot-slider-spike.md) in the private apps.
Its linear timing and fixed range belong to that fixture.

| Prototype feedback                                      | Expected library behavior                                                                                                                                                          |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Release sometimes snapped back or started at the anchor | Capture the pointer. Launch from the visible pull position. Indicate a return even when the value stays unchanged.                                                                 |
| Support both axes, variable force and long throws       | Allow virtual pull beyond the edge. Reflect until travel runs out without a fixed bounce limit.                                                                                    |
| Arrows should pull the band                             | Separate aiming from precise adjustment. Preserve every step independently of force and braking.                                                                                   |
| The thumb looked oval at rest                           | Center a circle without an offset shadow. Stretch along the axis at speed, compress on impact and recover over 180 ms even at zero or full loss.                                   |
| Short throws felt slow and long throws stopped abruptly | Use distance-aware timing and the selected **Entire flight + landing distance** with **Exponential** timing from the [animation experiment](../../apps/slider-spike/animation.md). |
| Disabled controls suggested dragging                    | Remove the drag cursor, block focus and cancel pending work synchronously.                                                                                                         |
| Improve source and test readability                     | Separate motion from rendering. Follow the [readability guidelines](../../CONTRIBUTING.md#readability) in implementation and tests.                                                |

## Element API

Implement the element in [#47](https://github.com/bad-ui-labs/bad-ui/issues/47)
under `libs/components/src/slingshot-slider`.

```html
<bad-slingshot-slider
  name="volume"
  aria-label="Volume"
  min="0"
  max="100"
  step="1"
  value="50"
  force="1"
  deceleration="1"
  energy-loss="20"
  orientation="horizontal"
></bad-slingshot-slider>
```

| DOM property           | Type                         | Behavior                                                                                                                                            |
| ---------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `min`, `max`, `step`   | `number`                     | Defaults 0, 100, 1. Finite decimals with min < max and a positive step that divides the range exactly.                                              |
| `showPrediction`       | `boolean`                    | Defaults to true. Set `show-prediction="false"` to hide landing hints.                                                                              |
| `defaultValue`         | `number`                     | The `value` attribute supplies the initial and reset value. If absent, snap the midpoint. Updating the baseline alone preserves the current commit. |
| `value`                | `number`                     | Current commit, initially the baseline. Numeric equality. Zero is valid. No empty state. Property writes preserve the baseline.                     |
| `previewValue`         | readonly `number \| null`    | Predicted step during aiming and flight. Idle is `null`.                                                                                            |
| `force`                | `number`                     | 1, finite from 0.25 to 4.                                                                                                                           |
| `deceleration`         | `number`                     | 1, finite from 0.25 to 1.5. Lower values extend travel.                                                                                             |
| `energyLoss`           | `number`                     | 20, integer percentage from 0 to 100 per impact. Attribute `energy-loss`.                                                                           |
| `orientation`          | `'horizontal' \| 'vertical'` | Horizontal by default. Right and up increase the value.                                                                                             |
| `name`                 | `string`                     | Empty by default. Only named, enabled fields contribute a form entry.                                                                               |
| `disabled`, `readOnly` | `boolean`                    | Both false. Boolean attributes `disabled` and `readonly`.                                                                                           |

For invalid configuration settings, keep the last valid settings or use
defaults on initialization. Ignore non-finite value writes.
Clamp finite values to the range and snap to the nearest step from min,
breaking ties upward. Range changes normalize the commit and baseline silently.
Changing range, orientation or motion settings cancels pending work.
Expose `focus(options?: FocusOptions): void` and `reset(): void`.

Defer difficulty presets to the library move. Pull, curve
and scope selectors remain playground controls. Decide package paths and
adapter signatures in their respective integration work.

### Atomic configuration

Use `configure(update: SliderConfiguration): boolean` to change the range
and its dependent values in one synchronous operation. Angular and React
adapters must collect related inputs from one render and call this method
once with the raw numbers, regardless of binding order.

```ts
interface SliderConfiguration {
  min?: number;
  max?: number;
  step?: number;
  value?: number;
  defaultValue?: number;
}

const accepted = slider.configure({
  min: 200,
  max: 210,
  step: 5,
  value: 205,
  defaultValue: 200,
});
```

1. Start with the accepted configuration. Include any pending range writes
   from the [range batch](#atomic-range-updates), then apply the supplied
   fields. Explicit fields win, including zero. Consume the pending batch
   on either outcome so its queued callback cannot replay it.
2. Validate the complete range and require every supplied number to be
   finite. On failure, return `false` and discard the entire update. Restore
   any staged attributes. Keep the previous range, commit, baseline, form
   entry and active interaction intact. Emit no events.
3. On success, snap the raw value and baseline independently against the
   **new** range exactly once. For omitted values use the prior commit and
   baseline respectively. A changed range or an explicit `value` (even the
   same value) cancels pending interaction. A baseline-only update leaves
   the current commit and flight alone.
4. Publish the range, commit, baseline, form entry and validity together
   before notifying listeners of a cleared preview. Return `true` without
   emitting a user `change`. No intermediate clamped value is observable.

Individual `value` and `defaultValue` writes still apply immediately against
the active range, even while range fields are pending. They do not join a
range batch retroactively. Use `configure()` whenever they depend on a new range.

#### Acceptance checks for HTML, Angular and React

Start each case with a named slider at 75, baseline 25 and range (0, 100, 1).
For adapters, exercise the corresponding bindings in one render.

- **FR-003, FR-005, FR-006.** Apply the example above with values first and
  again with range fields first. Both orders yield 205 immediately and one
  form entry of `"205"`. Reset restores 200. Repeat with only `defaultValue: 205`
  alongside the new range. Expect commit 200 and reset to 205. No user change.
- **FR-003, FR-008.** During flight, repeat the example with step 3. Expect
  rejection, unchanged preview and original flight, and no partial writes
  after the microtask. Repeat with a valid range and a non-finite baseline.
- **FR-002, FR-008.** Stage `min = 200`, then call the example without `min`
  during flight. The preview-clear listener sees 205 and baseline 200.
  Wait past the queued update and original landing. Expect no stale commit.
- **FR-003, FR-008.** During separate flights, write `value = 75` directly
  and call `configure({ value: 75 })`. Both cancel synchronously without
  a user change. Calling `configure({ defaultValue: 0 })` alone preserves
  the flight and makes the next reset restore zero.

### Atomic range updates

Validate the initial `min`, `max` and `step` attributes together, using defaults
for omitted fields. After initialization, the first range write queues a
microtask. Collect property and attribute writes until that microtask runs.
The last write to each field wins. Removing an attribute requests its default.
Keep the active range and form value unchanged while staging range changes.
This automatic batch covers only `min`, `max` and `step`.

- Validate the complete candidate once, using the active range for unchanged
  fields. On success, apply all three settings together. For a changed range,
  cancel pending interaction and normalize the current value and reset baseline
  independently against the new range. Synchronize the display, submission
  value and validity before notifying preview listeners. Emit no user change.
- On rejection, restore the last accepted properties and corresponding
  attribute values, including previously absent attributes. On invalid initial
  configuration use the default range and remove invalid range overrides.
  Discard rejected writes. Preserve the current value, baseline and interaction.

**FR-003, FR-005, FR-006.** Start at (0, 100, 1) with value 75 and baseline 25.
Write (200, 210, 5) synchronously in every assignment order, restarting the
fixture each time. After the microtask, expect (200, 210, 5), value 200,
one named form entry of `"200"` and no change event. Write 205 and reset to
verify the baseline is 200. Then set the step attribute to 3 and the max
property to 211 together. After rejection, verify the previous attributes
and properties, value and baseline are intact. A later max-only write of
220 succeeds with step 5.

### Decimal steps and prediction visibility

```html
<bad-slingshot-slider
  name="gain"
  aria-label="Gain"
  min="-0.5"
  max="0.5"
  step="0.1"
  value="0.2"
  show-prediction="false"
></bad-slingshot-slider>
```

Evaluate divisibility and ties in decimal arithmetic. Index steps from min
using integers. Require a safe integer step count and distinct adjacent
values representable as JavaScript numbers. Derive each value from its index
to avoid drift from repeated additions. Normalize negative zero to zero.
Use the snapped number for equality, preview, events and ARIA. Serialize it
with a decimal point where needed and no floating-point noise in FormData.

The `show-prediction` attribute uses explicit string values. Only `"false"`
hides the prediction. Removing the attribute restores the default. The DOM
property accepts a boolean. When hidden, omit the numeric forecast, landing
marker, turn hints and predictive announcements. Keep the anchor, pull,
committed value, focus and landing feedback available. Toggling visibility
mid-gesture preserves the aim, flight, `previewValue` and event sequence.
Hosts can still observe `preview-change`.

## Aiming and landing

1. Capture one pointer. Ignore extra pointers and zero-length tracks. For
   thumb-center travel length L, pull is 100 × (startX − currentX) / L
   horizontally or 100 × (currentY − startY) / L vertically. Clamp only the
   visible thumb. Show the anchor and band. When prediction is enabled, show
   the numeric forecast, hollow landing marker and turn directions without
   relying on color alone.
2. Work on a normalized 0–100 track. Signed travel is
   `pull × force / deceleration`, independent of pointer speed. At each edge
   retain `1 − energyLoss / 100` of unused distance and reverse. Full loss stops
   there. An outward start hits immediately. An inward start or exact stop
   has no impact.
3. Map the final position back to the configured range and snap once.
   Use the same result for forecast and landing. Release capture and accelerate
   from the visible thumb to the anchor. Apply exponential timing across the
   remaining flight, including reflections. Reduced motion lands immediately.
4. The forecast remains cancellable until landing. This flight is the slider's
   settling phase under the shared contract. Decorative recovery never delays
   a commit. A zero pull or return to the anchor emits no change.

Plain arrows pull 1% in the pressed direction per press. Shift+Right/Up
and plus increase the prediction (or commit if idle) by one step.
Shift+Left/Down and minus decrease it. Home and End aim at min and max.
Clamp precise commands and bypass distance scaling. Enter, Space or Launch
confirms an aim. Escape cancels. Losing pointer capture alone keeps the
drag active. Follow the same pointer outside the control until release
and launch once from its final position. Pointer cancellation, window blur,
disable and reset discard the pull without a commit. A move reporting
zero buttons does not end the gesture. If release is missed, discard the
stale pull on a new primary press of the same pointer type and accept
the new gesture normally.
Leaving before keyboard launch discards the aim.
Leaving during flight allows landing. A new press replaces a flight from
the last commit. Ignore further aim commands during flight.

## Events and forms

Custom events bubble across the shadow boundary and are non-cancelable.

| Event            | Detail           | When                                                                                   |
| ---------------- | ---------------- | -------------------------------------------------------------------------------------- |
| `preview-change` | `number \| null` | Once per changed prediction and once when an existing preview clears.                  |
| `change`         | `number`         | Once after preview clear on a changed user landing. No live input or duplicate change. |
| `focus-exit`     | `number`         | Current commit when focus leaves the whole control. Internal moves emit nothing.       |

Synchronize the commit, ElementInternals submission string and validity
before preview-clear listeners run. A synchronous host override wins.
Never restart old motion or report a superseded value. Host writes, including
same-value writes, cancel without echo. Native reset and `reset()` restore
the baseline. Explicit host reset values take precedence. Release capture
and clear transient feedback on cancellation.

Expose a named slider with visible focus, orientation, min, max and committed
ARIA value. Announce visible forecasts separately. Label the buttons and associate
errors with the field. The host owns touched state and business validation.
Normalization enforces range and step. With no empty state, required cannot
fail. Support `setCustomValidity`, `checkValidity` and `reportValidity`.
Preserve explicit errors until cleared. Read-only retains focus and submission.
Either a disabled fieldset or local disabled state excludes submission, clears
focus and blocks refocus until both clear. Both modes accept host writes.

### Validation checks

For FR-006, the slider cannot produce an intrinsic range, step or missing-value
error. In the [shared integration checks](../component-contract.md#integration-checks),
substitute `setCustomValidity("Blocked")` for that failure. Independently
enforce a host minimum of 60. Repeat in native HTML, Angular and React.

| Committed value | Custom error | Native validity | Host minimum | Submission |
| --------------- | ------------ | --------------- | ------------ | ---------- |
| 50              | Clear        | Valid           | Fails        | Blocked    |
| 70              | Set          | Invalid         | Passes       | Blocked    |
| 50              | Set          | Invalid         | Fails        | Blocked    |
| 70              | Clear        | Valid           | Passes       | Allowed    |

Start with both failures. Clear the error with `setCustomValidity("")` and
verify the host rule still blocks submission. Repeat from both failures,
land at 70 and verify the native error persists. Clear it and submit once.
The host checks its own rule even when native validity passes.

## Library acceptance examples

Start each row at 50 on a 200 px track with the defaults unless noted.
Repeat positive pulls left horizontally and down vertically. Reverse both
directions for negative pulls. Compare each forecast with the final value.

| Requirement            | Reproduction                                                                                                          | Expected observation                                                                                                   |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| FR-001, FR-002         | Pull 40 px positive, then repeat from 50 with a negative pull.                                                        | +20 lands at 70, −20 at 30. One change per throw.                                                                      |
| FR-001, FR-002, FR-006 | In the gain example, press plus and Launch. Reset.                                                                    | Preview and commit 0.3, submit one `"0.3"`, then restore 0.2 silently.                                                 |
| FR-003                 | With min −0.5, max 0.5 and step 0.1 write −0.25, then 0.25.                                                           | Snap to −0.2 and 0.3 without user changes. Reject step 0.3 for this span.                                              |
| FR-002, NFR-002        | Aim at 70. Hide prediction while aiming, restore it during flight.                                                    | Hints disappear and reappear. Preview stays 70 until cleared. No extra events. Commit 70 once.                         |
| FR-002                 | Pull 180 px positive at force 4, loss 50%.                                                                            | Travel 360. After 100 retain 155, after 0 retain 27.5. Preview and land at 28.                                         |
| FR-002                 | Pull 200 px positive at loss 0%.                                                                                      | 50 → 100 → 50. Clear preview and show return without change.                                                           |
| FR-001, NFR-002        | Left or Down twice, then Enter. Repeat with reduced motion.                                                           | Preview 51 then 52, commit 52. Same event order.                                                                       |
| FR-001                 | Range −10 to 10, step 2, start 0. At both force and braking limits use plus twice, Home, End, minus.                  | Predictions 2, 4, −10, 10, 8. Launch commits 8. Reach every step without dragging.                                     |
| FR-003, FR-005, FR-008 | During separate flights to 70 write 10, write 50, reset with baseline 25 or press Escape. Wait beyond landing.        | Respectively 10, 50, 25, 50. No pending preview or user change.                                                        |
| FR-004, FR-006         | Disable during drag, release, write 0, then re-enable.                                                                | No capture or focus while disabled. Form entry absent until enabled, then exactly one `"0"`.                           |
| FR-006                 | Name the field volume. Require ≥60 in the host. Inspect FormData in flight and in the landing preview-clear listener. | Invalid 50 during flight, valid 70 by the callback. An independent custom error still blocks submission until cleared. |
| FR-007, NFR-002        | Tab from rail to plus to Launch and then out.                                                                         | One boundary exit. Internal moves preserve the aim.                                                                    |
| NFR-003, NFR-004       | Remove during flight and reconnect twice. Replay with different frame intervals.                                      | No stale callbacks, duplicate listeners or frame-dependent result.                                                     |
| NFR-001, NFR-005       | Type-check properties and event details in a strict consumer of the packed control.                                   | No workspace aliases, manual registration or framework dependency.                                                     |
| NFR-006                | Repeat both axes with touch, narrow layout and 200% zoom.                                                             | Track, marker, labels and non-drag controls remain usable.                                                             |
