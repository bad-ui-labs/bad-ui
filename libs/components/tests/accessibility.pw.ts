import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, expect, test, type Locator, type Page } from '@playwright/test';
import type { SlingshotSliderElement } from '@bad-ui-labs/components/slingshot-slider';

type Axis = 'horizontal' | 'vertical';
const axes: Axis[] = ['horizontal', 'vertical'];

// macOS WebKit uses Option+Tab to include native buttons in keyboard navigation.
function nextControl(browserName: string): string {
  return browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
}

async function openSlider(page: Page, axis: Axis): Promise<Locator> {
  const rail = page.getByRole('slider', { name: 'Volume' });

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/tests/fixture.html');
  await page.evaluate((orientation) => {
    document.querySelector('bad-slingshot-slider')!.orientation = orientation;
  }, axis);

  await expect(rail).toHaveAttribute('aria-orientation', axis);

  return rail;
}

async function expectFocus(control: Locator): Promise<void> {
  await expect(control).toBeFocused();
  await expect(control).toHaveCSS('outline-style', 'solid');
  await expect(control).toHaveCSS('outline-width', '3px');
}

async function expectAlignment(
  rail: Locator,
  axis: Axis,
  percent: number,
  selector = 'strong',
): Promise<void> {
  const track = (await rail.locator('.track').boundingBox())!;
  const marker = (await rail.locator(selector).boundingBox())!;
  const horizontal = axis === 'horizontal';
  const x = track.x + track.width * (horizontal ? percent / 100 : 0.5);
  const y = track.y + track.height * (horizontal ? 0.5 : 1 - percent / 100);

  expect(Math.abs(marker.x + marker.width / 2 - x)).toBeLessThan(0.5);
  expect(Math.abs(marker.y + marker.height / 2 - y)).toBeLessThan(0.5);
  expect(marker.width).toBeCloseTo(marker.height, 2);
  await expect(rail.locator(selector)).toHaveCSS('box-shadow', 'none');
}

async function expectFit(page: Page): Promise<void> {
  const host = page.locator('bad-slingshot-slider');
  const overflow = await host.evaluate((field) => {
    const buttons = Array.from(field.shadowRoot!.querySelectorAll('button'));

    return [document.documentElement, field, ...buttons]
      .filter((el) => el.scrollWidth > el.clientWidth)
      .map((el) => el.tagName);
  });

  expect(overflow).toEqual([]);
}

for (const axis of axes) {
  test(`FR-001, NFR-002 keyboard launch with motion enabled (${axis})`, async ({ page }) => {
    const rail = await openSlider(page, axis);
    const key = axis === 'horizontal' ? 'ArrowLeft' : 'ArrowDown';

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.keyboard.press('Tab');
    await page.keyboard.press(key);
    await page.keyboard.press(key);

    await expect(page.getByRole('status')).toHaveText('Preview: 52');
    await expect(rail).toHaveAttribute('aria-valuenow', '50');

    await page.keyboard.press('Space');

    await expect(rail).toHaveAttribute('aria-valuenow', '52');
    await expect(page.getByRole('status')).toBeEmpty();

    await expectFocus(rail);
  });

  test(`FR-001, FR-007, NFR-002 keyboard completion and focus boundary (${axis})`, async ({
    page,
    browserName,
  }) => {
    const rail = await openSlider(page, axis);
    const host = page.locator('bad-slingshot-slider');
    const feedback = host.getByRole('status');

    await host.evaluate((element) => {
      const field = element as SlingshotSliderElement;

      field.setCustomValidity('Check the volume');
      field.addEventListener('focus-exit', (event) => {
        field.dataset.exits = (field.dataset.exits ?? '') + event.detail + ',';
      });
    });
    await page.keyboard.press('Tab');

    await expectFocus(rail);
    await expectAlignment(rail, axis, 50);

    await expect(rail).toHaveAccessibleDescription(
      /Shift.*Home.*End.*Enter.*Escape.*Check the volume/,
    );
    await expect(rail).toHaveAttribute('aria-invalid', 'true');
    await expect(rail).toHaveAttribute('aria-valuemin', '0');
    await expect(rail).toHaveAttribute('aria-valuemax', '100');

    await page.keyboard.press('End');

    await expect(feedback).toHaveText('Preview: 100');
    await expect(rail).toHaveAttribute('aria-valuenow', '50');
    await expect(rail.locator('em')).toHaveCSS('border-style', 'dashed');

    await expectAlignment(rail, axis, 100, 'em');
    if (browserName === 'chromium') {
      const session = await page.context().newCDPSession(page);
      const { nodes } = await session.send('Accessibility.getFullAXTree');
      const slider = nodes.find((node) => node.role?.value === 'slider');
      const status = nodes.find((node) => node.role?.value === 'status');

      expect(slider?.value?.value).toBe(50);
      expect(slider?.properties?.find((prop) => prop.name === 'orientation')?.value.value).toBe(
        axis,
      );
      expect(status?.properties?.find((prop) => prop.name === 'live')?.value.value).toBe('polite');
    }

    await page.keyboard.press('Escape');

    await expect(feedback).toBeEmpty();
    await expect(rail.locator('em')).toBeHidden();

    await page.keyboard.press(axis === 'horizontal' ? 'Shift+ArrowRight' : 'Shift+ArrowUp');
    await page.keyboard.press('Enter');

    await expect(rail).toHaveAttribute('aria-valuenow', '51');
    await expect(rail).toHaveAttribute('aria-invalid', 'true');

    await expectAlignment(rail, axis, 51);

    await host.evaluate((el) => (el as SlingshotSliderElement).setCustomValidity(''));

    await expect(rail).toHaveAttribute('aria-invalid', 'false');
    await expect(rail).not.toHaveAccessibleDescription(/Check the volume/);

    for (const name of ['Decrease', 'Launch', 'Increase']) {
      await page.keyboard.press(nextControl(browserName));

      await expectFocus(host.getByRole('button', { name }));

      await expect(host).not.toHaveAttribute('data-exits', /.+/);
    }
    await page.keyboard.press(nextControl(browserName));

    await expect(page.getByRole('button', { name: 'Reset' })).toBeFocused();
    await expect(host).toHaveAttribute('data-exits', '51,');
  });

  test(`FR-004, NFR-002 disabling removes all tab stops (${axis})`, async ({
    page,
    browserName,
  }) => {
    const rail = await openSlider(page, axis);
    const host = page.locator('bad-slingshot-slider');

    await page.keyboard.press('Tab');
    await page.keyboard.press('Home');
    await host.evaluate((el) => el.setAttribute('disabled', ''));
    await page.keyboard.press(nextControl(browserName));

    await expect(page.getByRole('button', { name: 'Reset' })).toBeFocused();
    await expect(rail).toHaveAttribute('aria-disabled', 'true');
    await expect(rail).toHaveCSS('cursor', 'not-allowed');
    await expect(host.getByRole('status')).toBeEmpty();
    await expect(host).toHaveJSProperty('value', 50);
  });
}

test.describe('NFR-006 touch and non-drag controls', () => {
  test.use({ hasTouch: true });

  for (const viewport of [
    { width: 320, height: 640 },
    { width: 640, height: 320 },
  ]) {
    test(`${viewport.width} × ${viewport.height} in both orientations`, async ({
      page,
      browserName,
    }) => {
      const session = browserName === 'chromium' ? await page.context().newCDPSession(page) : null;

      await page.setViewportSize(viewport);
      for (const axis of axes) {
        const rail = await openSlider(page, axis);
        const host = page.locator('bad-slingshot-slider');

        await rail.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        const box = (await rail.boundingBox())!;
        const x = box.x + box.width / 2;
        const y = box.y + box.height / 2;
        const end =
          axis === 'horizontal' ? { x: x - box.width / 5, y } : { x, y: y + box.height / 5 };

        if (session) {
          const release = Date.now() / 1000;

          // Model a deliberate pull and hold rather than a zero-duration flick.
          await session.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints: [{ x, y }],
            timestamp: release - 0.3,
          });
          await session.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [end],
            timestamp: release - 0.15,
          });
          await session.send('Input.dispatchTouchEvent', {
            type: 'touchEnd',
            touchPoints: [],
            timestamp: release,
          });
        } else {
          await page.mouse.move(x, y);
          await page.mouse.down();
          await page.mouse.move(end.x, end.y);
          await page.mouse.up();
        }

        await expect(rail).toHaveAttribute('aria-valuenow', '70');

        await expectAlignment(rail, axis, 70);

        await host.evaluate((element) => {
          for (const type of ['pointerdown', 'pointerup', 'click', 'focusout', 'preview-change']) {
            element.addEventListener(type, (event) => {
              const target = event.composedPath()[0] as HTMLElement;

              element.dataset.trace =
                (element.dataset.trace ?? '') + type + ':' + target.localName + ' ';
            });
          }
        });
        await host.getByRole('button', { name: 'Decrease' }).tap();

        await expect(
          host.getByRole('status'),
          `${axis}: ${await host.getAttribute('data-trace')}`,
        ).toHaveText('Preview: 69');

        await expectFit(page);

        await host.getByRole('button', { name: 'Launch' }).tap();

        await expect(rail).toHaveAttribute('aria-valuenow', '69');
      }
    });
  }
});

function luminance(color: string): number {
  const match = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(color);

  if (!match) throw new Error(`Expected an opaque sRGB color, received ${color}`);
  const [red, green, blue] = match.slice(1).map((channel) => {
    const value = Number(channel) / 255;

    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function expectContrast(first: string, second: string): void {
  const [dark, light] = [luminance(first), luminance(second)].sort((a, b) => a - b);
  const ratio = (light + 0.05) / (dark + 0.05);

  expect(ratio, `${first} against ${second}`).toBeGreaterThanOrEqual(3);
}

test('NFR-002 default track, pull band and markers have 3:1 non-text contrast', async ({
  page,
}) => {
  const rail = await openSlider(page, 'horizontal');
  const band = rail.locator('.band');

  await rail.press('End');

  await expect(band).toBeVisible();

  const surface = await page.locator('body').evaluate((el) => getComputedStyle(el).backgroundColor);
  const track = await rail.locator('.track').evaluate((el) => getComputedStyle(el).backgroundColor);
  const pull = await band.evaluate((el) => getComputedStyle(el).backgroundColor);

  expectContrast(track, surface);
  expectContrast(pull, surface);
  expectContrast(pull, track);

  for (const selector of ['strong', 'b']) {
    const marker = rail.locator(selector);
    const [fill, edge] = await marker.evaluate((el) => {
      const style = getComputedStyle(el);

      return [style.backgroundColor, style.outlineColor];
    });

    await expect(marker).toHaveCSS('outline-style', 'solid');
    await expect(marker).toHaveCSS('outline-width', '2px');

    expectContrast(fill, surface);
    expectContrast(fill, edge);
    expectContrast(edge, track);
    expectContrast(edge, pull);
  }
});

test('NFR-002 forced colors preserve the thumb, track and prediction', async ({ page }) => {
  const rail = await openSlider(page, 'horizontal');

  await page.emulateMedia({ forcedColors: 'active' });

  expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);

  await page.keyboard.press('Tab');
  await page.keyboard.press('End');
  const canvas = await page.evaluate(() => {
    document.body.style.backgroundColor = 'Canvas';

    return getComputedStyle(document.body).backgroundColor;
  });

  await expectFocus(rail);

  await expect(rail.locator('.track')).not.toHaveCSS('background-color', canvas);
  await expect(rail.locator('strong')).not.toHaveCSS('background-color', canvas);
  await expect(rail.locator('em')).toHaveCSS('border-style', 'dashed');
});

test(
  'NFR-006 narrow controls at 200% browser zoom',
  { tag: '@chrome-only' },
  async ({ baseURL }, info) => {
    const profile = info.outputPath('zoom-profile');

    await mkdir(join(profile, 'Default'), { recursive: true });
    // Chrome records zoom as a logarithm in base 1.2.
    await writeFile(
      join(profile, 'Default', 'Preferences'),
      JSON.stringify({ partition: { default_zoom_level: { x: Math.log(2) / Math.log(1.2) } } }),
    );
    const context = await chromium.launchPersistentContext(profile, {
      baseURL,
      channel: 'chrome',
      viewport: null,
      args: ['--window-size=1280,900', '--force-device-scale-factor=1'],
    });

    try {
      const page = context.pages()[0];
      const host = page.locator('bad-slingshot-slider');

      for (const axis of axes) {
        const rail = await openSlider(page, axis);

        expect(await page.evaluate(() => [devicePixelRatio, innerWidth])).toEqual([2, 640]);

        await host.evaluate((el) => {
          el.style.width = '160px';
          (el as SlingshotSliderElement).setCustomValidity(
            'VolumeOutsidePermittedRangeForThisDevice',
          );
        });
        await host.getByRole('button', { name: 'Increase' }).click();

        await expect(host.getByRole('status')).toHaveText('Preview: 51');

        await expectFit(page);
        await expectAlignment(rail, axis, 51, 'em');

        await host.getByRole('button', { name: 'Launch' }).click();

        await expect(rail).toHaveAttribute('aria-valuenow', '51');

        await expectAlignment(rail, axis, 51);
      }
    } finally {
      await context.close();
    }
  },
);
