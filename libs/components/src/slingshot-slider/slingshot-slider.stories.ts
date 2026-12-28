import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html, render } from 'lit';
import './index.js';

const meta = {
  title: 'Controls/Slingshot Slider',
  parameters: { layout: 'padded' },
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

function example(
  description: string,
  options: { disabled?: boolean; min?: number; start?: number; interrupt?: boolean } = {},
): HTMLElement {
  const card = document.createElement('article');
  const slider = document.createElement('bad-slingshot-slider');
  const status = document.createElement('output');
  let changes = 0;

  card.style.maxWidth = '42rem';
  slider.name = 'distance';
  slider.defaultValue = 50;
  slider.value = options.start ?? 50;
  slider.disabled = options.disabled ?? false;
  const validate = (): void => {
    slider.setCustomValidity(
      options.min !== undefined && slider.value < options.min
        ? `Land at ${options.min} or higher.`
        : '',
    );
  };
  const report = (event: string): void => {
    status.textContent = `Value: ${slider.value} · Preview: ${slider.previewValue ?? '—'} · Changes: ${changes} · Last: ${event}`;
  };

  slider.addEventListener('change', () => {
    changes++;
    validate();
    report('change');
  });
  slider.addEventListener('preview-change', () => report('preview-change'));
  slider.addEventListener('focus-exit', () => report('focus-exit'));
  const reset = (): void => {
    slider.form?.reset();
    validate();
    report('reset');
  };
  const interrupt = (): void => {
    slider.value = 25;
    report('host write');
  };

  validate();
  report('ready');
  render(
    html`<h1>Slingshot Slider</h1>
      <p>${description}</p>
      <form>
        ${slider} ${status}
        <p>
          <button type="button" @click=${reset}>Reset</button>
          ${options.interrupt ? html`<button type="button" @click=${interrupt}>Write 25</button>` : null}
        </p>
      </form>
      <label
        >Track
        <select
          @change=${(event: Event) => {
            slider.orientation =
              (event.target as HTMLSelectElement).value === 'vertical' ? 'vertical' : 'horizontal';
          }}
        >
          <option>horizontal</option>
          <option>vertical</option>
        </select>
      </label>
      <label
        >Force (×)
        <select
          @change=${(event: Event) => {
            slider.force = Number((event.target as HTMLSelectElement).value);
          }}
        >
          ${[0.25, 0.5, 1, 2, 4].map((force) => html`<option ?selected=${force === 1}>${force}</option>`)}
        </select>
      </label>`,
    card,
  );

  return card;
}

export const Default: Story = {
  render: (): HTMLElement =>
    example(
      'Pull and release, or aim with the arrow keys and press Enter. Only landing changes the value.',
    ),
};

export const Disabled: Story = {
  render: (): HTMLElement =>
    example('The slider ignores input while disabled.', { disabled: true }),
};

export const Invalid: Story = {
  render: (): HTMLElement => example('Land at 60 or higher to clear the error.', { min: 60 }),
};

export const Reset: Story = {
  render: (): HTMLElement =>
    example('Reset restores 50 without a change event, even during flight.', { start: 75 }),
};

export const Interrupted: Story = {
  render: (): HTMLElement =>
    example(
      'Press End on the slider, then Enter. Click Write 25 before landing to cancel the flight.',
      { interrupt: true },
    ),
};
