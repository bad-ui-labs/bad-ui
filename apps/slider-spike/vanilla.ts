import { slider } from './slider';
import css from './slider.css?inline';

declare global {
  interface HTMLElementTagNameMap {
    'vanilla-slider': VanillaSlider;
  }
}

export class VanillaSlider extends slider(HTMLElement) {
  private root = this.attachShadow({ mode: 'open' });

  constructor() {
    super();
    this.root.innerHTML = `<style>${css}</style>
 <section>
 <output></output><small></small>
 <span id="instructions" hidden>${this.instructions}</span>
 <div role="slider" aria-valuemin="0" aria-valuemax="100" aria-describedby="instructions error">
 <i></i><b></b><em></em><strong></strong>
 </div>
 <footer><button data-key="ArrowLeft" aria-label="Decrease">−</button>
 <button data-key="Enter">Launch</button>
 <button data-key="ArrowRight" aria-label="Increase">+</button></footer>
 <p id="error"></p>
 </section>`;
  }

  connectedCallback() {
    this.connect();
  }

  disconnectedCallback() {
    this.disconnect();
  }

  protected override refresh() {
    const v = this.view;
    const rail = this.root.querySelector<HTMLElement>('[role=slider]')!;
    rail.tabIndex = this.disabled ? -1 : 0;
    rail.setAttribute('aria-label', this.dataset.label ?? 'Slingshot');
    rail.setAttribute('aria-invalid', String(!!this.errorMessage));
    this.root.querySelector('#error')!.textContent = this.errorMessage;
    rail.setAttribute('aria-valuenow', String(this.value));
    rail.setAttribute('aria-orientation', v.axis);
    rail.setAttribute('aria-disabled', String(this.disabled));
    rail.setAttribute('aria-readonly', String(this.readOnly));
    rail.style.cssText = v.style;
    this.root.querySelector('output')!.textContent = v.label;
    this.root.querySelector('small')!.textContent = v.turns;
    this.root.querySelector('em')!.hidden = this.previewValue === null;
    this.root
      .querySelectorAll('button')
      .forEach((b) => (b.disabled = this.disabled || this.readOnly));
  }
}
customElements.define('vanilla-slider', VanillaSlider);
export type Control = HTMLElementTagNameMap['lit-slider' | 'vanilla-slider'];
