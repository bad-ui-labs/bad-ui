import { expect, test } from '@playwright/test';

test('SSR hosts survive hydration and receive non-default properties', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const response = await page.goto('/react');
  expect((await response!.text()).match(/<lit-slider/g)).toHaveLength(3);
  await expect(page.locator('body')).toHaveAttribute('data-reused', 'true', { timeout: 10000 });
  await expect(page.getByRole('slider')).toHaveCount(3);
  for (const host of await page.locator('lit-slider').all())
    await expect(host).toHaveJSProperty('value', 35);
  expect(errors).toEqual([]);
});

for (const name of ['controlled', 'uncontrolled', 'wrapper']) {
  test(name + ' FR-002, FR-003, FR-007 commit, focus exit and silent writes', async ({ page }) => {
    await page.goto('/react');
    const card =
      name === 'wrapper'
        ? page.locator('form')
        : page.locator('section').filter({
            has: page.getByRole('heading', { name: 'Direct JSX · ' + name, exact: true }),
          });
    const host = card.locator('lit-slider'),
      rail = host.getByRole('slider'),
      status = card.locator(':scope > output');
    await expect(host).toHaveJSProperty('value', 35);
    await host.evaluate((el) => {
      el.setAttribute('data-count', '0');
      el.addEventListener('change', () =>
        el.setAttribute('data-count', String(Number(el.getAttribute('data-count')) + 1)),
      );
    });
    await rail.press('End');
    await expect(host).toHaveJSProperty('previewValue', 100);
    await host.getByText('Launch').focus();
    await expect(status).toHaveText('35 · untouched');
    await host.getByText('Launch').press('Enter');
    await expect(host).toHaveJSProperty('value', 100);
    await expect(host).toHaveAttribute('data-count', '1');
    await expect(status).toHaveText('100 · untouched');
    await card.getByText('Write 75').focus();
    await expect(status).toHaveText('100 · touched');
    await card.getByText('Write 75').click();
    await card.getByText('Write 75').click();
    await expect(host).toHaveJSProperty('value', 75);
    await card.getByText('Reset').click();
    await expect(status).toHaveText('35 · untouched');
    await expect(host).toHaveJSProperty('value', 35);
    await expect(host).toHaveAttribute('data-count', '1');
  });

  test(name + ' FR-005, FR-008 reset and host writes cancel a pending launch', async ({ page }) => {
    await page.goto('/react');
    const card = page
      .locator('main > div > section, main > div > form')
      .nth(['controlled', 'uncontrolled', 'wrapper'].indexOf(name));
    const rail = card.getByRole('slider');
    for (const action of ['Reset', 'Write 75']) {
      await rail.press('End');
      await rail.press('Enter');
      await card.getByText(action).click();
      await page.waitForTimeout(600);
      await expect(card.locator('lit-slider')).toHaveJSProperty(
        'value',
        action === 'Reset' ? 35 : 75,
      );
    }
  });
}

test('FR-004, FR-006 validation, focus, disabled submission and host writes', async ({ page }) => {
  await page.goto('/react');
  const form = page.locator('form'),
    rail = form.getByRole('slider');
  await form.getByText('Submit', { exact: true }).click();
  await expect(form.getByRole('alert')).toHaveText('Minimum score is 60');
  await expect(rail).toBeFocused();
  await rail.press('End');
  await form.getByText('Disable').click();
  await expect(rail).toHaveAttribute('aria-disabled', 'true');
  await expect(form.locator('lit-slider')).toHaveJSProperty('previewValue', null);
  await form.getByText('Write 75').click();
  await expect(form.locator('lit-slider')).toHaveJSProperty('value', 75);
  await form.getByText('Submit', { exact: true }).click();
  await expect(form.locator('p[role=status]')).toHaveText('Submitted · omitted');
  await form.getByText('Enable').click();
  await form.getByText('Submit', { exact: true }).click();
  await expect(form.locator('p[role=status]')).toHaveText('Submitted · 75');
  await expect(form.getByRole('alert')).toHaveCount(0);
  await rail.press('End');
  await rail.press('Enter');
  await expect(form.locator('lit-slider')).toHaveJSProperty('value', 100);
  await form.getByText('Submit', { exact: true }).click();
  await expect(form.locator('p[role=status]')).toHaveText('Submitted · 100');
});
