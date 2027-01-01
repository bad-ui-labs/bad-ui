import type { Ref } from 'react';
import type { SlingshotSliderElement } from '@bad-ui-labs/components/slingshot-slider';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'bad-slingshot-slider': {
        ref: Ref<SlingshotSliderElement>;
        name: string;
      };
    }
  }
}
