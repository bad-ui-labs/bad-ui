import { useImperativeHandle, useLayoutEffect, useRef, type Ref } from 'react';
import type { LitSlider } from '../lit';

export function useSliderEvents(
  host: React.RefObject<LitSlider | null>,
  onChange: (value: number) => void,
  onBlur: () => void,
): void {
  useLayoutEffect((): (() => void) => {
    const element = host.current!;
    const commit = (event: CustomEvent<number>): void => onChange(event.detail);
    const touch = (): void => onBlur();

    element.addEventListener('change', commit);
    element.addEventListener('focus-exit', touch);

    return (): void => {
      element.removeEventListener('change', commit);
      element.removeEventListener('focus-exit', touch);
    };
  }, [host, onChange, onBlur]);
}

interface Props {
  writeVersion: number;
  value: number;
  disabled?: boolean;
  onChange: (value: number) => void;
  onBlur: () => void;
  ref?: Ref<{ focus(): void }>;
}

export function Slider({
  value,
  disabled,
  onChange,
  onBlur,
  ref,
  writeVersion,
}: Props): React.JSX.Element {
  const host = useRef<LitSlider>(null);

  useImperativeHandle(
    ref,
    (): { focus(): void } => ({
      focus(): void {
        host.current?.shadowRoot?.querySelector<HTMLElement>('[role=slider]')?.focus();
      },
    }),
    [],
  );
  useLayoutEffect((): void => {
    const element = host.current!;

    element.value = value;
  }, [value, writeVersion]);
  useLayoutEffect((): void => {
    const element = host.current!;

    element.disabled = !!disabled;
  }, [disabled]);

  useSliderEvents(host, onChange, onBlur);

  return <lit-slider ref={host} />;
}
