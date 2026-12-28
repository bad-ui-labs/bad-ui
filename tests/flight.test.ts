import { expect, test } from 'vitest';
import { experiment } from '../apps/slider-spike/experiment';
import {
  baseline,
  type Flight,
  type FlightFrame,
  type Trajectory,
} from '../apps/slider-spike/flight';

test('retains the original timing and uses distance for experimental launches', (): void => {
  const elastic = experiment(0);
  const pulls = [1, 10, 45, 90];
  const durations = pulls.map((pull): number => elastic(50, Math.max(0, 50 - pull), pull).duration);

  expect(baseline(50, 49, 1).duration).toBe(500);
  expect(baseline(50, 0, 360).duration).toBe(900);
  expect(durations).toEqual([80, 201, 427, 532]);
  expect(elastic(50, 50, 0).duration).toBe(0);
});

test('visual compression changes neither the sampled path nor the landing', (): void => {
  const elastic = experiment(0)(50, 30, 80);
  const visual = experiment(0, 'stretch')(50, 30, 80);
  const samples = Array.from({ length: 101 }, (_, index): number => index / 100);

  expect(visual.target).toBe(70);
  expect(visual.duration).toBe(elastic.duration);
  expect(samples.map((t): number => visual.sample(t).position)).toEqual(
    samples.map((t): number => elastic.sample(t).position),
  );
  expect(samples.some((t): boolean => visual.sample(t).axisScale < 0.7)).toBe(true);
  expect(samples.every((t): boolean => elastic.sample(t).axisScale === 1)).toBe(true);
});

test.each([0, 100])('only outward launches compress at edge %i', (edge): void => {
  const plan = experiment(0, 'stretch');
  const inward = edge === 0 ? 20 : -20;

  expect(plan(edge, edge, inward).sample(0).axisScale).toBeGreaterThanOrEqual(1);
  expect(plan(edge, edge, -inward).sample(0).axisScale).toBeCloseTo(0.65);
  expect(plan(50, 50, edge - 50).sample(0.99).axisScale).toBeGreaterThanOrEqual(1);
});

test('lossless impact recovery continues across a near-edge landing', (): void => {
  const plan = experiment(0, 'bounce');
  const flight = plan(50, 37.25, 51);
  const landing = flight.sample(1);

  expect(landing.position).toBe(99);
  expect(landing.axisScale).toBeLessThan(1);
  expect(flight.sample(0.999999).axisScale).toBeCloseTo(landing.axisScale);
  expect(flight.recoveryScale?.(0)).toBe(landing.axisScale);
  expect(flight.recoveryScale?.(180)).toBe(1);
  expect(plan(50, 0, 50).recoveryScale).toBeUndefined();
});

test.each([90, 99, 100])(
  'whole-flight braking never speeds up before a %i%% loss',
  (loss): void => {
    for (const curve of ['constant', 'exponential'] as const) {
      const flight = experiment(loss, 'bounce', { curve, scope: 'flight', deceleration: 1.5 })(
        50,
        0,
        360,
      );
      let previous = 0;
      let speed = Infinity;

      for (let ms = 0; ms < flight.duration; ms++) {
        const position = flight.sample(ms / flight.duration).position;
        const delta = position - previous;

        if (previous >= 50 && delta >= 0) {
          expect(delta).toBeLessThanOrEqual(speed + 1e-9);

          speed = delta;
        }
        previous = position;
      }
    }
  },
);

test('visual stretch peaks at the anchor and fades as the thumb slows', (): void => {
  const visual = experiment(0, 'stretch');
  const long = visual(50, 5, 45);
  const tiny = visual(50, 49, 1);
  const peak = long.sample(0.5).axisScale;

  expect(long.sample(0).axisScale).toBe(1);
  expect(long.sample(0.25).axisScale).toBeLessThan(peak);
  expect(peak).toBeGreaterThan(1.15);
  expect(peak).toBeLessThanOrEqual(1.35);
  expect(long.sample(0.75).axisScale).toBeLessThan(peak);
  expect(long.sample(1).axisScale).toBe(1);
  expect(tiny.sample(0.5).axisScale).toBeLessThan(1.01);
});

test('energy loss compresses on each impact without changing the trajectory', (): void => {
  const plain = experiment(50)(50, 0, 360);
  const visual = experiment(50, 'bounce')(50, 0, 360);
  const samples = Array.from(
    { length: visual.duration + 1 },
    (_, ms): number => ms / visual.duration,
  );

  expect(visual.target).toBe(plain.target);
  expect(visual.duration).toBe(plain.duration);
  expect(samples.map((t): number => visual.sample(t).position)).toEqual(
    samples.map((t): number => plain.sample(t).position),
  );

  for (const loss of [0, 50, 100]) {
    const flight = experiment(loss, 'bounce')(50, 0, 360);
    const frames = samples.map((t): number => flight.sample(t).axisScale);
    const hits = frames.filter((scale, index): boolean => scale < 0.8 && frames[index - 1] >= 0.8);

    expect(hits).toHaveLength(flight.turns);
  }
});

test('full loss recovers at rest and an exact stop without impact stays round', (): void => {
  const plan = experiment(100, 'bounce');
  const flight = plan(50, 30, 80);

  expect(flight.sample(1)).toEqual({ position: 100, axisScale: 0.65 });
  expect(flight.recoveryScale?.(90)).toBeCloseTo(0.9125);
  expect(flight.recoveryScale?.(180)).toBe(1);
  expect(plan(50, 0, 50).recoveryScale).toBeUndefined();
});

test.each([
  // anchor, signed travel, loss %, hits, landing
  [50, 50, 50, 0, 100],
  [100, 20, 50, 1, 90],
  [0, -20, 100, 1, 0],
  [50, 80, 0, 1, 70],
  [50, 80, 50, 1, 85],
  [50, -80, 50, 1, 15],
  [50, 80, 100, 1, 100],
  [50, 150, 50, 1, 50],
  [50, 360, 50, 2, 28],
  [50, 360, 0, 4, 10],
])('from %i travel %i with %i%% energy loss', (anchor, travel, loss, turns, target): void => {
  const flight = experiment(loss)(anchor, 30, travel);

  expect(flight.turns).toBe(turns);
  expect(flight.target).toBe(target);
  expect(flight.sample(0).position).toBeCloseTo(30);
  expect(Math.round(flight.sample(1).position)).toBe(target);
});

test('frame cadence cannot change preview or landing, even for long pulls', (): void => {
  for (const loss of [0, 1, 50, 100]) {
    const flight = experiment(loss)(50, 0, 1000000);
    const before = flight.sample(0.75);

    for (const fps of [30, 60, 120]) {
      for (let frame = 0; frame < fps; frame++) {
        const position = flight.sample(frame / fps).position;

        expect(position).toBeGreaterThanOrEqual(0);
        expect(position).toBeLessThanOrEqual(100);
      }
    }

    expect(flight.sample(0.75)).toEqual(before);
    expect(Math.round(flight.sample(1).position)).toBe(flight.target);
  }
});

test('FR-001 fine adjustment can aim at every step without crossing an edge', (): void => {
  for (const loss of [0, 50, 100]) {
    const plan = experiment(loss);

    for (let target = 0; target <= 100; target++) {
      const travel = target - 50;

      expect(plan(50, 50 - travel, travel).target).toBe(target);
    }
  }
});

for (const curve of ['constant', 'exponential'] as const) {
  test(`${curve} retimes impacts independently from landing distance (FR-002)`, (): void => {
    const settings = { curve, deceleration: 0.5 };
    const final = experiment(5, 'bounce', settings)(50, 0, 150);
    const flight = experiment(5, 'bounce', { ...settings, scope: 'flight' })(50, 0, 150);
    const distance = experiment(5, 'bounce', { ...settings, scope: 'distance' })(50, 0, 150);

    expect(flight).toMatchObject({ target: 5, turns: 1 });
    expect(distance).toMatchObject({ target: 71, turns: 3 });
    expect(flight.sample(100 / flight.duration)).toEqual(final.sample(100 / final.duration));
    expect(flight.sample(247 / flight.duration).position).toBeLessThan(
      final.sample(247 / final.duration).position,
    );

    for (const plan of [flight, distance]) {
      const frames = Array.from({ length: 10001 }, (_, i): FlightFrame => plan.sample(i / 10000));
      const hits = frames.filter(
        (frame, i): boolean => frame.axisScale < 1 && frames[i - 1]?.axisScale === 1,
      );

      expect(hits).toHaveLength(plan.turns);

      for (const hit of hits) {
        expect(Math.min(hit.position, 100 - hit.position)).toBeLessThan(0.5);
      }

      expect(Math.round(plan.sample(1).position)).toBe(plan.target);
    }
  });

  test(`${curve} preserves full-loss recovery and mirrored landings`, (): void => {
    for (const scope of ['flight', 'distance'] as const) {
      const settings = { curve, scope, deceleration: 0.5 };
      const full = experiment(100, 'bounce', settings)(50, 100, -150);
      const elastic = experiment(0, 'plain', settings)(50, 100, -150);

      expect(full.sample(1)).toMatchObject({ position: 0, axisScale: 0.65 });
      expect(full.recoveryScale?.(180)).toBe(1);
      expect(elastic.target).toBe(scope === 'flight' ? 100 : 50);
    }
  });

  test(`${curve} slows continuously after the same impact at every setting`, (): void => {
    const original = experiment(5, 'bounce')(50, 0, 150);

    for (const deceleration of [0.25, 0.5, 0.75, 1, 1.25, 1.5]) {
      const flight = experiment(5, 'bounce', { curve, deceleration })(50, 0, 150);
      const at = (ms: number): FlightFrame => flight.sample(ms / flight.duration);
      const frames = Array.from(
        { length: 101 },
        (_, index): number => at(247 + ((flight.duration - 247) * index) / 100).position,
      );
      const speeds = frames.slice(1).map((position, index): number => frames[index] - position);

      expect(at(246).position).toBeCloseTo(original.sample(246 / original.duration).position, 8);
      expect(at(247).axisScale).toBeLessThan(1);
      expect(
        speeds.every(
          (speed, index): boolean => speed >= 0 && (!index || speed <= speeds[index - 1]),
        ),
      ).toBe(true);
      expect(flight.target).toBe(5);
      expect(frames.at(-1)).toBeCloseTo(5);
    }
  });
}

test('braking leaves full-loss stops and earlier reflections untouched', (): void => {
  const slow = { curve: 'exponential', deceleration: 0.5 } as const;
  const normal = experiment(50, 'bounce')(50, 0, 360);
  const delayed = experiment(50, 'bounce', slow)(50, 0, 360);
  const full = experiment(100, 'bounce', slow)(50, 30, 80);

  expect(delayed.duration).toBeGreaterThan(normal.duration);
  expect(delayed.target).toBe(normal.target);
  expect(full.duration).toBe(230);
  expect(full.sample(1)).toEqual({ position: 100, axisScale: 0.65 });

  for (const ms of [169, 300, 380]) {
    expect(delayed.sample(ms / delayed.duration).position).toBeCloseTo(
      normal.sample(ms / normal.duration).position,
    );
  }
});

test('rejects invalid loss settings before planning a path', (): void => {
  expect((): Flight => experiment(50)(50, 0, Infinity)).toThrow(RangeError);

  for (const loss of [-1, 0.5, 101, NaN, Infinity]) {
    expect((): Trajectory => experiment(loss)).toThrow(RangeError);
  }
});
