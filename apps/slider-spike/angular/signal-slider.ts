import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  input,
  model,
  output,
  viewChild,
} from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';

@Component({
  selector: 'signal-slider',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `<lit-slider
    #slider
    [value]="value()"
    [disabled]="disabled()"
    [readOnly]="readonly()"
    (change)="value.set($event.detail)"
    (focus-exit)="touch.emit()"
  ></lit-slider>`,
})
export class SignalSlider implements FormValueControl<number> {
  readonly value = model.required<number>();
  readonly disabled = input(false);
  readonly readonly = input(false);
  readonly touch = output<void>();
  private readonly slider =
    viewChild.required<ElementRef<HTMLElement & { value: number }>>('slider');

  reset() {
    // Cancel pending motion even when Angular skips a same-value property binding.
    this.slider().nativeElement.value = this.value();
  }
}
