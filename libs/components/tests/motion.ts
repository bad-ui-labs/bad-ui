import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { planFlight } from '../dist/slingshot-slider/motion.js';
import { makeRange } from '../dist/slingshot-slider/range.js';

test('FR-001 decimal steps and midpoint ties are exact', () => {
  const range = makeRange({ min: -0.5, max: 0.5, step: 0.1 })!;

  assert.equal(range.snap(-0.25), -0.2);
  assert.equal(range.snap(0.25), 0.3);
  assert.equal(range.snap(0.1 + 0.2), 0.3);
  assert.equal(range.snap(-0), 0);
  assert.equal(range.snap(-1), -0.5);
  assert.equal(range.snap(1), 0.5);
  assert.equal(makeRange({ min: 0, max: 1, step: 0.3 }), undefined);
  assert.equal(makeRange({ min: 0, max: 1, step: 1e-18 }), undefined);
  assert.equal(makeRange({ min: 0, max: 1e-6, step: 1e-7 })?.at(3), 3e-7);
});

test('FR-001 rejects interior collisions even when both endpoint steps are distinct', () => {
  const min = 10000000000000002;
  const max = 10000000000000006;

  assert.equal(makeRange({ min, max, step: 1 }), undefined);
  assert.equal(makeRange({ min: -max, max: -min, step: 1 }), undefined);
  assert.equal(makeRange({ min, max: max + 4, step: 2 })?.count, 4);
  assert.equal(makeRange({ min: 1, max: 2 ** 53, step: 1 })?.count, Number.MAX_SAFE_INTEGER);
});

test('FR-001 precise aiming reaches every step at both settings limits', () => {
  for (const step of [1, 0.1]) {
    const range = makeRange({ min: 0, max: 100, step })!;

    for (const force of [0.25, 4]) {
      for (const deceleration of [0.25, 1.5]) {
        for (let i = 0; i <= range.count; i++) {
          const target = range.at(i);
          const position = range.position(target);
          const plan = planFlight(
            50,
            (position - 50) / force,
            { force, deceleration, energyLoss: 100 },
            position,
          );

          assert.equal(range.landing(plan.end), target);
          assert.equal(range.indexOf(target), i);
        }
      }
    }
  }
});

const cases = [
  // anchor, pull, force, resistance, loss, hits, landing
  [50, 20, 1, 1, 20, 0, 70],
  [50, -20, 1, 1, 20, 0, 30],
  [50, 90, 4, 1, 50, 2, 27.5],
  [50, 100, 1, 1, 0, 1, 50],
  [50, -90, 4, 1, 0, 4, 90],
  [50, 50, 1, 1, 100, 0, 100],
  [50, 100, 1.5, 0.5, 5, 3, 70.90625],
  [0, -20, 1, 1, 50, 1, 10],
  [100, -20, 1, 1, 0, 0, 80],
  [100, 20, 1, 1, 100, 1, 100],
  [50, 1000000, 1, 1, 0, 10000, 50],
  [50, 0, 1, 1, 20, 0, 50],
];

for (const [anchor, pull, force, deceleration, energyLoss, hits, landing] of cases) {
  test(`FR-002 from ${anchor} pull ${pull} at ×${force} with ${energyLoss}% loss`, () => {
    const plan = planFlight(anchor, pull, { force, deceleration, energyLoss });
    const before = plan.sample(plan.duration / 2);

    for (let i = 0; i <= 100; i++) {
      const frame = plan.sample((plan.duration * i) / 100);

      assert.ok(frame.position >= -1e-8 && frame.position <= 100 + 1e-8);
      assert.ok(Number.isFinite(frame.scale));
    }

    assert.deepEqual(plan.sample(plan.duration / 2), before);
    assert.equal(plan.sample(0).position, plan.from);
    assert.equal(plan.turns, hits);
    assert.equal(plan.end, landing);
    assert.equal(plan.sample(plan.duration).position, landing);
    assert.equal(plan.sample(plan.duration + 180).scale, 1);
  });
}

test('a full-loss impact recovers after landing while an exact stop stays round', () => {
  const settings = { force: 1, deceleration: 1, energyLoss: 100 };
  const hit = planFlight(50, 80, settings);
  const stop = planFlight(50, 50, settings);

  assert.equal(hit.sample(hit.duration).scale, 0.65);
  assert.equal(hit.sample(hit.duration + 180).scale, 1);
  assert.equal(stop.sample(stop.duration).scale, 1);
});
