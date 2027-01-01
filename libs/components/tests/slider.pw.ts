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

test('FR-002 drag after moving the slider into a same-origin iframe', async ({ page }) => {
  const frame = page.frameLocator('iframe');
  const host = frame.locator(tag);

  await slider(page).evaluate((field) => {
    const iframe = document.createElement('iframe');

    iframe.height = '300';
    document.body.append(iframe);
    iframe.contentDocument!.body.append(field);
  });
  const rail = frame.getByRole('slider');

  await expect(rail).toBeVisible();

  const box = (await rail.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - box.width / 5, y);

  await expect(host).toHaveJSProperty('previewValue', 70);
  await expect(host).toHaveJSProperty('value', 50);

  await page.mouse.up();
  await page.clock.runFor(3000);

  await expect(host).toHaveJSProperty('previewValue', null);
  await expect(host).toHaveJSProperty('value', 70);
  await expect(host).toHaveAttribute('data-changes', '70,');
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

async function advanceFlight(page: Page): Promise<void> {
  const rail = page.getByRole('slider');
  const start = await rail.evaluate((el) => getComputedStyle(el).getPropertyValue('--pos'));

  await page.clock.runFor(100);

  await expect(rail).not.toHaveCSS('--pos', start);
}

async function entries(page: Page): Promise<[string, FormDataEntryValue][]> {
  return page.evaluate(() => Array.from(new FormData(document.forms[0]).entries()));
}

test('FR-002, FR-003, FR-006 only committed values reach the form before observers', async ({
  page,
}) => {
  const host = slider(page);

  await page.evaluate(() => {
    const field = document.querySelector('bad-slingshot-slider')!;
    const snapshots: FormDataEntryValue[][] = [];
    const record = (): void => {
      snapshots.push(new FormData(field.form!).getAll('volume'));
      field.dataset.entries = JSON.stringify(snapshots);
    };

    field.addEventListener('preview-change', (event) => {
      if (event.detail === null) record();
    });
    field.addEventListener('change', record);
    field.value = 0;
  });

  expect(await entries(page)).toEqual([['volume', '0']]);

  await page.evaluate(() => {
    document.querySelector('bad-slingshot-slider')!.value = 50;
  });
  await drag(page, false, 40);
  await page.mouse.up();
  await advanceFlight(page);

  await expect(host).toHaveJSProperty('previewValue', 70);
  expect(await entries(page)).toEqual([['volume', '50']]);

  await page.clock.runFor(3000);

  await expect(host).toHaveAttribute('data-entries', '[["70"],["70"]]');
  expect(await entries(page)).toEqual([['volume', '70']]);

  await page.evaluate(() => {
    const field = document.querySelector('bad-slingshot-slider')!;

    field.value = 70;
  });

  await expect(host).toHaveAttribute('data-changes', '70,');
});

test('FR-003, FR-005, FR-008 native reset interrupts flight and restores the baseline', async ({
  page,
}) => {
  const host = slider(page);

  await page.evaluate(() => {
    const field = document.querySelector('bad-slingshot-slider')!;

    field.configure({ value: 75, defaultValue: 25 });
  });
  await drag(page, false, 40);
  await page.mouse.up();
  await advanceFlight(page);

  await expect(host).toHaveJSProperty('previewValue', 95);
  expect(await entries(page)).toEqual([['volume', '75']]);

  await page.getByRole('button', { name: 'Reset' }).click();

  expect(await entries(page)).toEqual([['volume', '25']]);
  await expect(host).toHaveJSProperty('previewValue', null);

  await page.clock.runFor(3000);

  await expect(host).toHaveJSProperty('value', 25);
  await expect(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '25');
  expect(await entries(page)).toEqual([['volume', '25']]);
  await expect(host).not.toHaveAttribute('data-changes', /.+/);
});

for (const first of ['host', 'fieldset']) {
  test(`FR-004, FR-006 disabling both and clearing ${first} first`, async ({ page }) => {
    const states = await page.evaluate((first) => {
      const field = document.querySelector('bad-slingshot-slider')!;
      const group = document.querySelector('fieldset')!;
      const snapshot = (): [boolean, boolean, FormDataEntryValue[]] => {
        field.focus();

        return [
          field.disabled,
          !!field.shadowRoot?.activeElement,
          new FormData(field.form!).getAll(field.name),
        ];
      };

      field.focus();
      group.disabled = true;
      const fieldsetOnly = snapshot();

      field.disabled = true;
      field.value = 25;
      const both = snapshot();

      if (first === 'host') {
        field.disabled = false;
      } else {
        group.disabled = false;
      }
      field.value = 0;
      const remaining = snapshot();

      group.disabled = false;
      field.disabled = false;

      return [fieldsetOnly, both, remaining, snapshot()];
    }, first);

    expect(states).toEqual([
      [true, false, []],
      [true, false, []],
      [true, false, []],
      [false, true, ['0']],
    ]);
    await expect(slider(page)).not.toHaveAttribute('data-changes', /.+/);
  });
}

test('FR-006 native custom errors and host minimum recover independently', async ({ page }) => {
  const initial = await page.evaluate(() => {
    const field = document.querySelector('bad-slingshot-slider')!;
    const form = field.form!;

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (field.value >= 60) {
        form.dataset.accepted = (form.dataset.accepted ?? '') + field.value + ',';
      }
    });
    field.setCustomValidity('Blocked');
    form.requestSubmit();
    const blocked = [field.validity.customError, field.validationMessage, field.checkValidity()];

    field.setCustomValidity('');
    form.requestSubmit();
    const nativeValid = field.checkValidity();

    field.setCustomValidity('Blocked');

    return { blocked, nativeValid };
  });

  expect(initial).toEqual({ blocked: [true, 'Blocked', false], nativeValid: true });
  await expect(page.locator('form')).not.toHaveAttribute('data-accepted', /.+/);

  await drag(page, false, 40);
  await page.mouse.up();
  await page.clock.runFor(3000);
  const result = await page.evaluate(() => {
    const field = document.querySelector('bad-slingshot-slider')!;
    const form = field.form!;

    form.requestSubmit();
    const blocked = [field.value, field.reportValidity(), form.dataset.accepted ?? null];

    field.setCustomValidity('');
    form.requestSubmit();

    return { blocked, valid: form.checkValidity(), accepted: form.dataset.accepted };
  });

  expect(result).toEqual({ blocked: [70, false, null], valid: true, accepted: '70,' });
});

test('FR-003, FR-006 fractional host updates and name changes reach FormData synchronously', async ({
  page,
}) => {
  const snapshots = await page.evaluate(() => {
    const field = document.querySelector('bad-slingshot-slider')!;
    const read = (): [string, FormDataEntryValue][] =>
      Array.from(new FormData(field.form!).entries());

    field.name = 'gain';
    field.configure({ min: 0, max: 1, step: 0.1, value: 0.1 + 0.2 });
    const accepted = read();

    field.configure({ min: 5, max: 1 });
    const rejected = read();

    field.name = '';

    return [accepted, rejected, read()];
  });

  expect(snapshots).toEqual([[['gain', '0.3']], [['gain', '0.3']], []]);
});

test('FR-007 only leaving the entire slider emits focus-exit', async ({ page }) => {
  const host = slider(page);

  await page.evaluate(() => {
    const field = document.querySelector('bad-slingshot-slider')!;

    field.addEventListener('focus-exit', (event) => {
      field.dataset.exits = (field.dataset.exits ?? '') + event.detail + ',';
    });
    field.focus();
  });
  await page.getByRole('button', { name: 'Increase' }).focus();

  await expect(host).not.toHaveAttribute('data-exits', /.+/);

  await page.getByRole('button', { name: 'Reset' }).focus();

  await expect(host).toHaveAttribute('data-exits', '50,');
});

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

for (const force of [0.5, 1]) {
  test(`FR-002 consecutive quick releases outside the slider (force=${force})`, async ({
    page,
  }) => {
    const host = slider(page);
    const rail = page.getByRole('slider');
    const box = (await rail.boundingBox())!;
    const outside = (await host.boundingBox())!.y - 20;
    let value = 50;
    let changes = '';

    await host.evaluate((el, force) => Object.assign(el, { force }), force);

    for (const pixels of [40, -40, 40]) {
      const target = value + (pixels / box.width) * 100 * force;
      const pulled = value - (pixels / box.width) * 100;

      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 - pixels, outside);
      await page.mouse.up();

      await expect(rail).toHaveCSS('--pos', `${pulled}%`);
      await expect(host).toHaveJSProperty('previewValue', target);

      await page.clock.runFor(100);

      await expect(rail).not.toHaveCSS('--pos', `${pulled}%`);
      await expect(host).toHaveJSProperty('value', value);

      await page.clock.runFor(3000);

      changes += `${target},`;

      await expect(host).toHaveJSProperty('value', target);
      await expect(host).toHaveAttribute('data-changes', changes);

      value = target;
    }
  });
}

async function loseCapture(page: Page): Promise<void> {
  const rail = page.getByRole('slider');
  const box = (await rail.boundingBox())!;
  const outside = (await slider(page).boundingBox())!.y - 20;

  await rail.evaluate((el) => {
    el.addEventListener(
      'lostpointercapture',
      (event) => el.setAttribute('data-lost', String((event as PointerEvent).pointerId)),
      {
        once: true,
      },
    );
    el.addEventListener(
      'gotpointercapture',
      (event) => {
        el.releasePointerCapture((event as PointerEvent).pointerId);
      },
      { once: true },
    );
  });
  await drag(page, false, 40);
  await page.mouse.move(box.x + box.width / 2 - 60, outside);

  await expect(rail).toHaveAttribute('data-lost', /^\d+$/);
}

for (const action of ['pointercancel', 'escape', 'blur', 'disable', 'reset']) {
  test(`FR-002, FR-004–005 cancel after capture loss ignores late release: ${action}`, async ({
    page,
  }) => {
    const host = slider(page);

    await loseCapture(page);

    await expect(host).toHaveJSProperty('previewValue', 80);

    if (action === 'escape') {
      await page.keyboard.press('Escape');
    } else if (action === 'pointercancel') {
      const pointerId = Number(await page.getByRole('slider').getAttribute('data-lost'));

      await page.evaluate(
        (id) => window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: id })),
        pointerId,
      );
    } else if (action === 'blur') {
      await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    } else if (action === 'reset') {
      await page.locator('form').evaluate((form) => (form as HTMLFormElement).reset());
    } else {
      await host.evaluate((el) => {
        const field = el as SlingshotSliderElement;

        field.disabled = true;
        field.disabled = false;
      });
    }

    await expect(host).toHaveJSProperty('previewValue', null);

    await page.mouse.up();
    await page.clock.runFor(3000);

    await expect(host).toHaveJSProperty('value', 50);
    await expect(host).not.toHaveAttribute('data-changes', /.+/);

    await drag(page, false, 40);
    await page.mouse.up();
    await page.clock.runFor(3000);

    await expect(host).toHaveAttribute('data-changes', '70,');
  });
}

for (const force of [0.5, 1]) {
  test(`FR-002 lost capture keeps tracking outside until release (force=${force})`, async ({
    page,
  }) => {
    const host = slider(page);
    const rail = page.getByRole('slider');
    const target = 50 + 30 * force;

    await host.evaluate((el, force) => Object.assign(el, { force }), force);
    await loseCapture(page);

    await expect(host).toHaveJSProperty('previewValue', target);
    await expect(rail).toHaveCSS('--pos', '20%');

    await page.mouse.up();
    await page.clock.runFor(100);

    await expect(rail).not.toHaveCSS('--pos', '20%');
    await expect(host).toHaveJSProperty('previewValue', target);
    await expect(host).toHaveJSProperty('value', 50);

    await page.clock.runFor(3000);

    await expect(host).toHaveJSProperty('value', target);
    await expect(host).toHaveAttribute('data-changes', `${target},`);
  });
}

test('FR-002 zero buttons before pointerup preserves the launch', async ({ page }) => {
  const host = slider(page);
  const rail = page.getByRole('slider');

  await rail.evaluate((el) => {
    el.addEventListener(
      'pointerdown',
      (event) => {
        el.setAttribute('data-pointer', String((event as PointerEvent).pointerId));
      },
      { once: true },
    );
  });
  await drag(page, false, 40);

  await expect(host).toHaveJSProperty('previewValue', 70);

  await rail.evaluate((el) => {
    const box = el.getBoundingClientRect();

    el.dispatchEvent(
      new PointerEvent('pointermove', {
        pointerId: Number(el.getAttribute('data-pointer')),
        pointerType: 'mouse',
        buttons: 0,
        clientX: box.x + box.width / 2 - 60,
        bubbles: true,
        composed: true,
      }),
    );
  });

  await expect(host).toHaveJSProperty('previewValue', 80);

  // The real release is still 40 px from the start. Its coordinate wins.
  await page.mouse.up();
  await page.clock.runFor(100);

  await expect(host).toHaveJSProperty('previewValue', 70);
  await expect(rail).not.toHaveCSS('--pos', '30%');
  await expect(host).toHaveJSProperty('value', 50);

  await page.clock.runFor(3000);

  await expect(host).toHaveAttribute('data-changes', '70,');
});

test('FR-002 missing pointerup recovers on the next press', async ({ page }) => {
  const host = slider(page);

  // Block the release before the gesture's window listeners receive it.
  await page.evaluate(() => {
    window.addEventListener('pointerup', (event) => event.stopImmediatePropagation(), {
      capture: true,
      once: true,
    });
  });
  await drag(page, false, 40);
  await page.mouse.up();

  await expect(host).toHaveJSProperty('previewValue', 70);

  await page.mouse.down();
  await page.mouse.up();
  await page.clock.runFor(3000);

  await expect(host).toHaveJSProperty('previewValue', null);
  await expect(host).toHaveJSProperty('value', 50);
  await expect(host).not.toHaveAttribute('data-changes', /.+/);

  await drag(page, false, -40);
  await page.mouse.up();
  await page.clock.runFor(3000);

  await expect(host).toHaveAttribute('data-changes', '30,');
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

test('FR-003, FR-005, FR-008 a baseline-only update preserves flight and zero', async ({
  page,
}) => {
  const host = slider(page);

  await drag(page, false, 40);
  await page.mouse.up();
  await advanceFlight(page);
  const accepted = await host.evaluate((node) =>
    (node as SlingshotSliderElement).configure({ defaultValue: 0 }),
  );

  expect(accepted).toBe(true);
  await expect(host).toHaveJSProperty('previewValue', 70);

  await page.clock.runFor(3000);

  await expect(host).toHaveAttribute('data-changes', '70,');

  await page.getByRole('button', { name: 'Reset' }).click();

  await expect(host).toHaveJSProperty('value', 0);
  await expect(host).toHaveAttribute('data-changes', '70,');
});

for (const action of [
  'reset',
  'write',
  'same',
  'configure',
  'disable',
  'escape',
  'detach',
  'replace',
]) {
  test(`FR-003–005, FR-008, NFR-003 interrupt an active flight: ${action}`, async ({ page }) => {
    const host = slider(page);

    await drag(page, false, 40);
    await page.mouse.up();
    await advanceFlight(page);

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
          const parent = field.parentElement!;

          for (let cycle = 0; cycle < 2; cycle++) {
            field.remove();
            parent.append(field);
          }
        } else if (operation === 'configure') {
          field.configure({ value: field.value });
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

    if (action === 'detach') {
      await drag(page, false, -40);
      await page.mouse.up();
      await page.clock.runFor(3000);

      await expect(host).toHaveAttribute('data-changes', '30,');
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
  await expect(host).toHaveJSProperty('willValidate', false);
  expect(await entries(page)).toEqual([['volume', '50']]);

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
