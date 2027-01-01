import type { Ref } from 'react';
import type { LitSlider } from '../lit';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'bad-slingshot-slider': {
        ref: Ref<HTMLElementTagNameMap['bad-slingshot-slider']>;
        name: string;
      };
      'lit-slider': {
        ref?: Ref<LitSlider>;
        value?: number;
        disabled?: boolean;
      };
    }
  }
}
