import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { Buffer } from 'node:buffer';
import console from 'node:console';
import { mkdirSync, mkdtempDisposableSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { versions } from 'node:process';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import { build, version } from 'vite';
import manifest from './package.json' with { type: 'json' };
import { exercise } from './measure-browser.mjs';

const name = 'slider-spike-trial';
const options = { configFile: false, logLevel: 'error', mode: 'production' };
const write = (root, file, content) => writeFileSync(join(root, file), content);

async function pack(root) {
  const outDir = join(root, 'package');

  await build({
    ...options,
    build: {
      outDir,
      minify: false,
      lib: {
        entry: { vanilla: 'vanilla.ts', lit: 'lit.ts' },
        formats: ['es'],
        fileName: (_, entry) => entry + '.js',
      },
      rolldownOptions: { external: ['lit'] },
    },
  });
  write(
    outDir,
    'index.js',
    "export {VanillaSlider} from './vanilla.js'; export {LitSlider} from './lit.js';",
  );
  write(
    outDir,
    'package.json',
    JSON.stringify({
      name,
      version: '0.0.0',
      private: true,
      type: 'module',
      dependencies: manifest.dependencies,
      exports: { '.': './index.js', './vanilla': './vanilla.js', './lit': './lit.js' },
    }),
  );
  execFileSync('npm', ['pack', '--ignore-scripts', '--silent', '--pack-destination', root], {
    cwd: outDir,
  });
  const consumer = join(root, 'consumer');

  mkdirSync(consumer);
  write(
    consumer,
    'package.json',
    JSON.stringify({
      private: true,
      type: 'module',
      dependencies: { [name]: 'file:../' + name + '-0.0.0.tgz', ...manifest.dependencies },
    }),
  );
  execFileSync('pnpm', ['install', '--offline', '--ignore-scripts'], {
    cwd: consumer,
    stdio: 'inherit',
  });

  return consumer;
}

async function bundle(root, source) {
  write(root, 'entry.js', source);
  const result = await build({
    ...options,
    root,
    build: {
      write: false,
      minify: true,
      target: 'es2022',
      rolldownOptions: { input: join(root, 'entry.js'), preserveEntrySignatures: 'strict' },
    },
  });

  assert.equal(result.output.length, 1);
  const [chunk] = result.output;

  assert.equal(chunk.type, 'chunk');

  return chunk.code;
}

const vanilla = "import 'slider-spike-trial/vanilla';";
const lit = "import 'slider-spike-trial/lit';";
const runtime = "export {LitElement,html,unsafeCSS} from 'lit';";
const cases = [
  ['Lit runtime', runtime, []],
  ['Lit runtime + slider', runtime + lit, ['lit']],
  ['Vanilla', vanilla, ['vanilla']],
  ['Lit', lit, ['lit']],
  ['Both', vanilla + lit, ['vanilla', 'lit']],
  ['Named subpath', "export {VanillaSlider} from 'slider-spike-trial/vanilla';", ['vanilla']],
  ['Barrel', "export {VanillaSlider} from 'slider-spike-trial';", ['vanilla', 'lit']],
  ['Repeated import', vanilla + vanilla, ['vanilla']],
];

async function measure(root) {
  const browser = await chromium.launch({ channel: 'chrome' });

  try {
    console.log({
      node: versions.node,
      vite: version,
      chrome: browser.version(),
      lit: manifest.dependencies.lit,
    });
    const sizes = {};

    for (const [label, source, tags] of cases) {
      const code = await bundle(root, source);

      sizes[label] = { raw: Buffer.byteLength(code), gzip: gzipSync(code, { level: 9 }).length };
      const page = await browser.newPage({ reducedMotion: 'no-preference' });
      const registered = await page.evaluate(async (source) => {
        const { Blob, URL, customElements } = globalThis;

        await import(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));

        return ['vanilla', 'lit'].filter((tag) => customElements.get(tag + '-slider'));
      }, code);

      assert.deepEqual(registered, tags);
      if (label === 'Vanilla' || label === 'Lit') {
        const result = await page.evaluate(exercise, tags[0] + '-slider');

        assert.equal(result.changes, 5);
        assert.equal(result.lateEvents, 0);
        assert.equal(result.pendingFrames, 0);
        assert.equal(result.detachedResponses, 0);
        const duplicate = await page.evaluate(async (source) => {
          const { URL, Blob } = globalThis;

          try {
            await import(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));

            return 'accepted';
          } catch (error) {
            return error.name;
          }
        }, code);

        assert.equal(duplicate, 'NotSupportedError');
        console.log(label, { ...result, duplicate });
      }
      await page.close();
    }
    assert.deepEqual(sizes.Vanilla, sizes['Repeated import']);
    for (const [total, base] of [
      ['Lit runtime + slider', 'Lit runtime'],
      ['Both', 'Vanilla'],
      ['Both', 'Lit'],
    ]) {
      sizes[total + ' minus ' + base] = {
        raw: sizes[total].raw - sizes[base].raw,
        gzip: sizes[total].gzip - sizes[base].gzip,
      };
    }
    console.table(sizes);
  } finally {
    await browser.close();
  }
}

const temp = mkdtempDisposableSync(join(tmpdir(), 'slider-trial-'));

try {
  await measure(await pack(temp.path));
} finally {
  temp.remove();
}
