import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html, render } from 'lit';
import './lit';
import './demo.css';

const meta = {
  title: 'Controls/Slingshot Slider',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

function example(
  description: string,
  options: { disabled?: boolean; min?: number; start?: number; interrupt?: boolean } = {},
): HTMLElement {
  const card = document.createElement('article');
  const slider = document.createElement('lit-slider');

  slider.dataset.min = String(options.min ?? 0);
  slider.value = options.start ?? 50;
  slider.disabled = options.disabled ?? false;
  const status = document.createElement('output');
  let changes = 0;
  const report = (event: string): void => {
    status.textContent = `Value: ${slider.value} · Preview: ${slider.previewValue ?? '—'} · Changes: ${changes} · Last: ${event}`;
  };

  slider.addEventListener('change', (): void => {
    changes++;
    report('change');
  });
  slider.addEventListener('preview-change', (): void => report('preview-change'));
  slider.addEventListener('focus-exit', (): void => report('focus-exit'));
  const reset = (): void => {
    slider.reset();
    report('reset');
  };
  const interrupt = (): void => {
    slider.value = 25;
    report('host write');
  };

  report('ready');
  render(
    html`<h1>Slingshot Slider</h1>
      <p>${description}</p>
      <div class="demo-grid">
        <section>
          ${slider} ${status}
          <div class="actions">
            <button @click=${reset}>Reset</button>
            ${options.interrupt ? html`<button @click=${interrupt}>Write 25</button>` : null}
          </div>
        </section>
      </div>`,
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
