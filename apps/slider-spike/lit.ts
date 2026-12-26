import { LitElement, html, unsafeCSS } from 'lit';
import { slider } from './slider';
import css from './slider.css?inline';

declare global {
  interface HTMLElementTagNameMap {
    'lit-slider': LitSlider;
  }
}

export class LitSlider extends slider(LitElement) {
  static override styles = unsafeCSS(css);

  override connectedCallback() {
    super.connectedCallback();
    this.connect();
  }

  override disconnectedCallback() {
    this.disconnect();
    super.disconnectedCallback();
  }

  protected override refresh() {
    this.requestUpdate();
  }

  protected override render() {
    const v = this.view;
    const blocked = this.disabled || this.readOnly;
    return html`<section>
      <output>${v.label}</output><small>${v.turns}</small>
      <span id="instructions" hidden>${this.instructions}</span>
      <div
        role="slider"
        aria-label=${this.dataset.label ?? 'Slingshot'}
        aria-valuemin="0"
        aria-valuemax="100"
        aria-describedby="instructions error"
        aria-invalid=${String(!!this.errorMessage)}
        tabindex=${this.disabled ? -1 : 0}
        aria-valuenow=${this.value}
        aria-orientation=${v.axis}
        aria-disabled=${this.disabled}
        aria-readonly=${this.readOnly}
        style=${v.style}
      >
        <i></i><b></b><em ?hidden=${this.previewValue === null}></em><strong></strong>
      </div>
      <footer>
        <button ?disabled=${blocked} data-key="ArrowLeft" aria-label="Decrease">−</button>
        <button ?disabled=${blocked} data-key="Enter">Launch</button>
        <button ?disabled=${blocked} data-key="ArrowRight" aria-label="Increase">+</button>
      </footer>
      <p id="error">${this.errorMessage}</p>
    </section>`;
  }
}
customElements.define('lit-slider', LitSlider);
