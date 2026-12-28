import { expect, test, type Page } from '@playwright/test';

function entries(page: Page): Promise<{ [k: string]: FormDataEntryValue }> {
  return page
    .locator('form')
    .evaluate((form): { [k: string]: FormDataEntryValue } =>
      Object.fromEntries(new FormData(form as HTMLFormElement)),
    );
}

test.beforeEach(async ({ page }): Promise<void> => {
  await page.goto('/native.html');

  await expect(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '50');
});

for (const action of ['host write', 'landing'] as const) {
  test(
    'FR-002, FR-006, FR-008 synchronous preview clear on ' + action,
    async ({ page }): Promise<void> => {
      await page.clock.install();
      await page.clock.pauseAt(new Date(Date.now() + 3000));
      const host = page.locator('native-slider');

      if (action === 'host write') await page.getByText('Write 75').click();
      await host.evaluate((el): void => {
        const slider = el as HTMLElementTagNameMap['native-slider'];
        const form = slider.closest('form')!;

        slider.addEventListener('preview-change', (event): void => {
          if (event.detail !== null) return;
          slider.dataset.snapshot = JSON.stringify({
            value: slider.value,
            score: new FormData(form).get('score'),
            invalid: slider.matches(':invalid'),
          });
        });
      });
      const rail = page.getByRole('slider');

      await rail.press('End');
      await rail.press('Enter');
      await page.clock.runFor(100);

      await expect(host).toHaveJSProperty('previewValue', 100);

      if (action === 'host write') {
        await host.evaluate((el): void => {
          (el as HTMLElementTagNameMap['native-slider']).value = 10;
        });
      } else {
        await page.clock.runFor(500);
      }
      const expected = action === 'host write' ? 10 : 100;

      expect(JSON.parse((await host.getAttribute('data-snapshot')) ?? 'null')).toEqual({
        value: expected,
        score: String(expected),
        invalid: expected < 60,
      });
    },
  );
}

test('FR-003, FR-006 name and zero survive silent writes', async ({ page }): Promise<void> => {
  const host = page.locator('native-slider');

  expect(await entries(page)).toEqual({ score: '50' });

  await host.evaluate((el): void => {
    const slider = el as HTMLElementTagNameMap['native-slider'];

    slider.addEventListener('change', (): void => slider.setAttribute('data-echo', 'true'));
    slider.removeAttribute('min');
    slider.setAttribute('name', 'points');
    slider.value = 0;
    slider.value = 0;
  });

  expect(await entries(page)).toEqual({ points: '0' });
  await expect(page.locator('native-slider:valid')).toHaveCount(1);
  await expect(host).not.toHaveAttribute('data-echo', 'true');

  await host.evaluate((el): void => el.removeAttribute('name'));

  expect(await entries(page)).toEqual({});
});

test('FR-002, FR-006 block invalid submissions and send a real GET after correction', async ({
  page,
}): Promise<void> => {
  const submit = page.getByRole('button', { name: 'Submit', exact: true });
  const rail = page.getByRole('slider');

  await submit.click();

  await expect(page).toHaveURL('/native.html');
  await expect(rail).toBeFocused();

  await rail.press('End');

  expect(await entries(page)).toEqual({ score: '50' });
  await expect(page.locator('native-slider:invalid')).toHaveCount(1);

  await rail.press('Enter');

  await expect(rail).toHaveAttribute('aria-valuenow', '100');
  await expect(page.locator('native-slider:valid')).toHaveCount(1);

  await submit.click();

  await expect(page).toHaveURL('/native.html');

  const confirm = page.getByLabel('Confirm submission');

  await expect(confirm).toBeFocused();
  await expect(page.locator('native-confirm:invalid')).toHaveCount(1);

  await confirm.check();

  expect(await entries(page)).toEqual({ score: '100', confirmed: 'yes' });

  await submit.click();

  await expect(page).toHaveURL('/native.html?score=100&confirmed=yes');
});

test('FR-007 focus moves within the shadow tree before one boundary exit', async ({
  page,
}): Promise<void> => {
  const rail = page.getByRole('slider');

  await page.locator('native-slider').evaluate((el): void => {
    el.setAttribute('data-exits', '0');
    el.addEventListener('focus-exit', (): void =>
      el.setAttribute('data-exits', String(Number(el.getAttribute('data-exits')) + 1)),
    );
  });
  await rail.focus();
  await page.getByRole('button', { name: 'Launch' }).focus();

  await expect(page.locator('native-slider')).toHaveAttribute('data-exits', '0');

  await page.getByLabel('Confirm submission').focus();

  await expect(page.locator('native-slider')).toHaveAttribute('data-exits', '1');
  await expect(page.locator('#state')).toContainText('· touched');
});

test('FR-004 disabled fieldset accepts writes and excludes an invalid score from GET', async ({
  page,
}): Promise<void> => {
  await page.getByLabel('Disable score fieldset').check();
  await page.getByText('Write 75').click();

  await expect(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '75');

  await page.locator('native-slider').evaluate((el): void => {
    (el as HTMLElementTagNameMap['native-slider']).value = 10;
  });
  await page.getByLabel('Confirm submission').check();
  await page.getByRole('button', { name: 'Submit', exact: true }).click();

  await expect(page).toHaveURL('/native.html?confirmed=yes');
});

for (const action of ['reset', 'disable', 'write', 'submit'] as const) {
  test('FR-002–006, FR-008 during flight: ' + action, async ({ page }): Promise<void> => {
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 3000));
    const host = page.locator('native-slider');
    const rail = page.getByRole('slider');
    const lock = page.getByLabel('Disable score fieldset');
    const confirm = page.getByLabel('Confirm submission');

    await confirm.check();
    await page.getByText('Write 75').click();
    await host.evaluate((el): void =>
      el.addEventListener('change', (): void => el.setAttribute('data-change', 'true')),
    );
    await rail.press('End');
    await rail.press('Enter');
    await page.clock.runFor(100);

    await expect(host).toHaveJSProperty('previewValue', 100);
    expect(await entries(page)).toEqual({ score: '75', confirmed: 'yes' });

    if (action === 'submit') {
      await page.getByRole('button', { name: 'Submit', exact: true }).click();

      await expect(page).toHaveURL('/native.html?score=75&confirmed=yes');

      return;
    }
    if (action === 'reset') {
      await page.getByText('Reset').click();
      await page.clock.runFor(32);

      await expect(confirm).not.toBeChecked();
      await expect(page.locator('#state')).toHaveText('50 · invalid · untouched');
    } else if (action === 'disable') {
      await lock.check();

      await expect(rail).toHaveAttribute('aria-disabled', 'true');

      await rail.focus();

      await expect(rail).not.toBeFocused();
      expect(await entries(page)).toEqual({ confirmed: 'yes' });
      await expect(host).toHaveJSProperty('previewValue', null);

      await lock.uncheck();
    } else {
      await host.evaluate((el): void => {
        (el as HTMLElementTagNameMap['native-slider']).value = 10;
      });
    }
    await page.clock.runFor(600);
    const expected = { reset: '50', disable: '75', write: '10' };

    expect((await entries(page)).score).toBe(expected[action]);
    await expect(host).toHaveJSProperty('previewValue', null);
    await expect(host).not.toHaveAttribute('data-change', 'true');
  });
}
