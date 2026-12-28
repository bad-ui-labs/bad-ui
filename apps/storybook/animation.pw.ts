import { expect, test } from '@playwright/test';

const url = '/iframe.html?id=controls-slingshot-slider--animation-playground&viewMode=story';

test('FR-002 Slow finish keeps the preview until the exponential landing', async ({
  page,
}): Promise<void> => {
  const braking = page.getByRole('combobox', { name: 'Braking' });
  const strength = page.getByLabel(/Deceleration \(/);
  const card = page.locator('trial-slider').last();
  const status = page.locator('trial-slider + output').last();
  const now = new Date();

  await page.goto(url);
  await page.getByRole('button', { name: 'Slow finish' }).click();

  await expect(braking).toHaveValue('exponential');
  await expect(strength).toHaveValue('0.5');
  await expect(card).toHaveJSProperty('previewValue', 5);

  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1000));
  await page.getByRole('button', { name: 'Launch all' }).click();
  await page.clock.runFor(1500);

  await expect(status).toHaveText('Value: 50 · Changes: 0');
  await expect(card).toHaveJSProperty('previewValue', 5);

  await page.clock.runFor(550);

  await expect(status).toHaveText('Value: 5 · Changes: 1');

  await braking.selectOption('constant');
  await strength.press('ArrowRight');
  await strength.press('ArrowRight');

  await expect(page.getByText('50 → 5 · 627 ms · Hits: 1')).toBeVisible();
});

test('FR-002 scope updates the forecast and commits the new landing once', async ({
  page,
}): Promise<void> => {
  const scope = page.getByLabel('Deceleration scope');
  const cards = page.locator('trial-slider');
  const status = page.locator('trial-slider + output').last();

  await page.goto(url);
  await page.getByRole('button', { name: 'Slow finish' }).click();
  await scope.selectOption('flight');

  await expect(cards.last()).toHaveJSProperty('previewValue', 5);

  await scope.selectOption('distance');

  await expect(cards.first()).toHaveJSProperty('previewValue', 0);
  await expect(cards.last()).toHaveJSProperty('previewValue', 71);

  await page.getByRole('button', { name: 'Launch all' }).click();

  await expect(status).toHaveText('Value: 71 · Changes: 1', { timeout: 8000 });
});

test('FR-002 compare identical launches and commit only at landing', async ({
  page,
}): Promise<void> => {
  const cards = page.locator('trial-slider');
  const values = page.locator('section > output').filter({ hasText: 'Changes:' });
  const now = new Date();

  await page.goto(url);

  await expect(cards).toHaveCount(4);

  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1000));
  await page.getByRole('button', { name: 'Launch all' }).click();
  await page.clock.runFor(100);

  await expect(values).toHaveText(Array(4).fill('Value: 50 · Changes: 0'));

  for (const [index, target] of [10, 10, 10, 28].entries()) {
    await expect(cards.nth(index)).toHaveJSProperty('previewValue', target);
  }

  await page.clock.runFor(1000);

  await expect(values).toHaveText(
    [10, 10, 10, 28].map((target): string => `Value: ${target} · Changes: 1`),
  );
});

test('FR-003–005, FR-008 reset and host writes cancel active flights', async ({
  page,
}): Promise<void> => {
  const host = page.locator('trial-slider').last();
  const now = new Date();

  await page.goto(url);

  await expect(host).toBeVisible();

  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1000));

  for (const action of ['reset', 'write', 'disable']) {
    await page.getByRole('button', { name: 'Launch all' }).click();
    const rail = host.getByRole('slider');

    await expect(rail).toHaveCSS('--pos', '0%');

    await page.clock.runFor(100);

    await expect(rail).not.toHaveCSS('--pos', '0%');
    await expect(host).toHaveJSProperty('value', 50);
    await expect(host).toHaveJSProperty('previewValue', 28);

    if (action === 'reset') {
      await page.getByText('Reset all').click();
    } else {
      await host.evaluate((element, operation): void => {
        if (operation === 'write') {
          Object.assign(element, { value: 25 });
        } else {
          Object.assign(element, { disabled: true });
        }
      }, action);
    }
    await page.clock.runFor(1100);

    await expect(host).toHaveJSProperty('value', action === 'write' ? 25 : 50);
    await expect(host).toHaveJSProperty('previewValue', null);
    await expect(page.locator('trial-slider + output').last()).toContainText('Changes: 0');
  }
});

for (const action of ['reset', 'write', 'disable']) {
  test(`FR-003–005 landing listener can ${action} without restarting recovery`, async ({
    page,
  }): Promise<void> => {
    const host = page.locator('trial-slider').last();
    const now = new Date();

    await page.goto(url);
    await page.getByText('One bounce').click();
    await page.getByLabel(/Energy lost/).press('End');
    await page.clock.install({ time: now });
    await page.clock.pauseAt(new Date(now.getTime() + 1000));
    await host.evaluate((element, operation): void => {
      element.addEventListener('preview-change', (event): void => {
        if ((event as CustomEvent).detail !== null) return;
        element.dataset.cancelled = operation;
        if (operation === 'reset') {
          (element as HTMLElement & { reset(): void }).reset();
        } else {
          Object.assign(element, operation === 'write' ? { value: 25 } : { disabled: true });
        }
      });
    }, action);

    await page.getByRole('button', { name: 'Launch all' }).click();
    await page.clock.runFor(250);

    await expect(host).toHaveAttribute('data-cancelled', action);
    await expect(page.locator('trial-slider + output').last()).toContainText(
      action === 'disable' ? 'Changes: 1' : 'Changes: 0',
    );
    await expect(host).toHaveJSProperty(
      'value',
      action === 'write' ? 25 : action === 'reset' ? 50 : 100,
    );
    await expect(host.locator('[role=slider]')).toHaveCSS('--scale', '1,1');
  });
}

for (const strength of ['Home', 'End']) {
  test(`FR-001 precise commands ignore distance scaling at Deceleration ${strength}`, async ({
    page,
  }): Promise<void> => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(url);
    await page.getByLabel('Deceleration scope').selectOption('distance');
    await page.getByLabel(/Deceleration \(/).press(strength);
    await page.getByText('Reset all').click();

    for (const name of ['Elastic', 'Energy loss']) {
      const rail = page.getByRole('slider', { name });
      const host = page.locator('trial-slider[data-label="' + name + '"]');

      for (const [key, target] of [
        ['Shift+ArrowRight', 51],
        ['Shift+ArrowRight', 52],
        ['Home', 0],
        ['End', 100],
      ] as const) {
        await rail.press(key);

        await expect(host).toHaveJSProperty('previewValue', target);

        await rail.press('Enter');

        await expect(host).toHaveJSProperty('value', target);
      }
    }
  });
}

test('FR-002 loss changes only the damped lane and a return emits no change', async ({
  page,
}): Promise<void> => {
  const loss = page.getByLabel(/Energy lost/);
  const pull = page.getByLabel(/Pull/);
  const run = page.getByRole('button', { name: 'Launch all' });
  const values = page.locator('trial-slider + output');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url);
  await loss.press('Home');
  await run.click();

  await expect(values).toHaveText(Array(4).fill('Value: 10 · Changes: 1'));

  await loss.press('End');
  await run.click();

  await expect(values.first()).toHaveText('Value: 10 · Changes: 1');
  await expect(values.last()).toHaveText('Value: 100 · Changes: 1');

  await loss.press('Home');
  await pull.press('End');
  await run.click();

  await expect(values).toHaveText(Array(4).fill('Value: 50 · Changes: 0'));
});

for (const axis of ['horizontal', 'vertical']) {
  test(`FR-002 full loss commits at impact and recovers in place on the ${axis} track`, async ({
    page,
  }): Promise<void> => {
    const rail = page.getByRole('slider', { name: 'Energy loss' });
    const status = page.locator('trial-slider + output').last();
    const now = new Date();
    const ratio = (): Promise<number> =>
      rail.locator('strong').evaluate((thumb, vertical): number => {
        const { width, height } = thumb.getBoundingClientRect();

        return vertical ? height / width : width / height;
      }, axis === 'vertical');

    await page.goto(url);
    await page.getByRole('combobox', { name: 'Track' }).selectOption(axis);
    await page.getByText('One bounce').click();
    await page.getByLabel(/Energy lost/).press('End');
    await page.clock.install({ time: now });
    await page.clock.pauseAt(new Date(now.getTime() + 1000));
    await page.getByRole('button', { name: 'Launch all' }).click();
    await page.clock.runFor(250);

    await expect(status).toHaveText('Value: 100 · Changes: 1');
    await expect(rail).toHaveCSS('--pos', '100%');
    expect(await ratio()).toBeLessThan(0.65);

    await page.clock.runFor(80);

    await expect(rail).toHaveCSS('--pos', '100%');
    expect(await ratio()).toBeGreaterThan(0.7);

    await page.clock.runFor(120);

    await expect(rail).toHaveCSS('--pos', '100%');
    await expect(status).toHaveText('Value: 100 · Changes: 1');
    expect(await ratio()).toBeCloseTo(1);
  });

  test(`Visual impact stretches along the ${axis} axis and resets to a circle`, async ({
    page,
  }): Promise<void> => {
    const thumb = page.getByRole('slider', { name: 'Visual impact' }).locator('strong');
    const ratio = (): Promise<number> =>
      thumb.evaluate((element): number => {
        const { width, height } = element.getBoundingClientRect();

        return width / height;
      });
    const now = new Date();

    await page.goto(url);
    await page.getByRole('combobox', { name: 'Track' }).selectOption(axis);
    await page.getByText('Long', { exact: true }).click();
    await page.clock.install({ time: now });
    await page.clock.pauseAt(new Date(now.getTime() + 1000));

    expect(await ratio()).toBeCloseTo(1);

    await page.getByRole('button', { name: 'Launch all' }).click();
    await page.clock.runFor(215);
    const aspect = await ratio();

    expect(axis === 'horizontal' ? aspect : 1 / aspect).toBeGreaterThan(1.3);

    await page.getByRole('button', { name: 'Reset all' }).click();

    expect(await ratio()).toBeCloseTo(1);
  });

  test(`Pull prepares all ${axis} tracks before launch`, async ({ page }): Promise<void> => {
    const pull = page.getByLabel(/Pull/);
    const cards = page.locator('trial-slider');
    const launch = page.getByRole('button', { name: 'Launch all' });
    const now = new Date();

    await page.goto(url);
    await page.getByRole('combobox', { name: 'Track' }).selectOption(axis);
    await page.getByText('One bounce').click();
    await page.clock.install({ time: now });
    await page.clock.pauseAt(new Date(now.getTime() + 1000));
    await pull.press('ArrowRight');
    await launch.focus();
    await page.clock.runFor(1200);

    for (const [index, target] of [66, 66, 66, 83].entries()) {
      const host = cards.nth(index);
      const rail = host.getByRole('slider');

      await expect(host).toHaveJSProperty('value', 50);
      await expect(host).toHaveJSProperty('previewValue', target);
      await expect(rail.locator('em')).toBeVisible();
      await expect(host.locator('small')).toContainText('100');

      const geometry = await rail.evaluate(
        (track, vertical): { thumb: number; marker: number; stretch: number } => {
          const box = track.getBoundingClientRect();
          const band = track.querySelector('i')!.getBoundingClientRect();
          const center = (selector: string): number => {
            const item = track.querySelector(selector)!.getBoundingClientRect();

            return vertical
              ? (box.bottom - item.top - item.height / 2) / box.height
              : (item.left + item.width / 2 - box.left) / box.width;
          };

          return {
            thumb: center('strong'),
            marker: center('em'),
            stretch: vertical ? band.height / box.height : band.width / box.width,
          };
        },
        axis === 'vertical',
      );

      expect(geometry.thumb).toBeCloseTo(0.29, 2);
      expect(geometry.marker).toBeCloseTo(target / 100, 2);
      expect(geometry.stretch).toBeCloseTo(0.21, 2);
    }

    await page.evaluate((): void => {
      document.addEventListener('preview-change', (): void => {
        document.body.dataset.previewChanged = 'true';
      });
    });
    await launch.press('Enter');
    await page.clock.runFor(100);

    await expect(page.locator('body')).not.toHaveAttribute('data-preview-changed', 'true');

    await page.clock.runFor(500);

    await expect(page.locator('trial-slider + output')).toHaveText(
      [66, 66, 66, 83].map((target): string => `Value: ${target} · Changes: 1`),
    );
  });

  test(`FR-002 pointer preview matches the damped landing on the ${axis} track`, async ({
    page,
  }): Promise<void> => {
    const host = page.locator('trial-slider').last();
    const rail = host.getByRole('slider');
    const vertical = axis === 'vertical';

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(url);
    await page.getByRole('combobox', { name: 'Track' }).selectOption(axis);
    await rail.scrollIntoViewIfNeeded();
    const box = (await rail.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;

    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(vertical ? x : x - box.width / 5, vertical ? y + box.height / 5 : y);

    await expect(host).toHaveJSProperty('value', 50);
    await expect(host).toHaveJSProperty('previewValue', 85);

    await page.mouse.up();

    await expect(host).toHaveJSProperty('value', 85);
  });

  test(`FR-001, NFR-002 reduced motion and precise adjustment on ${axis} track`, async ({
    page,
  }): Promise<void> => {
    const rail = page.getByRole('slider', { name: 'Energy loss' });
    const status = page.locator('trial-slider + output').last();

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(url);
    await page.getByRole('combobox', { name: 'Track' }).selectOption(axis);
    await page.getByText('One bounce').click();
    await page.getByRole('button', { name: 'Launch all' }).click();

    await expect(rail).toHaveAttribute('aria-orientation', axis);
    await expect(status).toHaveText('Value: 85 · Changes: 1');

    await rail.press(axis === 'horizontal' ? 'Shift+ArrowRight' : 'Shift+ArrowUp');
    await rail.press('Enter');

    await expect(status).toHaveText('Value: 86 · Changes: 2');

    await page.getByText('Reset all').click();
    await rail.press(axis === 'horizontal' ? 'ArrowLeft' : 'ArrowDown');
    await rail.press('Enter');

    await expect(status).toHaveText('Value: 54 · Changes: 1');
  });
}
