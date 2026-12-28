import { LitElement, html, unsafeCSS, type TemplateResult } from 'lit';
import { slider } from './slider';
import css from './slider.css?inline';

declare global {
  interface HTMLElementTagNameMap {
    'lit-slider': LitSlider;
  }
}

export class LitSlider extends slider(LitElement) {
  static override styles = unsafeCSS(css);

  override connectedCallback(): void {
    super.connectedCallback();
    this.connect();
  }

  override disconnectedCallback(): void {
    this.disconnect();
    super.disconnectedCallback();
  }

  protected override refresh(): void {
    this.requestUpdate();
  }

  protected override firstUpdated(): void {
    this.syncFocus();
  }

  protected override render(): TemplateResult {
    const v = this.view;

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
        aria-valuenow=${this.value}
        aria-orientation=${v.axis}
        aria-disabled=${this.disabled}
        aria-readonly=${this.readOnly}
        style=${v.style}
      >
        <i></i><b></b><em ?hidden=${this.previewValue === null}></em><strong></strong>
      </div>
      <footer>
        <button data-key="ArrowLeft" aria-label="Decrease">−</button>
        <button data-key="Enter">Launch</button>
        <button data-key="ArrowRight" aria-label="Increase">+</button>
      </footer>
      <p id="error">${this.errorMessage}</p>
    </section>`;
  }
}
customElements.define('lit-slider', LitSlider);
