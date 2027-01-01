import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';
import stylistic from '@stylistic/eslint-plugin';
import angularMembers from './tools/eslint/angular-members.mjs';

const declarations = ['const', 'let', 'var'];

// Follow only the matcher chain so callbacks containing assertions stay untouched.
const assertionCallees = [
  'expression.callee.object.callee',
  'expression.callee.object.object.callee',
  'expression.argument.callee.object.callee',
  'expression.argument.callee.object.object.callee',
];
const assertionSelectors = assertionCallees.flatMap((path) => [
  `[${path}.name="expect"]`,
  `[${path}.object.name="expect"][${path}.property.name="soft"][${path}.computed=false]`,
]);
const assertion = {
  selector: `ExpressionStatement:matches(${assertionSelectors.join(',')})`,
};

const testStatement = {
  selector:
    'ExpressionStatement[expression.type="CallExpression"]:matches(' +
    '[expression.callee.name="test"],' +
    '[expression.callee.object.name="test"][expression.callee.property.name=/^(only|skip|describe|todo|concurrent)$/],' +
    '[expression.callee.callee.object.name="test"][expression.callee.callee.property.name="each"])',
};

export default defineConfig(
  globalIgnores(['**/dist/**', '**/coverage/**', '**/.nx/**', '**/.angular/**']),
  js.configs.recommended,
  {
    plugins: { '@stylistic': stylistic },
    rules: {
      curly: ['error', 'multi-line', 'consistent'],
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'IfStatement[alternate!=null][consequent.type!="BlockStatement"], ' +
            'IfStatement[alternate!=null][alternate.type!="BlockStatement"][alternate.type!="IfStatement"], ' +
            'IfStatement > IfStatement.alternate[consequent.type!="BlockStatement"]',
          message: 'Use braces around every branch of an if/else chain.',
        },
      ],
      '@stylistic/padding-line-between-statements': [
        'error',
        { blankLine: 'always', prev: 'import', next: '*' },
        { blankLine: 'any', prev: 'import', next: 'import' },
        { blankLine: 'always', prev: declarations, next: '*' },
        { blankLine: 'any', prev: declarations, next: declarations },
        { blankLine: 'always', prev: '*', next: 'return' },
        { blankLine: 'always', prev: '*', next: assertion },
        { blankLine: 'always', prev: assertion, next: '*' },
        { blankLine: 'any', prev: assertion, next: assertion },
        { blankLine: 'always', prev: '*', next: testStatement },
        { blankLine: 'always', prev: testStatement, next: '*' },
      ],
      '@stylistic/lines-between-class-members': [
        'error',
        {
          enforce: [
            { blankLine: 'always', prev: 'method', next: '*' },
            { blankLine: 'always', prev: '*', next: 'method' },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    extends: [tseslint.configs.recommended],
    plugins: { 'bad-ui': { rules: { 'angular-members': angularMembers } } },
    rules: {
      'bad-ui/angular-members': 'error',
      '@typescript-eslint/explicit-function-return-type': [
        'error',
        {
          allowDirectConstAssertionInArrowFunctions: true,
          allowExpressions: true,
          allowHigherOrderFunctions: false,
          allowTypedFunctionExpressions: true,
        },
      ],
    },
  },
  {
    files: ['{apps,libs}/**/*.{ts,tsx,mts,cts}'],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: { '@typescript-eslint/no-deprecated': 'error' },
  },
  {
    files: ['libs/components/src/**/*.stories.ts'],
    languageOptions: {
      parserOptions: { projectService: false, project: './apps/storybook/tsconfig.json' },
    },
  },
);
