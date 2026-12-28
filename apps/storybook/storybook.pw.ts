import { expect, test } from '@playwright/test';

for (const story of ['default', 'disabled', 'invalid', 'reset', 'interrupted']) {
  test(`Slingshot Slider / ${story}`, async ({ page }): Promise<void> => {
    const slider = page.getByRole('slider');
    const status = page.locator('section > output').filter({ hasText: 'Changes:' });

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

    await slider.press('Enter');
    await page.clock.runFor(100);

    await expect(status).toContainText('Changes: 0');

    if (story === 'reset' || story === 'interrupted') {
      const reset = story === 'reset';
      const action = page.getByRole('button', { name: reset ? 'Reset' : 'Write 25' });

      // Leaving the rail cancels an unlaunched preview but preserves a flight.
      await action.focus();

      await expect(action).toBeFocused();
      await expect(status).toContainText(`Value: ${reset ? 75 : 50} · Preview: 100 · Changes: 0`);

      await action.press('Enter');
      await page.clock.runFor(600);

      await expect(status).toContainText(`Value: ${reset ? 50 : 25} · Preview: — · Changes: 0`);
    } else {
      await page.clock.runFor(600);

      await expect(status).toContainText('Value: 100 · Preview: — · Changes: 1');
      await expect(slider).toHaveAttribute('aria-invalid', 'false');
    }
  });
}
