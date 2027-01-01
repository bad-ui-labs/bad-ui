import { expect, test } from '@playwright/test';

test('FR-002, FR-005, FR-006 submit the previous commit until landing, then reset', async ({
  page,
}) => {
  await page.goto('/tests/example.html');
  const rail = page.getByRole('slider');
  const submit = page.getByRole('button', { name: 'Submit' });

  await rail.press('End');

  await expect(page.locator('#preview')).toHaveText('100');
  await expect(page.locator('#commit')).toHaveText('25');

  await rail.evaluate((node) => {
    node.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    document.querySelector('form')!.requestSubmit();
  });

  await expect(page.locator('#submitted')).toHaveText('25');
  await expect(page.locator('#commit')).toHaveText('100');
  await expect(page.locator('#preview')).toHaveText('—');

  await submit.click();

  await expect(page.locator('#submitted')).toHaveText('100');

  await page.getByRole('button', { name: 'Reset' }).click();

  await expect(page.locator('#commit')).toHaveText('25');
  await expect(rail).toHaveAttribute('aria-valuenow', '25');
});

test('FR-005, FR-006 reset displays and submits a changed baseline', async ({ page }) => {
  await page.goto('/tests/example.html');
  const form = page.locator('form');

  await page.evaluate(() => {
    document.querySelector('bad-slingshot-slider')!.defaultValue = 40;
  });

  await expect(page.locator('#commit')).toHaveText('25');

  await page.getByRole('button', { name: 'Reset' }).click();

  await expect(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '40');
  expect(
    await form.evaluate((node) => new FormData(node as HTMLFormElement).getAll('volume')),
  ).toEqual(['40']);
  await expect(page.locator('#commit')).toHaveText('40');
});

test('FR-001 every step is reachable twice at both motion limits', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/tests/example.html');
  const slider = page.locator('bad-slingshot-slider');
  const rail = page.getByRole('slider');

  for (const [force, deceleration] of [
    [0.25, 1.5],
    [4, 0.25],
  ]) {
    await slider.evaluate(
      (node, settings) => {
        const host = node as HTMLElementTagNameMap['bad-slingshot-slider'];

        host.configure({ min: -10, max: 10, step: 2, value: 0 });
        [host.force, host.deceleration] = settings;
      },
      [force, deceleration],
    );

    for (const direction of [1, -1]) {
      await rail.press(direction === 1 ? 'Home' : 'End');
      for (let index = 0; index <= 10; index++) {
        if (index) await rail.press(direction === 1 ? 'Shift+ArrowRight' : 'Shift+ArrowLeft');
        await rail.press('Enter');

        await expect(rail).toHaveAttribute('aria-valuenow', String(direction * (index * 2 - 10)));
      }
    }
  }
});
