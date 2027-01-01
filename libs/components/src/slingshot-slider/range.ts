/** A single atomic change to the range, current value or reset baseline. */
export interface SliderConfiguration {
  /** Inclusive lower bound. Must be less than the resulting maximum. */
  min?: number;
  /** Inclusive upper bound. Must be reachable in whole steps from min. */
  max?: number;
  /** Positive spacing between selectable values in the resulting range. */
  step?: number;
  /** Commit silently and cancel interaction, even when the value is unchanged. */
  value?: number;
  /** Reset baseline. Updating only this field preserves the current flight. */
  defaultValue?: number;
}

export const defaults = { min: 0, max: 100, step: 1 };
export type Bounds = typeof defaults;

interface SliderRange extends Bounds {
  count: number;
  midpoint: number;
  at(index: number): number;
  indexOf(value: number): number;
  snap(value: number): number;
  position(value: number): number;
  landing(position: number): number;
}

// Convert the decimal spelling (including exponent notation) to whole units.
function decimals(value: number): number {
  const [base, exponent = '0'] = String(value).split('e');

  return Math.max(0, (base.split('.')[1]?.length ?? 0) - Number(exponent));
}

function units(value: number, places: number): bigint {
  const [base, exponent = '0'] = String(value).split('e');
  const digits = base.replace('.', '');
  const shift = places + Number(exponent) - (base.split('.')[1]?.length ?? 0);

  return BigInt(digits) * 10n ** BigInt(shift);
}

// The widest gap in the range is just inside its largest absolute endpoint.
// Use the preceding positive float so exact powers of two use the inward gap.
function widestGap(magnitude: number): number {
  const bits = new DataView(new ArrayBuffer(8));

  bits.setFloat64(0, magnitude);
  bits.setBigUint64(0, bits.getBigUint64(0) - 1n);

  return magnitude - bits.getFloat64(0);
}

export function makeRange({ min, max, step }: Bounds): SliderRange | undefined {
  if (![min, max, step].every(Number.isFinite) || min >= max || step <= 0) return;
  const places = Math.max(decimals(min), decimals(max), decimals(step));
  const start = units(min, places);
  const stride = units(step, places);
  const span = units(max, places) - start;
  const count = Number(span / stride);

  if (span % stride || !Number.isSafeInteger(count)) return;

  function at(index: number): number {
    const bounded = Math.max(0, Math.min(count, index));

    return Number(`${start + BigInt(bounded) * stride}e-${places}`);
  }

  if (at(1) === min || at(count - 1) === max) return;
  if (count > 2 && step < widestGap(Math.max(Math.abs(min), Math.abs(max)))) return;

  function indexOf(value: number): number {
    if (value <= min) return 0;
    if (value >= max) return count;
    const precision = Math.max(places, decimals(value));
    const scale = 10n ** BigInt(precision - places);
    const offset = units(value, precision) - start * scale;
    const width = stride * scale;

    // Round nonnegative offsets once, including ties above a negative minimum.
    return Number((2n * offset + width) / (2n * width));
  }

  return {
    min,
    max,
    step,
    count,
    at,
    indexOf,
    snap: (value: number): number => at(indexOf(value)),
    position: (value: number): number => 100 * (indexOf(value) / count),
    landing: (position: number): number => at(Math.round((position * count) / 100)),
    midpoint: at(Math.ceil(count / 2)),
  };
}
