import '@angular/compiler';
import type { ApplicationRef } from '@angular/core';
import { bootstrapApplication, provideClientHydration } from '@angular/platform-browser';
import { provideServerRendering, renderApplication } from '@angular/platform-server';
import { App } from './app';

export function render(): Promise<string> {
  return renderApplication(
    (context): Promise<ApplicationRef> =>
      bootstrapApplication(
        App,
        {
          providers: [provideServerRendering(), provideClientHydration()],
        },
        context,
      ),
    {
      document:
        '<!doctype html><html lang="en"><head><link rel="icon" href="data:,"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/demo.css" /><title>Slingshot Slider · Angular</title></head><body><spike-root></spike-root><script type="module" src="/angular/client.ts"></script></body></html>',
      allowedHosts: ['127.0.0.1'],
      url: 'http://127.0.0.1:4174/',
    },
  );
}
