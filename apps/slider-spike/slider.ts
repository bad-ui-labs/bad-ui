const limit = (n: number) => Math.max(0, Math.min(100, n));
const reflect = (n: number) => 100 - Math.abs((((n % 200) + 200) % 200) - 100);

// TypeScript requires a variadic constructor for mixin bases.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function slider<T extends new (...args: any[]) => HTMLElement>(Base: T) {
  return class extends Base {
    private committed = 50;
    private prediction: number | null = null;
    private vertical = false;
    private force = 1;
    private blocked = false;
    private locked = false;
    private frame = 0;
    private travel = 0;
    private position = 50;
    private drag?: { id: number; start: number; length: number; rail: HTMLElement };
    private listeners?: AbortController;

    get value() {
      return this.committed;
    }
    set value(n: number) {
      if (Number.isFinite(n)) {
        this.committed = Math.round(limit(n));
        this.cancel();
      }
    }
    get previewValue() {
      return this.prediction;
    }
    get orientation() {
      return this.vertical ? 'vertical' : 'horizontal';
    }
    set orientation(v: 'vertical' | 'horizontal') {
      this.vertical = v === 'vertical';
      this.cancel();
    }
    get forceMultiplier() {
      return this.force;
    }
    set forceMultiplier(n: number) {
      if (n >= 0.25 && n <= 4) {
        this.force = n;
        this.cancel();
      }
    }
    get disabled() {
      return this.blocked;
    }
    set disabled(v: boolean) {
      this.blocked = v;
      this.cancel();
    }
    get readOnly() {
      return this.locked;
    }
    set readOnly(v: boolean) {
      this.locked = v;
      this.cancel();
    }
    reset() {
      this.value = 50;
    }
    protected refresh() {}
    protected get view() {
      const end = this.value + this.travel;
      const low = end < 0 || end > 200;
      const high = end > 100 || end < -100;
      return {
        axis: this.orientation,
        style: `--anchor:${this.value}%;--pos:${this.position}%;--target:${this.prediction ?? this.value}%;--from:${Math.min(this.position, this.value)}%;--length:${Math.abs(this.position - this.value)}%`,
        turns: [
          low ? (this.vertical ? '0 ↥' : '0 ↪') : '',
          high ? (this.vertical ? '100 ↧' : '100 ↩') : '',
        ]
          .filter(Boolean)
          .join('  '),
        label: `Preview: ${this.prediction ?? '—'}`,
      };
    }
    protected connect() {
      const root = this.shadowRoot!;
      this.listeners = new AbortController();
      const options = { signal: this.listeners.signal };
      root.addEventListener(
        'pointerdown',
        (e) => {
          if (!(e instanceof PointerEvent)) return;
          const rail = (e.target as Element).closest<HTMLElement>('[role=slider]');
          if (
            !rail ||
            this.disabled ||
            this.readOnly ||
            e.button !== 0 ||
            !e.isPrimary ||
            this.drag
          )
            return;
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
        },
        options,
      );
      const pull = (e: PointerEvent) => {
        const d = this.drag;
        if (!d || d.id !== e.pointerId) return;
        const p = (100 * (this.axis(e) - d.start)) / d.length;
        this.position = limit(this.value - p);
        this.travel = Math.max(-200, Math.min(200, p * this.force));
        this.predict(Math.round(reflect(this.value + this.travel)));
      };
      root.addEventListener(
        'pointermove',
        (e) => {
          if (e instanceof PointerEvent) pull(e);
        },
        options,
      );
      root.addEventListener(
        'pointerup',
        (e) => {
          if (!(e instanceof PointerEvent)) return;
          if (this.drag?.id !== e.pointerId) return;
          pull(e);
          if (this.drag) {
            this.release();
            this.launch();
          }
        },
        options,
      );
      for (const type of ['pointercancel', 'lostpointercapture'] as const)
        root.addEventListener(
          type,
          (e) => {
            if (e instanceof PointerEvent && this.drag?.id === e.pointerId) this.cancel();
          },
          options,
        );
      root.addEventListener(
        'keydown',
        (e) => {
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
            this.action(e.key);
          }
        },
        options,
      );
      root.addEventListener(
        'click',
        (e) => {
          const key = (e.target as HTMLElement).dataset.key;
          if (key) this.action(key);
        },
        options,
      );
      root.addEventListener(
        'focusout',
        (e) => {
          if (!(e instanceof FocusEvent)) return;
          if (root.contains(e.relatedTarget as Node | null) || this.disabled) return;
          if (!this.frame) this.cancel();
          this.notify('focus-exit', this.value);
        },
        options,
      );
      this.refresh();
    }
    protected disconnect() {
      this.listeners?.abort();
      this.cancel();
    }
    private axis(e: PointerEvent) {
      return this.vertical ? e.clientY : -e.clientX;
    }
    private release() {
      const d = this.drag;
      this.drag = undefined;
      if (d?.rail.hasPointerCapture(d.id)) d.rail.releasePointerCapture(d.id);
    }
    private notify(name: string, detail: number | null) {
      this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
    }
    private predict(next: number | null) {
      const changed = next !== this.prediction;
      this.prediction = next;
      this.refresh();
      if (changed && this.isConnected) this.notify('preview-change', next);
    }
    private cancel() {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.travel = 0;
      this.position = this.value;
      this.release();
      this.predict(null);
    }
    private action(key: string) {
      if (this.disabled || this.readOnly || this.frame || this.drag) return;
      if (key === 'Enter' || key === ' ') {
        this.launch();
        return;
      }
      const step = key === 'ArrowUp' || key === 'ArrowRight' ? 1 : -1;
      const target =
        key === 'Home' ? 0 : key === 'End' ? 100 : limit((this.prediction ?? this.value) + step);
      this.travel = target - this.value;
      this.predict(target);
    }
    private launch() {
      const target = this.prediction;
      if (target === null) return;
      const start = performance.now();
      const tick = (now: number) => {
        const progress = Math.max(0, (now - start) / 500);
        if (progress >= 1) {
          const changed = this.value !== target;
          this.value = target;
          if (changed) this.notify('change', target);
          return;
        }
        this.position = reflect(this.value + this.travel * progress);
        this.frame = requestAnimationFrame(tick);
        this.refresh();
      };
      tick(
        !this.travel || matchMedia('(prefers-reduced-motion: reduce)').matches
          ? start + 500
          : start,
      );
    }
  };
}
