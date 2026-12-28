import { SlingshotSliderElement } from './element.js';

export { SlingshotSliderElement };
export type { SliderConfiguration } from './range.js';
export type { SliderEvents } from './element.js';

const tag = 'bad-slingshot-slider';

if (typeof customElements !== 'undefined' && !customElements.get(tag)) {
  customElements.define(tag, SlingshotSliderElement);
}

declare global {
  interface HTMLElementTagNameMap {
    'bad-slingshot-slider': SlingshotSliderElement;
  }
}
