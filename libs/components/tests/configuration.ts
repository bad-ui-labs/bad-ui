import type { SliderConfiguration } from '@bad-ui-labs/components/slingshot-slider';

export const configuration: SliderConfiguration = {
  min: -0.5,
  max: 0.5,
  step: 0.1,
  value: 0,
  defaultValue: 0.2,
};

// @ts-expect-error The consumer must reject a non-numeric step.
export const invalid: SliderConfiguration = { ...configuration, step: '0.1' };
