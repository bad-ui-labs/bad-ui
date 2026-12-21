import { resolve } from 'node:path';
import ts from 'typescript';
import { expect, test } from 'vitest';

test('the workspace inherits strict TypeScript checks', () => {
  const config = ts.getParsedCommandLineOfConfigFile(
    resolve('tsconfig.json'),
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic(diagnostic) {
        throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
      },
    },
  );

  expect(config?.options.strict).toBe(true);
  expect(config?.options.noImplicitAny).not.toBe(false);
  expect(config?.options.strictNullChecks).not.toBe(false);
});
