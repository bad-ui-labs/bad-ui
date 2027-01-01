import { Directive, ElementRef, forwardRef, inject } from '@angular/core';
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';
import type { LitSlider } from '../lit';

@Directive({
  selector:
    'lit-slider[formControl],lit-slider[formControlName],lit-slider[ngModel],lit-slider[formField],bad-slingshot-slider[formControl]',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SliderAccessor),
      multi: true,
    },
  ],
  host: { '(change)': 'commit(slider.value)', '(focus-exit)': 'touch()' },
})
export class SliderAccessor implements ControlValueAccessor {
  protected readonly slider =
    inject<ElementRef<Pick<LitSlider, 'value' | 'disabled'>>>(ElementRef).nativeElement;
  commit: (value: number) => void = () => {};
  touch: () => void = () => {};

  writeValue(value: number | null): void {
    this.slider.value = value ?? 50;
  }

  setDisabledState(disabled: boolean): void {
    this.slider.disabled = disabled;
  }

  registerOnChange(fn: (value: number) => void): void {
    this.commit = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.touch = fn;
  }
}
