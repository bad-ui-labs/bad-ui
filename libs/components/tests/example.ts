import '@bad-ui-labs/components/slingshot-slider';

const slider = document.querySelector('bad-slingshot-slider')!;
const form = document.querySelector('form')!;
const preview = document.querySelector<HTMLOutputElement>('#preview')!;
const commit = document.querySelector<HTMLOutputElement>('#commit')!;
const submitted = document.querySelector<HTMLOutputElement>('#submitted')!;

slider.addEventListener('preview-change', ({ detail }) => {
  preview.value = String(detail ?? '—');
});
slider.addEventListener('change', ({ detail }) => {
  commit.value = String(detail);
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  submitted.value = new FormData(form).getAll('volume').join(', ');
});
form.addEventListener('reset', () => {
  // A microtask can run before the browser resets the slider and output elements.
  setTimeout(() => {
    commit.value = String(slider.value);
  }, 0);
});
