import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, expect, test } from '@playwright/test';
import type { Control } from './vanilla';

for (const renderer of ['Vanilla', 'Lit']) {
  const tag = renderer.toLowerCase() + '-slider';

  test(renderer + ' FR-004 disabled clears and rejects focus', async ({ page }): Promise<void> => {
    const host = page.locator(tag);
    const rail = host.getByRole('slider');

    await page.goto('/');
    await rail.focus();

    await expect(rail).toBeFocused();

    const immediate = await host.evaluate((el): { retained: boolean; refocused: boolean } => {
      const root = el.shadowRoot!;

      (el as Control).disabled = true;
      const retained = root.activeElement !== null;

      root.querySelector<HTMLElement>('[role=slider]')!.focus();

      return { retained, refocused: root.activeElement !== null };
    });

    expect(immediate).toEqual({ retained: false, refocused: false });
    await expect(rail).toHaveAttribute('aria-disabled', 'true');

    const hasFocus = (): Promise<boolean> =>
      host.evaluate((el): boolean => el.shadowRoot!.activeElement !== null);

    expect.soft(await hasFocus(), 'existing focus').toBe(false);

    await rail.blur();
    await rail.focus();

    expect.soft(await hasFocus(), 'programmatic focus').toBe(false);

    await rail.blur();
    await rail.scrollIntoViewIfNeeded();
    const box = (await rail.boundingBox())!;

    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

    expect.soft(await hasFocus(), 'pointer focus').toBe(false);

    const previous =
      renderer === 'Lit'
        ? page.locator('vanilla-slider').getByLabel('Increase')
        : page.getByText('Reset both');

    await previous.focus();
    await page.keyboard.press('Tab');

    expect(await hasFocus(), 'keyboard focus').toBe(false);

    await host.evaluate((el): void => {
      (el as Control).disabled = false;
    });

    await expect(rail).toHaveAttribute('aria-disabled', 'false');

    await previous.focus();
    await page.keyboard.press('Tab');

    await expect(rail).toBeFocused();
  });

  test(
    renderer + ' NFR-002 read-only keeps focus and rejects edits',
    async ({ page }): Promise<void> => {
      const host = page.locator(tag);
      const rail = host.getByRole('slider');

      await page.goto('/');
      await rail.focus();
      await host.evaluate((el): void => {
        (el as Control).readOnly = true;
      });

      await expect(rail).toHaveAttribute('aria-readonly', 'true');
      await expect(rail).toBeFocused();

      await rail.blur();
      await rail.focus();

      await expect(rail).toBeFocused();

      await page.keyboard.press('End');

      await expect(host).toHaveJSProperty('previewValue', null);
    },
  );

  test(
    renderer + ' NFR-002 keyboard, error, preview and shadow focus',
    async ({ page }): Promise<void> => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const host = page.locator(tag);
      const rail = page.getByRole('slider', { name: renderer + ' score' });

      await page.goto('/');

      await expect(rail).toHaveAccessibleDescription(/Shift.*Enter.*Escape.*Minimum score is 60/);
      await expect(rail).toHaveAttribute('aria-invalid', 'true');
      await expect(rail).toHaveAttribute('aria-valuemin', '0');
      await expect(rail).toHaveAttribute('aria-valuemax', '100');

      await rail.press('End');

      await expect(rail).toHaveCSS('outline-style', 'solid');
      await expect(host.getByRole('status')).toHaveText('Preview: 100');
      await expect(rail).toHaveAttribute('aria-valuenow', '50');
      await expect(rail).toHaveAttribute('aria-invalid', 'true');

      await rail.press('Enter');

      expect(
        await host.evaluate(
          (el): number => (el as HTMLElementTagNameMap['lit-slider' | 'vanilla-slider']).value,
        ),
      ).toBe(100);
      await expect(rail).toHaveAttribute('aria-valuenow', '100');
      await expect(rail).toHaveAttribute('aria-invalid', 'false');
      await expect(rail).not.toHaveAccessibleDescription(/Minimum/);
      expect(
        await host.evaluate(
          (el): boolean =>
            document.activeElement === el &&
            el.shadowRoot?.activeElement?.getAttribute('role') === 'slider',
        ),
      ).toBe(true);

      await page.addStyleTag({ content: 'button {border-radius: 1px !important;}' });

      await expect(page.getByText('Reset both')).toHaveCSS('border-radius', '1px');

      for (const name of ['Decrease', 'Launch', 'Increase']) {
        await page.keyboard.press('Tab');
        const button = host.getByRole('button', { name });

        await expect(button).toBeFocused();
        await expect(button).toHaveCSS('border-radius', '12px');
      }
      const state = host.locator('..').locator('p.state');

      await expect(state).toContainText('untouched');

      await page.keyboard.press('Tab');

      await expect(state).toContainText('· touched');
      await expect(host).not.toBeFocused();
    },
  );

  for (const [width, height] of [
    [360, 800],
    [800, 360],
  ]) {
    test(
      renderer + ' NFR-006 touch and mouse ' + width + 'x' + height,
      async ({ page }): Promise<void> => {
        await page.setViewportSize({ width, height });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const host = page.locator(tag);
        const rail = host.getByRole('slider');

        await page.goto('/');

        const cdp = await page.context().newCDPSession(page);

        for (const axis of ['horizontal', 'vertical']) {
          for (const pointer of ['touch', 'mouse']) {
            await page.getByText('Reset both').click();
            await page.selectOption('#axis', axis);

            await expect(rail).toHaveAttribute('aria-orientation', axis);

            await rail.evaluate((el): void => el.scrollIntoView({ block: 'center' }));
            const box = (await rail.boundingBox())!;
            const x = box.x + box.width / 2,
              y = box.y + box.height / 2;
            const endX = x - (axis === 'horizontal' ? box.width / 5 : 0);
            const endY = y + (axis === 'vertical' ? box.height / 5 : 0);

            if (pointer === 'touch') {
              await cdp.send('Input.dispatchTouchEvent', {
                type: 'touchStart',
                touchPoints: [{ x, y }],
              });
              await cdp.send('Input.dispatchTouchEvent', {
                type: 'touchMove',
                touchPoints: [{ x: endX, y: endY }],
              });
              await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            } else {
              await page.mouse.move(x, y);
              await page.mouse.down();
              await page.mouse.move(endX, endY);
              await page.mouse.up();
            }

            await expect(rail).toHaveAttribute('aria-valuenow', '70');
            await expect(host).toHaveJSProperty('previewValue', null);
            expect(
              await page.evaluate((): number => document.documentElement.scrollWidth),
            ).toBeLessThanOrEqual(width);
          }
        }
      },
    );
  }
}

test('NFR-006 browser zoom 200% with an isolated Chrome profile', async ({
  baseURL,
}, info): Promise<void> => {
  const profile = info.outputPath('zoom-profile');

  await mkdir(join(profile, 'Default'), { recursive: true });
  // Chrome stores zoom levels logarithmically in steps of 1.2.
  await writeFile(
    join(profile, 'Default', 'Preferences'),
    JSON.stringify({ partition: { default_zoom_level: { x: Math.log(2) / Math.log(1.2) } } }),
  );
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chrome',
    viewport: null,
    args: ['--window-size=1280,900', '--force-device-scale-factor=1'],
  });

  try {
    const page = context.pages()[0];

    await page.goto(baseURL!);

    expect(await page.evaluate((): number => devicePixelRatio)).toBe(2);
    expect(await page.evaluate((): number => innerWidth)).toBe(640);

    for (const tag of ['vanilla-slider', 'lit-slider']) {
      const host = page.locator(tag);

      await host.getByLabel('Increase').click();
      await host.getByRole('button', { name: 'Launch' }).click();

      await expect(host).toHaveJSProperty('value', 51);
    }

    expect(
      await page.evaluate((): boolean => document.documentElement.scrollWidth <= innerWidth),
    ).toBe(true);
  } finally {
    await context.close();
  }
});
