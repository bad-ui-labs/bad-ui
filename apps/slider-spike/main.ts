import './vanilla';
import './lit';
import type { Control } from './vanilla';

const form = document.querySelector('form')!;

for (const control of document.querySelectorAll<Control>('vanilla-slider,lit-slider')) {
  const status = control.nextElementSibling!;
  let value = 50;
  let changes = 0;
  let touched = false;
  const show = (): void => {
    status.textContent = `Host: ${value} · ${value >= Number(control.dataset.min) ? 'valid' : 'invalid'} · ${changes} commits · ${touched ? 'touched' : 'untouched'}`;
  };

  control.addEventListener('change', (): void => {
    value = control.value;
    changes++;
    show();
  });
  control.addEventListener('focus-exit', (): void => {
    touched = true;
    show();
  });
  const configure = (): void => {
    control.forceMultiplier = Number(form.querySelector<HTMLSelectElement>('#force')!.value);
    control.orientation =
      form.querySelector<HTMLSelectElement>('#axis')!.value === 'vertical'
        ? 'vertical'
        : 'horizontal';
    control.disabled = form.querySelector('input')!.checked;
  };

  form.addEventListener('change', configure);
  form.addEventListener('reset', (): void => {
    // The reset event fires before the browser restores the form fields.
    control.forceMultiplier = 1;
    control.orientation = 'horizontal';
    control.disabled = false;
    control.reset();
    value = control.value;
    changes = 0;
    touched = false;
    show();
  });
  configure();
  show();
}
