# Angular forms and hydration

[Issue #23](https://github.com/bad-ui-labs/bad-ui/issues/23) tests the Lit candidate
against the [control contract](../../../docs/component-contract.md).
Angular 22.3.4 (zoneless JIT), RxJS 7.8.2, Lit 3.3.3, TypeScript 6.0.3,
Vite 8.4.5 and Playwright 1.66.1 with installed Chrome. This is a private
development fixture. The default Vite build still ships only the comparison page.

## Reproduce

From the root with the pinned Node and pnpm versions, run `pnpm install --frozen-lockfile`.
Run `pnpm --filter slider-spike angular:test` with port 4175 free.
For manual testing run `pnpm --filter slider-spike angular` and open
[the trial](http://127.0.0.1:4174/angular). The tests use a separate server.

Press End on a rail. The prediction is 100 while the model stays invalid at 50.
Tab to Launch and press Enter. Only the landing makes the model valid. Tab out to
mark it touched. Disable, write 75 and enable. Launch toward zero and reset
before landing. Expect 50, invalid and untouched after the flight deadline.

## Results

All five examples in [the host](app.ts) use the same custom element. The
[browser tests](forms.trial.ts) count changes, verify internal focus moves,
exercise writes while disabled and check reset with both changed and unchanged
model values (FR-002 through FR-008).

| Binding                         | What the host needs                                                                           | Observed behavior                                                                                                                                                 |
| ------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Direct properties and events    | Bind value and disabled, handle change and focus-exit, track validation and touched manually. | Assigning 50 again during a flight from 50 did not trigger a property write. The pending 100 landed after reset. Calling the element's reset explicitly fixed it. |
| Reactive Forms                  | Non-nullable FormControl, Validators.min(60) and the accessor.                                | The form writes values, cancels pending motion on reset and owns validation and touched.                                                                          |
| Template-driven                 | ngModel, the accessor and a separate minimum validator for the custom tag.                    | NgModel.reset(50) also clears touched. The native numeric input min selector does not match this tag.                                                             |
| Signal Forms + CVA              | Reuse the accessor on lit-slider. Bind readOnly explicitly.                                   | The compatibility path handles numeric values, disabled state, touch and same-value reset.                                                                        |
| Signal Forms + FormValueControl | Put formField on the Angular wrapper.                                                         | Angular connects the numeric model, disabled and readonly inputs, touch output and reset hook.                                                                    |

## Signal Forms comparison

The two cards use independent numeric models and the same minimum, disabled and
readonly rules. Select **Signal Forms: Read only**. Both rails keep focus and
reject edits, but Write 75 still updates them. Allow edits and launch one slider
to verify that the other field stays unchanged.

| Concern          | [CVA directive](accessor.ts)                                                             | [FormValueControl component](signal-slider.ts)                                                                 |
| ---------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Binding          | FormField finds NG_VALUE_ACCESSOR on lit-slider.                                         | FormField binds to signal-slider. Its inner lit-slider has no forms directive or accessor.                     |
| Types            | The directive types its own callbacks. ControlValueAccessor has no value type parameter. | FormValueControl<number> requires a numeric ModelSignal. This does not validate DOM event payloads at runtime. |
| Commit and touch | Call registered callbacks on change and focus-exit.                                      | Set the model on change and emit touch on focus-exit.                                                          |
| Read-only        | The host explicitly binds the field state to the element property.                       | The wrapper forwards the readonly input supplied by Angular.                                                   |
| Reset            | writeValue cancels pending motion.                                                       | reset explicitly writes the model to cancel motion even when the binding is unchanged.                         |
| Scope            | One directive for three form styles.                                                     | One component for Signal Forms with an extra host element.                                                     |

The [Vite setup](vite.config.ts)
also runs Angular's JIT transform for the wrapper's model, input and output
metadata. The compiler CLI is a development dependency of this fixture.

## Recommendation and limits

Start with one standalone [SliderAccessor](accessor.ts) directive for all three
form styles. The native wrapper is useful for Signal Forms consumers who want
typed model metadata and automatic field-state inputs. The tested behavior
does not require maintaining both adapters for a first release.
Import it and enable CUSTOM_ELEMENTS_SCHEMA for the custom tag. Map writeValue
and setDisabledState to properties. Forward the element's committed value on change
and focus-exit to onTouched. Keep preview, validators and motion outside the
adapter. Direct binding remains useful when no Angular form state is needed.

The standalone Signal Forms wrapper starts at 50, matching the Lit element.
When bound with `[formField]`, the field supplies the value automatically.
The fixture accepts integers 0–100. It has no empty state. A null write displays
50 and cannot represent a nullable model faithfully. Use non-nullable controls.
This trial does not cover other Angular versions, form groups, native submission
or a production AOT bundle.

## Template and editor checks

Run `pnpm exec nx run slider-spike:check:templates` to run the Angular compiler
with strict template checking and no emitted files. CI runs this target on
affected projects. It checks the templates separately from the JIT demo.

The [tag declarations](../lit.ts) resolve DOM references to the slider class.
The [event types](../slider.ts) apply to the sliders only. The
[compile-time tests](../slider.types.ts) also check that a native input keeps
its standard change event. [Web Types](../web-types.json) describes the Lit tag
to JetBrains editors. Values such as readOnly are properties, not HTML attributes.

[Server rendering](server.ts) produces five Lit host elements and Angular state
without importing browser-only custom element registration. The [client](client.ts)
registers Lit before bootstrap. Hydration preserved all five Lit host nodes and the
browser rendered interactive shadow trees. Server HTML alone has no interactive
rail or shadow content. This establishes host hydration feasibility only.
The local Vite middleware and runtime compiler are for the spike, outside any
proposed published adapter.
