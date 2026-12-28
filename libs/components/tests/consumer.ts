import { strict as assert } from 'node:assert';
import { readdir } from 'node:fs/promises';
import { test } from 'node:test';

test('the slider subpath resolves to the built ES module', async () => {
  const entry = '@bad-ui-labs/components/slingshot-slider';
  const expected = new URL('../dist/slingshot-slider/index.js', import.meta.url);

  const resolved = import.meta.resolve(entry);

  assert.equal(resolved, expected.href);
  await import(entry);
});

test('the build only ships library ES modules and declarations', async () => {
  const dist = new URL('../dist/', import.meta.url);

  const entries = await readdir(dist, { recursive: true, withFileTypes: true });

  for (const entry of entries) {
    assert.doesNotMatch(entry.name, /^(apps?|tests?|stories|fixtures?)$|\.(test|spec|stories)\./);
    if (entry.isFile()) assert.match(entry.name, /\.(js|d\.ts)$/);
  }
});
