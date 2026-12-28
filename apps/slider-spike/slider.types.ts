import { expectTypeOf } from 'vitest';

// Compile-only checks. This module is never imported by either page.
export function checkSliderTypes(): void {
  for (const tag of ['lit-slider', 'vanilla-slider'] as const) {
    const slider = document.createElement(tag);

    slider.reset();
    slider.addEventListener('change', (event): void => {
      expectTypeOf(event).toEqualTypeOf<CustomEvent<number>>();
    });
    slider.addEventListener('preview-change', (event): void => {
      expectTypeOf(event).toEqualTypeOf<CustomEvent<number | null>>();
    });
    slider.addEventListener('focus-exit', (event): void => {
      expectTypeOf(event).toEqualTypeOf<CustomEvent<number>>();
    });
  }
  document.createElement('input').addEventListener('change', (event): void => {
    expectTypeOf(event).toEqualTypeOf<Event>();
  });
}
