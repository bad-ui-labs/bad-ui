import { VanillaSlider } from './vanilla';

declare global {
  interface HTMLElementTagNameMap {
    'native-slider': NativeSlider;
    'native-confirm': NativeConfirm;
  }
}

class NativeSlider extends VanillaSlider {
  static formAssociated = true;
  static observedAttributes = ['min'];
  private readonly internals = this.attachInternals();
  private readonly rail = this.shadowRoot!.querySelector<HTMLElement>('[role=slider]')!;

  override get value() {
    return super.value;
  }

  override set value(next: number) {
    super.value = next;
    this.sync();
  }

  override get disabled() {
    return super.disabled;
  }

  override set disabled(value: boolean) {
    this.toggleAttribute('disabled', value);
  }

  override connectedCallback() {
    super.connectedCallback();
    this.sync();
  }

  attributeChangedCallback() {
    this.sync();
  }

  formDisabledCallback(disabled: boolean) {
    super.disabled = disabled;
    this.rail.inert = disabled;
    this.sync();
  }

  formResetCallback() {
    this.reset();
  }

  override focus(options?: FocusOptions) {
    if (!this.disabled) this.rail.focus(options);
  }

  private sync() {
    const min = Number(this.getAttribute('min'));
    const invalid = this.value < min;
    this.internals.setFormValue(String(this.value));
    this.internals.setValidity(
      invalid ? { rangeUnderflow: true } : {},
      invalid ? `Minimum score is ${min}` : '',
      this.rail,
    );
    this.rail.setAttribute('aria-invalid', String(invalid && !this.disabled));
  }
}

// The slider cannot be empty. Exercise valueMissing on a nullable form entry.
class NativeConfirm extends HTMLElement {
  static formAssociated = true;
  static observedAttributes = ['required'];
  private readonly internals = this.attachInternals();
  private readonly box = document.createElement('input');

  constructor() {
    super();
    this.box.type = 'checkbox';
    const label = document.createElement('label');
    label.append(this.box, ' Confirm submission');
    this.attachShadow({ mode: 'open', delegatesFocus: true }).append(label);
    this.box.addEventListener('change', () => this.sync());
  }

  connectedCallback() {
    this.sync();
  }

  attributeChangedCallback() {
    this.sync();
  }

  formDisabledCallback(disabled: boolean) {
    this.box.disabled = disabled;
  }

  formResetCallback() {
    this.box.checked = false;
    this.sync();
  }

  private sync() {
    this.box.required = this.hasAttribute('required');
    const missing = this.box.required && !this.box.checked;
    this.internals.setFormValue(this.box.checked ? 'yes' : null);
    this.internals.setValidity(
      missing ? { valueMissing: true } : {},
      missing ? 'Confirm submission' : '',
      this.box,
    );
  }
}

customElements.define('native-slider', NativeSlider);
customElements.define('native-confirm', NativeConfirm);

const form = document.querySelector('form')!;
const slider = document.querySelector('native-slider')!;
const state = document.querySelector<HTMLOutputElement>('#state')!;
const lock = document.querySelector<HTMLInputElement>('#lock')!;
let touched = false;

function show() {
  const validity = slider.disabled ? 'disabled' : slider.matches(':invalid') ? 'invalid' : 'valid';
  state.value = `${slider.value} · ${validity} · ${touched ? 'touched' : 'untouched'}`;
}

slider.addEventListener('change', show);
slider.addEventListener('focus-exit', () => {
  touched = true;
  show();
});
form.addEventListener('reset', () => {
  touched = false;
  // The browser resets the output and calls formResetCallback after the reset event.
  requestAnimationFrame(show);
});
document.querySelector('#write')!.addEventListener('click', () => {
  slider.value = 75;
  show();
});
lock.addEventListener('change', () => {
  form.querySelector('fieldset')!.disabled = lock.checked;
  show();
});
document.querySelector<HTMLOutputElement>('#result')!.defaultValue =
  location.search.slice(1) || 'None';
show();
