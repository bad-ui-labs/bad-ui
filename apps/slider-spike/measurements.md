# Production bundle and interaction measurements

[Issue #27](https://github.com/bad-ui-labs/bad-ui/issues/27) compares the
[Vanilla](vanilla.ts) and [Lit](lit.ts) implementations of one slider.
Run from the workspace root with Chrome installed and npm on PATH.

```sh
pnpm install --frozen-lockfile
pnpm --filter slider-spike measure
```

[The runner](measure.mjs) builds a private ESM fixture with Lit external,
runs npm pack, then installs the tarball and Lit with pnpm offline in a
temporary consumer outside the workspace. The initial install populates the
store. The consumer resolves package exports without aliases. Vite makes
one minified ES2022 production chunk per case including inline slider CSS.
Chrome imports each output in a fresh page. Temporary files are removed
on exit. Nothing is published.

## Size and package behavior (NFR-005)

Two consecutive runs returned identical byte counts on macOS, Node 24.24.0,
pnpm 12.30.1, npm 11.21.3, Vite 8.4.5 and Lit 3.3.3. Raw is UTF-8 JavaScript.
Gzip uses Node zlib level 9. These exclude HTML, harness and source maps.

| Consumer entry                             | Raw bytes | Gzip bytes |
| ------------------------------------------ | --------: | ---------: |
| Vanilla registration                       |      8938 |       3420 |
| Lit registration including runtime         |     23323 |       8712 |
| Both registrations                         |     24707 |       9006 |
| LitElement, html and unsafeCSS re-export   |     14557 |       5554 |
| Same runtime exports plus Lit registration |     23372 |       8736 |
| VanillaSlider re-export via subpath        |      8965 |       3433 |
| VanillaSlider re-export via package root   |     24734 |       9022 |
| Same Vanilla import twice                  |      8938 |       3420 |

| Additional import                         | Raw delta | Gzip delta |
| ----------------------------------------- | --------: | ---------: |
| Lit slider on top of measured Lit runtime |      8815 |       3182 |
| Lit after Vanilla                         |     15769 |       5586 |
| Vanilla after Lit                         |      1384 |        294 |

Deltas subtract whole bundles compressed independently. Both renderers share
the same slider logic and CSS. The 294-byte delta cannot predict the cost
of a second distinct control. For a first standalone slider Vanilla saves
5292 gzip bytes. An existing Lit consumer may already pay the runtime cost.

The subpath registers only the requested tag. Re-exporting VanillaSlider
from the package root also registers Lit because both modules call
`customElements.define` at evaluation time. Tree shaking retains those side
effects. Repeating the same import deduplicates. Evaluating another copy
of either standalone bundle under a different module URL throws
`NotSupportedError` in the same registry. The runner asserts this current
limitation. Consider separate registration entry points and an explicit
conflict policy before release. Marking these modules side-effect-free
could discard required registration.

This verifies JavaScript imports of a trial archive only. Type declarations,
SSR-safe entry points, a final package layout and public version handling
remain open.

## Interaction and disconnect (NFR-003)

[The browser probe](measure-browser.mjs) dispatches End and Enter from 50
to 100 five times per renderer per run with normal motion. It measures
Enter dispatch to change and samples requestAnimationFrame intervals during
flight. Chrome 159.0.8154.113 ran headless with one mounted slider.

| Renderer | Run | Median launch ms | Frame intervals | Median ms | p95 ms |
| -------- | --: | ---------------: | --------------: | --------: | -----: |
| Vanilla  |   1 |            516.2 |             155 |      16.7 |   16.7 |
| Lit      |   1 |            516.1 |             155 |      16.7 |   16.8 |
| Vanilla  |   2 |            516.4 |             155 |      16.7 |   16.8 |
| Lit      |   2 |            515.8 |             156 |      16.7 |   16.7 |

Both delivered five changes per run. The specified 500 ms flight and frame
scheduling dominate the result. These samples show similar cadence on this
machine. They do not measure CPU cost, paint latency or low-end device behavior.
Timing is reported without hardware-dependent pass thresholds.

After timing, the probe tracks scheduled and cancelled animation frames.
It removes the same element during 30 active flights, sends Home while
detached and remounts between attempts. It waits 650 ms after the last
removal. Each run observed zero outstanding frames after removal, zero
detached key responses, no late preview events and no extra commits.
This checks observable cleanup. Heap retention and garbage collection were
not measured.
