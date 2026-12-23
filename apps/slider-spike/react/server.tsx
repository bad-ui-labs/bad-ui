import { renderToString } from 'react-dom/server';
import { App } from './app';

export function render() {
  return `<!doctype html><html lang="en"><head><link rel="icon" href="data:,"><title>React slider trial</title></head><body><main>${renderToString(<App />)}</main><script type="module" src="/react/client.tsx"></script></body></html>`;
}
