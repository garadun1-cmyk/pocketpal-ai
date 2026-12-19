# Stage10: current-core GPU-layer experiment

Scope: extend the existing E2E-only BenchmarkRunnerScreen and logSignals parser.
No ordinary-app UI, dependency, JNI, CMake or shader changes. Risk HIGH because
the runner owns native contexts, files and GPU work. Stage9 remains passed in
its documented functional scope; this preparation does not constitute a new
performance result or release approval.

Acceptance: one preseeded, SHA-256-checked Gemma3 Q4_K_M; CPU reference once,
then Vulkan8/16/24/32/All, fixed4096/256/128/8threads/FAoff/F16-F16. Explicit
Vulkan0 devices and actual offload must agree with each requested layer count.
Missing model, wrong hash, unavailable Vulkan or CPU fallback cannot produce a
successful performance row. No download in offline mode. Persist each row and
effective native params; release each context, stop on Vulkan release failure.
Existing OpenCL/Metal/Hexagon defaults and store isolation remain unchanged.

## Function inventory before testing

| Function / direct contract | Required evidence | Host status after139 tests |
| --- | --- | --- |
| runMatrix + backendSlot | six serial cells, fixed params, local hash, offline failures, absent Vulkan, backend/layer mismatch, release cleanup | passed (host); device gate pending |
| validation of optional context/layer config | reject malformed input before native/store ownership | passed (host); device gate pending |
| deriveLogSignals / emptyLogSignals | existing memory/offload anchors retain Vulkan allocator labels; no new parser schema needed | passed (host); device gate pending |
| deriveEffectiveBackend | Vulkan weights full/partial; registry/init alone does not prove active offload | passed (host); device gate pending |
| requestSatisfiedBy | Vulkan only matches Vulkan/full or partial; CPU/OpenCL/Metal mismatch | passed (host); device gate pending |
| composeCellParams | unchanged composition; existing regression suite | passed (host); device gate pending |
| BenchmarkRunnerScreen | unchanged Run/Reset/autostart, single-flight and errors | passed (host); device gate pending |

## UI inventory

No new controls. Existing E2E Run and Reset controls and deep-link autostart
are exercised by the existing BenchmarkRunnerScreen tests, with status/report
assertions. Device automation via the existing autostart route avoids Xiaomi
INJECT_EVENTS; no security setting changes. Physical current-artifact gate is
not run until build verification, exact-hash installation approval and a free
phone. Metrics are benchmark-only synthetic work; text correctness is a
separate retained baseline and subsequent candidate check.

## Experiment protocol

First screen PP128/TG32/PL1/Rep3, serial contexts, 30s settle between cells.
Settle is a wait, not evidence of thermal equilibrium. Record current HAL and
sampled process memory externally; RNDeviceInfo peak field has its own memory
semantics and 1s sampling, not a guaranteed exact peak. Do not infer cold-load
equivalence or time-to-throttling from a short screen. Confirm the best candidate
against CPU with longer fixed-work runs, output checks and endurance later.

Physical gates pending; Probe build/strict artifact checks passed. Keep previous approved ordinary E0FD500C and Probe
5817487A for rollback; CPU remains available. Do not install without approval.

## Host verification before APK build

- Existing runner + parser suites:139/139 passed, exit0. Includes Run/Reset,
  single-flight/autostart and legacy OpenCL/Metal/Hexagon regression tests;
  new serial six-cell config, hash/offline failures, backend/offload mismatch,
  invalid speeds and release-error termination. Lint exit0,0 warnings; tsc exit0
  including the final repeat.
- Coverage: benchParams2/2 functions, logSignals11/11, runner35/35,48/48
  instrumented functions in the selected TS scope. The defensive autostart guard
  is covered by a malformed loader rejection followed by a successful manual
  retry, without an unhandled rejection or stuck single-flight latch. No symbols
  excluded. Statement/branch counters in host-checks.json and line counters in
  coverage/lcov.info. Physical/native/whole-app release gates remain open.
- First attempt failed three fixture cases (Jest table shape and missing explicit
  FAoff in an iOS-default test environment), corrected before135/135 PASS.
  Additional delayed-download test initially changed the detached literal rather
  than MobX's observable entry. Its timeout contaminated later timer tests;
  corrected the fixture reference. Narrow test1/1 passed; command exit1 retained
  because the unchanged60% global coverage thresholds apply to a one-test run.
  Full final139/139 command exit0. No thresholds/assertions disabled.
- No stalled process was killed: attempted identity check found the Jest process
  already completed. No native build or device test ran during host checks.
- Vulkan row fingerprints append explicit n_gpu_layers, preventing existing
  report comparison keys from collapsing different layer counts. Other backend
  fingerprints/default workload remain unchanged. effective_init_params retains
  all fixed workload fields; requested_gpu_layers/log_signals retains intent and
  measured offload separately. No production UI changes.
- Pinned RNDeviceInfo Android getUsedMemorySync uses process total PSS; its
  peak_memory_mb is sampled PSS in MiB (1s during benchmark), excluding model-load
  peaks. Host RSS/SWAP/current HAL sampling still required for physical runs.

Evidence: build-logs/stage10-automation/{jest.log,jest-results.json,
first-jest-results.json,timer-failure-jest-results.json,narrow-download.log,
typecheck.log,lint.log,host-checks.json,coverage/}. No new performance result.

## Device run after approval (not executed)

Use only the new strict-verified Probe APK after its exact-hash approval. Stop
ordinary experimental PocketPal only after the phone is confirmed free, so its
loaded model releases memory. Probe contains the existing SHA-checked local
Gemma fixture from recovery tests. Verify private fixture digest again before
running; if registration/file is absent, stop and prepare it deliberately.

Push bench-config-gemma3-layers.json as bench-config.json into Probe's own
ExternalDirectoryPath (/sdcard/Android/data/com.pocketpalai.vulkan.probe/files),
then launch the explicit Probe MainActivity with VIEW data
pocketpal://e2e/benchmark?autostart=1. Do not launch the recovery route. Poll only
this package's benchmark-report-*.json for outcome; save the whole terminal
report and exact config/artifact hashes, each row's effective_init_params,
requested_gpu_layers/offloaded/total_layers and status. An error outcome or any
failed cell is not a performance pass. Never rerun a hung native operation.

Keep per-run PID/technical-logcat and external meminfo/current-HAL samples with
UTC timestamps, distinguish current from cached thermal data, keep PSS/RSS/SWAP
separate. One serial matrix only; no background ordinary model. Existing runner
requests keep-awake, but do not change phone security or display policy. The
first screen is not a sustained optimization recommendation. No new device run
was performed during host preparation.

## Prepared candidate (not installed)

Source bc1e10955bfb3e45087ed4020512e9e9237f5fe9. Single build wrapper21704,
2026-11-15T14:18:48Z to14:36:44Z, exit0, BUILD SUCCESSFUL in17m55s,
896 tasks (52 executed/844 up-to-date), log88212bytes. No clean/parallel build;
observations were at least180s apart. Build log and prior Probe log preserved.

Archive build-logs/artifacts/stage10-probe-layers-548F69E4.apk,322388882bytes,
SHA256 548F69E46F354721FABE04055A736B8C3A8B2EB3BD2C685F3A660D4B0DAD5528.
Strict verify exit0: com.pocketpalai.vulkan.probe,arm64-v8a,CPU+Vulkan,
system loader/API guards/integer-dot and unchanged known-good core
A0120179BCC0DD17ED523B843859AD6A5068D9F80AD7568B16F05BA3E60D33E8.
Certificate fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c
unchanged; own provider sandbox; synthetic Firebase namespace; Probe-only
INTERNET absent, free Plus gate retained. Ordinary E0FD500C remains untouched
with INTERNET. Bundle SHA3246917d15b7ea67f58912942e4bdb0b4132535fe4ee55bfb0813f345d4735f5;
all six benchmark/offline/hash/layer/release markers present, PLUS_STORE_GATE_ON
absent. No claim that marker presence proves physical performance.

Exact-hash installation approval and fresh free/unlocked phone remain required.
Before any matrix launch, verify installed package base.apk SHA equals548F69E4
full digest above; previous5817487A runner lacks these Vulkan workload controls.
Retain ordinary E0FD500C/oldProbe5817487A. No device command/run or newly measured
speed during this preparation. Full validation and recommendation remain pending.

Final current-revision tsc exit0; scoped lint0/0;139 tests and48/48 selected TS
functions passed. User installation/availability gate pending; no active build.

## Physical first-axis result - 2026-11-15

Exact installation explicitly approved; WiFi install-r success and device APK/
private fixture digests matched. Actual component com.pocketpal.MainActivity
resolved after an initial host Activity-not-found typo, not an app crash. One
warm autostart dispatched and new report observed, no recovery-route replay.
6/6 rows validated, matching fixed native params and0/8/16/24/32/35 layers,
six release successes/same PID4990/no observed fresh fatal. Outcomecomplete.

| Backend / layers | PP tokens/s | TG tokens/s | Init ms | Native layers |
| --- | ---: | ---: | ---: | ---: |
| CPU/0 | 41.906 | 7.887 | 5943 | 0/35 |
| Vulkan/8 | 25.445 | 1.230 | 7468 | 8/35 |
| Vulkan/16 | 28.958 | 1.594 | 4493 | 16/35 |
| Vulkan/24 | 30.583 | 2.379 | 3068 | 24/35 |
| Vulkan/32 | 32.335 | 4.786 | 2793 | 32/35 |
| Vulkan/All | 34.071 | 13.612 | 2533 | 35/35 |

The selected physical layer-screen gate passed; whole stage10 optimization,
endurance/text-candidate/native-fault/whole-CI gates remain open. App PSS API
peak repeats/staleness mean peak memory accuracy gate is not closed. External
12s PSS/RSS/SWAP and about30s current-HAL snapshots retained; do not substitute
cached HAL readings. Reference All for next axis; no automatic policy change.
Collector29040/logcat18908 terminal after47 samples, intentional client exit1;
no native work active. Phone returned. No device rerun without fresh availability.

Next four data configs bench-config-gemma3-batch-{cpu-256,vulkan-128,
vulkan-256,vulkan-512}.json: JSON/invariants passed, nativecode read confirms
PP512 split by n_batch, context/ubatch/threads/FA/KV held fixed. No executable or
UI change, so additional APK build/function/UI tests not applicable for these
input files; actual physical configs not run. Current139 host tests refer to
unchanged sourcebc1e109. Each next config requires a new runner mount after the
previous report/releases complete (autostart ref runs once per mount). Never
relaunch an active matrix. Model/installed APK digest must be retained/verified.

## Batch axis physical result and next UBatch inputs

Four serial cases completed with observed effective params and positive metrics;
three Vulkan native35/35, four releases, per-case stable PID/no observed fatal.
CPU-only raw offload/weight logs absent; CPU forced args0/devicesCPU, native count
kept null. Host validator's initial log assumptions corrected against observed
contract; no product gates/security changed. Full table/limitations/evidence in
poco-x8-pm-vulkan-benchmark.md. PP spread0.1864%,TG1.1298%, retainbatch256.
No optimal/general recommendation or full native/text/CI gate closure.

Next UBatch64/256 atbatch256/ctx4096/PP512/TG32/Rep3/FAoff/F16-F16/8threads.
UBatch128 is reused from the current Vulkan256 case: exact input SHA matches,
so no duplicate native run planned. CPU reference applies to UBatch128 only,
not a matched CPU64/256 claim. Input-only changes: APK build/UI automation not
applicable; existing source139 tests/48 functions unchanged. New JSON invariants
and bounds0<UBatch<=Batch checked. Private validator generalized for expected
UBatch/session/config metadata; it revalidated recorded old batch512 and rejected
an intentionally mislabeledUBatch64 fixture (no native work). This is host-tool
checking, not new application test coverage or hardware verification.

Evidence batch-session.json,ubatch-session.json,ubatch-input-validation.json,
validator-existing-data-check.log,validator-wrong-ubatch-check.log. Fresh free
phone needed before any new UBatch run, no new installation required.
