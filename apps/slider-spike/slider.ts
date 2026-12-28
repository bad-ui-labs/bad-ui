import { baseline, type Flight } from './flight';

interface SliderEvents {
  change: CustomEvent<number>;
  'preview-change': CustomEvent<number | null>;
  'focus-exit': CustomEvent<number>;
}

type SliderListener<Options> = <K extends keyof SliderEvents>(
  type: K,
  listener: (event: SliderEvents[K]) => void,
  options?: boolean | Options,
) => void;

const limit = (n: number): number => Math.max(0, Math.min(100, n));

interface SliderView {
  axis: 'horizontal' | 'vertical';
  style: string;
  turns: string;
  label: string;
}

// TypeScript requires a variadic constructor for mixin bases.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ElementConstructor = new (...args: any[]) => HTMLElement;

export function slider<T extends ElementConstructor>(Base: T): SliderMixin<T>['Element'] {
  return new SliderMixin(Base).Element;
}

// Preserve the renderer's base type and the identity of the protected hooks.
class SliderMixin<T extends ElementConstructor> {
  readonly Element;

  constructor(Base: T) {
    this.Element = class extends Base {
      // Keep the custom change payload local to these elements.
      declare addEventListener: SliderListener<AddEventListenerOptions> &
        HTMLElement['addEventListener'];
      declare removeEventListener: SliderListener<EventListenerOptions> &
        HTMLElement['removeEventListener'];
      protected plan = baseline;
      private committed = 50;
      private prediction: number | null = null;
      private vertical = false;
      private force = 1;
      private blocked = false;
      private locked = false;
      private frame = 0;
      private recoveryFrame = 0;
      private motionVersion = 0;
      private flight?: Flight;
      private axisScale = 1;
      private travel = 0;
      private returned = false;
      private position = 50;
      private drag?: { id: number; start: number; length: number; rail: HTMLElement };
      private listeners?: AbortController;
      private tracking?: AbortController;

      get value(): number {
        return this.committed;
      }

      set value(n: number) {
        if (Number.isFinite(n)) {
          this.committed = Math.round(limit(n));
          this.onValueCommitted();
          this.cancel();
        }
      }

      get previewValue(): number | null {
        return this.prediction;
      }

      get orientation(): 'vertical' | 'horizontal' {
        return this.vertical ? 'vertical' : 'horizontal';
      }

      set orientation(v: 'vertical' | 'horizontal') {
        this.vertical = v === 'vertical';
        this.cancel();
      }

      get forceMultiplier(): number {
        return this.force;
      }

      set forceMultiplier(n: number) {
        if (n >= 0.25 && n <= 4) {
          this.force = n;
          this.cancel();
        }
      }

      get disabled(): boolean {
        return this.blocked;
      }

      set disabled(v: boolean) {
        this.blocked = v;
        this.syncFocus();
        this.cancel();
      }

      get readOnly(): boolean {
        return this.locked;
      }

      set readOnly(v: boolean) {
        this.locked = v;
        this.syncFocus();
        this.cancel();
      }

      reset(): void {
        this.value = 50;
      }

      protected refresh(): void {}

      // Focusability must change synchronously, even before Lit's next render.
      protected syncFocus(): void {
        const root = this.shadowRoot;
        const rail = root?.querySelector<HTMLElement>('[role=slider]');

        if (!root || !rail) return;
        const active = root.activeElement;

        if (this.disabled) {
          rail.removeAttribute('tabindex');
        } else {
          rail.tabIndex = 0;
        }
        root.querySelectorAll('button').forEach((button): void => {
          button.disabled = this.disabled || this.readOnly;
        });
        if (this.disabled && active instanceof HTMLElement) active.blur();
      }

      protected get instructions(): string {
        return 'Arrows pull. Shift plus arrows adjusts the landing. Enter or Space launches. Escape cancels.';
      }

      protected get minimum(): number {
        return Number(this.dataset.min);
      }

      protected get errorMessage(): string {
        const min = this.minimum;

        return !this.disabled && this.value < min ? `Minimum score is ${min}.` : '';
      }

      protected get view(): SliderView {
        const turns = this.flight?.turns ?? 0;
        const low = turns > 1 || (turns === 1 && this.travel < 0);
        const high = turns > 1 || (turns === 1 && this.travel > 0);
        const crossScale = 1 / this.axisScale;
        const scale = this.vertical
          ? `${crossScale},${this.axisScale}`
          : `${this.axisScale},${crossScale}`;

        return {
          axis: this.orientation,
          style: `--scale:${scale};--anchor:${this.value}%;--pos:${this.position}%;--target:${this.prediction ?? this.value}%;--from:${Math.min(this.position, this.value)}%;--length:${Math.abs(this.position - this.value)}%`,
          turns: [
            low ? (this.vertical ? '0 ↥' : '0 ↪') : '',
            high ? (this.vertical ? '100 ↧' : '100 ↩') : '',
          ]
            .filter(Boolean)
            .join('  '),
          label: this.returned
            ? `Back at ${this.value}`
            : `Preview: ${this.prediction ?? '—'}` +
              (this.travel && this.prediction === this.value ? ' (returns to start)' : ''),
        };
      }

      protected onValueCommitted(): void {
        // Form adapters must sync before cancel() can emit preview-change.
      }

      protected preparePull(pull: number): Flight {
        this.reset();

        return this.aim(pull * this.force, pull);
      }

      protected releasePull(pull: number, prepared?: Flight): void {
        if (this.disabled || this.readOnly) return;
        // Rebuild the shared launch only if a manual interaction replaced it.
        if (!prepared || this.flight !== prepared || this.frame) this.preparePull(pull);
        this.launch();
      }

      protected connect(): void {
        this.syncFocus();
        const root = this.shadowRoot!;

        this.listeners = new AbortController();
        const options = { signal: this.listeners.signal };

        root.addEventListener(
          'pointerdown',
          (e): void => {
            if (!(e instanceof PointerEvent)) return;
            const rail = (e.target as Element).closest<HTMLElement>('[role=slider]');

            if (
              !rail ||
              this.disabled ||
              this.readOnly ||
              e.button !== 0 ||
              !e.isPrimary ||
              this.drag
            ) {
              return;
            }
            e.preventDefault();
            this.cancel();
            rail.focus();
            rail.setPointerCapture(e.pointerId);
            const box = rail.getBoundingClientRect();

            this.drag = {
              rail,
              id: e.pointerId,
              start: this.axis(e),
              length: this.vertical ? box.height : box.width,
            };
            // Capture can be lost while the button is still down. Follow the
            // same pointer outside the shadow root until it ends or is cancelled.
            this.tracking = new AbortController();
            const tracking = { capture: true, signal: this.tracking.signal };

            window.addEventListener('pointermove', pull, tracking);
            window.addEventListener('pointerup', finish, tracking);
            window.addEventListener(
              'pointercancel',
              (event): void => {
                if (event.pointerId === this.drag?.id) this.cancel();
              },
              tracking,
            );
            window.addEventListener('blur', (): void => this.cancel(), {
              signal: this.tracking.signal,
            });
          },
          options,
        );
        const pull = (e: PointerEvent): void => {
          const d = this.drag;

          if (!d || d.id !== e.pointerId || !d.length) return;
          const p = (100 * (this.axis(e) - d.start)) / d.length;

          this.aim(p * this.force, p);
        };
        const finish = (e: PointerEvent): void => {
          if (this.drag?.id !== e.pointerId) return;
          pull(e);
          if (this.drag) {
            this.release();
            this.launch();
          }
        };

        root.addEventListener(
          'keydown',
          (e): void => {
            if (!(e instanceof KeyboardEvent)) return;
            if (e.key === 'Escape') {
              this.cancel();

              return;
            }
            if (!(e.target as Element).matches('[role=slider]')) return;
            if (
              [
                'ArrowRight',
                'ArrowUp',
                'ArrowDown',
                'ArrowLeft',
                'Home',
                'End',
                'Enter',
                ' ',
              ].includes(e.key)
            ) {
              e.preventDefault();
              this.action(e.key, e.shiftKey);
            }
          },
          options,
        );
        root.addEventListener(
          'click',
          (e): void => {
            const key = (e.target as HTMLElement).dataset.key;

            if (key) this.action(key, true);
          },
          options,
        );
        root.addEventListener(
          'focusout',
          (e): void => {
            if (!(e instanceof FocusEvent)) return;
            if (root.contains(e.relatedTarget as Node | null) || this.disabled) return;
            if (!this.frame) this.cancel();
            this.notify('focus-exit', this.value);
          },
          options,
        );
        this.refresh();
      }

      protected disconnect(): void {
        this.listeners?.abort();
        this.cancel();
      }

      private axis(e: PointerEvent): number {
        return this.vertical ? e.clientY : -e.clientX;
      }

      private release(): void {
        this.tracking?.abort();
        this.tracking = undefined;
        const d = this.drag;

        this.drag = undefined;
        if (d?.rail.hasPointerCapture(d.id)) d.rail.releasePointerCapture(d.id);
      }

      private notify<K extends keyof SliderEvents>(
        name: K,
        detail: SliderEvents[K]['detail'],
      ): void {
        this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
      }

      private predict(next: number | null): void {
        const changed = next !== this.prediction;

        this.prediction = next;
        this.refresh();
        if (changed && this.isConnected) this.notify('preview-change', next);
      }

      private cancel(): void {
        this.stopRecovery();
        this.returned = false;
        cancelAnimationFrame(this.frame);
        this.frame = 0;
        this.flight = undefined;
        this.travel = 0;
        this.position = this.value;
        this.release();
        this.predict(null);
      }

      private aim(travel: number, pull = travel / this.force, precise = false): Flight {
        this.stopRecovery();
        this.returned = false;
        this.position = limit(this.value - pull);
        this.travel = travel;
        this.flight = this.plan(this.value, this.position, travel, precise);
        this.predict(this.flight.target);

        return this.flight;
      }

      private action(key: string, precise: boolean): void {
        if (this.disabled || this.readOnly || this.frame || this.drag) return;
        if (key === 'Enter' || key === ' ') {
          this.launch();

          return;
        }
        const step = key === 'ArrowUp' || key === 'ArrowRight' ? 1 : -1;

        if (!precise && key.startsWith('Arrow')) {
          this.aim(this.travel - step * this.force);

          return;
        }
        const target =
          key === 'Home' ? 0 : key === 'End' ? 100 : limit((this.prediction ?? this.value) + step);

        this.aim(target - this.value, undefined, true);
      }

      private launch(): void {
        const flight = this.flight;
        const start = performance.now();

        if (!flight) return;
        if (!flight.duration || matchMedia('(prefers-reduced-motion: reduce)').matches) {
          this.land(flight.target);

          return;
        }
        const tick = (now: number): void => {
          const progress = Math.max(0, (now - start) / flight.duration);

          if (progress >= 1) {
            this.land(flight.target, flight.recoveryScale);

            return;
          }
          const sample = flight.sample(progress);

          this.position = sample.position;
          this.axisScale = sample.axisScale;
          this.frame = requestAnimationFrame(tick);
          this.refresh();
        };

        tick(start);
      }

      private stopRecovery(): void {
        this.motionVersion++;
        cancelAnimationFrame(this.recoveryFrame);
        this.recoveryFrame = 0;
        this.axisScale = 1;
      }

      private recoverShape(scaleAt: (ms: number) => number): void {
        const start = performance.now();
        const tick = (now: number): void => {
          this.axisScale = scaleAt(now - start);
          this.recoveryFrame = this.axisScale < 1 ? requestAnimationFrame(tick) : 0;
          this.refresh();
        };

        tick(start);
      }

      private land(target: number, recoveryScale?: Flight['recoveryScale']): void {
        const changed = this.value !== target;
        const returned = !changed && this.travel !== 0;
        // The value setter cancels once. A synchronous preview listener can cancel again.
        const landingVersion = this.motionVersion + 1;

        this.value = target;
        const uninterrupted = this.motionVersion === landingVersion;

        if (uninterrupted && recoveryScale && this.isConnected) this.recoverShape(recoveryScale);
        if (uninterrupted && returned) {
          this.returned = true;
          this.refresh();
        }
        if (changed && this.value === target) this.notify('change', target);
      }
    };
  }
}
