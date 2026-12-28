import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html, render, type TemplateResult } from 'lit';
import { live } from 'lit/directives/live.js';
import type { Braking } from './braking';
import { experiment } from './experiment';
import { baseline, type Flight, type Trajectory } from './flight';
import { LitSlider } from './lit';
import './demo.css';
import './animation.css';

export default {
  title: 'Controls/Slingshot Slider',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;

class TrialSlider extends LitSlider {
  private prepared?: Flight;

  configure(
    plan: Trajectory,
    pull: number,
    force: number,
    axis: 'horizontal' | 'vertical',
  ): Flight {
    this.plan = plan;
    this.orientation = axis;
    this.forceMultiplier = force;
    this.prepared = this.preparePull(pull);

    return this.prepared;
  }

  run(pull: number): void {
    this.releasePull(pull, this.prepared);
  }
}

if (!customElements.get('trial-slider')) customElements.define('trial-slider', TrialSlider);

const presets = [
  { label: 'Tiny', pull: 1, force: 1 },
  { label: 'Short', pull: 10, force: 1 },
  { label: 'Long', pull: 45, force: 1 },
  { label: 'One bounce', pull: 20, force: 4 },
  { label: 'Multi-bounce', pull: 90, force: 4 },
];

interface Lane {
  card: TemplateResult;
  prepare(plan: Trajectory, pull: number, force: number, axis: 'horizontal' | 'vertical'): void;
  launch(pull: number): void;
  reset(): void;
}

function lane(name: string, description: string): Lane {
  const slider = document.createElement('trial-slider') as TrialSlider;
  const status = document.createElement('output');
  const stats = document.createElement('div');
  let commits = 0;
  const report = (): void => {
    status.textContent = `Value: ${slider.value} · Changes: ${commits}`;
  };

  slider.dataset.label = name;
  slider.addEventListener('change', (): void => {
    commits++;
    report();
  });

  return {
    card: html`<section>
      <h2>${name}</h2>
      <p>${description}</p>
      ${stats}${slider}${status}
    </section>`,
    prepare(plan: Trajectory, pull: number, force: number, axis: 'horizontal' | 'vertical'): void {
      const flight = slider.configure(plan, pull, force, axis);

      commits = 0;
      report();
      stats.textContent = `50 → ${flight.target} · ${Math.round(flight.duration)} ms · Hits: ${flight.turns}`;
    },
    launch(pull: number): void {
      commits = 0;
      slider.run(pull);
      report();
    },
    reset(): void {
      commits = 0;
      slider.reset();
      report();
    },
  };
}

function playground(): HTMLElement {
  const root = document.createElement('article');
  const lanes = [
    lane('Original', 'Linear motion with a 500 ms minimum.'),
    lane('Elastic', 'Accelerate, reflect and slow to a stop.'),
    lane('Visual impact', 'Stretch at speed, squash on impact. Same path as Elastic.'),
    lane('Energy loss', 'Compress on impact. At 100% loss, recover in place.'),
  ];
  let pull = 90;
  let force = 4;
  let loss = 50;
  let curve: Braking['curve'] = 'constant';
  let deceleration = 1;
  let scope: NonNullable<Braking['scope']> = 'final';
  let axis: 'horizontal' | 'vertical' = 'horizontal';

  function range(
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    update: (value: number) => void,
  ): TemplateResult {
    return html`<label
      >${label} <b>${value}</b
      ><input
        type="range"
        min=${min}
        max=${max}
        step=${step}
        .value=${live(String(value))}
        @input=${(event: Event): void => {
          update((event.target as HTMLInputElement).valueAsNumber);
          draw();
        }}
    /></label>`;
  }

  function slowFinish(): void {
    pull = 100;
    force = 1.5;
    loss = 5;
    curve = 'exponential';
    deceleration = 0.5;
    scope = 'final';
    draw();
  }

  function draw(): void {
    const braking = { curve, deceleration, scope };
    const plans = [
      baseline,
      experiment(0, 'plain', braking),
      experiment(0, 'stretch', braking),
      experiment(loss, 'bounce', braking),
    ];
    const [positive, negative] = axis === 'vertical' ? ['down', 'up'] : ['left', 'right'];
    const direction = pull > 0 ? positive : negative;

    lanes.forEach((row, index): void => row.prepare(plans[index], pull, force, axis));
    render(
      html`
        <h1>Animation playground</h1>
        <p>
          Adjust Pull to stretch the band from 50. The dashed ring marks the landing. Press Launch
          all to release, or drag one slider to try it independently.
        </p>
        <div class="actions">
          ${presets.map(
            (preset): TemplateResult =>
              html`<button
                aria-pressed=${pull === preset.pull && force === preset.force}
                @click=${(): void => {
                  pull = preset.pull;
                  force = preset.force;
                  draw();
                }}
              >
                ${preset.label}
              </button>`,
          )}
          <button @click=${slowFinish}>Slow finish</button>
        </div>
        <div class="settings">
          ${range('Pull (%)', pull, -100, 100, 1, (value): void => {
            pull = value;
          })}
          ${range('Force (×)', force, 0.25, 4, 0.25, (value): void => {
            force = value;
          })}
          ${range('Energy lost per hit (%)', loss, 0, 100, 1, (value): void => {
            loss = value;
          })}
          ${range('Deceleration (×)', deceleration, 0.25, 1.5, 0.25, (value): void => {
            deceleration = value;
          })}
        </div>
        <div class="actions">
          <label
            >Braking
            <select
              .value=${live(curve)}
              @change=${(event: Event): void => {
                curve =
                  (event.target as HTMLSelectElement).value === 'exponential'
                    ? 'exponential'
                    : 'constant';
                draw();
              }}
            >
              <option value="constant">Constant</option>
              <option value="exponential">Exponential</option>
            </select>
          </label>
          <label
            >Deceleration scope
            <select
              .value=${live(scope)}
              @change=${(event: Event): void => {
                const value = (event.target as HTMLSelectElement).value;

                scope = value === 'distance' || value === 'flight' ? value : 'final';
                draw();
              }}
            >
              <option value="final">Final segment</option>
              <option value="flight">Entire flight</option>
              <option value="distance">Entire flight + landing distance</option>
            </select>
          </label>
          <span
            >${
              scope === 'distance'
                ? 'Lower Deceleration increases travel and can add hits.'
                : scope === 'flight'
                  ? 'Impact times can change. Landing stays fixed.'
                  : 'Only the finish changes.'
            }
            Original stays unchanged.</span
          >
        </div>
        <div class="actions launch-controls">
          <button class="run" @click=${(): void => lanes.forEach((row): void => row.launch(pull))}>
            Launch all
          </button>
          <button @click=${(): void => lanes.forEach((row): void => row.reset())}>Reset all</button>
          <label
            >Track
            <select
              @change=${(event: Event): void => {
                axis =
                  (event.target as HTMLSelectElement).value === 'vertical'
                    ? 'vertical'
                    : 'horizontal';
                draw();
              }}
            >
              <option>horizontal</option>
              <option>vertical</option>
            </select></label
          >
          <span
            >Travel:
            ${Number(((pull * force) / (scope === 'distance' ? deceleration : 1)).toFixed(2))} ·
            Speed retained: ${Math.round(Math.sqrt(1 - loss / 100) * 100)}%</span
          >
        </div>
        <p class="pull-guide">
          ${
            pull === 0
              ? 'No tension. Increase or decrease Pull to aim.'
              : `Pull ${direction} by ${Math.abs(pull)}% of the track.`
          }
          ${Math.abs(pull) > 50 ? 'The thumb stops at the edge. Extra pull still increases travel.' : ''}
        </p>
        <p class="motion-note">
          Reduced motion is active. Landings are immediate. Times below describe full motion.
        </p>
        <div class="demo-grid">${lanes.map((row): TemplateResult => row.card)}</div>
      `,
      root,
    );
  }

  root.className = 'flight-lab';
  draw();

  return root;
}

export const AnimationPlayground: StoryObj = { render: playground };
