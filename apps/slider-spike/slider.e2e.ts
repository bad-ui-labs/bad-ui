import { expect, test, type Page } from '@playwright/test';
import type { Control } from './vanilla';

for (const tag of ['vanilla-slider', 'lit-slider']) {
  test.describe(tag, (): void => {
    test.beforeEach(async ({ page }): Promise<void> => {
      await page.goto('/');
      await page.locator(tag).getByRole('slider').waitFor();
    });

    test('reconnect at 200% CSS zoom without duplicate listeners', async ({
      page,
    }): Promise<void> => {
      const host = page.locator(tag);

      await host.evaluate((el): void => {
        document.body.style.zoom = '2';
        const parent = el.parentElement!;

        el.remove();
        parent.prepend(el);
      });
      await host.getByRole('slider').press('ArrowRight');

      await expect(host).toHaveJSProperty('previewValue', 49);

      await host.getByRole('slider').press('Escape');

      await expect(host).toHaveJSProperty('previewValue', null);
      expect(
        await page.evaluate((): boolean => document.documentElement.scrollWidth <= innerWidth),
      ).toBe(true);
    });

    async function pull(page: Page, p: number, vertical = false): Promise<void> {
      const rail = page.locator(tag).getByRole('slider');

      // Leave 14px on each side for the thumb at the extremes.
      await page.locator(tag).evaluate((el): void => {
        (el as HTMLElement).style.width = '228px';
      });
      const box = (await rail.boundingBox())!;

      expect(vertical ? box.height : box.width).toBe(200);

      const x = box.x + box.width / 2,
        y = box.y + box.height / 2;

      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x - (vertical ? 0 : 2 * p), y + (vertical ? 2 * p : 0));
    }

    test('reset settings match the controls', async ({ page }): Promise<void> => {
      await page.selectOption('#force', '4');
      await page.selectOption('#axis', 'vertical');
      await page.getByText('Reset both').click();

      await expect(page.locator('#force')).toHaveValue('1');

      const host = page.locator(tag);

      expect(await host.evaluate((el): number => (el as Control).forceMultiplier)).toBe(1);
      await expect(host).toHaveJSProperty('orientation', 'horizontal');
    });

    test('repeated pulls at low force', async ({ page }): Promise<void> => {
      const host = page.locator(tag);

      await page.emulateMedia({ reducedMotion: 'reduce' });
      for (const force of [1, 0.5]) {
        await page.selectOption('#force', String(force));
        for (let i = 0; i < 20; i++) {
          await pull(page, i % 2 ? -20 : 20);
          await page.mouse.up();

          expect(await host.evaluate((el): number => (el as Control).value)).toBe(
            i % 2 ? 50 : 50 + 20 * force,
          );
        }
      }
    });

    test('FR-002 release outside the track preserves the prediction', async ({
      page,
    }): Promise<void> => {
      const host = page.locator(tag);

      for (const [force, target] of [
        [0.5, 95],
        [1, 60],
        [4, 10],
      ]) {
        await page.getByText('Reset both').click();
        await page.selectOption('#force', String(force));
        await pull(page, 90);

        await expect(host).toHaveJSProperty('previewValue', target);

        await page.mouse.up();
        if (force === 4) {
          await page.waitForTimeout(500);

          expect(await host.evaluate((el): number => (el as Control).value)).toBe(50);
        }

        await expect(host).toHaveJSProperty('value', target);
        await expect(host).toHaveJSProperty('previewValue', null);
      }
    });

    for (const vertical of [false, true]) {
      test(
        'FR-002 continuous release and keyboard pull ' + (vertical ? 'vertical' : 'horizontal'),
        async ({ page }): Promise<void> => {
          const host = page.locator(tag);
          const rail = host.getByRole('slider');

          if (vertical) await page.selectOption('#axis', 'vertical');
          await page.selectOption('#force', '4');
          await rail.press(vertical ? 'ArrowDown' : 'ArrowLeft');

          await expect(rail).toHaveCSS('--pos', '49%');
          await expect(host).toHaveJSProperty('previewValue', 54);

          await rail.press('Escape');
          await page.clock.install();
          await page.clock.pauseAt(new Date(Date.now() + 2000));
          await pull(page, 20, vertical);
          await page.mouse.up();

          await expect(rail).toHaveCSS('--pos', '30%');

          await page.clock.runFor(64);
          const position = await rail.evaluate((el): number =>
            parseFloat(getComputedStyle(el).getPropertyValue('--pos')),
          );

          expect(position).toBeGreaterThan(30);
          expect(position).toBeLessThan(50);

          await page.clock.runFor(500);

          await expect(host).toHaveJSProperty('value', 70);
        },
      );

      test(
        'FR-001–002 reflection and commits ' + (vertical ? 'vertical' : 'horizontal'),
        async ({ page }): Promise<void> => {
          await page.emulateMedia({ reducedMotion: 'reduce' });
          const host = page.locator(tag);

          if (vertical) await page.selectOption('#axis', 'vertical');
          for (const [force, p, target] of [
            [0.5, 20, 60],
            [1, 20, 70],
            [2.5, 20, 100],
            [4, 20, 70],
            [4, 45, 30],
            [4, -20, 30],
            [4, 50, 50],
            [4, 60, 90],
            [4, -60, 10],
            [4, 90, 10],
            [4, -90, 90],
            [1, 0, 50],
          ]) {
            await page.getByText('Reset both').click();
            if (vertical) await page.selectOption('#axis', 'vertical');
            await page.selectOption('#force', String(force));
            await pull(page, p, vertical);

            await expect(host).toHaveJSProperty('previewValue', target);

            if (p === 50) await expect(host.locator('output')).toContainText('returns to start');

            await expect(host).toHaveJSProperty('value', 50);

            await page.mouse.up();

            await expect(host).toHaveJSProperty('value', target);
            await expect(host).toHaveJSProperty('previewValue', null);

            if (p === 50) await expect(host.locator('output')).toHaveText('Back at 50');

            await expect(host.locator('..').locator('p.state')).toContainText(
              target === 50 ? '0 commits' : '1 commits',
            );
          }
        },
      );
    }

    test('FR-006–007 pending validation and focus boundary', async ({ page }): Promise<void> => {
      const host = page.locator(tag),
        status = host.locator('..').locator('p.state');

      await pull(page, 20);
      await page.mouse.up();

      await expect(status).toContainText('50 · invalid · 0 commits · untouched');
      await expect(status).toContainText('70 · valid · 1 commits');

      await host.getByRole('slider').press('ArrowRight');
      await host.getByRole('button', { name: 'Launch' }).focus();

      await expect(status).toContainText('untouched');

      await page.locator('#axis').focus();

      await expect(status).toContainText('· touched');
      await expect(host).toHaveJSProperty('previewValue', null);
    });

    for (const action of ['write', 'reset', 'disable', 'remove', 'escape']) {
      test('FR-003–005, FR-008, NFR-003 cancel ' + action, async ({ page }): Promise<void> => {
        const host = page.locator(tag);

        await pull(page, 20);
        await page.mouse.up();
        await page.waitForTimeout(250);

        await expect(host).toHaveJSProperty('previewValue', 70);

        const result = await host.evaluate(async (el, action): Promise<(number | null)[]> => {
          const s = el as Control;
          let changes = 0;

          s.addEventListener('change', (): number => changes++);
          if (action === 'write') s.value = 10;
          if (action === 'reset') s.reset();
          if (action === 'disable') s.disabled = true;
          if (action === 'remove') s.remove();
          if (action === 'escape') {
            s.shadowRoot!.activeElement!.dispatchEvent(
              new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
            );
          }
          await new Promise<void>((resolve): void => {
            setTimeout(resolve, 350);
          });

          return [s.value, s.previewValue, changes];
        }, action);

        expect(result).toEqual([action === 'write' ? 10 : 50, null, 0]);
      });
    }

    test('capture loss during diagonal drag keeps tracking until release', async ({
      page,
    }): Promise<void> => {
      const host = page.locator(tag);
      const rail = host.getByRole('slider');

      await rail.evaluate((el): void =>
        el.addEventListener(
          'gotpointercapture',
          (event): void => {
            el.releasePointerCapture((event as PointerEvent).pointerId);
          },
          { once: true },
        ),
      );
      await pull(page, 10);
      const box = (await rail.boundingBox())!;

      await page.mouse.move(box.x + 40, box.y - 35);

      expect(await host.evaluate((el): number | null => (el as Control).previewValue)).toBe(80);

      await page.mouse.up();

      await expect(host).toHaveJSProperty('value', 80);
    });

    test('pointercancel discards the pull and ignores late release', async ({
      page,
    }): Promise<void> => {
      const host = page.locator(tag);

      await host.getByRole('slider').evaluate((el): void =>
        el.addEventListener(
          'pointerdown',
          (event): void => {
            el.addEventListener(
              'pointermove',
              (): void => {
                el.dispatchEvent(
                  new PointerEvent('pointercancel', {
                    pointerId: (event as PointerEvent).pointerId,
                    composed: true,
                    bubbles: true,
                  }),
                );
              },
              { once: true },
            );
          },
          { once: true },
        ),
      );
      await pull(page, 20);
      await page.mouse.up();

      await expect(host).toHaveJSProperty('previewValue', null);
      await expect(host).toHaveJSProperty('value', 50);
    });

    test('disable during capture', async ({ page }): Promise<void> => {
      const host = page.locator(tag);

      await pull(page, 20);
      await host.evaluate((el): void => {
        (el as Control).disabled = true;
      });
      await page.mouse.up();

      await expect(host).toHaveJSProperty('previewValue', null);
      await expect(host.getByRole('slider')).not.toHaveAttribute('tabindex');
      await expect(host.getByRole('slider')).not.toBeFocused();
      await expect(host.getByRole('slider')).toHaveCSS('cursor', 'not-allowed');
    });

    test('NFR-002, NFR-006 touch, narrow layout and keyboard', async ({ page }): Promise<void> => {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const host = page.locator(tag);

      await host.getByLabel('Increase').tap();
      await host.getByRole('button', { name: 'Launch' }).tap();

      await expect(host).toHaveJSProperty('value', 51);
      expect(
        await page.evaluate((): number => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(360);

      const rail = host.getByRole('slider');

      await rail.press('End');
      await rail.press('Space');

      await expect(rail).toHaveAttribute('aria-valuenow', '100');

      for (const force of ['0.25', '0.5', '1', '2.5', '4']) {
        await page.selectOption('#force', force);
        const steps = await host.evaluate((el): number[] => {
          const s = el as Control;
          const rail = s.shadowRoot!.querySelector('[role=slider]')!;
          const press = (key: string): boolean =>
            rail.dispatchEvent(
              new KeyboardEvent('keydown', { key, shiftKey: true, bubbles: true }),
            );

          return Array.from({ length: 101 }, (_, i): number => {
            press(i ? 'ArrowRight' : 'Home');
            press('Enter');

            return s.value;
          });
        });

        expect(steps).toEqual(Array.from({ length: 101 }, (_, i): number => i));
      }
    });
  });
}
