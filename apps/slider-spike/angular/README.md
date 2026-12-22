# Angular forms and hydration

[Issue #23](https://github.com/bad-ui-labs/bad-ui/issues/23) tests the Lit candidate
against the [control contract](../../../docs/component-contract.md).
Angular 22.3.4 (zoneless JIT), RxJS 7.8.2, Lit 3.3.3, TypeScript 6.0.3,
Vite 8.4.5 and Playwright 1.66.1 with installed Chrome. This is a private
development fixture. The default Vite build still ships only the comparison page.

## Reproduce

From the root with the pinned Node and pnpm versions, run `pnpm install --frozen-lockfile`.
Run `pnpm --filter slider-spike angular:test` with port 4174 free.
For manual testing run `pnpm --filter slider-spike angular` and open
[the trial](http://127.0.0.1:4174/angular). Stop it before running the tests.

Press End on a rail. The prediction is 100 while the model stays invalid at 50.
Tab to Launch and press Enter. Only the landing makes the model valid. Tab out to
mark it touched. Disable, write 75 and enable. Launch toward zero and reset
before landing. Expect 50, invalid and untouched after the flight deadline.

## Results

All four examples in [the host](app.ts) use the same custom element. The
[browser tests](forms.trial.ts) count changes, verify internal focus moves,
exercise writes while disabled and check reset with both changed and unchanged
model values (FR-002 through FR-008).

| Binding                      | What the host needs                                                                           | Observed behavior                                                                                                                                                 |
| ---------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Direct properties and events | Bind value and disabled, handle change and focus-exit, track validation and touched manually. | Assigning 50 again during a flight from 50 did not trigger a property write. The pending 100 landed after reset. Calling the element's reset explicitly fixed it. |
| Reactive Forms               | Non-nullable FormControl, Validators.min(60) and the accessor.                                | The form writes values, cancels pending motion on reset and owns validation and touched.                                                                          |
| Template-driven              | ngModel, the accessor and a separate minimum validator for the custom tag.                    | NgModel.reset(50) also clears touched. The native numeric input min selector does not match this tag.                                                             |
| Signal Forms                 | form, FormField, min and disabled rules with the same accessor.                               | The CVA compatibility path handles the numeric field, including same-value reset. No second wrapper was necessary in this version.                                |

## Recommendation and limits

Try one standalone [SliderAccessor](accessor.ts) directive for Angular forms.
Import it and enable CUSTOM_ELEMENTS_SCHEMA for the custom tag. Map writeValue
and setDisabledState to properties. Forward only change.detail to onChange
and focus-exit to onTouched. Keep preview, validators and motion outside the
adapter. Direct binding remains useful when no Angular form state is needed.

The fixture accepts integers 0–100. It has no empty state. A null write displays
50 and cannot represent a nullable model faithfully. Use non-nullable controls.
This trial does not cover native Signal Forms model-based components, other
Angular versions, form groups, native submission or AOT template checking.

[Server rendering](server.ts) produces four host elements and Angular state
without importing browser-only custom element registration. The [client](client.ts)
registers Lit before bootstrap. Hydration preserved all four host nodes and the
browser rendered interactive shadow trees. Server HTML alone has no interactive
rail or shadow content. This establishes host hydration feasibility only.
The local Vite middleware and runtime compiler are for the spike, outside any
proposed published adapter.
