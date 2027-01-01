import { expect, test } from '@playwright/test';

for (const framework of ['angular', 'react']) {
  test(
    framework + ' FR-002, FR-003, FR-005–007 native entry, validation and model',
    async ({ page }) => {
      await page.goto('/' + framework + '/library.html');
      const form = page.getByRole('form');
      const slider = form.locator('bad-slingshot-slider');
      const model = form.locator(':scope > p');
      const rail = form.getByRole('slider');
      const submit = form.getByRole('button', { name: 'Submit' });
      const result = form.locator(':scope > output');
      const entries = (): Promise<FormDataEntryValue[]> =>
        form.evaluate((node) => new FormData(node as HTMLFormElement).getAll('score'));
      const error = (message: string): Promise<void> =>
        slider.evaluate(
          (node, text) =>
            (node as HTMLElementTagNameMap['bad-slingshot-slider']).setCustomValidity(text),
          message,
        );

      await error('Invalid');
      await submit.click();

      await expect(result).toBeEmpty();

      await error('');
      await submit.click();

      await expect(result).toHaveText('Blocked');

      await form.getByText('Reset model').click();
      await slider.evaluate((node) => {
        node.addEventListener('change', () => {
          node.dataset.changes = (node.dataset.changes ?? '') + '!';
        });
      });
      await error('Invalid');
      await rail.press('End');

      await expect(model).toHaveText('50 · fresh');
      expect(await entries()).toEqual(['50']);

      // Read in the launch task so a busy runner cannot miss the flight.
      const pending = await rail.evaluate((node) => {
        node.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        const host = node.getRootNode() as ShadowRoot;
        const field = host.host as HTMLElementTagNameMap['bad-slingshot-slider'];

        return [field.previewValue, ...new FormData(field.form!).getAll('score')];
      });

      expect(pending).toEqual([100, '50']);
      await expect(model).toHaveText('100 · fresh');
      expect(await entries()).toEqual(['100']);

      await submit.click();

      await expect(model).toHaveText('100 · touched');
      await expect(result).toHaveText('Blocked');

      await error('');
      await submit.click();

      await expect(result).toHaveText('100');

      await form.getByText('Reset model').click();

      await expect(model).toHaveText('50 · fresh');
      expect(await entries()).toEqual(['50']);
      await expect(slider).toHaveAttribute('data-changes', '!');
    },
  );
}
