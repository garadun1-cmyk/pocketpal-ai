# Bounded FP16 experiment (stage10)

Status: host preparation, no precision experiment installed or run.
Reference native core remains a0120179bcc0dd17ed523b843859ad6a5068d9f80ad7568b16f05ba3e60d33e8.
No dependency, shader, JNI, CPU-backend, signing or system policy change.

Pinned ggml-vulkan.cpp4294/5027 checks getenv("GGML_VK_DISABLE_F16") for
presence. Even string0 disables FP16. Baseline must unset it. The setting is
consumed during Vulkan device setup; every A/B case needs a fresh process.
F16 KV storage selection and this backend arithmetic switch are distinct.

Use the existing isolated Probe startup pattern: exact applicationId
com.pocketpalai.vulkan.probe AND DEBUG AND EXPERIMENTAL_VULKAN. Read only
presence of a fixed marker files/vulkan-disable-f16 in that package's private
sandbox. No marker content, arbitrary path, public intent, global Android
property or ordinary-app setting. Set/unset the process environment before
SoLoader/native setup. Existing offline networking and free Plus retained.
CPU backend retained. File absent restores backend default; file present
requests FP16 arithmetic disabled. Do not claim a specific shader was traced.

Risk HIGH: application startup and native precision configuration. Acceptance:
ordinary/non-debug/non-experimental packages perform no file/env/log action;
exact Probe applies requested state and verifies env presence after set/unset;
baseline clears inherited0; failed/mismatched operation cannot log applied=true;
configuration exceptions produce a bounded failure diagnostic without startup
crash. Host must reject a failed/mismatched diagnostic before performance work.
No hot toggling/retry while native work is active. Previous ordinary E0FD500C and
Probe548F69E4 remain rollback artifacts. New APK needs exact approval.

## Function inventory before tests

| Function/control | Required assertion | Initial status |
| --- | --- | --- |
| VulkanPrecisionProbe.configure | exact gates; absent/present marker; restore inherited0; mismatch and exceptions; no unrelated side effects | not run |
| MainApplication.onCreate and five Android callback lambdas | hook beforeSoLoader; actual private-file/env/diagnostic in installed Probe; ordinary guard | compile/device pending |
| Existing ordinary bootstrap / CPU / Vulkan | pinned build and strict APK/native/signature/permissions checks; device regression after approval | not run for new artifact |

New UI controls: none; UI automation not applicable to the new hook. Existing
runner remains the tested automation entrypoint; current139 tests/48 TS
functions are prior unchanged-source evidence, not new Kotlin coverage.
Pure JVM helper tests can cover the helper function. Android callbacks and
startup still require the built/approved artifact; do not claim full native or
whole-app100% function coverage from a JVM helper test.

JVM scenarios:7 denied build/package combinations;1 present marker with ordered
set/read/log;3 baseline states including inherited0;2 ignored set/unset cases;
4 bounded marker/set/unset/read exceptions. Five JUnit methods/17 scenarios.
No dependencies added: repository already pins JUnit4.13.2. New host runner
switch build-experiment.ps1 -Variant recovery -PrecisionUnitTests uses the same
confirmed environment, single-build state and log/poll policy, with a separate
unit log. Non-Probe use must reject before any state/environment mutation.
Then run ordinary recovery assemble sequentially, not in parallel.

## Physical protocol after approval (not run)

Verify installed APK/model hashes and available phone. After terminal native
release, stop only Probe, remove/create the exact private marker through its
existing debuggable sandbox, launch once, capture same-PID native diagnostic
FP16_PRECISION_PROBE with requested disableF16 and applied=true. Retain that
diagnostic with the report; do not infer actual application from marker alone.
Run equal settings/counts, actualVulkan35/35, finite positive metrics, release,
memory/current-HAL and candidate text correctness checks. Unset baseline and
remove marker after experiment, verify cleanup. A precision speedup without
correct output is not an accepted optimization. Driver-fault/hang recovery,
peak accuracy and sustained validation remain separate open gates.

## First unit-task failure / minimal correction

Gradle failed before compilation: existing Vulkan guard accepted assemble only.
First cause build.gradle16, not JUnit or native code; build failed1m43s, log4431B,
wrapper3988/session3352 terminalexit1. Archived unit-attempt1.log/result.json.

Added explicit rnllamaVulkanPrecisionUnitTest=true opt-in, valid only together
with existing localProbe/E2E/Vulkan/arm64 restrictions and exactly the Probe
unit task. Opt-in forbids assemble/release/mixed/clean/wrong-ABI tasks; absence
preserves original assemble-only behavior. Real guard fragment32/32 cases passed
under pinned Gradle Groovy, including all19 original cases and13 new cases.
No security checks removed or thresholds weakened. New guard/helper functions
mapped to actual fragment tests; line/branch instrumentation not measured.
JVM application tests still pending rerun. No clean/parallel build/device work.

## Gradle task-option diagnosis (attempt2)

Attempt2 again rejected before compilation (11s), despite the new explicit
unit property. After two same-category failures, stopped retrying and inspected
actual StartParameter immediately before :app evaluation using an init script
that intentionally stops before app/task evaluation. taskNames actually contains
[testVulkanProbeDebugUnitTest,--tests,com.pocketpal.VulkanPrecisionProbeTest].
The isolated guard remains correct to reject unrecognized entries; initial
synthetic matrix had not modeled task-specific CLI option timing.

Moved fixed class selection into Test.filter under the explicit precision-only
property, with failOnNoMatchingTests=true, and removed CLI --tests. Guard is not
expanded to accept arbitrary options/classes. Actual guard33/33 passed including
the exact observed option array (rejected), all19 original cases retained.
First diagnostic had UTF8 BOM syntax failure, then early settings hook reported
[] before task requests were populated; refined beforeProject(:app) produced
actual evidence in requested-task-args.json. No project/compile/native task ran
in diagnostics. Logs/failed attempts preserved; no clean or device change.

## Unit success and optional output sanity scope

Attempt3 completed BUILD SUCCESSFUL13m14s; actual XML confirms5 JUnit4 tests,
0 failures/errors/skips,17 bounded scenarios. Helper configure source function
is exercised; Android startup/callback execution still pending new artifact.

Precision experiment also needs gross output-corruption detection. Extend only
the existing E2E runner with an optional public synthetic fixture: format with
the model template, require at least512 tokenizer tokens and context budget,
then greedy completion limited to16 tokens, expected digit4 (optional final
punctuation). Record bounded output/counts/pass; reject bad output/nonfinite or
invalid counts instead of accepting throughput. This is a narrow sanity check,
not general text/numerical correctness proof. Legacy configs have no extra
completion. Record native context gpu boolean when available to improve CPU
diagnostic evidence without inventing absent offload logs.

Additional function inventory before tests: validateWorkloadConfig (sanity input
bounds before ownership), runMatrix (template/token budget/completion/result,
negative cleanup and unchanged no-sanity path), unchanged compose/log parsers
and Run/Reset/autostart direct contracts. Existing TS coverage denominator stays;
new branches/failure states receive tests. No new UI/production flow or native
core changes. After checks build one Probe APK and verify native FP16 plus JS
sanity markers; no install before exact-hash approval.

## Verified host checks before APK assembly - 2026-11-15

- Pure helper JVM: passed5/5 methods,17 scenarios, XML retained; guard33/33.
- Optional sanity runner: passed172/172 tests in2 suites; scoped functions48/48.
  Statements446/468; branches358/400. Per-file line/branch/function/statement
  evidence in build-logs/stage10-fp16/ts-coverage and ts-check-result.json.
- TypeScript and scoped ESLint exit0, explicit exits retained in
  static-check-results.json. Initial terminal outputs were lost at context
  truncation; initial empty logs retained, one confirmation run was necessary.
- UI inventory: no new visible controls. Existing Run/Reset/autostart behavior
  assertions included in runner regression. Device startup callbacks, private
  marker/environment and actual sanity completion remain not run.
- No native core changes. Required APK core remains a012; compile and strict
  archive verification next, exact-hash install approval only afterwards.

## Verified APK candidate - 2026-11-15

Single assembleVulkanProbeDebug BUILD SUCCESSFUL12m11s,exit0; wrapper13276
started21:09:10UTC,terminal21:21:22UTC,session56174 reaped. Log88192B,
896tasks54executed842up-to-date. No clean, parallel build or device workload.

Archived build-logs/artifacts/stage10-fp16-probe-8EE71B67.apk,322388882bytes,
SHA2568EE71B67743F1B97549B02300052E795E32D425117345B42F9C591EB706815BE.
Source99bd156; strict verifier exit0: com.pocketpalai.vulkan.probe,arm64 only,
previous debug certificate, CPU/Vulkan defined, system loader, integer-dot,
no directFeatures2 import, native core exactlya012. Offline demo namespace
and provider sandbox retained, free Plus gate absent. No dependency/signing
changes; ordinary E0FD500C was not rebuilt or installed.

All3 DEX FP16 hook markers and3 HBC sanity/native-gpu markers present; recovery
marker present. New bundleSHA35292cd295dc0a6574fd4b3f34bde1042322d3c0435bf452937c77b988bc795e.
Evidence: apk-candidate.json,apk-marker-result.json,apk-verification/result.json,
assemble-build-result.json under build-logs/stage10-fp16. Equal old/new APK byte
size alone is not identity; hashes and changed code markers were checked.

Function/status inventory now: helper behavior passed JVM; Android callbacks
compiled, execution not run; runner scoped functions48/48/172tests passed,
actual on-device sanity not run. UI Run/Reset/autostart regression passed in
Jest; no new visible control. Whole release/native correctness gate remains open.
No FP16 speed/correctness conclusion before physical pair. Approval and fresh
15-20min phone availability required; prior30min window has ended.

Host observation correction: Python default Windowscp1251 once corrupted
checkpoint Unicode and then failed to decode; restored from99bd156 plus only
ASCII observation fields and explicitly use UTF8. No build failure or restart.

## Physical pair passed ? 2026-11-15

Approved exact 8EE71B67 update installed successfully; APK/model digests and
private UID 10340 verified. Initial host preflight expected dumpsys userId text;
Android 16 uses appId. Corrected to direct run-as id -u after inspection, retaining
expected 10340. No native work had started; hashes/UID then saved explicitly.

Default PID13649: applied=true disableF16=false; PP36.548/TG12.749.
Disabled PID16857: applied=true disableF16=true; PP30.636/TG12.980.
Both native35/35, GPU true, fixed params, formatted667-token prompt, output4
(one token), one release, terminal complete/no observed fatal. Both collector
sessions6680/41802 reaped exit0, intentional logcat-client termination not a crash.

Retain default FP16; PP -16.18%, TG +1.81% for disabled does not establish gain.
No general numerical/shader-dispatch/endurance proof. Host summary and raw
evidence: build-logs/stage10-fp16/precision-result.json and precision-session.json.
All five hook callback paths exercised across absent/present marker cases;
ordinary denied-branch behavior covered by helper JVM, no new ordinary APK tested.
No formal whole Kotlin/native coverage claim. Marker removed, default confirmed
in fresh PID18474, then Probe stopped; cleanup passed21:40:12UTC. Phone returned.
