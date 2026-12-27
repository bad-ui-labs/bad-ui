import { ESLint } from 'eslint';
import { expect, test } from 'vitest';

const eslint = new ESLint();

for (const path of ['example.mjs', 'tests/example.ts']) {
  test(path + ' separates setup, work and return while retaining inline guards', async () => {
    const expected = `export function update(input) {
  if (!input) return;
  const value = input.value;
  let count = 0;

  count += value;

  return count;
}`;
    const input = expected.replaceAll('\n\n', '\n');
    const options = { filePath: path };
    const fixer = new ESLint({ fix: true });

    const [original] = await eslint.lintText(input, options);
    const [fixed] = await fixer.lintText(input, options);
    const [repeated] = await fixer.lintText(expected, options);

    expect(original.messages.map((message) => message.ruleId)).toEqual([
      '@stylistic/padding-line-between-statements',
      '@stylistic/padding-line-between-statements',
    ]);
    expect(fixed.output).toBe(expected);
    expect(fixed.errorCount).toBe(0);
    expect(repeated.output).toBeUndefined();
  });

  test(path + ' allows inline guards and braced branches', async () => {
    const [result] = await eslint.lintText(
      `export function check(a, b) {
        if (!a) return;
        if (a) { return 1; } else if (b) { return 2; } else { return 3; }
      }`,
      { filePath: path },
    );

    expect(result.messages).toEqual([]);
  });

  test(path + ' requires braces on multiline bodies and every if/else branch', async () => {
    for (const [body, rule] of [
      ['if (a)\n  return 1;', 'curly'],
      ['if (a) return 1; else return 2;', 'no-restricted-syntax'],
      ['if (a) return 1;\nelse return 2;', 'no-restricted-syntax'],
      ['if (a) { return 1; } else return 2;', 'no-restricted-syntax'],
      ['if (a) return 1; else { return 2; }', 'no-restricted-syntax'],
      ['if (a) { return 1; } else if (!a) return 2;', 'no-restricted-syntax'],
    ]) {
      const [result] = await eslint.lintText(`export function check(a) { ${body} }`, {
        filePath: path,
      });

      expect(
        result.messages.map((message) => message.ruleId),
        body,
      ).toContain(rule);
    }
  });
}

const filePath = 'tests/example.ts';

test('groups consecutive assertions and separates repeated actions', async () => {
  const expected = `import { expect, test } from 'vitest';

test('toggle', async () => {
  const button = getButton();

  await button.click();

  await expect(button).toBeVisible();
  expect(button.disabled).not.toBe(true);

  await button.click();

  await expect(button).not.toBeVisible();
});`;
  const input = expected.replaceAll('\n\n', '\n');
  const fixer = new ESLint({ fix: true });

  const [fixed] = await fixer.lintText(input, { filePath });

  expect(fixed.output).toBe(expected);
  expect(fixed.errorCount).toBe(0);
});

test('groups soft and ordinary assertions across await and not', async () => {
  const expected = `export async function check(button) {
  await button.focus();

  expect.soft(await hasFocus(), 'focus').toBe(true);
  expect(button.disabled).toBe(false);
  await expect.soft(button).not.toBeDisabled();

  await button.blur();

  await expect.soft(button).toBeVisible();
  expect.soft(button.disabled).not.toBe(true);

  finish();
}`;
  const input = expected.replaceAll('\n\n', '\n');
  const fixer = new ESLint({ fix: true });

  const [fixed] = await fixer.lintText(input, { filePath });
  const [repeated] = await fixer.lintText(expected, { filePath });

  expect(fixed.output).toBe(expected);
  expect(fixed.messages).toEqual([]);
  expect(repeated.output).toBeUndefined();
});

test('ignores callbacks containing assertions and unrelated soft methods', async () => {
  const input = `start();
run(() => expect.soft(value).toBe(true));
run(() => expect(value).toBe(true));
other.soft(value).toBe(true);
finish();`;

  const [result] = await eslint.lintText(input, { filePath });

  expect(result.messages).toEqual([]);
});

const members = [
  'dependency = ng.inject(Service);',
  'value = ng.model.required<number>();',
  'child = query.required("slider");',
  'children = ng.contentChildren(Item);',
  'count = 0;',
  'get total() { return this.count; }',
  'constructor() {}',
  'ngOnInit() {}',
  'save() {}',
  'private update() {}',
];

async function angularErrors(fields: string[]) {
  const [result] = await eslint.lintText(
    `
 import * as ng from '@angular/core';
 import { Component as UI, viewChild as query, ViewChild as Legacy } from '@angular/core';

 @UI({})
 export class Example {
   ${fields.join('\n\n')}
 }
 `,
    { filePath },
  );

  expect(result.fatalErrorCount).toBe(0);

  return result.messages.filter((message) => message.ruleId === 'bad-ui/angular-members');
}

test('accepts ordered Angular members and rejects each inverted pair', async () => {
  expect(await angularErrors(members)).toEqual([]);

  for (let index = 1; index < members.length; index++) {
    const errors = await angularErrors([members[index], members[index - 1]]);

    expect(errors).toMatchObject([{ messageId: 'order' }]);
  }
});

test('reports legacy decorators imported by alias or namespace', async () => {
  const errors = await angularErrors([
    '@Legacy("rail") rail: unknown;',
    '@ng.Output() change: unknown;',
  ]);

  expect(errors.map((error) => error.message)).toEqual([
    'Use viewChild() instead of @ViewChild.',
    'Use output() instead of @Output.',
  ]);
});

test('fixes spacing around constructors and methods without ordering ordinary classes', async () => {
  const [result] = await new ESLint({ fix: true }).lintText(
    'export class Plain {\n  a = 1;\n  constructor() {}\n  save() {}\n  b = 2;\n}',
    { filePath },
  );

  expect(result.output).toBe(
    'export class Plain {\n  a = 1;\n\n  constructor() {}\n\n  save() {}\n\n  b = 2;\n}',
  );
  expect(result.errorCount).toBe(0);
});

// The first typed lint loads the spike's TypeScript project alongside CI builds.
test(
  'typed lint distinguishes deprecated Signal Forms overloads',
  { timeout: 15_000 },
  async () => {
    const [result] = await eslint.lintText(
      `
 import {disabled,readonly as readOnlyRule,form} from '@angular/forms/signals';
 import {signal} from '@angular/core';

 form(signal(50),path=>{
   disabled(path,()=>true);
   readOnlyRule(path,()=>true);
   disabled(path,{when:()=>true});
   readOnlyRule(path,{when:()=>true});
 });
 `,
      { filePath: 'apps/slider-spike/angular/app.ts' },
    );

    expect(result.messages.map((message) => message.ruleId)).toEqual([
      '@typescript-eslint/no-deprecated',
      '@typescript-eslint/no-deprecated',
    ]);
  },
);

test('separates the last import and nested test declarations from adjacent statements', async () => {
  const expected = `import 'setup';
import { test } from 'vitest';

test.describe('group', () => {
  const run = () => {};

  test('first', run);

  test.skip('second', run);

  run();
});

export {};`;
  const input = expected.replaceAll('\n\n', '\n');
  const [fixed] = await new ESLint({ fix: true }).lintText(input, { filePath });

  expect(fixed.output).toBe(expected);
  expect(fixed.errorCount).toBe(0);
});

test('separates imports in ordinary JavaScript files without spacing unrelated calls', async () => {
  const [fixed] = await new ESLint({ fix: true }).lintText(
    "import run from './run.mjs';\nrun();\nrun();",
    { filePath: 'example.mjs' },
  );

  expect(fixed.output).toBe("import run from './run.mjs';\n\nrun();\nrun();");
});
