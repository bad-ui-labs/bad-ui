import { expect, test } from 'vitest';
import { experiment } from '../apps/slider-spike/experiment';
import { baseline } from '../apps/slider-spike/flight';

test('retains the original timing and uses distance for experimental launches', () => {
  const elastic = experiment(0);
  const pulls = [1, 10, 45, 90];
  const durations = pulls.map((pull) => elastic(50, Math.max(0, 50 - pull), pull).duration);

  expect(baseline(50, 49, 1).duration).toBe(500);
  expect(baseline(50, 0, 360).duration).toBe(900);
  expect(durations).toEqual([80, 201, 427, 532]);
  expect(elastic(50, 50, 0).duration).toBe(0);
});

test('visual compression changes neither the sampled path nor the landing', () => {
  const elastic = experiment(0)(50, 30, 80);
  const visual = experiment(0, 'stretch')(50, 30, 80);
  const samples = Array.from({ length: 101 }, (_, index) => index / 100);

  expect(visual.target).toBe(70);
  expect(visual.duration).toBe(elastic.duration);
  expect(samples.map((t) => visual.sample(t).position)).toEqual(
    samples.map((t) => elastic.sample(t).position),
  );
  expect(samples.some((t) => visual.sample(t).axisScale < 0.7)).toBe(true);
  expect(samples.every((t) => elastic.sample(t).axisScale === 1)).toBe(true);
});

test('visual stretch peaks at the anchor and fades as the thumb slows', () => {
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

test('energy loss compresses on each impact without changing the trajectory', () => {
  const plain = experiment(50)(50, 0, 360);
  const visual = experiment(50, 'bounce')(50, 0, 360);
  const samples = Array.from({ length: visual.duration + 1 }, (_, ms) => ms / visual.duration);

  expect(visual.target).toBe(plain.target);
  expect(visual.duration).toBe(plain.duration);
  expect(samples.map((t) => visual.sample(t).position)).toEqual(
    samples.map((t) => plain.sample(t).position),
  );

  for (const loss of [0, 50, 100]) {
    const flight = experiment(loss, 'bounce')(50, 0, 360);
    const frames = samples.map((t) => flight.sample(t).axisScale);
    const hits = frames.filter((scale, index) => scale < 0.8 && frames[index - 1] >= 0.8);

    expect(hits).toHaveLength(flight.turns);
  }
});

test('full loss recovers at rest and an exact stop without impact stays round', () => {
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
])('from %i travel %i with %i%% energy loss', (anchor, travel, loss, turns, target) => {
  const flight = experiment(loss)(anchor, 30, travel);

  expect(flight.turns).toBe(turns);
  expect(flight.target).toBe(target);
  expect(flight.sample(0).position).toBeCloseTo(30);
  expect(Math.round(flight.sample(1).position)).toBe(target);
});

test('frame cadence cannot change preview or landing, even for long pulls', () => {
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

test('FR-001 fine adjustment can aim at every step without crossing an edge', () => {
  for (const loss of [0, 50, 100]) {
    const plan = experiment(loss);

    for (let target = 0; target <= 100; target++) {
      const travel = target - 50;

      expect(plan(50, 50 - travel, travel).target).toBe(target);
    }
  }
});

test('rejects invalid loss settings before planning a path', () => {
  expect(() => experiment(50)(50, 0, Infinity)).toThrow(RangeError);

  for (const loss of [-1, 0.5, 101, NaN, Infinity]) {
    expect(() => experiment(loss)).toThrow(RangeError);
  }
});
