export interface MotionSettings {
  force: number;
  deceleration: number;
  energyLoss: number;
}

export interface Frame {
  position: number;
  scale: number;
}

interface PathSample {
  position: number;
  speed: number;
  hit: number | undefined;
}

interface Path {
  elapsed: number;
  turns: number;
  end: number;
  sample(time: number): PathSample;
}

export interface Flight {
  from: number;
  travel: number;
  turns: number;
  end: number;
  duration: number;
  sample(ms: number): Frame;
}

const recoveryMs = 180;
const decay = 2;
const normalization = -Math.expm1(-decay);

function scaleAt(speed: number, sinceHit: number): number {
  const compression = Math.max(0, 1 - sinceHit / recoveryMs) ** 2;
  const stretch = speed ** 2 / (speed ** 2 + 0.4 ** 2);

  return 1 + 0.35 * (stretch * (1 - compression) - compression);
}

// In normalized time a leg with stopping distance D travels t(2√D − t).
// The unused distance at a collision is proportional to the remaining energy.
function dampedPath(anchor: number, travel: number, retention: number): Path {
  const legs: { start: number; direction: number; speed: number; until: number }[] = [];
  let start = anchor;
  let direction = Math.sign(travel);
  let remaining = Math.abs(travel);
  let elapsed = 0;

  while (remaining > 0) {
    const edge = direction > 0 ? 100 : 0;
    const distance = Math.abs(edge - start);
    const speed = Math.sqrt(remaining);

    if (remaining <= distance) break;
    elapsed += speed - Math.sqrt(remaining - distance);
    legs.push({ start, direction, speed, until: elapsed });
    remaining = (remaining - distance) * retention;
    start = edge;
    direction = -direction;
  }
  const turns = legs.length;
  const end = start + direction * remaining;

  elapsed += Math.sqrt(remaining);
  legs.push({ start, direction, speed: Math.sqrt(remaining), until: elapsed });

  return {
    elapsed,
    turns,
    end,
    sample(time: number): PathSample {
      const index = legs.findIndex((leg): boolean => time < leg.until);
      const current = index < 0 ? turns : index;
      const leg = legs[current];
      const hit = current ? legs[current - 1].until : undefined;
      const local = time - (hit ?? 0);

      return {
        position: leg.start + leg.direction * local * (2 * leg.speed - local),
        speed: leg.speed - local,
        hit,
      };
    },
  };
}

function reflect(position: number): number {
  const offset = position % 200;

  return 100 - Math.abs(Math.abs(offset) - 100);
}

// Unfold lossless reflections so an arbitrarily long pull needs constant space.
function elasticPath(anchor: number, travel: number): Path {
  const distance = Math.abs(travel);
  const first = travel > 0 ? 100 - anchor : anchor;
  const turns = Math.max(0, Math.ceil((distance - first) / 100));
  const elapsed = Math.sqrt(distance);

  return {
    elapsed,
    turns,
    end: reflect(anchor + travel),
    sample(time: number): PathSample {
      const covered = time >= elapsed ? distance : time * (2 * elapsed - time);
      const hits = Math.min(turns, Math.floor((covered - first) / 100) + 1);
      const beyond = distance - first - (hits - 1) * 100;
      const hit = hits > 0 ? elapsed - Math.sqrt(Math.max(0, beyond)) : undefined;

      return {
        position: reflect(anchor + Math.sign(travel) * covered),
        speed: elapsed - time,
        hit,
      };
    },
  };
}

export function planFlight(
  anchor: number,
  pull: number,
  settings: MotionSettings,
  exact?: number,
): Flight {
  const { force, energyLoss } = settings;
  const resistance = exact === undefined ? settings.deceleration : 1;
  const launch = exact === undefined ? pull * force : exact - anchor;
  const travel = launch / resistance;
  const from = Math.max(0, Math.min(100, anchor - pull));
  const stretch = Math.abs(anchor - from);
  const path =
    energyLoss === 0
      ? elasticPath(anchor, travel)
      : dampedPath(anchor, travel, 1 - energyLoss / 100);
  const speed = Math.sqrt(Math.abs(travel));
  const retract = speed ? stretch / speed : 0;
  const freeTime = Math.sqrt(Math.abs(launch));
  const unitMs = freeTime
    ? Math.max(80, 45 * Math.sqrt(stretch + Math.abs(launch))) /
      ((stretch / freeTime + freeTime) * Math.sqrt(resistance))
    : 1;
  const retractMs = retract * unitMs;
  const flightMs = (path.elapsed * unitMs * decay) / normalization;
  const duration = retractMs + flightMs;

  // Invert the exponential clock to keep recovery in real milliseconds.
  function impactTime(hit: number | undefined): number {
    if (hit === undefined) return -Infinity;
    if (hit >= path.elapsed) return duration;

    return retractMs - (flightMs * Math.log1p((-normalization * hit) / path.elapsed)) / decay;
  }

  function sample(ms: number): Frame {
    if (ms < retractMs) {
      const progress = ms / retractMs;

      return {
        position: from + (anchor - from) * progress ** 2,
        scale: scaleAt((2 * speed * progress) / unitMs, Infinity),
      };
    }
    const fraction = ms >= duration ? 1 : (ms - retractMs) / flightMs;
    const time =
      fraction === 1
        ? path.elapsed
        : path.elapsed * (-Math.expm1(-decay * fraction) / normalization);
    const frame = path.sample(time);
    const velocity = fraction === 1 ? 0 : (2 * frame.speed * Math.exp(-decay * fraction)) / unitMs;

    return {
      position: fraction === 1 ? path.end : frame.position,
      scale: scaleAt(velocity, ms - impactTime(frame.hit)),
    };
  }

  return { from, travel, turns: path.turns, end: path.end, duration, sample };
}
