import '@angular/compiler';
import '../lit';
import { bootstrapApplication, provideClientHydration } from '@angular/platform-browser';
import { App } from './app';

const before = [...document.querySelectorAll('lit-slider')];
const app = await bootstrapApplication(App, { providers: [provideClientHydration()] });

await app.whenStable();
const after = document.querySelectorAll('lit-slider');

document.body.dataset.reused = String(
  before.length === 5 && before.every((node, i): boolean => node === after[i]),
);
