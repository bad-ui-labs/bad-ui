# Slingshot Slider comparison fixture

**Architecture spike · [Issue #21](https://github.com/bad-ui-labs/bad-ui/issues/21)**

Pull away from the desired value and release to launch the thumb. One numeric
control exercises pointer capture, keyboard input, motion interruption and form
updates without calendar or text parsing. The spike compared Vanilla and Lit.
[ADR-0003](../decisions/0003-component-architecture.md) selects Lit for the
first library component. See the [library proposal](slingshot-slider.md) for current behavior.

## Shared fixture

Use a horizontal track by default, with an optional vertical orientation.
The fixture has an integer range of 0–100, step 1, initial and reset value 50,
and no empty value. The proposed force multiplier is 1 by default. Test
positive finite values from 0.25 to 4. These settings describe the experiment,
not a published API.

- Horizontal increases to the right. Pull left to launch right.
- Vertical increases upward. Pull down to launch up.
- Show the committed position as an anchor, the pull as a stretched band and
  the predicted landing as a hollow marker with a number. Mark each reflecting
  edge with a turn arrow and show the return direction. Keep the marker at the
  final value throughout flight. Do not rely on color alone.

## Distance and reflection

Measure pointer displacement from press to release along the active axis.
Normalize by the distance between the two extreme thumb centers. For a track
of length L, signed pull P is 100 × (startX − currentX) / L horizontally or
100 × (currentY − startY) / L vertically. Capture the pointer and allow virtual
pull beyond the track. Do not clamp the pull to the available space behind the thumb.

1. Multiply P by the force multiplier. Do not cap the signed travel.
   Measure travel from the committed anchor. Pointer speed has no effect.
2. Move toward the chosen edge. If travel remains at the edge, reverse direction
   and spend the remainder one for one. Repeat until exhausted. An exact stop
   on an edge needs no turn. An outward launch from an edge turns immediately.
3. Round the final position once to the nearest step, with ties toward 100.
   Use the same calculation for preview and landing. Never feed intermediate
   animation frames back into the calculation.

For a 200 px track, pull 40 px left or down from the press point (P = +20).

| Start | Force | Travel | Path          | Landing |
| ----- | ----- | ------ | ------------- | ------- |
| 50    | 0.5   | +10    | 50 → 60       | 60      |
| 50    | 1     | +20    | 50 → 70       | 70      |
| 50    | 2.5   | +50    | 50 → 100      | 100     |
| 50    | 4     | +80    | 50 → 100 → 70 | 70      |

Also test P = +45 at ×4 (50 → 100 → 0 → 30), P = −20 at ×4
(50 → 0 → 30), P = +60 at ×4 (50 → 100 → 0 → 90) and P = +90
at ×4 (50 → 100 → 0 → 100 → 0 → 10).
Run each case in both orientations.

## Interaction and form behavior

Follow the [shared contract](../component-contract.md). The spike uses a
commit on landing so a flight can be cancelled. A landing is still pending
even when its predicted value is known.

1. Press captures the current value. During pull, update `previewValue` when
   the predicted step changes. Keep `value` and the form at the anchor.
2. Release starts an interruptible flight from the visible pulled position.
   Use 500 ms through 200 units of travel, then add 2.5 ms per extra unit.
   Retract to the anchor, then follow the computed path. Allocate time by distance
   across both segments. With reduced motion, land immediately. Indicate a return
   to the starting value even when motion is skipped.
3. On landing, clear the preview and report one commit if the value changed.
   A zero pull or return to the anchor emits no change. Never commit at a bounce.
4. Escape or pointer cancellation cancels the interaction. A new press during
   flight cancels it and starts from the last commit. Submission during flight
   uses the last committed value. Release capture on release or cancellation.

Keyboard arrows pull in the pressed direction by 1% of the track per press
(Left/Down launches toward higher values). Apply the same force and bounces.
Shift + arrows adjust the predicted landing by one step (Right/Up increases).
Home and End select the limits. Provide tappable minus and plus controls for
the same fine adjustment without dragging. Enter, Space or a Launch button
confirms the preview. Escape or leaving the whole control before launch discards
it. Internal focus moves do not mark the field touched. Expose the committed
value and orientation to assistive technology and label the preview separately.

## Acceptance checks

- FR-001–002: reach every step via fine adjustment at every tested force.
  Verify the paths above, event counts and unchanged form value during flight.
- FR-003–005 and FR-008: in separate runs, write 10, disable, or reset halfway
  through a flight from 50 to 70. After 500 ms expect 10, 50 and 50 respectively,
  no stale commit and no preview. Disabling mid-pull also cancels capture.
- FR-006–007: with a host minimum of 60, verify 50 remains invalid during
  preview and 70 becomes valid on landing. Verify focus exit separately.
- NFR-002, NFR-003 and NFR-006: exercise keyboard, touch, zoom, reduced motion
  and removal mid-flight. Check that no late callbacks update a removed control.

## Outside the comparison

Exclude randomness, difficulty presets, sound, live form updates, configurable
bounce losses and public packaging. Compare both renderers with identical
geometry, input traces, timing and shared math. Record deviations before
using either prototype for framework integration.
