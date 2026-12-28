import type { StorybookConfig } from '@storybook/web-components-vite';

export default {
  framework: '@storybook/web-components-vite',
  stories: ['../../../libs/components/src/**/*.stories.ts'],
} satisfies StorybookConfig;
