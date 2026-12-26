# React forms and hydration

[Issue #24](https://github.com/bad-ui-labs/bad-ui/issues/24) compares three uses
of the same [Lit slider](../lit.ts) in React 19.3.1 and React Hook Form 7.94.0.

From the workspace root, run `pnpm --filter slider-spike react` and open
[the demo](http://127.0.0.1:4176/react). Run
`pnpm --filter slider-spike react:test` with Chrome installed for the
[browser checks](forms.trial.ts). The workspace build type-checks TSX,
including a [negative JSX case](jsx.types.tsx). Vite builds the original
comparison page. The React demo uses the development server only.

## What to try

Press End to preview 100, then Enter to launch. The output changes only on
landing. Tab through the internal buttons and out to mark the field touched.
Try Reset during flight. In the form, submit 35 to see the minimum of 60
and focus return to the slider. Disable it, write 75 and submit again.
The disabled field is omitted. Enable it to submit 75.

## Findings

- **Direct controlled JSX.** The [tag declaration](custom-elements.d.ts)
  types the ref and numeric value. React owns the value after initialization.
  Changing the prop writes the registered element property. An equal reset
  needs an explicit property write to cancel motion. Check **Reject changes**
  and launch toward 100. The parent restores its accepted value through the
  ref because the element has already landed and the React prop stays equal.
  This silent write produces no second change event.
- **Direct uncontrolled JSX.** The element owns its value. The host listens
  for commits to display a snapshot and uses its ref for writes and reset.
- **Hydration.** The [server](server.tsx) renders three hosts without importing
  the element implementation. The [client](client.tsx) registers it before
  hydration. The hosts survive and Lit renders the shadow trees in the browser.
  A serialized attribute alone cannot initialize this property-only control.
  Each example sets 35 through a ref to distinguish it from the default 50.
  In the initial hydrated JSX trial, an inline lowercase `onchange` left
  the React output at 35 after launch. Explicit native listeners with cleanup
  passed in all three examples. The shared hook forwards `change.detail`
  and maps `focus-exit` to blur. Preview never enters the form.
- **React Hook Form.** The [wrapper](slider.tsx) connects `useController`
  callbacks, disabled state and a focus handle. Both reset and `writeScore`
  advance `writeVersion` to interrupt pending motion even for equal values.
  Calling RHF's `setValue` alone with the current score leaves the wrapper
  unable to distinguish a write from an unrelated render. Use the helper
  for programmatic writes in this fixture. Focusing the shadow slider relies
  on internal markup. A public focus method would remove this dependency.

Direct JSX works for a single consumer. A thin wrapper saves repeated wiring
for form consumers, especially focus on validation errors and same-value
reset. Keep this experiment private pending the architecture decision.
The trial covers Chrome, numeric values and development SSR. It does not
establish production SSR, native form submission or support for older React.
