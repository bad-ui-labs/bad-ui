import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { execPath } from 'node:process';
import nx from 'nx/package.json';
import ts from 'typescript';
import { expect, test } from 'vitest';

test('the workspace inherits strict TypeScript checks', (): void => {
  const config = ts.getParsedCommandLineOfConfigFile(
    resolve('tsconfig.json'),
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic(diagnostic): never {
        throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
      },
    },
  );

  expect(config?.options.strict).toBe(true);
  expect(config?.options.noImplicitAny).not.toBe(false);
  expect(config?.options.strictNullChecks).not.toBe(false);
});

test.each(['slider-spike:build', 'components:test'])(
  '%s tracks the pinned and running Node versions',
  { timeout: 30000 },
  (target): void => {
    const cli = resolve('node_modules/nx', nx.bin.nx);
    const command = [cli, 'show', 'target', 'inputs', target, '--json'];

    const output = execFileSync(execPath, command, { encoding: 'utf8' });
    const inputs = JSON.parse(output);

    expect(inputs.files).toContain('.nvmrc');
    expect(inputs.runtime).toContain('node --version');
  },
);
