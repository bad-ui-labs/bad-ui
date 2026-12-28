import { brakingClock, type Braking } from './braking';
import { baseline, reflect, type Flight, type FlightFrame, type Trajectory } from './flight';

interface Leg {
  start: number;
  direction: number;
  speed: number;
  until: number;
}

// In normalized time a stopping distance D corresponds to speed sqrt(D).
// A leg covers t * (2 * speed - t). At each edge we retain a fraction
// of the unused stopping distance (kinetic energy under constant braking).
function dampedPath(
  anchor: number,
  travel: number,
  retention: number,
): { legs: Leg[]; turns: number; end: number; elapsed: number } {
  const legs: Leg[] = [];
  let start = anchor;
  let direction = Math.sign(travel);
  let remaining = Math.abs(travel);
  let elapsed = 0;
  let turns = 0;

  while (remaining > 0) {
    const edge = direction > 0 ? 100 : 0;
    const beyond = Math.max(0, remaining - Math.abs(edge - start));
    const speed = Math.sqrt(remaining);

    elapsed += speed - Math.sqrt(beyond);
    legs.push({ start, direction, speed, until: elapsed });
    if (!beyond) {
      return { legs, turns, end: start + direction * remaining, elapsed };
    }
    turns++;
    remaining = beyond * retention;
    start = edge;
    direction *= -1;
  }

  return { legs, turns, end: start, elapsed };
}

function positionAt(legs: Leg[], time: number, end: number): number {
  let previous = 0;

  for (const leg of legs) {
    if (time < leg.until) {
      const local = time - previous;

      return leg.start + leg.direction * local * (2 * leg.speed - local);
    }
    previous = leg.until;
  }

  return end;
}

// Half the maximum stretch at 0.4 track units per millisecond.
// Blend into compression at the edge instead of stacking both effects.
function thumbScale(speedPerMs: number, impact = 0): number {
  const squared = speedPerMs ** 2;
  const stretch = squared / (squared + 0.4 ** 2);

  return 1 + 0.35 * (stretch * (1 - impact) - impact);
}

function compression(anchor: number, travel: number, unfolded: number): number {
  const edge = Math.round(unfolded / 100) * 100;
  const edgeDistance = (edge - anchor) * Math.sign(travel);
  const outward = travel > 0 ? anchor === 100 : anchor === 0;
  const crosses =
    (edgeDistance > 0 || (edgeDistance === 0 && outward)) && edgeDistance < Math.abs(travel);

  return crosses ? Math.max(0, 1 - Math.abs(unfolded - edge) / 12) : 0;
}

const recoveryMs = 180;

// Recover in wall-clock time even when little or no travel remains after impact.
function recover(msAfterHit: number): number {
  const progress = Math.min(1, Math.max(0, msAfterHit / recoveryMs));

  return 1 - 0.35 * (1 - progress) ** 2;
}

/** The spike accepts whole percentages so every lossy path shrinks by at least 1% per impact. */
export function experiment(
  lossPercent: number,
  effect: 'plain' | 'stretch' | 'bounce' = 'plain',
  braking: Braking = { curve: 'constant', deceleration: 1 },
): Trajectory {
  if (!Number.isInteger(lossPercent) || lossPercent < 0 || lossPercent > 100) {
    throw new RangeError('Energy loss must be an integer from 0 to 100');
  }

  const { scope = 'final', deceleration } = braking;

  if (!Number.isFinite(deceleration) || deceleration < 0.25 || deceleration > 1.5) {
    throw new RangeError('Deceleration must be between 0.25 and 1.5');
  }

  return (anchor, from, launch, precise): Flight => {
    const resistance = scope === 'distance' && !precise ? deceleration : 1;
    const travel = launch / resistance;

    if (!Number.isFinite(travel)) throw new RangeError('Travel must be finite');
    if (!travel) return baseline(anchor, from, travel);
    const speed = Math.sqrt(Math.abs(travel));
    const stretch = Math.abs(anchor - from);
    // Match the speed at the anchor after accelerating from rest.
    const retract = stretch / speed;
    const path = lossPercent ? dampedPath(anchor, travel, (100 - lossPercent) / 100) : null;
    const elapsed = retract + (path?.elapsed ?? speed);
    // D = v² / (2a). Scale the time unit with distance to keep launch speed fixed.
    const freeDuration = 45 * Math.sqrt(stretch + Math.abs(launch));
    const launchSpeed = Math.sqrt(Math.abs(launch));
    const launchTime = stretch / launchSpeed + launchSpeed;
    const originalMs =
      scope === 'distance' && elapsed > 0
        ? (Math.max(80, freeDuration) * elapsed) / (launchTime * Math.sqrt(resistance))
        : Math.max(80, Math.round((freeDuration * elapsed) / launchTime));
    const peakSpeed = (2 * speed * elapsed) / originalMs;
    const turns = path?.turns ?? baseline(anchor, from, travel).turns;
    const end = path?.end ?? reflect(anchor + travel);
    // The final leg starts at the anchor or the last reflecting edge.
    const lastDirection = Math.sign(travel) * (turns % 2 ? -1 : 1);
    const lastStart = turns === 0 ? anchor : lastDirection > 0 ? 0 : 100;
    const lastLeg = Math.sqrt(Math.abs(end - lastStart));
    const interval = scope === 'final' ? lastLeg : elapsed - retract;
    const intervalMs = elapsed ? originalMs * Math.min(1, interval / elapsed) : 0;
    // Distance already accounts for resistance. Applying it twice would distort speed.
    // A truncated flight has less time to slow down. Limit the clock's
    // initial acceleration to the underlying rate of speed loss.
    const maxDeceleration = 1 + interval / (2 * speed);
    const clock = brakingClock(originalMs, intervalMs, {
      curve: braking.curve,
      deceleration:
        scope === 'distance'
          ? 1
          : scope === 'flight'
            ? Math.min(deceleration, maxDeceleration)
            : deceleration,
    });
    const duration = clock.duration;
    const impacts =
      effect === 'bounce' && path
        ? path.legs
            .slice(0, turns)
            .reverse()
            .map((leg): number =>
              clock.timeAt(elapsed ? originalMs * ((retract + leg.until) / elapsed) : 0),
            )
        : [];
    // Lossless motion unfolds into a straight path. Invert its distance
    // equation for the latest crossed edge without allocating a leg per hit.
    const firstEdge = travel > 0 ? 100 - anchor : anchor;
    const losslessHit = (covered: number): number | undefined => {
      if (effect !== 'bounce' || !turns || covered < firstEdge) return undefined;
      const index = Math.min(turns - 1, Math.floor((covered - firstEdge) / 100));
      const remaining = Math.abs(travel) - (firstEdge + index * 100);
      const hitTime = retract + speed - Math.sqrt(Math.max(0, remaining));

      return clock.timeAt(originalMs * (hitTime / elapsed));
    };
    const lastHit = path ? impacts[0] : losslessHit(Math.abs(travel));
    const recoveryScale =
      lastHit !== undefined && duration - lastHit < recoveryMs
        ? (ms: number): number => recover(duration - lastHit + ms)
        : undefined;

    return {
      duration,
      turns,
      recoveryScale,
      target: Math.round(end),
      sample(progress): FlightFrame {
        const ms = progress * duration;
        const { originalTime, rate } = clock.sample(ms);
        const time = elapsed * (originalTime / originalMs);

        if (progress >= 1) return { position: end, axisScale: recoveryScale?.(0) ?? 1 };
        if (time < retract) {
          const fraction = time / retract;
          const position = from + (anchor - from) * fraction ** 2;

          return {
            position,
            axisScale: effect === 'stretch' ? thumbScale(peakSpeed * fraction) : 1,
          };
        }
        const flightTime = time - retract;

        if (path) {
          const hit = impacts.find((at): boolean => at <= ms);
          const axisScale = hit === undefined ? 1 : recover(ms - hit);

          return { position: positionAt(path.legs, flightTime, end), axisScale };
        }
        const covered = flightTime * (2 * speed - flightTime);
        const unfolded = anchor + Math.sign(travel) * covered;
        const position = reflect(unfolded);

        if (effect === 'bounce') {
          const hit = losslessHit(covered);

          return { position, axisScale: hit === undefined ? 1 : recover(ms - hit) };
        }
        const speedPerMs = peakSpeed * (1 - flightTime / speed) * rate;
        const impact = effect === 'plain' ? 0 : compression(anchor, travel, unfolded);
        const axisScale = thumbScale(effect === 'stretch' ? speedPerMs : 0, impact);

        return { position, axisScale };
      },
    };
  };
}
