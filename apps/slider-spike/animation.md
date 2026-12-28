# Slingshot Slider motion trial

Run `pnpm storybook` from the workspace root and open
[Animation Playground](http://127.0.0.1:6006/?path=/story/controls-slingshot-slider--animation-playground).
This private experiment informs [#45](https://github.com/bad-ui-labs/bad-ui/issues/45).
The original stories still use the [spike specification](../../docs/specs/slingshot-slider-spike.md).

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

## Compare braking

Select **Slow finish**, then **Launch all**. Watch Energy loss with Pull
100%, Force 1.5 and loss 5%. Switch Braking or Deceleration and launch again.
With the default **Final segment** scope each run hits 100 at about 247 ms and lands at 5.

| Braking     | Deceleration | Time after impact | Total   |
| ----------- | ------------ | ----------------- | ------- |
| Constant    | 1×           | 380 ms            | 627 ms  |
| Constant    | 0.5×         | 760 ms            | 1007 ms |
| Exponential | 1×           | 879 ms            | 1126 ms |
| Exponential | 0.5×         | 1758 ms           | 2005 ms |

The first table uses the default Constant curve at 1×. Only Original ignores
all braking controls. In Final segment, Deceleration divides the duration of the final leg, preserving
the incoming speed and the landing. At 1× the base curve brakes uniformly.
Other multipliers redistribute braking over time. Exponential uses a
normalized exponential clock that approaches the target gradually and ends
at a finite time. Commit still happens at the end, even if the last few
pixels are hard to see. A full-loss hit has no remaining leg to retime.

### Compare scopes

Select Slow finish once, then switch scope between launches. Original always
uses the unscaled travel. The other lanes accelerate back to the anchor before braking.

| Scope                            | What changes                              | Energy loss hits | Landing |
| -------------------------------- | ----------------------------------------- | ---------------- | ------- |
| Final segment                    | Timing after the last reflection          | 1                | 5       |
| Entire flight                    | Timing from the anchor, including impacts | 1                | 5       |
| Entire flight + landing distance | Timing and stopping distance              | 3                | 71      |

The distance model divides signed travel by Deceleration before applying
impact losses. At 0.5×, 150 becomes 300. Each impact retains 95% of unused
travel, leaving 237.5, 130.625 and 29.09375 units respectively. The slider
finishes at 70.90625. This makes resistance part of aiming. The timing-only
model keeps the same target when tuning the animation. Exponential reshapes
time in both models without changing the selected distance.

For the multi-bounce preset at default settings, travel is 360. Reaching 100 spends 50. Half
of 310 remains, so the thumb travels 100 back to zero. Half of the remaining
55 gives 27.5. Round once to 28. A larger loss can lead to a **higher**
landing when less travel remains on a descending leg.

## Selected motion model

Use **Entire flight + landing distance** with **Exponential** as the basis
for the library implementation. Resistance affects aiming and the number of
reflections. The exponential clock gives the thumb a gradual finish.
Keep fine adjustment, Home and End exact regardless of resistance (FR-001).

The playground keeps its original defaults for repeatable comparisons.
Choose coefficients, public inputs and difficulty presets during the move to libraries.
The calculation uses normalized track units and a simplified braking model.
It does not measure pointer velocity or simulate an actual spring.

Run `pnpm test tests/flight.test.ts` for trajectory checks and
`pnpm storybook:test` for Chrome interactions on the static catalog.
