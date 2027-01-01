# Component architecture

[ADR-0003](decisions/0003-component-architecture.md) selects a Lit Web Component
as the first implementation. The [spike](research/component-architecture-spike.md)
provides evidence from private experiments. The library has yet to ship.

## One control, several hosts

Build [Slingshot Slider](specs/slingshot-slider.md) once in strict TypeScript.
HTML uses the element directly. Framework adapters consume its typed DOM
interface. They do not reimplement motion, validation timing or focus handling.

| Layer                   | Responsibility                                                                                                                         |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Lit element             | Render in an open shadow root. Own pointer and keyboard interaction, preview, committed value, accessible feedback, focus and cleanup. |
| Native form integration | Use ElementInternals for submission, intrinsic validity, reset and fieldset disabling.                                                 |
| Host application        | Own business validation, form flags, acceptance of changes and submission policy.                                                      |
| Framework adapters      | Translate property writes, commits, reset, focus and availability according to the [control contract](component-contract.md).          |

The [library verification record](research/slider-phase-1.md) covers Lit
with native forms and the [framework examples](../CONTRIBUTING.md#framework-examples).
Next add Angular support
through a standalone ControlValueAccessor adapter, followed by React examples
and a thin typed wrapper. Check both adapters in real forms, including hydration
and duplicate submission. Evaluate direct use before adding adapters for Vue,
Svelte or any other framework. Those integrations are possible future work.

## Workspace and reuse

Keep deployable demos and integration fixtures under `apps/`. Put the library
and future adapters under `libs/`. For Phase 1, `apps/slider-spike` hosts
temporary Angular and React pages that consume the public slider entry.
Keep the prototype comparison pages separate. Move each library page and its
checks to a dedicated consumer in [#57](https://github.com/bad-ui-labs/bad-ui/issues/57)
and [#62](https://github.com/bad-ui-labs/bad-ui/issues/62), respectively.
The production element must not import application code.

Share behavior across hosts through the element itself. Keep slider motion
local to the slider. When another control needs identical behavior, consider
an internal helper with focused tests. A separately versioned shared core
requires a consumer that needs that API independently. None is planned now.

## Storybook

The [Web Components catalog](../apps/storybook/README.md) uses library
stories for the visual states and interactions shared by every host. Keep Angular and React
form and SSR fixtures as integration tests. Add framework-specific stories
when an adapter needs an interactive example, such as Angular touched state
or React controlled rejection. Avoid copying the full visual matrix per host.

## Distribution

Start with one npm package for Web Components. It has one version and one
release for the collection. A consumer installs the package once and chooses
which controls to import through public subpaths declared in package exports.
Installing the archive downloads the collection. A production bundle should
include only the selected controls and their reachable dependencies.

For example, these names illustrate the intended split. They are provisional
and do not refer to a published package.

```ts
// Browser entry for an application using only the slider.
import '@bad-ui-labs/components/slingshot-slider';
```

This browser import registers only the slider in the local build.
The planned definition-only entry is still pending. For explicit control,
the intended import is
`SlingshotSliderElement` from `@bad-ui-labs/components/slingshot-slider/element`.
That entry leaves the registry unchanged.

Angular and React consumers use one named import from their adapter.
Each adapter handles browser registration internally.

```ts
import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { SlingshotSlider } from '@bad-ui-labs/angular';

@Component({
  selector: 'app-example',
  standalone: true,
  imports: [SlingshotSlider, ReactiveFormsModule],
  template: '<bad-slingshot-slider [formControl]="score" />',
})
export class Example {
  readonly score = new FormControl(50, { nonNullable: true });
}
```

```tsx
import { useState } from 'react';
import { SlingshotSlider } from '@bad-ui-labs/react';

export function Example() {
  const [score, setScore] = useState(50);
  return <SlingshotSlider value={score} onChange={setScore} />;
}
```

The Angular example must compile with strict templates and no consumer
schema override. Both adapters must support server imports without DOM
globals and register only the selected control in the browser.
HTML consumers should need neither Angular nor React. Decide adapter packaging
and supported framework versions when preparing each integration.

Before publication, verify [tree shaking #38](https://github.com/bad-ui-labs/bad-ui/issues/38),
[duplicate registration #39](https://github.com/bad-ui-labs/bad-ui/issues/39)
and [SSR-safe imports #40](https://github.com/bad-ui-labs/bad-ui/issues/40)
against packed artifacts in independent consumers.
