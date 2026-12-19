# Android Vulkan quality evidence — 2026-11-14

This report covers stage18 device regression and a renewed repository check. It is not a full application audit or a production-readiness claim. Source baseline is `45383b359ca6376f4d2b45d87084408a73c6c83f`; the subsequent test-fixture correction is described below. Existing user artifacts remain untouched.

## Acceptance and evidence

| Criterion | Status | Evidence / limit |
| --- | --- | --- |
| Preserve previous work and APK | passed | `docs/progress-integrity-review.md`; APK SHA256 matches checkpoint |
| Approved stage18 install / launch | passed | `build-logs/quality-2026-11-14/stage18-install-result.json`; `adb install -r` succeeded, installed base hash matched, official package path unchanged, launch Status: ok |
| Actual Vulkan offload | passed | `model-load.log`: Vulkan0,35/35 layers,8.020s,no fallback |
| Chat → benchmark → same chat without unload | passed | User confirmation plus three ordered completion/benchmark/completion events in `device-regression.log`; persisted `benchmark.json` agrees |
| Benchmark produces finite positive throughput | passed | PP512/TG128/PL1/Rep3,32.4550 prompt and12.6298 generation tok/s,79116ms |
| Full typecheck | passed | Initial `yarn typecheck`,exit0,79.14s; final after both test changes exit0,140.31s; `typecheck-result.json` and `final-static-result.json` |
| Full lint of current working folder | failed | `yarn lint`,exit1,1239 errors84 warnings; includes local Git-ignored build-logs helper scripts; `lint.log` |
| Separate tracked-source lint | passed | ESLint API with unchanged configuration,1480 tracked JS/TS files,0 errors119 warnings; `lint-tracked-result.json` |
| Initial complete Jest run | failed | 15 failed/418 passed/433 suites;233 failed/8691 passed/2 skipped tests;310 snapshots passed;463.556s. `jest-inband.log`. Parallel startup previously failed spawn EPERM. JSON result serialization also failed on circular child-process error; text log and coverage survived. |
| Follow-up full Jest | failed | `jest-confirmed-result.json`: exit1,423 passed/10 failed suites,8831 passed/93 failed/2 skipped tests,310 snapshots passed,790.809s. This run loaded the earlier ModelStore identity assertion; focused final result supersedes that one failure only. |
| Final focused ModelStore / generation ownership regression | passed | `jest-modelstore-result.json`: exit0,2 suites,404 tests,26.099s; existing60% thresholds retained for explicitly scoped whole-file coverage of these two modules |
| Focused Settings / Benchmark UI regression | passed | `jest-settings-benchmark-result.json`: exit0,2 suites,115 tests,193.622s; includes six GPU layer button actions and unavailable Vulkan no-effect assertion; thresholds unchanged |
| Controlled generation-time CPU recovery on device | not run | Ordinary successful inference cannot prove recovery; a deterministic safe test trigger is not yet implemented |
| Native driver abort/hang recovery | not run | Outside current in-process recovery; standalone teardown SIGABRT remains unresolved |
| Complete function and UI automation gates | not run | Initial inventories exist, completeness and behavior-test mapping are unfinished; no100% claim |

All relative evidence names in the table are under `build-logs/quality-2026-11-14/`, unless otherwise stated. This directory is Git-ignored; no external backup has been verified.

## Regression configuration and boundaries

Gemma3 4B Q4_K_M; context4096,batch256,ubatch128,threads8,FAoff,F16/F16,Vulkan/All (-2). First chat at17:43:34 local, benchmark17:45:15, second chat17:45:50. Both answers confirmed by the user. Own-process capture saved selected technical fields only, not prompts or responses. No new model-load event occurred between the two answers. One cycle establishes this regression result; it does not establish soak stability, numerical correctness across models, or comparative performance. Phone was returned to the user afterward.

Approved and installed APK SHA256:
`7C2B59037DC2C882A1AA7378FA21E0CE1116A96A15E443F1576113039D482295`.

## Test-fixture correction

The first full run exposed `ModelStore.test.ts` manually setting `context` and `activeModelId`, without an engine, then expecting same-model initialization to reuse that context. The implementation deliberately requires a working engine: recovery may retain a failed context after unsuccessful release while disabling its engine. Reusing that failed context would prevent manual recovery.

The healthy-reuse test now establishes state via real `modelStore.initContext` with a mocked native context, verifies an engine exists, then asserts the second call returns the exact stored context without native initialization or release. MobX wraps the plain-object mock, so comparing against the original native mock object was incorrect; compare against the context retained in the store. The follow-up full run loaded the earlier identity assertion before that correction. The final focused run passed all404 tests in ModelStore.test.ts and ModelStore.generationLease.test.ts, including both healthy reuse and `can reload the same model after recovery fails to release its context`. Assertions were strengthened, not removed. Application source and installed APK are unchanged. ESLint of both modified tests and the final full typecheck passed (`final-static-result.json`). Full-suite status remains separate.

## Function and UI inventory

`function-inventory.json` uses TypeScript AST traversal of all changed runtime TS modules, including methods, closures and callbacks. It currently discovers647 functions across10 files. Initial pre-test discovery also counted a colocated test file (11 files/654 functions); the correction excludes test code from runtime scope and excludes no runtime symbols. Direct callers/callees outside those files and native/JNI symbols still require reconciliation.

`ui-candidates.json` records129 JSX discovery entries for identifiers, labels and event handlers. These are not129 distinct controls. Dynamic states, deduplication, selectors, automatic activation and assertions still need reconciliation. User-driven device regression is recorded separately from UI automation.

Initial full-run Istanbul metrics within the existing Jest configuration: function3951/4852 (81.43%),branch10782/13431 (80.27%),line17421/20609 (84.53%),statement17830/21095 (84.52%). These whole-project instrumentation figures do not equal behavioral test coverage of the selected scope. Existing configuration omits DevToolsScreen from coverage; its runtime file remains in the inventory and is explicitly unmeasured. `coverage-summary.json` lists measured modules and uncovered functions. Thresholds and coverage exclusions were not changed.

The focused final run explicitly collects whole-file coverage for ModelStore.ts and generationLease.ts only: function82.23%,branch76.26%,line84.88%,statement84.77%. It confirms the test correction and related behavior; it does not replace the broader report or satisfy the skill's100% function/behavior mapping gate. No coverage threshold was reduced.

Follow-up full-run metrics: function81.43%,branch80.29%,line84.54%,statement84.53%; see `coverage-confirmed-summary.json`. The full-run thresholds are satisfied by coverage percentages, but the run still fails its behavioral assertions. Final UI cases and traceability are recorded in `docs/android-vulkan-ui-control-matrix.md`. UI tests validate mocked observable settings, not automatic native persistence across restart.

## Full-run failure triage

| Suite | Observed reason | Disposition |
| --- | --- | --- |
| ModelStore | Earlier identity assertion compared MobX-wrapped stored context with original plain-object mock | Corrected; final focused404 tests passed |
| generate-app-icons; sync-weblate | Windows symlink EPERM | No security/privilege changes; full gate remains failed |
| verify-android-payload; verify-plus-gate | `spawnSync zip ENOENT` | Missing external zip fixture tool; full gate remains failed |
| ggml-vendor-names; useNavigationBarAppearance; phononSupportedWriter | Backslash paths differ from slash-based assertions/allow-list matching | Windows portability issue; no unrelated source fix made |
| build-ios-metallib | Expected backslash paths differ from mixed-slash generated tool arguments | Windows portability issue in fixture assertions; no real Apple compilation claimed |
| palshub-template-parser | Test expects slash-form date, environment emits14.11.2026 | Locale-dependent assertion; no locale/system setting changed |

The nine suites other than ModelStore have no file changes against `main...HEAD` in this branch (checked with `git diff --name-only`). This alone does not prove they pass on main or on another OS. No failing assertion, test, threshold or safety guard was removed. The initial sandbox run and the follow-up with permitted child processes are distinct environments; their counts must not be merged into a fictional green full run.

## Remaining work

Resolve the recorded tooling/portability gates in an appropriate environment, complete function/UI traceability and retain the device regression evidence. A check remains failed until its relevant assertions pass.

Then complete test traceability and design a deterministic, isolated device test for the reported fatal-decode CPU recovery, preserving existing build/automation guardrails. That synthetic test must be described as an injected reported failure, not evidence of a real driver fault. Ask phone availability before further GPU work and obtain exact-hash permission before each new APK installation.
