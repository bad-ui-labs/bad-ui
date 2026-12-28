export interface Braking {
  curve: 'constant' | 'exponential';
  deceleration: number;
}

const decay = 2;
const normalization = 1 - Math.exp(-decay);

// Only retime the last leg. The original trajectory remains the source of
// positions and impacts. The clock starts at unit speed to avoid a jump.
export function brakingClock(
  originalMs: number,
  lastLegMs: number,
  { curve, deceleration }: Braking,
) {
  // Above 1.5 this remapping would accelerate at the start of braking.
  if (!Number.isFinite(deceleration) || deceleration < 0.25 || deceleration > 1.5) {
    throw new RangeError('Deceleration must be between 0.25 and 1.5');
  }
  const startMs = originalMs - lastLegMs;
  const exponential = curve === 'exponential';
  const factor = exponential ? decay / normalization : 1;
  const duration = originalMs + lastLegMs * (factor / deceleration - 1);

  return {
    duration,
    sample(ms: number) {
      if (ms <= startMs || !lastLegMs || (!exponential && deceleration === 1)) {
        return { originalTime: ms, rate: 1 };
      }

      // Stretch the end of the interval while matching the incoming velocity.
      const fraction = Math.min(1, (ms - startMs) / (duration - startMs));
      const denominator = 1 + (1 / deceleration - 1) * fraction;
      const t = fraction / (deceleration * denominator);
      const progress = exponential ? -Math.expm1(-decay * t) / normalization : t;
      const rate = (exponential ? Math.exp(-decay * t) : 1) / denominator ** 2;

      return { originalTime: startMs + lastLegMs * progress, rate };
    },
  };
}
