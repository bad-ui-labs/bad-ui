import { css } from 'lit';

export const styles = css`
  :host {
    display: block;
    --accent: #4538db;
    color: inherit;
    font: inherit;
  }
  :host([hidden]),
  [hidden] {
    display: none;
  }
  header,
  #error {
    overflow-wrap: anywhere;
  }
  header,
  footer {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  header {
    justify-content: space-between;
    font-variant-numeric: tabular-nums;
    min-height: 1.5em;
  }
  output {
    font-weight: 600;
  }
  [role='slider'] {
    position: relative;
    touch-action: none;
    user-select: none;
    cursor: grab;
    height: 44px;
    margin: 32px 20px;
  }
  [role='slider']:active {
    cursor: grabbing;
  }
  [role='slider']:is([aria-disabled='true'], [aria-readonly='true']) {
    cursor: not-allowed;
    touch-action: auto;
  }
  .track,
  .band,
  b,
  em,
  strong {
    position: absolute;
    top: 50%;
    left: var(--offset, 0%);
    translate: -50% -50%;
    border-radius: 999px;
  }
  .track,
  .band {
    width: var(--span, 100%);
    height: 6px;
    translate: 0 -50%;
    background: #918f9b;
  }
  .band {
    --offset: var(--from);
    --span: var(--length);
    background: #782600;
  }
  b,
  strong {
    /* Separate the anchor and thumb from both fills without shifting their centers. */
    outline: 2px solid white;
  }
  b {
    --offset: var(--anchor);
    width: 10px;
    height: 10px;
    background: currentColor;
  }
  em {
    --offset: var(--target);
    width: 34px;
    height: 34px;
    border: 2px dashed #ba4000;
  }
  strong {
    --offset: var(--pos);
    width: 26px;
    height: 26px;
    background: var(--accent);
    scale: var(--scale);
  }
  [aria-orientation='vertical'] {
    height: 200px;
    width: 44px;
    margin: 26px auto;
  }
  [aria-orientation='vertical'] :is(.track, .band, b, em, strong) {
    left: 50%;
    top: auto;
    bottom: var(--offset, 0%);
    translate: -50% 50%;
  }
  [aria-orientation='vertical'] :is(.track, .band) {
    width: 6px;
    height: var(--span, 100%);
    translate: -50% 0;
  }
  button {
    border: 0;
    border-radius: 12px;
    background: #efedff;
    color: #3429b6;
    font: 600 20px system-ui;
    min-width: 44px;
    height: 46px;
  }
  button.launch {
    flex: 1 0 auto;
    background: var(--accent);
    color: white;
    font-size: 16px;
  }
  button:enabled {
    cursor: pointer;
  }
  button:disabled,
  [aria-disabled='true'] {
    opacity: 0.55;
  }
  :focus-visible {
    outline: 3px solid #ae3700;
    outline-offset: 4px;
  }
  @media (forced-colors: active) {
    /* Preserve the track and thumb against the user's canvas. */
    .track,
    .band,
    b,
    strong {
      forced-color-adjust: none;
      background: CanvasText;
    }
    .band {
      background: Highlight;
    }
    b,
    strong {
      outline-color: Canvas;
    }
    button {
      border: 1px solid ButtonText;
    }
  }
`;
