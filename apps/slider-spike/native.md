# Native HTML forms

[Issue #25](https://github.com/bad-ui-labs/bad-ui/issues/25) tests the
[form contract](../../docs/component-contract.md) without a framework.
Run `pnpm --filter slider-spike dev` and follow **Try native HTML form submission**
to [native.html](native.html). Run `pnpm --filter slider-spike e2e native.e2e.ts`
from the repository root to repeat the [ten Chrome tests](native.e2e.ts).

Press Submit at 50. The browser blocks navigation and focuses the rail.
Press End then Enter and wait for 100. Submit again to focus the missing
confirmation. Check it and submit. The browser navigates to
`/native.html?score=100&confirmed=yes`. The page shows the previous query
and starts a new form. There is no submit handler or hidden input.

## Observed in Chrome 159.0.8154.113 on macOS

| Contract       | Result                                                                                                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR-002, FR-006 | Previewing 100 leaves 50 invalid. Landing makes 100 valid. A GET while flying from 75 sends 75.                                                                                |
| FR-003         | Removing the minimum and writing zero twice keeps the field valid and silent. Changing the name changes the FormData key. Removing it omits the entry.                         |
| FR-004         | Disabling the fieldset cancels motion and prevents focus. A host write still works. An invalid disabled score neither blocks GET nor appears in it.                            |
| FR-005         | Reset during flight restores 50, clears confirmation and touched state and sends no change. The status renders on the next frame since the browser resets output elements too. |
| FR-007         | Moving from rail to Launch stays inside the control. Moving to confirmation reports one focus exit.                                                                            |
| FR-008         | Writing 10 during flight overrides the pending landing without a late change.                                                                                                  |

[NativeSlider](native.ts) extends the Vanilla element for this experiment.
It synchronizes ElementInternals on value writes, including landings, before
clearing the preview. A synchronous `preview-change` listener observing
`null` sees the new value in FormData and the corresponding validity.
The host minimum uses rangeUnderflow. FormData includes invalid entries
when read directly. Browser validation gates interactive submission.

The [slider specification](../../docs/specs/slingshot-slider.md) has no empty
value. Zero and the default 50 are both present. A separate form-associated
confirmation uses setFormValue(null) and valueMissing to test an empty required
entry without changing the slider domain.

This trial needs form-associated custom elements and ElementInternals.
No fallback, browser history restoration or autofill support was tested.
Firefox, Safari, mobile browsers and assistive technology remain unverified.
The experiment does not establish a public API or imply native participation
for the original comparison tags.
