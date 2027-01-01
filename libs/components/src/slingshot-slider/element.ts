import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { defaults, makeRange, type Bounds, type SliderConfiguration } from './range.js';
import { planFlight, type Flight, type MotionSettings } from './motion.js';
import { styles } from './styles.js';

/** User interaction events emitted across the shadow boundary. */
export interface SliderEvents {
  /** Predicted landing, or null when the aim clears on landing or cancellation. */
  'preview-change': CustomEvent<number | null>;
  /** Changed user landing after the preview clears. Host writes never emit this. */
  change: CustomEvent<number>;
  /** Current commit when focus leaves the entire control, including its buttons. */
  'focus-exit': CustomEvent<number>;
}

type Axis = 'horizontal' | 'vertical';
type RangeKey = keyof Bounds;
interface Drag {
  tracking: AbortController;
  rail: HTMLElement;
  id: number;
  start: number;
  length: number;
}

const numberAttribute =
  (fallback: number): ((text: string | null) => number) =>
  (text: string | null): number =>
    text === null ? fallback : text.trim() ? Number(text) : NaN;

/** A pull-and-release numeric control. Only a changed landing emits change. */
export class SlingshotSliderElement extends LitElement {
  static readonly formAssociated = true;
  static override styles = styles;
  static override properties = {
    min: { converter: numberAttribute(0) },
    max: { converter: numberAttribute(100) },
    step: { converter: numberAttribute(1) },
    value: { attribute: false },
    defaultValue: {
      attribute: 'value',
      converter: (text: string | null): number | null =>
        text === null ? null : numberAttribute(50)(text),
    },
    orientation: { type: String },
    force: { converter: numberAttribute(1) },
    deceleration: { converter: numberAttribute(1) },
    energyLoss: { attribute: 'energy-loss', converter: numberAttribute(20) },
    showPrediction: {
      attribute: 'show-prediction',
      converter: (text: string | null): boolean => text !== 'false',
    },
    // Let Lit replay pre-upgrade writes through our synchronous native accessors.
    name: { attribute: false, noAccessor: true },
    disabled: { attribute: false, noAccessor: true },
    readOnly: { type: Boolean },
    ariaLabel: { attribute: 'aria-label' },
  };

  private readonly internals = this.attachInternals();
  private customError = '';
  private range = makeRange(defaults)!;
  private pending?: Partial<Bounds>;
  private previousAttributes = new Map<RangeKey, string | null>();
  private restoring = false;
  private initialized = false;
  private pendingFocus?: FocusOptions;
  private initialBaseline?: number;
  private baseline = 50;
  private committed = 50;
  private written = false;
  private prediction: number | null = null;
  private axis: Axis = 'horizontal';
  private settings: MotionSettings = { force: 1, deceleration: 1, energyLoss: 20 };
  private blocked = false;
  private locked = false;
  private drag?: Drag;
  private flight?: Flight;
  private pull = 0;
  private frame = 0;
  private flying = false;
  private position = 50;
  private scale = 1;
  private returned = false;
  private revision = 0;

  /** Show and announce predictions by default. Hiding them preserves preview events. */
  declare showPrediction: boolean;
  declare addEventListener: (<K extends keyof SliderEvents>(
    type: K,
    listener: (this: SlingshotSliderElement, event: SliderEvents[K]) => void,
    options?: boolean | AddEventListenerOptions,
  ) => void) &
    HTMLElement['addEventListener'];
  declare removeEventListener: (<K extends keyof SliderEvents>(
    type: K,
    listener: (this: SlingshotSliderElement, event: SliderEvents[K]) => void,
    options?: boolean | EventListenerOptions,
  ) => void) &
    HTMLElement['removeEventListener'];

  /** Native submission key. Attribute and property writes take effect immediately. */
  get name(): string {
    return this.getAttribute('name') ?? '';
  }

  set name(value: string) {
    this.setAttribute('name', value);
  }

  /** Associated form, including an external owner specified by the form attribute. */
  get form(): HTMLFormElement | null {
    return this.internals.form;
  }

  /** Native constraint state for the committed value. */
  get validity(): ValidityState {
    return this.internals.validity;
  }

  /** Current native error text, empty when exempt from validation. */
  get validationMessage(): string {
    return this.internals.validationMessage;
  }

  /** Whether this field participates in native constraint validation. */
  get willValidate(): boolean {
    return this.internals.willValidate;
  }

  /** Inclusive minimum (default 0). Range writes are validated together in a microtask. */
  get min(): number {
    return this.range.min;
  }

  set min(value: number) {
    this.stage('min', value);
  }

  /** Inclusive maximum (default 100). Use {@link configure} for dependent value writes. */
  get max(): number {
    return this.range.max;
  }

  set max(value: number) {
    this.stage('max', value);
  }

  /** Positive spacing from min (default 1). Must divide the range exactly. */
  get step(): number {
    return this.range.step;
  }

  set step(value: number) {
    this.stage('step', value);
  }

  /**
   * Last commit, initially {@link defaultValue}. Finite writes clamp and snap
   * to the nearest step, with ties rounded up. Even an equal write cancels
   * an active gesture without emitting a user change. Non-finite writes are ignored.
   */
  get value(): number {
    return this.committed;
  }

  set value(next: number) {
    if (!Number.isFinite(next)) return;
    this.written = true;
    this.commit(this.range.snap(next));
    this.cancel();
  }

  /**
   * Reset baseline from the value attribute or the snapped midpoint.
   * Write null to restore the midpoint. Changing the baseline preserves the commit.
   */
  get defaultValue(): number {
    return this.baseline;
  }

  set defaultValue(next: number | null) {
    if (next !== null && !Number.isFinite(next)) return;
    if (!this.initialized) this.initialBaseline = next ?? undefined;
    this.baseline = next === null ? this.range.midpoint : this.range.snap(next);
  }

  /** Tentative landing, or null while idle. */
  get previewValue(): number | null {
    return this.prediction;
  }

  /** Physical track direction. Vertical values increase upwards. */
  get orientation(): Axis {
    return this.axis;
  }

  set orientation(next: Axis) {
    const axis = next ?? 'horizontal';

    if ((axis === 'horizontal' || axis === 'vertical') && this.axis !== axis) {
      this.axis = axis;
      this.cancel();
    }
  }

  /** Pull multiplier from 0.25 to 4 (default 1). Higher values extend travel. */
  get force(): number {
    return this.settings.force;
  }

  set force(next: number) {
    this.setMotion('force', next, 0.25, 4);
  }

  /** Resistance from 0.25 to 1.5 (default 1). Lower values extend travel. */
  get deceleration(): number {
    return this.settings.deceleration;
  }

  set deceleration(next: number) {
    this.setMotion('deceleration', next, 0.25, 1.5);
  }

  /** Integer percentage of remaining travel lost per impact, 0–100 (default 20). */
  get energyLoss(): number {
    return this.settings.energyLoss;
  }

  set energyLoss(next: number) {
    if (Number.isInteger(next)) this.setMotion('energyLoss', next, 0, 100);
  }

  /** Effective state includes enclosing fieldsets. Writes affect only the host. */
  get disabled(): boolean {
    return this.blocked;
  }

  set disabled(next: boolean) {
    this.toggleAttribute('disabled', next);
  }

  /** Prevent edits while preserving focus on the slider. */
  get readOnly(): boolean {
    return this.locked;
  }

  set readOnly(next: boolean) {
    if (this.locked === next) return;
    this.locked = next;
    this.toggleAttribute('readonly', next);
    this.syncAvailability();
    if (next) this.cancel();
  }

  private get unavailable(): boolean {
    return this.disabled || this.readOnly;
  }

  private get rail(): HTMLElement | null | undefined {
    return this.shadowRoot?.querySelector<HTMLElement>('[role=slider]');
  }

  constructor() {
    super();
    this.showPrediction = true;
  }

  override attributeChangedCallback(name: string, old: string | null, next: string | null): void {
    if (this.restoring) return;
    if (name === 'min' || name === 'max' || name === 'step') {
      if (!this.previousAttributes.has(name)) this.previousAttributes.set(name, old);
    }
    super.attributeChangedCallback(name, old, next);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.restoreStyles();
    if (!this.initialized) this.initialize();
    this.requestUpdate();
  }

  private restoreStyles(): void {
    const view = this.ownerDocument.defaultView;
    const root = this.shadowRoot;

    // Constructed sheets belong to their original document and are dropped on adoption.
    if (!view || !root || root.adoptedStyleSheets?.length !== 0) return;
    const sheet = new view.CSSStyleSheet();

    sheet.replaceSync(styles.cssText);
    root.adoptedStyleSheets = [sheet];
  }

  override disconnectedCallback(): void {
    this.pendingFocus = undefined;
    this.cancel();
    super.disconnectedCallback();
  }

  protected override firstUpdated(): void {
    const options = this.pendingFocus;

    this.pendingFocus = undefined;
    if (this.customError) this.syncValidity();
    if (options && this.isConnected && !this.disabled) this.rail?.focus(options);
  }

  /**
   * Focus the rail, deferring until first render if necessary.
   * Disabled or disconnected controls ignore the request.
   * @param options Native focus options forwarded to the rail, such as preventScroll.
   */
  override focus(options: FocusOptions = {}): void {
    if (this.disabled || !this.isConnected) return;
    if (this.hasUpdated) {
      this.rail?.focus(options);
    } else {
      this.pendingFocus = options;
    }
  }

  /**
   * Browser callback that synchronizes focus and cancels interaction on disable.
   * @param disabled Effective state from the host and enclosing fieldsets.
   */
  formDisabledCallback(disabled: boolean): void {
    this.blocked = disabled;
    if (disabled) this.pendingFocus = undefined;
    this.syncAvailability();
    if (disabled) this.cancel();
    this.requestUpdate();
  }

  /** Native reset cancels pending interaction without emitting a user change. */
  formResetCallback(): void {
    this.reset();
  }

  /**
   * Set a native validation error that persists across commits and resets.
   * @param message Text shown to the user. Pass an empty string to clear the error.
   */
  setCustomValidity(message: string): void {
    this.customError = message;
    this.syncValidity();
    this.requestUpdate();
  }

  /**
   * Check native constraints without requesting browser feedback.
   * @returns True if valid or exempt from validation. Otherwise fires invalid and returns false.
   */
  checkValidity(): boolean {
    return this.internals.checkValidity();
  }

  /**
   * Check native constraints and request browser feedback for an uncanceled invalid event.
   * @returns True if valid or exempt from validation.
   */
  reportValidity(): boolean {
    return this.internals.reportValidity();
  }

  /**
   * Cancel aiming or flight and restore {@link defaultValue} for display and submission.
   * An active preview clears without a change event. Custom errors remain set.
   */
  reset(): void {
    this.value = this.defaultValue;
  }

  /**
   * Apply related bounds and values synchronously without emitting a user change.
   * Values snap against the resulting range. A range change or explicit value
   * cancels motion. A baseline-only update preserves it.
   * @param update Finite fields to apply. Explicit fields override pending range writes.
   * @returns False if validation fails. The pending batch is discarded and the
   * previous range, values and interaction remain intact. Otherwise returns true.
   * @example
   * slider.configure({ min: 200, max: 210, step: 5, value: 205, defaultValue: 200 });
   */
  configure(update: SliderConfiguration): boolean {
    const fields = { ...this.pending, ...update };
    const { min = this.min, max = this.max, step = this.step } = fields;
    const next = makeRange({ min, max, step });

    this.pending = undefined;
    if (!next || !Object.values(fields).every(Number.isFinite)) {
      this.restoreRangeAttributes();

      return false;
    }
    const changed = min !== this.min || max !== this.max || step !== this.step;
    const value = update.value ?? this.value;
    const baseline = update.defaultValue ?? this.defaultValue;

    this.previousAttributes.clear();
    this.range = next;
    // Clearing a preview can run host code synchronously. Publish both values first.
    this.commit(next.snap(value));
    this.baseline = next.snap(baseline);
    if (update.value !== undefined) this.written = true;
    if (update.defaultValue !== undefined) this.initialBaseline = update.defaultValue;
    if (changed || update.value !== undefined) this.cancel();
    this.requestUpdate();

    return true;
  }

  private commit(value: number): void {
    this.committed = value;
    this.internals.setFormValue(String(value));
  }

  private syncValidity(): void {
    // Normalization guarantees a nonempty, in-range value on the step grid.
    if (this.customError) {
      this.internals.setValidity({ customError: true }, this.customError, this.rail ?? undefined);
    } else {
      this.internals.setValidity({});
    }
  }

  private initialize(): void {
    if (this.pending) this.configure({});
    this.initialized = true;
    this.baseline = this.range.snap(this.initialBaseline ?? this.range.midpoint);
    if (!this.written) this.commit(this.baseline);
    this.position = this.range.position(this.value);
  }

  private stage(key: RangeKey, value: number): void {
    if (!this.pending) {
      const batch: Partial<Bounds> = {};

      this.pending = batch;
      queueMicrotask(() => {
        // An explicit configure() may have consumed this batch and staged a new one.
        if (this.pending !== batch) return;
        if (this.initialized) {
          this.configure({});
        } else {
          this.initialize();
        }
      });
    }
    this.pending[key] = value;
  }

  private restoreRangeAttributes(): void {
    this.restoring = true;
    for (const [key, old] of this.previousAttributes) {
      if (old === null) {
        this.removeAttribute(key);
      } else {
        this.setAttribute(key, old);
      }
    }
    this.previousAttributes.clear();
    this.restoring = false;
  }

  private setMotion(key: keyof MotionSettings, value: number, min: number, max: number): void {
    if (!Number.isFinite(value) || value < min || value > max || this.settings[key] === value) {
      return;
    }
    this.settings[key] = value;
    this.cancel();
  }

  private syncAvailability(): void {
    const rail = this.rail;

    if (!rail) return;
    if (this.disabled) {
      rail.removeAttribute('tabindex');
      const active = this.shadowRoot?.activeElement;

      if (active instanceof HTMLElement) active.blur();
    } else {
      rail.tabIndex = 0;
    }
    this.shadowRoot?.querySelectorAll('button').forEach((button) => {
      button.disabled = this.unavailable;
    });
  }

  private notify<K extends keyof SliderEvents>(name: K, detail: SliderEvents[K]['detail']): void {
    if (this.isConnected) {
      this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
    }
  }

  private predict(next: number | null): void {
    const changed = next !== this.prediction;

    this.prediction = next;
    this.requestUpdate();
    if (changed) this.notify('preview-change', next);
  }

  private aim(pull: number, exact?: number): void {
    const anchor = this.range.position(this.value);
    const destination = exact === undefined ? undefined : this.range.position(exact);
    const plan = planFlight(anchor, pull, this.settings, destination);

    this.stopFrame();
    this.flight = plan;
    this.returned = false;
    this.pull = pull;
    this.position = plan.from;
    this.predict(exact ?? this.range.landing(plan.end));
  }

  private stopFrame(): void {
    this.revision++;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.scale = 1;
  }

  private cancel(): void {
    this.stopFrame();
    this.release();
    this.flight = undefined;
    this.flying = false;
    this.pull = 0;
    this.returned = false;
    this.position = this.range.position(this.value);
    this.predict(null);
  }

  private launch(): void {
    const plan = this.flight;
    const target = this.prediction;

    if (!plan || target === null || this.flying || this.unavailable) return;
    if (!plan.duration || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.land(target);

      return;
    }
    const start = performance.now();
    const tick = (now: number): void => {
      const elapsed = Math.max(0, now - start);

      if (elapsed >= plan.duration) {
        this.land(target, plan, start);

        return;
      }
      const frame = plan.sample(elapsed);

      this.position = frame.position;
      this.scale = frame.scale;
      this.frame = requestAnimationFrame(tick);
      this.requestUpdate();
    };

    this.flying = true;
    tick(start);
  }

  private land(target: number, plan?: Flight, start = 0): void {
    const changed = target !== this.value;
    const returned = !changed && this.pull !== 0;

    this.commit(target);
    this.flying = false;
    this.flight = undefined;
    this.pull = 0;
    this.position = this.range.position(target);
    this.returned = returned;
    this.stopFrame();
    const revision = this.revision;

    this.predict(null);
    // A preview-clear listener can synchronously replace the value or gesture.
    if (changed && this.value === target) this.notify('change', target);
    if (plan && revision === this.revision && this.isConnected) this.recover(plan, start);
  }

  private recover(plan: Flight, start: number): void {
    const tick = (now: number): void => {
      this.scale = plan.sample(Math.max(plan.duration, now - start)).scale;
      this.frame = this.scale < 1 ? requestAnimationFrame(tick) : 0;
      this.requestUpdate();
    };

    tick(performance.now());
  }

  private coordinate(event: PointerEvent): number {
    return this.axis === 'vertical' ? event.clientY : -event.clientX;
  }

  private begin(event: PointerEvent): void {
    if (this.unavailable || this.drag || !event.isPrimary || event.button !== 0) return;
    const rail = event.currentTarget as HTMLElement;
    const view = rail.ownerDocument.defaultView;
    const rect = rail.getBoundingClientRect();
    const length = this.axis === 'vertical' ? rect.height : rect.width;

    if (!view || !length) return;
    event.preventDefault();
    this.cancel();
    rail.focus();
    if (this.unavailable || !this.isConnected) return;
    rail.setPointerCapture(event.pointerId);
    const tracking = new AbortController();

    this.drag = { rail, id: event.pointerId, start: this.coordinate(event), length, tracking };
    this.trackPointer(view, event.pointerId, event.pointerType, tracking.signal);
  }

  private trackPointer(view: Window, id: number, pointerType: string, signal: AbortSignal): void {
    // Capture may be lost with the button still down. Keep one event path
    // inside and outside the rail until the gesture ends.
    const options = { capture: true, signal };

    // A zero buttons mask on a move must not preempt the final pointerup.
    view.addEventListener('pointermove', (event) => this.move(event), options);
    view.addEventListener('pointerup', (event) => this.finish(event), options);
    view.addEventListener(
      'pointercancel',
      (event) => {
        if (event.pointerId === id) this.cancel();
      },
      options,
    );
    // A fresh primary press can be the first evidence of a missed release.
    view.addEventListener(
      'pointerdown',
      (event) => {
        if (event.isPrimary && event.pointerType === pointerType) this.cancel();
      },
      options,
    );
    view.addEventListener('blur', () => this.cancel(), { signal });
  }

  private move(event: PointerEvent): void {
    const drag = this.drag;

    if (drag?.id !== event.pointerId) return;
    this.aim((100 * (this.coordinate(event) - drag.start)) / drag.length);
  }

  private finish(event: PointerEvent): void {
    const drag = this.drag;

    if (drag?.id !== event.pointerId) return;
    this.move(event);
    // A preview listener can synchronously cancel or replace this gesture.
    if (this.drag !== drag) return;
    this.release();
    this.launch();
  }

  private release(): void {
    const drag = this.drag;

    if (!drag) return;
    this.drag = undefined;
    drag.tracking.abort();
    if (drag.rail.hasPointerCapture(drag.id)) drag.rail.releasePointerCapture(drag.id);
  }

  private action(key: string, precise: boolean): void {
    if (this.unavailable || this.drag || this.flying) return;
    if (key === 'Enter' || key === ' ') {
      this.launch();

      return;
    }
    const direction = key === 'ArrowRight' || key === 'ArrowUp' ? 1 : -1;

    if (!precise && key.startsWith('Arrow')) {
      this.aim(this.pull - direction);

      return;
    }
    const index = this.range.indexOf(this.prediction ?? this.value);
    const target =
      key === 'Home' ? this.min : key === 'End' ? this.max : this.range.at(index + direction);
    const distance = this.range.position(target) - this.range.position(this.value);

    this.aim(distance / this.force, target);
  }

  private keydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.cancel();

      return;
    }
    if (event.target !== this.rail) return;
    if (
      !['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(
        event.key,
      )
    ) {
      return;
    }
    event.preventDefault();
    this.action(event.key, event.shiftKey);
  }

  private leave(event: FocusEvent): void {
    if (this.shadowRoot?.contains(event.relatedTarget as Node | null) || this.disabled) return;
    if (!this.flying && this.flight) this.cancel();
    this.notify('focus-exit', this.value);
  }

  private get geometry(): string {
    const anchor = this.range.position(this.value);
    const target =
      this.showPrediction && this.prediction !== null
        ? this.range.position(this.prediction)
        : anchor;
    const scale =
      this.axis === 'vertical' ? [1 / this.scale, this.scale] : [this.scale, 1 / this.scale];

    return `--anchor:${anchor}%;--pos:${this.position}%;--target:${target}%;--scale:${scale.join(' ')};--from:${Math.min(anchor, this.position)}%;--length:${Math.abs(anchor - this.position)}%`;
  }

  private get hint(): string {
    if (this.returned) return `Back at ${this.value}`;
    if (!this.showPrediction || this.prediction === null) return '';
    const turns = this.flight?.turns ?? 0;
    const high = (this.flight?.travel ?? 0) > 0;
    const vertical = this.axis === 'vertical';
    const upper = `${this.max} ${vertical ? '↓' : '←'}`;
    const lower = `${this.min} ${vertical ? '↑' : '→'}`;
    const edges = high ? [upper, lower] : [lower, upper];
    const reflection = turns ? ` · ${edges.slice(0, turns).join(' ')} · Hits: ${turns}` : '';

    return `Preview: ${this.prediction}${reflection}`;
  }

  protected override render(): TemplateResult {
    return html`<section @keydown=${this.keydown} @focusout=${this.leave}>
      <header><span>${this.value}</span><output>${this.hint}</output></header>
      <span hidden id="instructions"
        >Arrows pull. Hold Shift and press an arrow to adjust the landing by one step. Home and End
        aim at the minimum and maximum. Enter or Space launches. Escape cancels.</span
      >
      <div
        role="slider"
        tabindex=${this.disabled ? nothing : 0}
        aria-label=${this.ariaLabel || 'Slingshot Slider'}
        aria-describedby=${this.customError ? 'instructions error' : 'instructions'}
        aria-invalid=${Boolean(this.customError)}
        aria-valuenow=${this.value}
        aria-valuemin=${this.min}
        aria-valuemax=${this.max}
        aria-disabled=${this.disabled}
        aria-readonly=${this.readOnly}
        aria-orientation=${this.axis}
        style=${this.geometry}
        @pointerdown=${this.begin}
      >
        <i class="track" aria-hidden="true"></i><i class="band" aria-hidden="true"></i>
        <b aria-hidden="true"></b>
        <em aria-hidden="true" ?hidden=${!this.showPrediction || this.prediction === null}></em>
        <strong aria-hidden="true"></strong>
      </div>
      <span id="error" ?hidden=${!this.customError}>${this.customError}</span>
      <footer>
        <button
          type="button"
          aria-label="Decrease"
          ?disabled=${this.unavailable}
          @click=${() => this.action('ArrowLeft', true)}
        >
          −
        </button>
        <button
          type="button"
          class="launch"
          ?disabled=${this.unavailable}
          @click=${() => this.action('Enter', true)}
        >
          Launch
        </button>
        <button
          type="button"
          aria-label="Increase"
          ?disabled=${this.unavailable}
          @click=${() => this.action('ArrowRight', true)}
        >
          +
        </button>
      </footer>
    </section>`;
  }
}
