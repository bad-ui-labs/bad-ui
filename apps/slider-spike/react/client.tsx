import '../lit';
import { hydrateRoot } from 'react-dom/client';
import { App } from './app';

const root = document.querySelector('main')!;
const hosts = [...root.querySelectorAll('lit-slider')];

hydrateRoot(
  root,
  <App
    ready={(): void => {
      const current = root.querySelectorAll('lit-slider');

      document.body.dataset.reused = String(hosts.every((host, i): boolean => current[i] === host));
    }}
  />,
);
