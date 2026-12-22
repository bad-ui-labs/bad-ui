import { Directive, ElementRef, forwardRef, inject } from '@angular/core';
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';

@Directive({
  selector:
    'lit-slider[formControl],lit-slider[formControlName],lit-slider[ngModel],lit-slider[formField]',
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SliderAccessor), multi: true },
  ],
  host: { '(change)': 'commit($event.detail)', '(focus-exit)': 'touch()' },
})
export class SliderAccessor implements ControlValueAccessor {
  private readonly slider =
    inject<ElementRef<HTMLElement & { value: number; disabled: boolean }>>(ElementRef)
      .nativeElement;
  commit: (value: number) => void = () => {};
  touch: () => void = () => {};

  writeValue(value: number | null) {
    this.slider.value = value ?? 50;
  }

  setDisabledState(disabled: boolean) {
    this.slider.disabled = disabled;
  }

  registerOnChange(fn: (value: number) => void) {
    this.commit = fn;
  }

  registerOnTouched(fn: () => void) {
    this.touch = fn;
  }
}
