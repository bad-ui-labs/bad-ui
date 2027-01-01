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

// NFR-001 Keep event details strict even when HTMLElement overloads are available.
export function checkEvents(slider: HTMLElementTagNameMap['bad-slingshot-slider']): void {
  slider.addEventListener('preview-change', (event) => {
    // @ts-expect-error Clearing an aim sends null.
    event.detail.toFixed();
  });
  slider.addEventListener('change', (event) => {
    event.detail.toFixed();
    // @ts-expect-error The commit is numeric.
    event.detail.trim();
  });
}
