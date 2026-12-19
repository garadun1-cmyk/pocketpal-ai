# Isolated reported-error recovery probe — scope and acceptance

This change adds an E2E-only probe using the existing ModelStore, generation
leases, deep-link router and keep-awake holder. Risk: high at the native
ownership boundary. The ordinary experimental/official app must contain no
reachable trigger. No new visible UI controls are introduced.

## Scope and observable acceptance

| ID | Contract | Current evidence / remaining validation |
| --- | --- | --- |
| P1 | Only Android isolated `com.pocketpalai.e2e` or offline `com.pocketpalai.vulkan.probe`, `__E2E__=true`, idle store; duplicate run rejected | Unit tests passed; physical57995F73 used correct isolated package and idle store. Duplicate rejection remains unit evidence |
| P2 | Exact argument-free route only; cold/warm delivery; ordinary build inactive | Route/dispatcher/hook tests passed; physical cold route passed on57995F73. Current5817487A cold and warm same-PID routes passed; ordinary E0FD500C has no Probe marker |
| P3 | Fixed app-scoped Gemma fixture exists and matches SHA256; import via existing API | Fixture success/error unit tests passed; physical private fixture SHA verified on57995F73 |
| P4 | Actual Vulkan0 context, one native init, no load fallback | Physical57995F73:35/35 layers, Vulkan0,9710ms load, no fallback |
| P5 | Real bounded GPU tokens and partial events, then one labelled synthetic fatal-decode report reaches caller | Physical57995F73: real GPU completion/partial events, then synthetic RNLLAMA_FATAL_DECODE/-3 reached caller; native propagation not tested |
| P6 | No release/retry before lease ends; exactly one CPU replacement; partial request not replayed | Unit/integration and physical57995F73 event/count assertions passed; initAttempts2, GPU/CPU completion1 each, no replay |
| P7 | Actual CPU context and explicit CPU/0-layer settings, same model/context/batch/KV settings, retained reason; real CPU tokens | Physical57995F73: CPU/0,6164ms recovery load,7 real CPU tokens, same4096/256/128/FAoff/F16-F16 and retained synthetic reason |
| P8 | Cleanup settles leases/work before release; restore test instrumentation and keep-awake state even on failures | Unit error paths passed; physical57995F73: GPU/CPU release1 each, releaseFailures0, completed cleanup/no active work, process alive afterwards |
| P9 | Deadline reports timeout while retaining active guard/native ownership until awaited work settles | Fake-clock deferred-native tests passed; no actual native hang induced |
| P10 | Vulkan opt-in permits only exact ordinary/E2E/local-probe debug target with matching explicit flags/environment and arm64 ABI | Real Gradle guard fragment19/19 passed; actual Probe57995F73 and current ordinary E0FD500C builds passed. Free-Plus Probe5817487A also built/verified |
| P11 | New marker registered in existing CI gate and absent from ordinary artifact; present in E2E artifact | Actual Hermes: current ordinary E0FD500C marker absent, Probe57995F73 present; strict native reference passed in both. Free-Plus Probe5817487A also verified marker present, store gate absent |

The synthetic error is thrown from an E2E wrapper after a successful GPU
completion, not from the driver or native decoder. It tests application
recovery after a reported error; native fatal-error propagation, device loss,
process abort and driver hang are not proved by it. Prompt/output text is not
written to the result. The result file labels these limits explicitly.

## Account-free local variant

The user has no Firebase access. The ordinary Firebase config has prod and
Vulkan clients only; it is preserved. Following Firebase's
[official Android codelab mock-config approach](https://github.com/firebase/codelab-friendlychat-android/blob/master/steps/index.lab.md),
the explicit `rnllamaVulkanLocalProbe=true` flag enables a separate
`vulkanProbeDebug` flavor, `com.pocketpalai.vulkan.probe`. Its synthetic
`demo-pocketpal-vulkan` config is copied from a tracked, clearly labelled
fixture into that flavor's ignored `google-services.json`. Package matching
and App Check code are retained. This is a local inference test, not a test
of Firebase services; no Emulator Suite service is needed by this workflow.

The variant's manifest removes INTERNET and disables cleartext, and the
variant loads its embedded bundle with developer-server support off. These
properties require final APK inspection. The launcher rejects other Firebase
configs at the fixture destination rather than overwriting them. Neither the
ordinary nor existing online E2E variant uses this mock flavor configuration.
Official references: [demo projects](https://firebase.google.com/docs/emulator-suite/use_hosting#choose_a_firebase_project),
[flavor-specific JSON and package matching](https://firebase.google.com/docs/android/google-services-plugin-and-file).

## Function traceability before execution

AST discovery and eventual measured coverage go under
`build-logs/recovery-probe-2026-11-14/`. Include all callbacks, error handlers
and unimported scope files in discovery. No runtime function exclusions are
being introduced. Existing whole-project Jest configuration and its thresholds
remain unchanged; focused reports must disclose their scope and existing
coverage ignore rules. Invocation alone is not a behavior assertion.

| Symbol / nested behavior | Behavior tests |
| --- | --- |
| isVulkanRecoveryUrl | exact route; null/undefined/empty/query/path rejection |
| runVulkanRecoveryProbe | package/build/platform/idle guards; happy path; duplicate start; bad fixture; CPU/GPU failures |
| publish and its write callback | ordered technical snapshots; no text; failing storage; timeout snapshot |
| check | positive checks and failed invariants; deadline after native work settles |
| deadline callback and write-rejection handler | timeout while native init pending; guard retained; no early free; storage failure during timeout |
| instrumentedInit | GPU and CPU call counts; native-init failure and parameter preservation |
| wrapped context.completion | real GPU tokens before synthetic error; partial events; no replay; successful and failed CPU completion |
| wrapped context.release | GPU/CPU release ordering; native rejection not hidden as passed cleanup |
| restorer callbacks | context methods/native boundary restored after pass/failure |
| fixture some/find and runInAction callbacks | existing vs newly imported fixed fixture; exact test configuration |
| stream callback | counts events, does not store their contents |
| dispatchAutomationDeepLink recovery branch | exact route executes probe with no navigation; malformed route ignored |
| useDeepLinking recovery branch / rejection callback | cold/warm route; non-E2E exclusion; contained rejection |

## UI / external operations

No new visible UI controls: visible-control activation is not applicable to
this probe. Deep links are an input surface and require automated routing and
state assertions. Existing app-wide UI inventory remains incomplete and is
not closed by these tests. Installation and GPU execution require the user's
exact-APK permission and phone availability after build/verification. All
fixture/result data must remain in the separate E2E app sandbox. No security
settings or official signing are changed.

## Current automated evidence - 2026-11-14

Related probe/router/hook tests:80 passed in the combined run. The final
private-fixture focused run:44 passed across probe and real-ModelStore
integration suites. These runs overlap and must not be added together.
Typecheck and scoped ESLint passed. Core/route functions100%,lines100%,
branches94.66%,statements99.34%; full caller coverage remains incomplete.
The native boundary is mocked in these tests, so device execution is pending.
No new device test, installation or emulator service has been run.

## Actual offline artifact - 2026-11-14T18:03:03Z

`assembleVulkanProbeDebug` passed in18m9s. APK SHA256
`86D72FF818B6A8D78E5969964977F66B2527AC0C6A684E375FCBB1C90492F8EA`,
278073533bytes, archived as `build-logs/artifacts/stage19-probe-86D72FF8.apk`.
Actual package/provider sandbox, baseline debug certificate, arm64, defined
CPU/Vulkan symbols, system loader and integer-dot compile definitions passed.
Actual Hermes marker is present; INTERNET permission absent; cleartext false;
compiled project_id is demo-pocketpal-vulkan. Generated BuildConfig has
USE_DEV_SUPPORT=false. Ordinary Firebase config hash unchanged. See
`build-logs/recovery-probe-2026-11-14/probe-verification/result.json`.
Physical installation, embedded startup and recovery are not run. Exact-hash
permission requested; ordinary build verification continues independently.

## First physical run failed before native generation

Approved86D72FF8 was installed with the stock installer after ADB returned
INSTALL_FAILED_USER_RESTRICTED. Installed APK and private fixture hashes
matched. Explicit exported MainActivity launch reached the runner. However,
ordinary startup attempted a network request without INTERNET; OkHttp threw
SecurityException (DNS EPERM). Snapshot1794680070871 has initAttempts0 and
zero completions. This is a failed test, not a fallback pass. Test app was
force-stopped, phone returned to user. Keep network restrictions and fix the
request boundary before another APK/test. Native propagation still not run.

## Minimal offline request fix (pending native verification)

The existing MainApplication.onCreate installs React Native NetworkingModule
custom-client builder only for DEBUG + EXPERIMENTAL_VULKAN + exact
com.pocketpalai.vulkan.probe. Its builder and application-interceptor lambdas
throw IOException before DNS, allowing normal RN request failure handling.
No INTERNET grant, service-security bypass, Firebase/App Check modification or
network URL logging is added. Native onCreate/callback functions enter the
behavior inventory: exercise startup, observe offline_probe_request_rejected,
assert no AndroidRuntime crash and real GPU/CPU recovery. This is not run yet;
Android/Kotlin function coverage is unmeasured, not counted as100%. Ordinary
networking remains enabled and its branch must be checked in the next build.

## Offline native fix compiled; final checkpoint at4%

Source274d326, assembleVulkanProbeDebug passed in9m32s. Candidate
A8AE435622E6B70A6ED382ACFCD0ED761003C6447B7CF657D5BEC57133BE06FB,
322388882bytes, archived and verified with signature/backend/package/demo
checks, INTERNET absent, cleartext false. Native callbacks compiled, but
physical startup/local request rejection/recovery remain NOT RUN for this
candidate. Previous startup remains FAILED. Native function coverage remains
unmeasured. User must confirm quota renewal before new work, then exact-SHA
installation permission is required. Final ordinary build after Kotlin fix
remains pending; previousB5118C2D passed before that fix.

## Resumed artifact-lineage correction

CandidateA8AE4356 must NOT be installed. Reinspection found an unexpected
tri_f16 embedded SPIR-V constant0 changed to+infinity, despite generic artifact
checks and spirv-val passing. Installed7C2B5903 core is byte-identical to
ordinaryB5118C2D and initial probe86D72FF8 (SHAa0120179bcc0dd17ed523b843859ad6a5068d9f80ad7568b16f05ba3e60d33e8).
Two isolated pinned-source/compiler reproductions match its tri_f16 shader.
Only that cached generated input needs repair before a narrow native target.
The origin of cache drift is unknown. Existing verifier now accepts explicit
ExpectedCoreSha256; known-good baseline accepted, bad candidate rejected.
For this reported-error probe, pass that reference to isolate the native
runtime. This is identity evidence, not universal shader-semantic validation.

## Full assemble after manual native repair still rejected

Build10536/session36786 completed exit0 in15m43s at21:21:17Z; actual
APK core identity check FAILED again. SPV, generated C++ and native output
already contain the bad shader, so initial stale-packaging explanation was
incorrect. A8AE4356 remains rejected/uninstalled. Exact generator command,
working directory and E2E environment in isolated outputs all reproduce good
baseline. Actual AGP Ninja command has no job limit; bounded-generation
hypothesis is being tested with opt-in CMake pools, not claimed as fixed.
Native-only AGP-equivalent check must precede any next full APK build.

## Full corrected artifact57995F73 passed

Full Gradle build with persisted CMake pools passed16m23s; strict verification
against installed nativeSHAa0120179bcc0dd17ed523b843859ad6a5068d9f80ad7568b16f05ba3e60d33e8 passed
actual APK. Archived57995F73D9F44B9DAB117534D8B3EAAB4F0B05F10CB6A9854D586E5B0937DF04,322388882bytes.
CPU/Vulkan/signature/isolation/marker/demo/network guards passed. Physical
startup/recovery for this candidate remain NOT RUN and installation unapproved.
A8AE4356 remains rejected. Original master stage9 gates are not closed by
this artifact result; native callback coverage remains unmeasured.

## Cold physical run57995F73 passed

Installed exact approved APK over Wi-Fi; base SHA and in-app private fixture
SHA verified. Run1794694797506, PID14835, UID10340 passed the bounded cold
scenario. Native35/35Vulkan0, real GPU tokens/8partial events, one CPU
replacement, no replay,7CPU tokens, init2, completion1+1, release1+1,
releaseFailures0. GPU load9710ms, CPU reload6164ms. Offline native request
handler observed; no new-PID fatal/security log; process alive after cleanup.
Host assertions passed and technical results saved under
`build-logs/recovery-probe-2026-11-14/device-57995F73-20261114T221956/`.
Probe is stopped after evidence; phone free.

This is one cold physical reported-error run, not actual native error/driver
fault testing or whole-stage/whole-project completion. Physical warm route
remains not run; broader original master9 gates and native callback coverage
remain open. No performance change is justified solely by this test.

## Next physical cold/warm check (prepared, not run)

Artifact: stage19-probe-free-plus-5817487A.apk, SHA256
5817487AB0755920814A6A95D387E936C0001876D5687C1C17194929406ABD0A.
Strict APK checks passed; exact installation approval and fresh free/unlocked
phone availability requested. Ordinary E0FD500C is already installed and its
voice access was confirmed; do not reinstall or repeat that check.

After approval: update only com.pocketpalai.vulkan.probe with adb install -r,
verify installed baseAPK SHA, close only ordinary experimental app for RAM,
confirm awake/unlocked without changing lock/security settings, start the
existing five-minute UID-scoped technical collector with a new evidence label.
Preserve the previous probe-result runId before launching.

Cold launch uses explicit com.pocketpalai.vulkan.probe/com.pocketpal.MainActivity
with ACTION_VIEW and exact pocketpal://e2e/vulkan-recovery URI. Require a NEW
runId, passed/done, no native work remaining, all24 checks, initAttempts2,
GPU/CPU completions1 each, releases1 each, releaseFailures0, real partial and
CPU tokens. Save that result before delivering the same URI again to the SAME
live PID. Warm launch requires another distinct runId and the same assertions;
no force-stop, reload command or reinstall between runs. Correlate native35/35
Vulkan0 and actual CPU recovery logs. Do not replay an unfinished/failed run.

Both test reports must retain syntheticReportedError=true,
nativeErrorPropagationTested=false and driverFaultTested=false. Stop the
collector with its own stop file only after results are saved. A deadline is
not native completion; do not release/restart into active native work. Record
process alive after cleanup and any fresh PID-specific fatal. This does not
close original stage9 soak, longer text correctness, RAM/thermal, real native
error or driver-hang gates. No ANGLE/debug-layer setting changes for this run.

## Current physical cold and warm result - 2026-11-15

Approved Probe5817487A installed and installed SHA verified. Cold run1794698640569
and warm run1794698734266 both passed/done with24 required checks, in the same
PID5153. Each: initAttempts2, real GPU completion1/partialEvents8, CPU
completion1/cpuTokens7, GPU/CPU release1 each, releaseFailures0, no active native
work. Warm intent was delivered to the existing topmost activity; no force-stop
between runs. Each native offload event35/35 was correlated with successful
Vulkan0 load/no initial fallback, then actual CPU recovery/0 layers.
Loads: cold GPU7532ms/CPU6789ms; warm GPU3921ms/CPU6261ms. These are diagnostic
loads with cache effects, not a controlled performance comparison.

Evidence: build-logs/recovery-probe-2026-11-14/device-5817487A-20261114T232358/
(cold/warm result and host-check JSON, launch logs, host-verification.json,
technical-logcat.log and collector.json). Collector stopped via own stop file;
adbExitCode-1 is intentional, not an app/build crash. PID alive after cleanup;
no fresh PID-specific fatal in captured technical log. Probe then explicitly
closed, ordinary app reopened and phone returned. No security setting changed.

The first warm precondition expected a literal raw offload log and stopped
before intent delivery. Actual bridge emits native_offload_attempt from that
native line (vulkanModelInit.ts57), so the host check was corrected to require
parsed35/35 plus successful Vulkan0 load/no fallback. Native/app assertions
were preserved; this was not a device failure or a retry of an active run.

After-cleanup TOTAL PSS474185KiB/RSS335330KiB/SWAP PSS224337KiB is not a peak or
leak baseline. The thermal dump includes BOTH cached and current temperatures:
81.465C CPU/GPU and33C skin/battery were cached, not current. The second set in
the initial filtered output was32.102C/27.5C. Full follow-up explicitly shows
Current temperatures from HAL31.983C CPU/GPU,31.457C SOC,27.6C skin/battery,
thermal status0. Initial cached-value interpretation was corrected. No thermal
endurance result. Native-error propagation and driver faults remain untested;
syntheticReportedError=true/nativeErrorPropagationTested=false/driverFaultTested=false.
