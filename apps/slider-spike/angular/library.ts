import '@angular/compiler';
import '../../../libs/components/src/slingshot-slider/index';
import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { SliderAccessor } from './accessor';

@Component({
  selector: 'angular-trial',
  imports: [ReactiveFormsModule, SliderAccessor],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: ` <form
    aria-label="Angular"
    ngNativeValidate
    (submit)="$event.preventDefault(); submit()"
  >
    <bad-slingshot-slider
      name="score"
      aria-label="Angular score"
      [formControl]="score"
    ></bad-slingshot-slider>
    <p>{{ score.value }} · {{ score.touched ? 'touched' : 'fresh' }}</p>
    <button type="button" (click)="score.reset()">Reset model</button>
    <button>Submit</button>
    <output>{{ result }}</output>
  </form>`,
})
class AngularTrial {
  readonly score = new FormControl(50, { nonNullable: true, validators: Validators.min(60) });
  result = '';

  submit(): void {
    this.result = this.score.valid ? String(this.score.value) : 'Blocked';
  }
}

await bootstrapApplication(AngularTrial);
