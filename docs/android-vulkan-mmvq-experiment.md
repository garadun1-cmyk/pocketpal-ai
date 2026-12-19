# MMVQ kernel-selection experiment (stage10)

Status: host design; no MMVQ override compiled, installed or measured yet.
Previous FP16 pair passed; retain default FP16, unchanged native core a012.

Pinned ggml-vulkan.cpp4940-4944 reads GGML_VK_DISABLE_MMVQ before publishing
the device. Presence selects mmvq_mode=-1; unset retains mode0 heuristics.
Selector6660-6664 forces false for -1, true for force mode1. Auto excludes Q6_K
on non-Intel and can choose MMVQ for other quantized batches. Gemma Q4_K_M also
contains other types, so do not infer every operation uses one kernel.
This changes selection among existing shaders, not shader payloads or hardware
capabilities. Do not change cooperative matrix, integer dot or FP16 together.

Minimal change: reuse existing exact-debug-Probe configure helper with explicit
internal diagnostic/state names; rename its callback to applyOverride. Add fixed
private marker files/vulkan-disable-mmvq and process env GGML_VK_DISABLE_MMVQ
beforeSoLoader, alongside independent FP16 hook. No registry/store/public intent,
arbitrary env/path, new dependency, permission, UI, C++/JNI or signature change.
Absent marker unsets inherited values (even0); host rejects unapplied/mismatched
diagnostics. Both FP16 and MMVQ diagnostics required; FP16 marker must be absent.

Risk HIGH (bootstrap/backend configuration). Acceptance: all original guard and
FP16 behavior tests unchanged in effect; custom MMVQ diagnostic present/absent,
ignored operation and bounded exception scenarios pass. One JVM task then one
assembly, serial, no clean. CPU/Vulkan/core a012/cert/isolation strict checks.
New APK exact-hash approval and fresh phone availability before installation.

| Function/control | Required evidence | Status before tests |
| --- | --- | --- |
| VulkanPrecisionProbe.configure | original17 scenarios; custom MMVQ labels and defaultFP16 unchanged; apply/unset/mismatch/exception | not run for modified source |
| MainApplication.onCreate +5 new MMVQ callbacks | compile; denied builds no actions; installed Probe marker/env/log before native init | pending build/device |
| Existing FP16 startup/cleanup | both required diagnostics, no combined overrides, absent FP16 marker | pending new artifact |
| Existing runner/log signals/bench params | source unchanged,172 tests/functions48 of48 prior evidence; same sanity fixture | not rerun, unchanged source |

No new visible UI controls: UI addition not applicable. Existing autostart/report
remains physical entrypoint, Run/Reset host tests unchanged. JVM helper behavior
does not prove whole Android caller/native coverage.

Physical protocol after approval: same existing precision JSON (4096/B256/UB64,
8threads,VulkanAll,FAoff,F16/F16,PP512/TG32/Rep3;667-token sanity as observed).
Two fresh processes: unset MMVQ override then set1, with FP16 override absent in
both. Capture same-PID applied=true disableF16=false and requested disableMmvq;
actualGPU35/35, correct4 output, finite metrics and one release per terminal case.
Capture external sampled memory/current HAL with existing limitations. Restore
unset MMVQ and FP16 in fresh process, stop empty Probe, return phone. No normal
app default change or speedup claim before physical evidence.

Native perf logger was considered for later profiling: GGML_VK_PERF_LOGGER is
runtime-enabled (5286), inserts timestamps/sync/fence waits (14781-14853), writes
Vulkan Timings through std::cerr (16594), frequency default1, flushes on cleanup.
Current RN capture path for std::cerr and selected queue timestamp support are
not verified; rg found no timestampValidBits guard in this backend. Do not turn
it on blindly, compare instrumented scores as normal performance, or enable
validation/layers/system debug/security changes. Profiling remains separate.

## JVM result before assembly

Modified helper and Android caller compiled successfully. Seven JUnit4 methods
(21 bounded scenarios) passed, zero failures/errors/skips; original17 scenarios
retained, four MMVQ label/state/error scenarios added. XML and JSON in
build-logs/stage10-mmvq/junit-results.xml and junit-result.json. Task exit0,
BUILD SUCCESSFUL14m20s,750tasks15executed735up-to-date,log76200B.
Source d3523bc. One assembly started afterwards; no parallel build or clean.

Helper source function exercised; new Android MMVQ callbacks remain device-
pending. FP16 source behavior regression passed JVM; no new ordinary-app test.
TS/Gradle guard sources unchanged, their prior172/33 evidence is retained
without redundant reruns. No changed-source broad release gate claim.

## Candidate verified before device approval

One assembly completed BUILD SUCCESSFUL5m27s,exit0; wrapper10360/session54267
reaped,896tasks51executed845up-to-date, log82214B. Archive
build-logs/artifacts/stage10-mmvq-probe-11CD2CB3.apk (322388882bytes), SHA256
11CD2CB3205FF3DD9F9D1420C8567E4D471C29844248C480DA4CF32592B7252C.
Source d3523bc. Strict verifier exit0: same cert, arm64-only, CPU/Vulkan defined,
system loader, integer-dot, no directFeatures2 import, exact same a012 core.
Offline namespace/provider isolation and free Plus gate retained. All6 FP16/MMVQ
DEX constants present; unchanged HBC SHA35292cd295dc0a6574fd4b3f34bde1042322d3c0435bf452937c77b988bc795e
contains sanity/nativeGPU/recovery markers. No shader/JNI/native rebuild change.

Evidence build-logs/stage10-mmvq/{apk-candidate,unit-build-result,
assemble-build-result,junit-result}.json and apk-verification/result.json.
The one-use host observer initially could not print a replacement character to
Windowscp1251 stdout; changed tail output to ASCII-escaped JSON, preserving
state and polling interval. No build failure/restart.

New candidate not installed; physical MMVQ selection/sanity/throughput/cleanup
not run. Previous FP16 Probe8EE remains installed, default restored and stopped;
ordinaryE0FD unchanged. New exact-hash permission and fresh free phone required.

## Physical MMVQ comparison, 2026-11-19

Wi-Fi installation of the approved Probe 11CD2CB3 passed. Device APK, model and
configuration hashes matched. Both runs used Vulkan 35/35, context 4096, batch 256,
ubatch 64, 8 threads, FA off, KV F16/F16 and benchmark PP 512 / TG 32 / Rep 3.
Both startup diagnostics confirmed their expected values in the benchmark PID.

| MMVQ setting | Prompt tokens/s | Generation tokens/s | Sampled max PSS KiB |
| --- | ---: | ---: | ---: |
| Default | 36.746 | 12.743 | 4515909 |
| Disabled | 36.722 | 11.684 | 4568282 |

Disabled versus default: PP -0.06%, TG -8.32%. Retain the
backend default. Each case returned digit 4 on the 667-token fixture and released
one context. This is a single ordered pair with three native repetitions per
case. Sampled memory and current HAL temperatures (max CPU/GPU 77.57 C, reported
status 0) do not establish exact peaks or sustained performance. Individual
shader dispatch and general model correctness were not measured.

An initial post-launch log dump omitted the MMVQ line. That attempt ran no
benchmark. DEX inspection confirmed both calls and live capture before startup
found both lines. The actual pair used that live capture in each fresh process.
After the pair, both private markers were removed, a third fresh process logged
restoration of both defaults, and Probe was stopped. Phone returned.

Evidence: build-logs/stage10-mmvq/mmvq-physical-result.json and build-logs/stage10-automation/mmvq-session-20261119T183406.json. The current working-tree
review fixes are separate from the tested APK and still require a full build.

## Profiling and cooperative matrix prerequisites, 2026-11-19

The phone's Android GPU Service `cmd gpu vkjson` reported Mali-G925-Immortalis
MC11 with driver r49p1 and Vulkan 1.3.278. The extension list contains
`VK_KHR_cooperative_matrix` revision 2. The only queue family exposes compute
and 64 valid timestamp bits, with a 76.923 ns timestamp period. The device
extension list does not contain `VK_KHR_pipeline_executable_properties`.
This read-only query started no app or model. Raw evidence is in
`build-logs/stage10-mmvq/android-vkjson.json` and `shader-capabilities-summary.json`.

The system dump does not include `VkPhysicalDeviceCooperativeMatrixFeaturesKHR`
or the matrix tuples. Before enabling the shader flag, obtain the feature bit
and enumerate `vkGetPhysicalDeviceCooperativeMatrixPropertiesKHR`. Record M/N/K,
component and accumulator types, and scope. Compare those tuples with the
pinned ggml selector. It looks for FP16 inputs, subgroup scope and matching
FP16 or FP32 accumulators, with additional 16x16x16 checks for its FA variants.
Then check the pinned glslc with the existing cooperative-matrix shader fixture.
Keep FA, FP16, MMVQ and integer-dot unchanged in any later paired throughput test.

The queue data makes timestamp profiling plausible. For this driver, prefer
checking the existing ggml query path over pipeline executable statistics.
The existing profiler adds fence waits and prints through `std::cerr`; first
establish an Android capture path and a short bounded workload. Keep profiling
measurements separate from the normal throughput comparison, and capture
prompt processing and token generation independently. Do not enable profiling
or cooperative matrix in the build verifying the code-review fixes.

Sources: [Android GPU Service](https://android.googlesource.com/platform/frameworks/native/+/refs/heads/main/services/gpuservice/GpuService.cpp),
[Khronos queue properties](https://docs.vulkan.org/refpages/latest/refpages/source/VkQueueFamilyProperties.html),
[Khronos cooperative matrix query](https://docs.vulkan.org/refpages/latest/refpages/source/vkGetPhysicalDeviceCooperativeMatrixPropertiesKHR.html).

The dedicated read-only Android24 arm64 query passed with no VkDevice creation,
submission or benchmark. It recovered the six subgroup shapes in
`build-logs/stage10-mmvq/cooperative-matrix-device.txt` and removed its temporary
phone directory. Driver feature `cooperativeMatrix=1`. FP16 input with FP32
accumulator is exposed for M/N/K 4/8/8 and 16/32/32. Signed INT8 with INT32
accumulator is exposed for 4/16/16. Both match types handled by the pinned ggml
matmul selector. FP16 inputs are absent for its 16/16/16 FA special cases. The
pinned glslc accepts the upstream `coopmat.comp` feature fixture, and spirv-val
passes. This fixture contains an empty main and does not test matrix operations.
A shader-opt-in artifact, actual kernel selection and A/B performance remain
separate from this capability check.

## Implications of the measured cooperative matrix result

The C0C64879 Off/On pair found a 73.0% prompt-throughput regression and a
1.04% generation increase in the On case. Keep the existing integer-dot path
and cooperative matrix off for this device profile. See
[the benchmark report](poco-x8-pm-vulkan-benchmark.md#cooperative-matrix-offon-on-poco-2026-11-21).

In the pinned `ggml-vulkan.cpp`, `COOPMAT_DEVICE int8=1` reports support for a
subgroup shape. The cooperative Q4_K/Q8_1 pipeline registration at lines
2485–2495 additionally requires RDNA3 or RDNA4. On this Mali, the cooperative
branch skips that registration and bypasses the existing subgroup branch that
registers the integer-dot Q4_K/Q8_1 pipeline at lines 2634–2647. The activation
selector at lines 6383–6393 prefers Q8_1 only when its pipeline exists. With
cooperative matrix enabled, the quantized-weight path can prefer FP16
activations instead. This identifies a candidate cause for the prefill loss.

Before another tuning build, verify the selected pipeline and activation type
for representative Q4_K matmuls in both modes. Use the exact same tensor
dimensions and separate prompt processing from token generation. The timestamp
logger introduces extra synchronization, so keep its timing out of the
throughput comparison. Test a mixed pipeline only if the trace shows that it
can retain the measured fast path. Leave the current application defaults in
place until an alternative passes the same-device comparison and sanity checks.

The verified Gemma GGUF has 444 tensors, including 204 Q4_K and 35 Q6_K.
The FFN gate and up projections account for 68 Q4_K weight matrices with
M=10240 and K=2560. These are representative starting points for the prefill
trace, with N=64 as a candidate for the measured UBatch 64 workload. Include
N=1 as the decode candidate and record actual graph dimensions. See the
tensor inventory in `build-logs/stage10-coopmat/gemma-profile-shapes.json`.

`vk_perf_logger::get_node_fusion_name` identifies GGML op, source weight
type and shape. It omits the selected shader and staged activation type.
For the Q8_1/FP16 hypothesis, capture the actual pipeline and activation once
per relevant signature. The existing timing logger alone cannot distinguish
these paths. No changes to pipeline registration were made from this analysis.
