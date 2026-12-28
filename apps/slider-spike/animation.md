# Slingshot Slider motion trial

Run `pnpm storybook` from the workspace root and open
[Animation Playground](http://127.0.0.1:6006/?path=/story/controls-slingshot-slider--animation-playground).
This private experiment informs [#45](https://github.com/bad-ui-labs/bad-ui/issues/45).
The original stories still use the [spike specification](../../docs/specs/slingshot-slider.md).

## Compare the same gesture

Pick a preset or adjust **Pull**. The orange band shows the stretch from
50 and the dashed ring shows the predicted landing. The thumb stops at the
edge after 50% pull, but the remaining pull still counts toward travel.
Try **One bounce** to see different targets with the same stretch.
Press **Launch all** to release the prepared thumbs. Each replay starts at 50 and clears
the event counters. Positive pull means left or down. Change the axis, force
or loss and replay. The strips above the tracks describe the shared launch.
Drag a thumb or use the keyboard to explore an individual lane. Its preview
and value describe that interaction. **Reset all** interrupts every lane.
Reduced motion skips the animation and preserves the landing.

| Preset       | Pull × force | Original     | Elastic and Visual impact | Energy loss at 50% |
| ------------ | ------------ | ------------ | ------------------------- | ------------------ |
| Tiny         | 1 × 1        | 51 in 500 ms | 51 in 80 ms               | 51 in 80 ms        |
| Short        | 10 × 1       | 60 in 500 ms | 60 in 201 ms              | 60 in 201 ms       |
| Long         | 45 × 1       | 95 in 500 ms | 95 in 427 ms              | 95 in 427 ms       |
| One bounce   | 20 × 4       | 70 in 500 ms | 70 in 450 ms              | 85 in 385 ms       |
| Multi-bounce | 90 × 4       | 10 in 900 ms | 10 in 911 ms              | 28 in 602 ms       |

These are planned durations, rounded to milliseconds. Actual display timing
depends on the next browser frame.

## What changes

- **Original** traverses the visible stretch and signed travel at constant
  speed with the original 500 ms minimum.
- **Elastic** accelerates from the pulled position to the anchor and then
  brakes at a constant rate. The free duration in milliseconds is 45 times
  the square root of the visible stretch plus absolute travel, with an 80 ms
  minimum for nonzero launches. Short gestures finish sooner. Fast impacts
  can be easy to miss.
- **Visual impact** stretches the thumb along the track by up to 35% as
  speed rises. The perpendicular scale is reciprocal to preserve area.
  At a reflecting edge the thumb compresses instead. It returns to a circle
  at rest. The center, timing, preview and committed value match Elastic.
- **Energy loss** reduces the remaining stopping distance at each impact.
  With constant braking this distance is proportional to kinetic energy.
  Losing half the energy retains about 71% of the incoming speed. The launch
  uses the same initial force. Less remaining travel also shortens the flight.
  With 0% loss the path matches Elastic. With 100% loss the first hit stops
  the thumb. Ending exactly at an edge requires no reflection.
  Compression recovers over 180 ms. Any remaining recovery after landing
  changes only the shape and never delays the commit. Reduced motion skips it.

For a long slowdown after one hit, try Pull 100%, Force 1.5 and loss 5%.
The thumb reaches 100 after about 247 ms, then brakes for another 380 ms
before landing at 5. Loss controls the remaining distance at impact.
There is no independent braking duration control.

For the multi-bounce preset, travel is 360. Reaching 100 spends 50. Half
of 310 remains, so the thumb travels 100 back to zero. Half of the remaining
55 gives 27.5. Round once to 28. A larger loss can lead to a **higher**
landing when less travel remains on a descending leg.

## Decision for review

Compare Tiny and Short first, then One bounce and Multi-bounce. Decide
whether the faster response feels right, whether compression helps identify
a turn and whether the changed target is worth the extra aiming complexity.
Keep these choices separate. No default or public setting is approved here.
The calculation uses normalized track units and a simplified braking model.
It does not measure pointer velocity or simulate an actual spring.

Run `pnpm test tests/flight.test.ts` for trajectory checks and
`pnpm storybook:test` for Chrome interactions on the static catalog.
