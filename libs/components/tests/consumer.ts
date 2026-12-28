import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execPath } from 'node:process';
import { test } from 'node:test';

test('the slider subpath resolves to the built ES module', async (): Promise<void> => {
  const entry = '@bad-ui-labs/components/slingshot-slider';
  const expected = new URL('../dist/slingshot-slider/index.js', import.meta.url);

  const resolved = import.meta.resolve(entry);

  assert.equal(resolved, expected.href);
  await import(entry);
});

test('the build only ships library ES modules and declarations', async (): Promise<void> => {
  const dist = new URL('../dist/', import.meta.url);

  const entries = await readdir(dist, { recursive: true, withFileTypes: true });

  for (const entry of entries) {
    assert.doesNotMatch(entry.name, /^(apps?|tests?|stories|fixtures?)$|\.(test|spec|stories)\./);
    if (entry.isFile()) assert.match(entry.name, /\.(js|d\.ts)$/);
  }
});

test('a rebuild drops obsolete modules and declarations', async (context): Promise<void> => {
  const root = await mkdtemp(join(tmpdir(), 'bad-ui-build-'));
  const cwd = join(root, 'libs', 'components');
  const source = join(cwd, 'src', 'slingshot-slider');
  const dist = join(cwd, 'dist');
  const build = (): void => {
    execFileSync(execPath, ['--run', 'build'], { cwd });
  };

  context.after((): Promise<void> => rm(root, { recursive: true, force: true }));
  await mkdir(source, { recursive: true });
  await copyFile(
    new URL('../../../tsconfig.base.json', import.meta.url),
    join(root, 'tsconfig.base.json'),
  );
  for (const file of ['package.json', 'clean.mjs', 'tsconfig.json']) {
    await copyFile(new URL(`../${file}`, import.meta.url), join(cwd, file));
  }
  // The temporary package has no installed library dependencies.
  await writeFile(join(source, 'index.ts'), 'export const example = 42;');

  build();
  const clean = await readdir(dist, { recursive: true });

  assert.ok(clean.includes(join('slingshot-slider', 'index.js')));
  assert.ok(clean.includes(join('slingshot-slider', 'index.d.ts')));

  for (const file of ['obsolete.js', 'obsolete.d.ts']) {
    await writeFile(join(dist, 'slingshot-slider', file), 'export {};');
  }
  build();
  const rebuilt = await readdir(dist, { recursive: true });

  assert.deepEqual(rebuilt.sort(), clean.sort());
});
