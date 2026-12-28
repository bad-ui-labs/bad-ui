import { renderToString } from 'react-dom/server';
import { App } from './app';

export function render(): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><link rel="stylesheet" href="/demo.css" /><title>Slingshot Slider · React</title></head><body><main>${renderToString(<App />)}</main><script type="module" src="/react/client.tsx"></script></body></html>`;
}
