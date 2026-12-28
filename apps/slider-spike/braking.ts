export interface Braking {
  scope?: 'final' | 'flight' | 'distance';
  curve: 'constant' | 'exponential';
  deceleration: number;
}

interface BrakingClock {
  duration: number;
  timeAt(originalTime: number): number;
  sample(ms: number): { originalTime: number; rate: number };
}

const decay = 2;
const normalization = 1 - Math.exp(-decay);

// The clock starts at unit speed so retraction blends into the flight.
export function brakingClock(
  originalMs: number,
  intervalMs: number,
  { curve, deceleration }: Braking,
): BrakingClock {
  const startMs = originalMs - intervalMs;
  const exponential = curve === 'exponential';
  const factor = exponential ? decay / normalization : 1;
  const duration = originalMs + intervalMs * (factor / deceleration - 1);

  return {
    duration,
    // Invert sample() so compression and recovery follow the actual impacts.
    timeAt(originalTime: number): number {
      if (originalTime >= originalMs) return duration;
      if (originalTime <= startMs) return originalTime;
      const progress = (originalTime - startMs) / intervalMs;
      const t = exponential ? -Math.log1p(-progress * normalization) / decay : progress;
      const fraction = (t * deceleration) / (1 + (deceleration - 1) * t);

      return startMs + fraction * (duration - startMs);
    },
    sample(ms: number): { originalTime: number; rate: number } {
      if (ms <= startMs || !intervalMs || (!exponential && deceleration === 1)) {
        return { originalTime: ms, rate: 1 };
      }

      // Stretch the end of the interval while matching the incoming velocity.
      const fraction = Math.min(1, (ms - startMs) / (duration - startMs));
      const denominator = 1 + (1 / deceleration - 1) * fraction;
      const t = fraction / (deceleration * denominator);
      const progress = exponential ? -Math.expm1(-decay * t) / normalization : t;
      const rate = (exponential ? Math.exp(-decay * t) : 1) / denominator ** 2;

      return { originalTime: startMs + intervalMs * progress, rate };
    },
  };
}
