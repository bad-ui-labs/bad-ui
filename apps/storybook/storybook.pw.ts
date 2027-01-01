import { expect, test } from '@playwright/test';

for (const story of ['default', 'disabled', 'invalid', 'reset', 'interrupted']) {
  test(`FR-002–006, FR-008 Slingshot Slider / ${story}`, async ({ page }) => {
    const slider = page.getByRole('slider');
    const status = page.locator('form > output');

    await page.goto(`/iframe.html?id=controls-slingshot-slider--${story}&viewMode=story`);

    await expect(slider).toBeVisible();

    if (story === 'disabled') {
      await expect(slider).toBeDisabled();
      await expect(page.getByRole('button', { name: 'Launch' })).toBeDisabled();

      return;
    }

    if (story === 'invalid') {
      await expect(slider).toHaveAttribute('aria-invalid', 'true');
    }

    const now = new Date();

    await page.clock.install({ time: now });
    await page.clock.pauseAt(new Date(now.getTime() + 1000));
    await slider.press('End');

    await expect(status).toContainText('Preview: 100');

    const start = await slider.evaluate((rail) => getComputedStyle(rail).getPropertyValue('--pos'));

    await slider.press('Enter');
    await page.clock.runFor(100);

    await expect(slider).not.toHaveCSS('--pos', start);
    await expect(slider).not.toHaveCSS('--pos', '100%');
    await expect(status).toContainText('Changes: 0');

    if (story === 'reset' || story === 'interrupted') {
      const reset = story === 'reset';
      const action = page.getByRole('button', { name: reset ? 'Reset' : 'Write 25' });

      // Leaving the rail cancels an unlaunched preview but preserves a flight.
      await action.focus();

      await expect(action).toBeFocused();
      await expect(status).toContainText(`Value: ${reset ? 75 : 50} · Preview: 100 · Changes: 0`);

      await action.press('Enter');
      await page.clock.runFor(3000);

      await expect(status).toContainText(`Value: ${reset ? 50 : 25} · Preview: — · Changes: 0`);
    } else {
      await page.clock.runFor(3000);

      await expect(status).toContainText('Value: 100 · Preview: — · Changes: 1');
      await expect(slider).toHaveAttribute('aria-invalid', 'false');
    }
  });
}

test('FR-002 vertical track applies the selected force', async ({ page }) => {
  const slider = page.getByRole('slider');
  const host = page.locator('bad-slingshot-slider');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/iframe.html?id=controls-slingshot-slider--default&viewMode=story');
  await page.getByLabel('Track').selectOption('vertical');
  await page.getByLabel('Force').selectOption('2');

  await expect(slider).toHaveAttribute('aria-orientation', 'vertical');
  await expect(host).toHaveJSProperty('force', 2);

  await slider.press('ArrowDown');
  const preview = await host.evaluate((element) => Reflect.get(element, 'previewValue'));

  expect(preview).toBeGreaterThan(50);

  await slider.press('Enter');

  await expect(host).toHaveJSProperty('value', preview);

  await page.getByRole('button', { name: 'Reset' }).click();

  await expect(page.getByLabel('Track')).toHaveValue('vertical');
  await expect(page.getByLabel('Force')).toHaveValue('2');
  await expect(host).toHaveJSProperty('value', 50);
  await expect(page.locator('form > output')).toContainText('Value: 50');
});
