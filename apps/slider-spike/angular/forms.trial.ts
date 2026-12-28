import { test, expect, type Locator } from '@playwright/test';

test('SSR and hydration reuse the five hosts', async ({ page }): Promise<void> => {
  const errors: string[] = [];

  page.on('pageerror', (error): void => {
    errors.push(error.message);
  });
  page.on('console', (msg): void => {
    if (msg.type() === 'error' || msg.text().includes('NG05')) {
      errors.push(msg.location().url + msg.text());
    }
  });
  const response = await page.goto('/');

  await expect(page).toHaveURL('/');
  expect(response!.request().redirectedFrom()).toBeNull();

  const html = await response!.text();

  expect(html.match(/<lit-slider/g)?.length, html.slice(0, 600)).toBe(5);
  expect(html).toContain('ngh=');

  await page.waitForSelector('body[data-reused]', { timeout: 8000 }).catch((): void => {});

  expect(errors).toEqual([]);
  await expect(page.locator('body')).toHaveAttribute('data-reused', 'true');
  await expect(page.getByRole('slider')).toHaveCount(5);
});

const signals = ['Signal Forms + CVA', 'Signal Forms + FormValueControl'];

test('Signal Forms fields commit independently', async ({ page }): Promise<void> => {
  const [cva, native] = signals.map((name): Locator =>
    page.locator('section').filter({ hasText: name }),
  );

  await page.goto('/');

  await expect(native.locator('signal-slider > lit-slider')).toHaveCount(1);

  await native.getByRole('slider').press('End');
  await native.getByRole('slider').press('Enter');

  await expect(native.locator(':scope > output')).toContainText('100 · valid');
  await expect(cva.locator(':scope > output')).toHaveText('50 · invalid · untouched');
});

for (const name of signals) {
  test(name + ' read-only keeps focus and rejects editing', async ({ page }): Promise<void> => {
    const host = page.locator('section').filter({ hasText: name }).locator('lit-slider');
    const rail = host.getByRole('slider');

    await page.goto('/');
    await page.getByText('Signal Forms: Read only').click();

    await expect(rail).toHaveAttribute('aria-readonly', 'true');

    await rail.focus();

    await expect(rail).toBeFocused();

    await rail.press('End');

    await expect(host).toHaveJSProperty('previewValue', null);

    await page.getByText('Write 75').click();

    await expect(host).toHaveJSProperty('value', 75);

    await page.getByText('Signal Forms: Allow edits').click();

    await expect(rail).toHaveAttribute('aria-readonly', 'false');

    await rail.press('Home');

    await expect(host).toHaveJSProperty('previewValue', 0);
  });
}
for (const name of ['Direct binding', 'Reactive Forms', 'Template-driven', ...signals]) {
  test(
    name + ' FR-005 reset with unchanged value cancels flight',
    async ({ page }): Promise<void> => {
      const host = page.locator('section').filter({ hasText: name }).locator('lit-slider');
      const rail = host.getByRole('slider');

      await page.goto('/');
      await rail.press('End');
      await rail.press('Enter');

      await expect(host).toHaveJSProperty('previewValue', 100);

      await page.getByText('Reset', { exact: true }).click();
      await page.waitForTimeout(550);

      expect(
        await host.evaluate((el): number => (el as HTMLElementTagNameMap['lit-slider']).value),
      ).toBe(50);
    },
  );

  test(name + ' FR-002–008 model, touch, validation and reset', async ({ page }): Promise<void> => {
    const card = page.locator('section').filter({ hasText: name });
    const host = card.locator('lit-slider');
    const rail = host.getByRole('slider');
    const status = card.locator(':scope > output');

    await page.goto('/');

    await expect(page.locator('body')).toHaveAttribute('data-reused', 'true');

    await host.evaluate((el): void => {
      el.setAttribute('data-changes', '0');
      el.addEventListener('change', (): void =>
        el.setAttribute('data-changes', String(Number(el.getAttribute('data-changes')) + 1)),
      );
    });

    await expect(status).toHaveText('50 · invalid · untouched');

    await rail.press('End');

    await expect(host).toHaveJSProperty('previewValue', 100);

    await host.getByRole('button', { name: 'Launch' }).focus();

    await expect(status).toHaveText('50 · invalid · untouched');

    await host.getByRole('button', { name: 'Launch' }).press('Enter');

    await expect(status).toHaveText('100 · valid · untouched');

    await page.getByText('Write 75').focus();

    await expect(status).toHaveText('100 · valid · touched');

    await page.getByText('Disable', { exact: true }).click();

    await expect(rail).toHaveAttribute('aria-disabled', 'true');

    await page.getByText('Write 75').click();

    await expect(host).toHaveJSProperty('value', 75);

    await page.getByText('Enable', { exact: true }).click();

    await expect(rail).toHaveAttribute('aria-disabled', 'false');

    await rail.press('Home');
    await rail.press('Enter');
    await page.getByText('Reset', { exact: true }).click();
    await page.waitForTimeout(550);

    await expect(status).toHaveText('50 · invalid · untouched');
    await expect(host).toHaveJSProperty('value', 50);
    await expect(host).toHaveJSProperty('previewValue', null);
    await expect(host).toHaveAttribute('data-changes', '1');
  });
}
