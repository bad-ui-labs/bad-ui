import type { Ref } from 'react';
import type { LitSlider } from '../lit';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'lit-slider': {
        ref?: Ref<LitSlider>;
        value?: number;
        disabled?: boolean;
      };
    }
  }
}
