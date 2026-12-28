import { expect, test, type Locator, type Page } from '@playwright/test';
import type { SlingshotSliderElement } from '@bad-ui-labs/components/slingshot-slider';

const tag = 'bad-slingshot-slider';

function slider(page: Page): Locator {
  return page.locator(tag);
}

async function drag(page: Page, vertical: boolean, pixels: number): Promise<void> {
  const box = await page.getByRole('slider').boundingBox();

  if (!box) throw new Error('Missing rail');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(vertical ? x : x - pixels, vertical ? y + pixels : y);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/fixture.html');

  await expect(page.getByRole('slider', { name: 'Volume' })).toBeVisible();

  await page.evaluate(() => {
    const host = document.querySelector('bad-slingshot-slider')!;
    const events: (number | null)[] = [];

    host.addEventListener('preview-change', (e) => {
      events.push(e.detail);
      host.dataset.previews = JSON.stringify(events);
    });
    host.addEventListener('change', (e) => {
      host.dataset.changes = (host.dataset.changes ?? '') + String(e.detail) + ',';
    });
  });
  const now = new Date();

  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1000));
});

for (const vertical of [false, true]) {
  test(`FR-002 pointer capture, two reflections and a single landing (vertical=${vertical})`, async ({
    page,
  }) => {
    const host = slider(page);
    const rail = page.getByRole('slider');

    await host.evaluate(
      (element, axis) => {
        Object.assign(element, { orientation: axis, force: 4, energyLoss: 50 });
      },
      vertical ? 'vertical' : 'horizontal',
    );
    await drag(page, vertical, 180);

    await expect(host).toHaveJSProperty('previewValue', 28);
    await expect(rail).toHaveCSS('--pos', '0%');

    await page.mouse.up();

    await expect(rail).toHaveCSS('--pos', '0%');

    await page.clock.runFor(100);

    await expect(rail).not.toHaveCSS('--pos', '0%');
    await expect(host).toHaveJSProperty('value', 50);
    await expect(host).toHaveJSProperty('previewValue', 28);

    await page.clock.runFor(3000);

    await expect(host).toHaveJSProperty('value', 28);
    await expect(host).toHaveAttribute('data-previews', '[28,null]');
    await expect(host).toHaveAttribute('data-changes', '28,');
  });

  test(`FR-001 reduced motion and exact commands (vertical=${vertical})`, async ({ page }) => {
    const host = slider(page);
    const rail = page.getByRole('slider');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await host.evaluate(
      (element, axis) => {
        Object.assign(element, { orientation: axis, deceleration: 0.5 });
      },
      vertical ? 'vertical' : 'horizontal',
    );
    await rail.press(vertical ? 'ArrowDown' : 'ArrowLeft');

    await expect(host).toHaveJSProperty('previewValue', 52);

    await rail.press('Enter');
    await rail.press('Home');
    await rail.press('Space');
    await rail.press('End');
    await rail.press('Enter');
    await rail.press('Shift+ArrowLeft');
    await rail.press('Enter');

    await expect(host).toHaveAttribute('data-changes', '52,0,100,99,');
  });
}

for (const action of ['focus', 'disable', 'detach']) {
  test(`FR-004 focus before the first render: ${action}`, async ({ page }) => {
    const focused = await page.evaluate(async (operation) => {
      const field = document.createElement('bad-slingshot-slider');

      document.body.append(field);
      field.focus();
      if (operation === 'disable') {
        field.disabled = true;
        field.disabled = false;
      } else if (operation === 'detach') {
        field.remove();
        document.body.append(field);
      }
      await field.updateComplete;

      return field.shadowRoot?.activeElement?.getAttribute('role') ?? null;
    }, action);

    expect(focused).toBe(action === 'focus' ? 'slider' : null);
  });
}

test('FR-003 initial attributes use the complete range in either order', async ({ page }) => {
  const values = await page.evaluate(() => {
    const container = document.createElement('div');

    container.innerHTML = `<bad-slingshot-slider value="0.2" min="-0.5" max="0.5" step="0.1"></bad-slingshot-slider>
      <bad-slingshot-slider step="0.1" max="0.5" min="-0.5" value="0.2"></bad-slingshot-slider>`;
    document.body.append(container);

    return Array.from(container.querySelectorAll('bad-slingshot-slider'), (field) => [
      field.value,
      field.defaultValue,
    ]);
  });

  expect(values).toEqual([
    [0.2, 0.2],
    [0.2, 0.2],
  ]);
});

test('FR-003, FR-008 rejected configuration preserves flight, accepted update wins', async ({
  page,
}) => {
  const host = slider(page);

  await drag(page, false, 40);
  await page.mouse.up();
  await page.clock.runFor(100);
  const rejected = await host.evaluate((el) =>
    (el as SlingshotSliderElement).configure({ min: 200, max: 210, step: 3, value: 205 }),
  );

  expect(rejected).toBe(false);
  await expect(host).toHaveJSProperty('previewValue', 70);

  await page.clock.runFor(50);
  const observed = await host.evaluate((el) => {
    const field = el as SlingshotSliderElement;
    const result: number[] = [];

    field.addEventListener('preview-change', () => {
      result.push(field.value, field.defaultValue);
    });
    field.configure({ value: 205, min: 200, max: 210, step: 5, defaultValue: 210 });

    return result;
  });

  await page.clock.runFor(2000);

  expect(observed).toEqual([205, 210]);
  await expect(host).toHaveJSProperty('value', 205);
  await expect(host).not.toHaveAttribute('data-changes', /.+/);
});

test('FR-005 reset from preview clear suppresses stale recovery and change', async ({ page }) => {
  const host = slider(page);

  await host.evaluate((el) => {
    const field = el as SlingshotSliderElement;

    field.energyLoss = 100;
    field.addEventListener('preview-change', (event) => {
      if (event.detail === null) field.reset();
    });
  });
  await drag(page, false, 160);
  await page.mouse.up();
  await page.clock.runFor(2000);

  await expect(host).toHaveJSProperty('value', 50);
  await expect(host).not.toHaveAttribute('data-changes', /.+/);
  await expect(page.getByRole('slider')).toHaveCSS('--scale', '1 1');
});

test('FR-002 lost capture discards a drag before release', async ({ page }) => {
  const host = slider(page);
  const rail = page.getByRole('slider');

  await rail.evaluate((el) =>
    el.addEventListener('pointerdown', (event) => {
      el.setAttribute('data-id', String((event as PointerEvent).pointerId));
    }),
  );
  await drag(page, false, 40);

  await expect(host).toHaveJSProperty('previewValue', 70);

  await rail.evaluate((el) => el.releasePointerCapture(Number(el.getAttribute('data-id'))));
  await page.mouse.up();
  await page.clock.runFor(2000);

  await expect(host).toHaveJSProperty('previewValue', null);
  await expect(host).toHaveJSProperty('value', 50);
  await expect(host).not.toHaveAttribute('data-changes', /.+/);
});

test('FR-001 decimal aiming, hidden prediction and non-drag controls', async ({ page }) => {
  const host = slider(page);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await host.evaluate((element) => {
    const field = element as SlingshotSliderElement;

    field.configure({ min: -0.5, max: 0.5, step: 0.1, value: 0.2 });
    field.setAttribute('show-prediction', 'false');
  });
  await page.getByRole('button', { name: 'Increase' }).click();

  await expect(host).toHaveJSProperty('previewValue', 0.3);
  await expect(host.locator('em')).toBeHidden();
  await expect(host.locator('output')).toBeEmpty();

  await host.evaluate((el) => el.removeAttribute('show-prediction'));

  await expect(host.locator('output')).toContainText('0.3');

  await page.getByRole('button', { name: 'Launch' }).click();

  await expect(host).toHaveAttribute('data-previews', '[0.3,null]');
  await expect(host).toHaveAttribute('data-changes', '0.3,');
});

test('FR-003, FR-005 atomic updates and attribute rollback', async ({ page }) => {
  const result = await slider(page).evaluate(async (element) => {
    const field = element as SlingshotSliderElement;

    field.min = 200;
    const accepted = field.configure({ value: 205, defaultValue: 210, step: 5, max: 210 });

    await Promise.resolve();
    const value = field.value;

    field.setAttribute('step', '3');
    field.max = 211;
    await Promise.resolve();
    field.reset();

    return {
      accepted,
      value,
      reset: field.value,
      step: field.step,
      attribute: field.getAttribute('step'),
      max: field.max,
    };
  });

  expect(result).toEqual({
    accepted: true,
    value: 205,
    reset: 210,
    step: 5,
    attribute: null,
    max: 210,
  });
  await expect(slider(page)).not.toHaveAttribute('data-changes', /.+/);
});

for (const action of ['reset', 'write', 'same', 'disable', 'escape', 'detach', 'replace']) {
  test(`FR-003–005, FR-008, NFR-003 interrupt an active flight: ${action}`, async ({ page }) => {
    const host = slider(page);
    const rail = page.getByRole('slider');

    await drag(page, false, 40);
    await page.mouse.up();
    const start = await rail.evaluate((el) => getComputedStyle(el).getPropertyValue('--pos'));

    await page.clock.runFor(100);

    await expect(rail).not.toHaveCSS('--pos', start);
    await expect(host).toHaveJSProperty('previewValue', 70);
    await expect(host).toHaveJSProperty('value', 50);

    if (action === 'escape') {
      await page.keyboard.press('Escape');
    } else if (action === 'replace') {
      await drag(page, false, -40);
      await page.mouse.up();
    } else {
      await host.evaluate((element, operation) => {
        const field = element as SlingshotSliderElement;

        if (operation === 'reset') {
          field.defaultValue = 25;
          field.reset();
        } else if (operation === 'detach') {
          field.remove();
          document.body.prepend(field);
        } else if (operation === 'disable') {
          field.disabled = true;
          field.disabled = false;
        } else {
          field.value = operation === 'write' ? 10 : 50;
        }
      }, action);
    }
    await page.clock.runFor(3000);

    const expected: Record<string, number> = { reset: 25, write: 10, replace: 30 };

    await expect(host).toHaveJSProperty('value', expected[action] ?? 50);
    await expect(host).toHaveJSProperty('previewValue', null);

    if (action === 'replace') {
      await expect(host).toHaveAttribute('data-changes', '30,');
    } else {
      await expect(host).not.toHaveAttribute('data-changes', /.+/);
    }
  });
}

test('FR-002 hiding a prediction during flight preserves the aim and events', async ({ page }) => {
  const host = slider(page);

  await drag(page, false, 40);
  await page.mouse.up();
  await page.clock.runFor(100);
  await host.evaluate((el) => el.setAttribute('show-prediction', 'false'));

  await expect(host.locator('em')).toBeHidden();
  await expect(host).toHaveJSProperty('previewValue', 70);
  await expect(host).toHaveJSProperty('value', 50);

  await page.clock.runFor(2000);

  await expect(host).toHaveAttribute('data-previews', '[70,null]');
  await expect(host).toHaveAttribute('data-changes', '70,');
});

test('FR-004 read-only keeps focus and rejects pointer and keyboard edits', async ({ page }) => {
  const host = slider(page);
  const rail = page.getByRole('slider');

  await host.evaluate((element) => {
    const field = element as SlingshotSliderElement;

    field.readOnly = true;
    field.focus();
  });

  await expect(rail).toBeFocused();
  await expect(page.getByRole('button', { name: 'Increase' })).toBeDisabled();

  await rail.press('End');
  await drag(page, false, 40);
  await page.mouse.up();

  await expect(host).toHaveJSProperty('previewValue', null);
  await expect(host).not.toHaveAttribute('data-previews', /.+/);
});

test('FR-002 a return does not commit twice or emit a user change', async ({ page }) => {
  const host = slider(page);

  await host.evaluate((el) => el.setAttribute('energy-loss', '0'));
  await drag(page, false, 200);
  await page.mouse.up();
  await page.clock.runFor(2500);

  await expect(host.locator('output')).toHaveText('Back at 50');
  await expect(host).not.toHaveAttribute('data-changes', /.+/);
});

test('FR-004 disable mid-pull blocks focus and accepts a host write', async ({ page }) => {
  const host = slider(page);

  await drag(page, false, 40);
  const focused = await host.evaluate((element) => {
    const field = element as SlingshotSliderElement;

    field.disabled = true;
    field.focus();
    field.value = 0;

    return !!field.shadowRoot?.activeElement;
  });

  await page.mouse.up();

  expect(focused).toBe(false);
  await expect(host).toHaveJSProperty('value', 0);
  await expect(host).toHaveJSProperty('previewValue', null);
  await expect(host).not.toHaveAttribute('data-changes', /.+/);
});
