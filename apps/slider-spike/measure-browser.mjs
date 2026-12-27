// Playwright serializes this function into a fresh page for each production bundle.
export async function exercise(tag) {
  const { document, KeyboardEvent, performance, setTimeout } = globalThis;
  const frame = globalThis.requestAnimationFrame.bind(globalThis);
  const cancel = globalThis.cancelAnimationFrame.bind(globalThis);
  const nextFrame = () => new Promise((resolve) => frame(resolve));
  const host = document.createElement(tag);

  document.body.append(host);
  await host.updateComplete;
  const rail = host.shadowRoot.querySelector('[role=slider]');
  const press = (key) => rail.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  const launch = () => {
    press('End');
    press('Enter');
  };
  let changes = 0;

  host.addEventListener('change', () => changes++);
  const durations = [];
  const gaps = [];

  for (let i = 0; i < 5; i++) {
    host.value = 50;
    let previous = await nextFrame();
    const landing = new Promise((resolve) =>
      host.addEventListener('change', () => resolve(performance.now()), { once: true }),
    );

    press('End');
    const start = performance.now();

    press('Enter');
    while (host.previewValue !== null) {
      const now = await nextFrame();

      if (now > previous) gaps.push(now - previous);
      previous = now;
      if (performance.now() - start > 3000) throw new Error('Launch did not settle');
    }
    if (host.value !== 100 || changes !== i + 1) throw new Error('Unexpected landing');
    durations.push((await landing) - start);
  }

  // Instrument only cleanup, keeping the timing sample free of wrappers.
  const pending = new Set();

  globalThis.requestAnimationFrame = (callback) => {
    const id = frame((time) => {
      pending.delete(id);
      callback(time);
    });

    pending.add(id);

    return id;
  };
  globalThis.cancelAnimationFrame = (id) => {
    pending.delete(id);
    cancel(id);
  };
  let lateEvents = 0;
  let pendingFrames = 0;
  let detachedResponses = 0;

  host.addEventListener('preview-change', () => {
    if (!host.isConnected) lateEvents++;
  });
  for (let i = 0; i < 30; i++) {
    host.value = 50;
    launch();
    await nextFrame();
    if (!pending.size || host.previewValue !== 100) throw new Error('Expected an active flight');
    host.remove();
    pendingFrames += pending.size;
    press('Home');
    if (host.previewValue !== null || host.value !== 50) detachedResponses++;
    if (i < 29) document.body.append(host);
  }
  await new Promise((resolve) => setTimeout(resolve, 650));
  if (host.value !== 50 || host.previewValue !== null) throw new Error('Detached state changed');
  const percentile = (values, p) => {
    const sorted = values.toSorted((a, b) => a - b);

    return Number(sorted[Math.ceil(sorted.length * p) - 1].toFixed(2));
  };

  return {
    changes,
    lateEvents,
    pendingFrames,
    detachedResponses,
    medianLaunchMs: percentile(durations, 0.5),
    samples: gaps.length,
    medianFrameMs: percentile(gaps, 0.5),
    p95FrameMs: percentile(gaps, 0.95),
  };
}
