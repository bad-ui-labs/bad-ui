import '@angular/compiler';
import { Component, CUSTOM_ELEMENTS_SCHEMA, Directive, signal } from '@angular/core';
import {
  FormsModule,
  ReactiveFormsModule,
  FormControl,
  Validators,
  NG_VALIDATORS,
  NgModel,
} from '@angular/forms';
import {
  form,
  FormField,
  min,
  disabled,
  readonly as readOnlyRule,
  type FieldTree,
} from '@angular/forms/signals';
import { SignalSlider } from './signal-slider';
import { SliderAccessor } from './accessor';

// Angular's built-in min attribute validator targets numeric inputs.
@Directive({
  selector: 'lit-slider[ngModel]',
  providers: [{ provide: NG_VALIDATORS, useValue: Validators.min(60), multi: true }],
})
class Minimum {}

@Component({
  selector: 'spike-root',
  imports: [FormsModule, ReactiveFormsModule, FormField, SliderAccessor, Minimum, SignalSlider],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: ` <h1>Slingshot Slider · Angular</h1>
    <p>Minimum 60 · Tab out to mark touched. Only landing updates the model.</p>
    <div class="actions">
      <button (click)="write()">Write 75</button>
      <button (click)="toggle()">{{ locked() ? 'Enable' : 'Disable' }}</button>
      <button (click)="direct.reset(); reset(model)">Reset</button>
      <button (click)="viewOnly.set(!viewOnly())">
        Signal Forms: {{ viewOnly() ? 'Allow edits' : 'Read only' }}
      </button>
    </div>
    <main class="demo-grid">
      <section>
        <h2>Direct binding</h2>
        <lit-slider
          #direct
          [value]="raw"
          [disabled]="locked()"
          (change)="raw = $event.detail"
          (focus-exit)="left = true"
        ></lit-slider>
        <output
          >{{ raw }} · {{ raw < 60 ? 'invalid' : 'valid' }} ·
          {{ left ? 'touched' : 'untouched' }}</output
        >
      </section>
      <section>
        <h2>Reactive Forms</h2>
        <lit-slider [formControl]="reactive"></lit-slider>
        <output
          >{{ reactive.value }} · {{ reactive.invalid ? 'invalid' : 'valid' }} ·
          {{ reactive.touched ? 'touched' : 'untouched' }}</output
        >
      </section>
      <section>
        <h2>Template-driven</h2>
        <lit-slider #model="ngModel" [(ngModel)]="classic" [disabled]="locked()"></lit-slider>
        <output
          >{{ classic }} · {{ model.invalid ? 'invalid' : 'valid' }} ·
          {{ model.touched ? 'touched' : 'untouched' }}</output
        >
      </section>
      <section>
        <h2>Signal Forms + CVA</h2>
        <lit-slider [formField]="field" [readOnly]="field().readonly()"></lit-slider>
        <output
          >{{ amount() }} · {{ field().invalid() ? 'invalid' : 'valid' }} ·
          {{ field().touched() ? 'touched' : 'untouched' }}</output
        >
      </section>
      <section>
        <h2>Signal Forms + FormValueControl</h2>
        <signal-slider [formField]="nativeField"></signal-slider>
        <output
          >{{ nativeAmount() }} · {{ nativeField().invalid() ? 'invalid' : 'valid' }} ·
          {{ nativeField().touched() ? 'touched' : 'untouched' }}</output
        >
      </section>
    </main>`,
})
export class App {
  raw = 50;
  left = false;
  readonly locked = signal(false);
  readonly reactive = new FormControl(50, { nonNullable: true, validators: Validators.min(60) });
  classic = 50;
  readonly amount = signal(50);
  readonly nativeAmount = signal(50);
  readonly viewOnly = signal(false);
  readonly field = this.createField(this.amount);
  readonly nativeField = this.createField(this.nativeAmount);

  write(): void {
    this.raw = this.classic = 75;
    this.reactive.setValue(75);
    this.amount.set(75);
    this.nativeAmount.set(75);
  }

  toggle(): void {
    this.locked.update((v): boolean => !v);
    if (this.locked()) {
      this.reactive.disable();
    } else {
      this.reactive.enable();
    }
  }

  reset(model: NgModel): void {
    this.raw = this.classic = 50;
    this.left = false;
    this.reactive.reset();
    model.reset(50);
    this.field().reset(50);
    this.nativeField().reset(50);
  }

  private createField(amount: typeof this.amount): FieldTree<number> {
    return form(amount, (path): void => {
      min(path, 60);
      disabled(path, { when: (): boolean => this.locked() });
      readOnlyRule(path, { when: (): boolean => this.viewOnly() });
    });
  }
}
