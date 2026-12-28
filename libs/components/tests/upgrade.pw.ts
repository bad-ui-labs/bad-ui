import { expect, test } from '@playwright/test';
import type { SlingshotSliderElement } from '@bad-ui-labs/components/slingshot-slider';

interface FormSnapshot {
  name: string | null;
  disabled: boolean;
  entries: [string, FormDataEntryValue][];
}

test('FR-003, FR-004, FR-006 native form properties survive slider upgrade', async ({ page }) => {
  await page.route('**/upgrade.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<form></form>' }),
  );
  await page.goto('/upgrade.html');

  const states = await page.evaluate(async () => {
    const form = document.forms[0];
    const field: SlingshotSliderElement = document.createElement('bad-slingshot-slider');
    const entry = '/dist/slingshot-slider/index.js';
    const snapshot = (): FormSnapshot => ({
      name: field.getAttribute('name'),
      disabled: field.matches(':disabled'),
      entries: Array.from(new FormData(form).entries()),
    });

    field.name = 'volume';
    field.disabled = true;
    form.append(field);

    await import(entry);
    await field.updateComplete;
    const upgraded = snapshot();

    field.disabled = false;
    const enabled = snapshot();

    field.name = 'gain';
    const renamed = snapshot();

    field.disabled = true;

    return { upgraded, enabled, renamed, disabledAgain: snapshot() };
  });

  expect(states).toEqual({
    upgraded: { name: 'volume', disabled: true, entries: [] },
    enabled: { name: 'volume', disabled: false, entries: [['volume', '50']] },
    renamed: { name: 'gain', disabled: false, entries: [['gain', '50']] },
    disabledAgain: { name: 'gain', disabled: true, entries: [] },
  });
});
