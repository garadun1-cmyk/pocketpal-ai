# POCO X8 PM Android Vulkan benchmark

Status 2026-11-21: ordinary functional baseline passed on E0FD500C and the
chat/benchmark/chat regression passed on 8F1C3887. Optimization measurements
are below. Sustained-load validation remains open.

Device2602BPC18G/Dimensity9500s/Mali-G925-Immortalis MC11,12GB physical RAM,
Android16/API36. Vulkan1.3.278, driver205524992
(v1.r49p1-03bet0.4505ac1771886c7c25f13653ad4cdff7), subgroup16,
FP16/INT8/integer-dot capability. Baseline APK1.22.1/159 com.pocketpalai.vulkan,
SHA E0FD500C1DAFEC7B1343E9E9F0868365C2AF9FA44C5EFFBC0FFFCF9FD00B81D3,
core a0120179bcc0dd17ed523b843859ad6a5068d9f80ad7568b16f05ba3e60d33e8.
Versions/pins remain in docs/android-build-environment.md.

## Ordinary-app baseline on E0FD500C (same prompt)

Gemma3 4B Q4_K_M,4096 context, batch256/ubatch128,8 CPU threads, FAoff,
F16/F16 KV. User verified settings and kept unchanged; native numeric-init
lines were not available. Exact prompt and exported sampler matched. Sampler:
temperature0.7,seed-1,top_k40,top_p0.95,min_p0.05,n_predict-1. Different
stochastic outputs are expected; this is not deterministic logit equivalence.

| Metric | CPU | Vulkan All |
| --- | ---: | ---: |
| Native GPU layers |0 |35/35 (API-2) |
| Model load,ms |8480 |8053 |
| Prompt tokens processed |69 |69 |
| Prompt tokens/s |21.6115 |16.3873 |
| Generated tokens |490 |526 |
| Generation tokens/s |7.9339 |12.3966 |
| Generation duration,ms |61760.116 |42431.096 |
| TTFT,ms |3234 |4258 |
| Confirmed GPU reload,ms |not measured here |3951 |

Vulkan generation throughput in this single case was1.5625x CPU (+56.25%).
Different output lengths prevent treating duration differences as a fixed-work
latency benchmark. First loads/reload also have different file/pipeline cache
histories. Local llama.rn cache_n is final c.n_past (560/596), not reused-prefix
count; do not subtract it from prompt_n.

| Process snapshot (KiB) | PSS | RSS | SWAP PSS |
| --- | ---: | ---: | ---: |
| CPU before load |521101 |382726 |227185 |
| CPU after response |3782316 |2427298 |1438410 |
| Before GPU load,CPU offloaded |545531 |316426 |304553 |
| GPU after response |4090617 |3862454 |306831 |
| GPU after actual reload |4099242 |3877682 |295821 |

These are separate Android counters and snapshots, not peak physical RAM or a
leak study. Current HAL after CPU response36.355C CPU/GPU,31.8C battery/skin;
after GPU response40.13C/30.9C; after GPU reload34.826C/29.7C. Preserve raw
cached/current thermal sections; older cached81C is not a current reading.
No peak/time-to-throttling result. Same app PID9028 across test; no observed
native crash, coherent full outputs, successful actual35/35 reload/no fallback.

Evidence: build-logs/stage9-2026-11-15/comparison.json and dated CPU/GPU
subfolders containing selected synthetic exports, technical logs, launch/load
results, screenshots and raw memory/full thermal snapshots. Whole-stage ledger:
docs/android-vulkan-stage9-validation.md.

## Historical performance references (not a new stage10 sweep)

Earlier persisted PP128/TG256/PL1/Rep3 user run at same stated settings reported
CPU43.46/7.04 tokens/s,119303ms; Vulkan33.14/13.15,71408ms. Memory percentages
34.2/40.9 are approximate device-wide observations. Keep this distinct from the
current69-token prompt/variable-output chat and match artifact provenance before
pooling measurements. Earlier pre-integer-dot8/16/24/32-layer numbers are not
current-core optimization evidence.

## Stage10 protocol / remaining work

First axis GPU layers (CPU reference,8,16,24,32,All) with fixed model/settings;
prefer existing E2E benchmark runner and offline private fixture to reduce user
UI actions. Prepare/test automated configuration before a device run. New APK
requires its exact-hash approval; new GPU work requires a fresh free phone.
Then, one parameter at a time: batch,ubatch,context,FA,FP16 path,shaders;
cooperative matrix only a separate experiment. Retain CPU and disable switches.
Collect load/PP/TG/peakRAM/stability/current-HAL/time-to-throttling/correctness.
Priority correctness,no crashes,stable memory,temperature,then speed.

A measured recommended configuration is still pending. Vulkan/All is the
current working baseline for this model/device, not a universal Auto policy or
proof that every model fits. CPU mode remains available. Native-fatal/driver
recovery and standalone Mali process-exit SIGABRT remain explicitly unresolved;
reported-error Probe passes do not prove those paths. Full CI/function/UI/native
coverage gates remain open and are not made green by this functional baseline.

Stage10 host preparation2026-11-15: existing runner now supports fixed offline
Gemma and explicit Vulkan8/16/24/32/All with CPU reference, SHA and native offload
checks.139 host tests passed; selected TS functions48/48. Probe548F69E4 build and
strict same-core verification passed; installation/physical screen pending,
no new performance results. See docs/android-vulkan-stage10-automation.md.

## Current-core layer screen - 2026-11-15 (completed)

User-approved Probe548F69E4 installed; device APK/model full SHA matched. Source
bc1e109, nativea012 unchanged. CPU0 then Vulkan8/16/24/32/All, one process4990,
PP128/TG32/PL1/configured Rep3,4096/256/128/8threads,FAoff,F16/F16,
use_mmap=false,kv_unified=true,n_parallel1. Every effective_init_params/layer
and positive finite metric checked. All6 rows statusok,outcomecomplete,
6 native context releases, no fresh observed fatal/release error.

| Backend / layers | PP tokens/s | TG tokens/s | Init ms | Native layers |
| --- | ---: | ---: | ---: | ---: |
| CPU/0 | 41.906 | 7.887 | 5943 | 0/35 |
| Vulkan/8 | 25.445 | 1.230 | 7468 | 8/35 |
| Vulkan/16 | 28.958 | 1.594 | 4493 | 16/35 |
| Vulkan/24 | 30.583 | 2.379 | 3068 | 24/35 |
| Vulkan/32 | 32.335 | 4.786 | 2793 | 32/35 |
| Vulkan/All | 34.071 | 13.612 | 2533 | 35/35 |

Full offload35/35 has the best generation throughput of these tested cases:
1.7259x CPU (+72.59%). Prompt throughput remains
below CPU. Partial offload hurts generation in this screen. This supports All
as the reference for subsequent axes, not an optimized/general recommendation.
Load times are ordered warm-cache observations, not equal cold-load comparisons.
Serial ordering/temperature bias remain; synthetic token benchmark does not
replace text/numerical correctness or endurance tests.

Android native used-memory API reported3619.16MiB for CPU/8/16 and3923.06 for
24/32/All. These repeated values are unreliable as exact cell peaks. External
12s meminfo shows variation/higher PSS; no proven root cause or native patch.

| Layers | External max sampled PSS KiB | RSS KiB | SWAP PSS KiB | Memory samples during cell |
| --- | ---: | ---: | ---: | ---: |
| 0 | 3707804 | 3595002 | 229852 | 2 |
| 8 | 4136375 | 3981602 | 269149 | 8 |
| 16 | 3956794 | 3783202 | 251495 | 7 |
| 24 | 4016155 | 3830182 | 256051 | 5 |
| 32 | 4697407 | 4518218 | 250288 | 3 |
| All | 4506022 | 4321302 | 247448 | 3 |

These are separately sampled maxima, not simultaneous summed physical memory,
not exact peaks. Current-HAL CPU/GPU maximum observed59.197C,battery/skin35.9C,
sensor statuses0 across captured current sections; no time-to-throttle claim.
PSS before collector's model work463813KiB, after all releases504732KiB;
RSS608190->345634,SWAP PSS188->243694KiB. One lifecycle sweep is not a leak study.
Phone returned after verified terminal report; collector client exit1 is its
intentional termination, not app failure. No new GPU work after return.

Evidence build-logs/stage10-automation/device-548F69E4-20261115T144917/
benchmark-report.json,validated-summary.json,47 timestamped samples,
raw memory/full thermal and technical-logcat. Full stage10 remains in progress.

Next axis: batch128/256/512 at Vulkan/All,ubatch128 held fixed. Prepared four
JSON inputs include CPU256 reference with identical PP512/TG32/PL1/Rep3.
PP512 exercises the logical batch limit (PP128 would not distinguish these
batch limits). Pinned rn-completion.cpp2037+ decode_helper splits by n_batch.
Inputs validated as JSON/fixed workload only; not yet run. No APK/code changes
or rebuild required for data inputs. Fresh free phone required. Keep separate
report/config keys including n_batch; existing six-knob fingerprint omits this
fixed context field, so do not merge these reports using the old comparator key.

## Batch axis screen - 2026-11-15 (completed)

Current approved/installed Probe548F69E4 and model882e8d2d full digests matched
again after WiFi reconnection at<local-adb-endpoint>. No install or application
source/build change. Four serial fresh-process runs: PP512/TG32/PL1/Rep3,
context4096/ubatch128/threads8/FAoff/F16-F16/use_mmapfalse/kv_unifiedtrue.
Each effective init dictionary checked; three Vulkan cases actually offloaded
35/35. All four reports outcomecomplete/statusok, one release each, no observed
new fatal/release error; same PID within each case (fresh PID between cases).

| Mode | Batch | PP tokens/s | TG tokens/s | Init ms |
| --- | ---: | ---: | ---: | ---: |
| CPU (forced0) | 256 | 47.576 | 8.459 | 5649 |
| Vulkan All35/35 | 128 | 35.230 | 12.923 | 7380 |
| Vulkan All35/35 | 256 | 35.245 | 13.069 | 6909 |
| Vulkan All35/35 | 512 | 35.179 | 13.027 | 6980 |

Vulkan PP spread0.1864%, TG spread1.1298% in this ordered single screen.
No demonstrated practical advantage from batch128 or512; retain256 reference.
No formal statistical-significance/equivalence claim (only averages captured).
CPU control here has PP512, unlike earlier layer screenPP128; do not pool them.
Vulkan256 generation1.5450x CPU control, but slower prefill. Entire workload
latency depends on prompt/output lengths; do not advertise universal1.545x.

Cold CPU-only runner emitted no parsed offload/weight lines. CPU is forced by
recorded actual native init args devicesCPU/n_gpu_layers0; native offload count
is NULL, not a measured0. Initial host validator wrongly assumed a numeric0,
then assumed weight logs must exist. Observed report and runner contract show
neither log is guaranteed for CPU-only initialization; corrected only that host
assumption, retaining explicit CPU params/backend and no contradictory GPU logs.
No product tests/security checks weakened and CPU native job not rerun. Native
Vulkan35/35 requirement remains strict. Independent native CPU text evidence is
missing in this screen; preserve that limitation instead of inventing a log.

| Mode/batch | External sampled PSS KiB max | RSS KiB max | SWAP PSS KiB max |
| --- | ---: | ---: | ---: |
| cpu/256 | 3702687 | 3582870 | 245657 |
| vulkan/128 | 4709090 | 4556966 | 232405 |
| vulkan/256 | 4705503 | 4528462 | 250215 |
| vulkan/512 | 4685153 | 4558994 | 225033 |

Meminfo12s samples are lower bounds on peaks, selected during cell wall window;
maxima are separate counters, not simultaneous summed physical RAM. NativePSS
API previously showed stale repeats, so no exact-peak accuracy claim. Full-HAL
maxima across each collector window (including startup/settle), not only compute:
CPU control73.628C CPU/GPU; Vulkan12866.317C; Vulkan25677.403C;
Vulkan51267.392CPU/67.105GPU; highest battery/skin32C. Captured sensor statuses0;
this does not prove no DVFS throttling or time-to-throttling. Separate fresh
process and file/shader cache/thermal/order biases remain. Synthetic benchmark
is not text/numerical correctness/endurance validation; full stage10 stays open.

Evidence build-logs/stage10-automation/batch-session.json and four case folders:
- build-logs/stage10-automation/batch-cpu256-20261115T191727/: benchmark-report.json,validated-batch-case.json,bench-config.json,samples/raw meminfo/full HAL/technical log.
- build-logs/stage10-automation/batch-vulkan128-20261115T192213/: benchmark-report.json,validated-batch-case.json,bench-config.json,samples/raw meminfo/full HAL/technical log.
- build-logs/stage10-automation/batch-vulkan256-20261115T192444/: benchmark-report.json,validated-batch-case.json,bench-config.json,samples/raw meminfo/full HAL/technical log.
- build-logs/stage10-automation/batch-vulkan512-20261115T192739/: benchmark-report.json,validated-batch-case.json,bench-config.json,samples/raw meminfo/full HAL/technical log.

All collectors terminal (host exits0; own terminated logcat clients exit1,
not app crashes). Phone returned. Next only UBatch64/256 new runs at fixed
batch256, compare with just-tested UBatch128 reference (config digests identical).
Three input files prepared/JSON invariants checked;128 reference will be reused.
No new APK; fresh phone availability required for next GPU work. Whole stage10
recommendation/peak accuracy/candidate correctness/endurance gates remain open.

## Thirty-minute optimization window - 2026-11-15

User granted19:47:48-20:17:48UTC. Eight serial native cases completed by20:16:16,
all terminal/positive metrics/native35/35 and one context release per case, no
observed new fatal. No APK or application source changed during measurements.
Phone returned after the final report; no further device workload in this window.

### Physical batch (PP512/TG32/Rep3,ctx4096,batch256,FAoff,F16-F16,8threads)

| UBatch / measurement | PP tokens/s | TG tokens/s | Sampled PSS max KiB |
| --- | ---: | ---: | ---: |
| 64 first | 36.706 | 12.869 | 4513530 |
| 256 | 35.752 | 12.868 | 4924935 |
| 128 fresh control | 35.084 | 13.031 | 4687505 |
| 64 confirmation | 36.734 | 12.910 | 4554807 |

UB64 confirmation versus fresh128: PP+4.70%,TG-0.93%.
UB64 is a provisional prefill/memory tradeoff, not a universal winner or an
ordinary-app default change. Fresh128 and confirm64 repeats were specifically
justified by an apparent4% gain versus a roughly30min-old reused reference,
not blind reruns. Candidate text/numerical checks and longer confirmation open.

### Context diagnostic (PP512/TG32/Rep3,B256/UB64,FAoff)

| Requested context | PP tokens/s | TG tokens/s | Sampled PSS max KiB |
| --- | ---: | ---: | ---: |
| 2048 | 36.730 | 13.037 | 4452279 |
| 4096 | 36.734 | 12.910 | 4554807 |
| 8192 | 36.684 | 12.997 | 4565016 |

Configured2048/8192 load/short-workload succeeded. Only544 tokens used; no full
2k/8k capacity, long-context correctness or peak-reservation proof. Required4096
retained. Do not reduce the requested context to manufacture a speed gain.

### Flash Attention new profile (PP1024/TG32/Rep3,4096/B256/UB64,F16-F16)

| Requested FA | PP tokens/s | TG tokens/s | Sampled PSS max KiB |
| --- | ---: | ---: | ---: |
| off | 34.969 | 12.162 | 4625234 |
| on | 34.961 | 11.810 | 4600670 |

No acceleration established; keepOff reference. Single ordered pair with3 native
repeats configured, no formal significance/thermal equilibrium proof. Native
init flag verified; individual GPU FA shader dispatch not traced. Historical
UB128 tests kept separate. Archived E06E core888b and currenta012 have identical
.rodata32524856bytes SHAa8541d4021d5e004c03dc287eee8319f64bcc87a2088365c6350b4f6bc815628;
.text differs by200bytes and patch diff adds benchmark state-reset safety.
This supports common embedded shader payloads, not full runtime identity. New
FA pair was justified by changedUB64 profile and exact current artifact.

External12s process memory/maxima and about30s full HAL recorded; raw cached and
current sections retained separately. Current-sensor statuses0 throughout these
windows; highest observedCPU/GPU77.737C,battery/skin34.6C. No claim of absent
DVFS/time-to-throttling or exact peaks. All8 collectors terminal hostexit0;
intentional own logcat clientexit1 is not native failure. No numerical/text or
whole-stage/release gate closed from throughput alone.

Evidence build-logs/stage10-automation/optimization-window-summary.json, five
session manifests and per-case report/config/samples/technical logs. New input
JSONs in scripts/android-vulkan. Next host-only FP16 process-flag design; new
Probe APK requires exact-hash install approval/fresh availability after build.

## FP16 process comparison ? 2026-11-15

Approved Probe 8EE71B67 installed via Wi-Fi ADB; installed APK and private model
hashes matched. No ordinary-app update. Same native core a012, Context 4096,
Batch 256, UBatch 64, CPU threads 8, Vulkan All (actual 35/35), FA off, KV F16/F16.
Benchmark PP 512 / TG 32 / PL 1 / Rep 3. Separate fresh process for each mode.

| Backend arithmetic setting | PP tokens/s | TG tokens/s | Sampled max PSS KiB | Synthetic answer |
| --- | ---: | ---: | ---: | --- |
| Default FP16 (override unset) | 36.548 | 12.749 | 4519209 | 4 |
| FP16 disabled (override set to 1) | 30.636 | 12.980 | 4556229 | 4 |

Disabling FP16 changed PP by -16.18% and TG by +1.81%. Retain default FP16:
the small generation difference does not establish a practical improvement,
while prompt processing regressed. No ordinary setting or default changed.
Each completion used the same 667-token formatted synthetic input and generated
one token. This detects gross corruption only, not general numerical accuracy.
Native GPU flag, effective params, 35/35 offload, one context release per case
and terminal reports passed. No observed fresh fatal; same PID within each case.

Startup diagnostics verified applied=true and requested disableF16 state before
native work. No native debug device line retained and no shader dispatch trace;
not a claim that every operation became FP32. One ordered pair/three configured
repetitions is not statistical or sustained-load validation. Maximum current
HAL CPU/GPU 54.705C, battery/skin 33.5C, statuses 0; no DVFS guarantee. External
12s memory samples are not exact peaks. Cell wall times include the sanity test.

Marker removed, default restored in a third fresh process, Probe stopped and
phone returned at 21:40:12 UTC (23:40 Kyiv). Two collectors reaped exit 0; their
terminated logcat clients exit 1 intentionally. Evidence: stage10-fp16/precision-
result.json, startup/cleanup/preflight files and stage10-automation/precision-
session.json plus both case directories. Next axis: shader kernel selection;
cooperative matrix remains separate and hardware capability must be verified.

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

Evidence: build-logs/stage10-mmvq/mmvq-physical-result.json and
build-logs/stage10-automation/mmvq-session-20261119T183406.json.

## Reference configuration for the next comparison, 2026-11-21

Use Gemma 3 4B Q4_K_M with Vulkan/All (35/35 layers), context 4096, batch 256,
UBatch 64, 8 CPU threads, Flash Attention Off and F16/F16 KV. Keep the default
FP16 and MMVQ behavior and the existing integer-dot support. In the paired
UBatch check, 64 produced 4.70% faster prompt processing, 0.93% slower
generation and a lower sampled PSS than 128. This reference applies to the
short optimization tests. The ordinary application retains its settings.

The review fixes built successfully in ordinary 8F1C3887. Its installed hash
matched and the device log verified a 35/35 load and chat/benchmark/chat cycle.
Its 1303 embedded SPIR-V modules match Probe 11CD2CB3 byte for byte. The earlier
MMVQ measurements remain attributed to that Probe, and the cooperative matrix
pair below uses C0C64879.

## Cooperative matrix Off/On on POCO, 2026-11-21

The same installed Probe C0C64879 ran Off first and On second in separate
cold processes. The installed APK, Gemma GGUF and benchmark configuration
matched their expected SHA-256 digests. Both Vulkan runs used 35/35 layers and
the reference settings above, with PP 512, TG 32, PL 1 and 3 repetitions.

| Mode | Prompt tokens/s | Generation tokens/s | Model load, ms | Sampled max PSS, KiB |
| --- | ---: | ---: | ---: | ---: |
| Off | 36.638 | 12.959 | 8657 | 4514057 |
| On | 9.892 | 13.095 | 6223 | 4535872 |

On reduced prompt throughput by 73.0% and changed generation throughput by
+1.04%. Keep cooperative matrix off in the ordinary app for this profile.
One ordered pair cannot establish that the small generation difference is
repeatable or attribute the regression to a specific shader. Off started
with active=0. On reported active=1, FP16 input/FP32 accumulation shape 4x8x8,
and signed INT8/INT32 shape 4x16x16. The diagnostics verify device mode and
selected shape. The actual dispatches were not traced.

Both runs returned 4 on the 667-token sanity fixture, released their contexts,
and recorded no fresh fatal signal in the technical capture. HAL CPU/GPU
maxima were 82.158 C and 78.120 C, respectively, with reported status 0.
The readings are samples and there was no clock or throttling trace. The
runner removed the private overrides, confirmed default startup in a third
cold process and stopped Probe. Evidence is in
`build-logs/stage10-coopmat/physical-result.json` and the linked case directories.

## Four repeated-load blocks on POCO, 2026-11-21

Installed Probe C0C64879 kept cooperative matrix Off. Each block ran in a
fresh process and verified Vulkan/All (35/35), 4096 context, B256/UB64, 8
threads, Flash Attention Off, F16/F16 KV, and PP 512 / TG 128 / PL 1 / Rep 3.
The four-block session took 9 min 34 s including setup and cleanup.

| Block | Prompt tokens/s | Generation tokens/s | PSS before load (KiB) | Sampled max PSS (KiB) | PSS after release (KiB) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 36.678 | 13.104 | 291929 | 4515696 | 487818 |
| 2 | 36.675 | 13.149 | 503064 | 4549112 | 489429 |
| 3 | 36.697 | 13.108 | 317279 | 4558285 | 495047 |
| 4 | 36.638 | 13.110 | 304992 | 4595144 | 523767 |

Block 4 versus block 1 was −0.11% PP and +0.04% TG. Each block produced the
expected sanity response `4` from the 667-token fixture and released its
context once. The highest sampled GPU/CPU sensor reading was 88.871 C at
the start of block 2, with sensor status 3. The device-wide thermal status
was 0 in all 20 samples and the later sensor samples were 0. Battery/skin
reached 37.8 C. Android exposure here is sampled status and temperature,
without a GPU clock trace or exact thermal peaks.

The sampled max process PSS was 4.31–4.38 GiB, and post-release snapshots
were 476–512 MiB. These cold-process blocks establish performance consistency
across repeated loads. Continuous same-process inference and retained memory
across many releases still need separate measurements. The runner restored
the original Probe fixture digest and ADB verified the Probe was stopped.
See `build-logs/stage10-coopmat/repeated-load-result.json`.

## Continuous Vulkan workload on POCO, 2026-11-26

Probe C0C64879 completed PP 512 / TG 3072 / PL 1 / Rep 1 in one context
and one PID. The reference settings above applied, including Vulkan 35/35
and cooperative matrix Off. It measured 36.036 prompt and 12.914 generation
tokens/s. The benchmark case took 285.533 s, including load and sanity checks.
The entire host session took 339.559 s including setup and cleanup.

Across 27 memory samples, process PSS was 232077 KiB before load, reached
4484086 KiB (4.28 GiB) and was 458890 KiB after release. The highest CPU/GPU
sensor sample was 76.328 C. Device-wide thermal status was 0 across all nine
thermal samples. The context released once, the 667-token sanity fixture
returned `4`, and the Probe stopped after the fixture digest was restored.

This verifies one continuous synthetic decode loop and aggregate throughput.
It does not measure per-token slowdown, GPU clocks or leak accumulation
across releases. Evidence: `build-logs/stage10-coopmat/continuous-load-result.json`.

## Benchmark refresh, default UB512, 64-token parity, and single-PID multi-release, 2026-11-27

Approved ordinary APK `738BFB79F55A557980BD73571C28F04806194BC40A6731F92CCCCF5747B931C1`
(`com.pocketpalai.vulkan`, `coreSha256` `D857C512...`, 1,303/1,303 SPIR-V modules
byte-identical to `8F1C3887`) was installed and verified alongside the existing
installed Probe `C0C64879` (`disableCoopmat=true`).

### Probe C0C64879 supplementary stability & default-parameter checks

| Check / Profile | PID | Offload | Prompt tokens/s | Generation tokens/s | Pre-load PSS (KiB) | Sampled max PSS (KiB) | Post-release PSS (KiB) |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| Fresh-install default (`2048 / B512 / UB512`, `PP512/TG128/Rep1`) | `16420` | `35/35` | 35.615 | 13.130 | 255459 | 5104573 | 508355 |
| Single-PID 6x cycle — Cell 1 (`4096 / B256 / UB128`, `PP256/TG64/Rep1`) | `17815` | `35/35` | 34.562 | 13.555 | 276814 | 4664512 | 496606 |
| Single-PID 6x cycle — Cell 2 | `17815` | `35/35` | 36.077 | 13.653 | — | — | — |
| Single-PID 6x cycle — Cell 3 | `17815` | `35/35` | 36.255 | 13.794 | — | — | — |
| Single-PID 6x cycle — Cell 4 | `17815` | `35/35` | 36.392 | 13.717 | — | — | — |
| Single-PID 6x cycle — Cell 5 | `17815` | `35/35` | 36.189 | 13.715 | — | — | — |
| Single-PID 6x cycle — Cell 6 (`layers=-2`) | `17815` | `35/35` | 36.537 | 13.760 | — | — | — |

Per-cell memory for Cells 2–6 was not separated; see the whole-session series in
`build-logs/stage10-postreview/check3-single-pid-6x-release/samples.json`
(peaks about 4.58–4.66 GiB, valleys 469–497 MiB PSS between cells).

- **Default `UB512` (`2048/B512/UB512`):** succeeded without OOM and passed the
  667-token sanity check (`4`), but raised Vulkan compute scratch to `582.04 MiB`
  (`547.02 MiB` device + `35.02 MiB` host) and sampled peak PSS to `4.87 GiB`
  (`80.867 C` max CPU/GPU sensor, status `0`) without improving PP over `UB64`.
- **Single-PID 6x full-Vulkan release (`PID 17815`):** all 6 loads, benchmarks,
  667-token sanity checks and `ctx.release()` calls completed in one PID with
  no sustained upward PSS or RSS trend observed in these six cycles
  (`479,419 KiB` PSS / `206,682 KiB` RSS after the
  sixth release; max sensor `71.979 C`, status `0`).
- **64-token deterministic generation (`PID 14650`, `temp=0, seed=42`, `4096/B256/UB128`):**
  both `CPU` and `Vulkan/All` produced 63 coherent, grammatically clean tokens
  with coherent wording; open-ended phrasing diverged at token 1. Logit
  differences were not measured. Numerical parity remains unverified.

### Ordinary APK 738BFB79 UI backend-refresh check (`PID 30160`)

In a single cold process (`PID 30160`), loading Gemma 3 4B Q4_K_M on `CPU`
(`gpuLayersParameter=0`, `6,034 ms`), switching Settings to `Vulkan/All` without
manual reload, and pressing `Start Test` (`Fast`, `PP128/TG32/Rep3`) automatically
reinitialized the context onto `Vulkan0` (`35/35` layers, `4,673 ms`) before
acquiring the generation lease and measured `32.739 PP / 13.492 TG` tokens/s
(`wallTimeMs = 20,525 ms`, excluding reload latency). A subsequent manual
`Offload -> Load` in `PID 30160` (`3,302 ms`) stabilized at `4,071,951 KiB` PSS
(below the initial `4,117,152 KiB`). Evidence:
`build-logs/stage10-postreview/suite-summary.json` and
`build-logs/stage10-postreview/ordinary-738BFB79-cycle/cycle-result.json`.

### Next prepared A/B candidate (awaiting install approval)

Isolated Probe `build-logs/artifacts/stage10-arm-tiles-probe-84C195A0.apk`
(SHA-256 `84C195A0204251CC26E23E11B01476DA304BCFA8A9DDEC9D6BC64A3C5AB34E09`)
passed `testVulkanProbeDebugUnitTest`, incremental assembly, `verify-apk.ps1 -IntegerDot`,
and 1,303/1,303 SPIR-V identity check, adding pre-JNI `vulkan-disable-mul-mat-l`
to test `mul_mat_l = false` for `VK_VENDOR_ID_ARM` (`0x13B5`) at `UB128` via ABBA.


### 2026-11-27 — ARM large matmul tiles: physical ABBA completed

Owner-approved Probe `84C195A0` (full SHA-256
`84C195A0204251CC26E23E11B01476DA304BCFA8A9DDEC9D6BC64A3C5AB34E09`)
completed four cold-process A-B-B-A cells on POCO 2602BPC18G.
A permits ARM large tiles; B disables them before JNI initialization.
Fixed Gemma 3 4B Q4_K_M, context4096, B256/UB128, threads8,
PP512/TG128/PL1/Rep3, Vulkan/All (native35/35), FAoff, KVF16/F16.

| Cell | PID | PP tokens/s | TG tokens/s | Max sampled CPU/GPU °C |
| --- | --- | --- | --- | --- |
| A1 | 4524 | 35.259 | 13.097 | 74.392 |
| B1 | 9978 | 38.184 | 13.094 | 67.201 |
| B2 | 28853 | 38.043 | 13.113 | 69.638 |
| A2 | 30443 | 35.289 | 13.234 | 70.378 |

Control mean PP35.274 / TG13.166; treatment mean PP38.114 / TG13.104.
Observed PP improvement **8.05%**; TG change **-0.47%**. Prespecified
throughput criteria (PP>=+3%, TG>=-1.5%) passed. Each cell passed same-PID
vendor/mode logging, actual GPU offload, one-token sanity and context release.
Maximum sampled sensor severity was0 in all cells.

This is a bounded performance observation: two process-level samples per arm,
no equilibrated temperatures, no clock/dispatch trace, and no numerical-parity
proof. The tile decision log proves configuration rather than shader execution.
Ordinary APK defaults were not changed by this run; release gates remain open.

Runner exited0. Probe stopped; four private markers removed; original config
SHA-256 `106210634bddb66ec01e66909d67b2b6c5332a97f57c6fcfb4e39926868e499f`
restored. Independent ADB read confirmed digest, absent Probe PID and markers.
Phone released to owner. The initial pre-workload nested-shell query failure
was corrected; all11 host tests passed before the successful physical run.

Evidence: `build-logs/stage10-arm-tiles/runs/20261127T201405586247/result.json`
and per-cell raw logs, memory/thermal samples, reports and startup markers.
Carbon interpretation requested in the same conversation with30min timeout,
following separate explicit owner approval to share this technical report.


### 2026-11-27 ? Constrained multi-token and batch-size checks completed

Existing approved Probe84C195A0, no reinstall. Two cold-process A/B pairs:
Gemma3Q4_K_M, context4096, threads8, FAoff, KVF16/F16, Vulkan35/35,
PP512/TG32/PL1/Rep3. Only batch dimensions differ across the two profiles.

| Profile | Control PP / TG | Large tiles disabled PP / TG | PP change | TG change |
| --- | --- | --- | --- | --- |
| B256/UB128 | 35.236 / 13.002 | 38.084 / 12.927 | +8.08% | -0.57% |
| B512/UB512 | 36.063 / 12.756 | 38.807 / 12.714 | +7.61% | -0.33% |

All4 cells generated exactly the required comma-separated integers1 through20:
727inputtokens /50outputtokens, temperature0 and seed42 hardcoded by the app.
All4 passed actual35/35, PID/vendor/mode, exact output, context release and
thermal status checks. Both CLI runs exited0 with cleanup passed. Final ADB
read confirmed no Probe PID, no precision/tile markers and restored config SHA
106210634bddb66ec01e66909d67b2b6c5332a97f57c6fcfb4e39926868e499f.
Phone released. Evidence:
`build-logs/stage10-arm-tiles/multitoken-ub128-result.json`,
`build-logs/stage10-arm-tiles/multitoken-ub512-result.json` and their per-run folders.

Limits: one A-then-B process per arm per profile, no counterbalancing or thermal
balance; no explicit30s pause between separate CLI profiles. This is a bounded
compatibility and regression check, not a new precise effect estimate or a
proof of logit/numerical parity, free-text quality, other models/quants or FAon.
512/512 matches source batch defaults, while context4096/threads8 remain fixed
and differ from complete source defaults2048/4. No other defaults were changed.

Carbon reviewed the parameterized host runner with detailed context, modified
source and new tests (30min timeout). Accepted fixes: typed input-token check,
explicit minimum512/padding delimiter, strict expected string, current top-level
failure persistence and cleanup error reason. Sampling configuration keys were
not added: app hardcodes temperature0/seed42, so ignored keys would be misleading.
Final13 host tests passed, py_compile passed, and all4 saved physical reports
passed the stronger final verifier. This final artifact revalidation does not
claim another physical GPU run or full E2E of new early-failure reporting.

Next ordinary integration is source-prepared: exact experimental Debug package
sets the native request before loading; no private Probe marker read. Native
selection additionally requires ARM vendor and Mali-G925 name; other hardware
retains its default tile policy. CPU retained. Android unit check and independent
Carbon integration review running; ordinary build/install/E2E gates remain open.


## Ordinary APK 64B25B52 Mali-G925 policy acceptance on POCO, 2026-11-28

Approved ordinary APK `64B25B5221DC41CBF612D13A02BF02458399F42CA9D7419934FFAFD82AAB3A9C`
(`com.pocketpalai.vulkan`, `coreSha256` `DBBF6781...`) was installed and verified
in a single cold process (`PID 11303`) with UID-scoped logcat and 5-second memory
sampling.

| Artifact | Workload (`4096/B256/UB128`, `Vulkan/All 35/35`) | Prompt tokens/s | Generation tokens/s | Benchmark wall time (ms) |
| --- | --- | ---: | ---: | ---: |
| Prior ordinary `8F1C3887` (`mul_mat_l=1`) | UI Default `PP512/TG128/PL1/Rep3` | 32.832 | 12.769 | 78423 |
| New ordinary `64B25B52` (`mul_mat_l=0`) | UI Default `PP512/TG128/PL1/Rep3` | 35.389 | 12.682 | 75072 |

- Startup logged `MATMUL_TILE_POLICY requested=true scope=Mali-G925` and native
  device creation logged `MATMUL_TILES vendor=0x13b5 mul_mat_l=0 mul_mat_m=1 mul_mat_s=1`.
- Prompt throughput in the ordinary UI Default benchmark rose by **+7.79%** vs
  `8F1C3887` (generation −0.68%), consistent with the isolated Probe ABBA result.
- Full single-PID (`11303`) cycle passed without reload, fallback or crash:
  `Vulkan0` `35/35` load (`8,444 ms`) -> chat completion (`18.555 / 11.932` tok/s)
  + mid-generation `Stop` -> Default benchmark -> post-benchmark chat completion
  (`27.639 / 3.795` tok/s) -> clean offload (`PSS` `4,765,189 KiB` max ->
  `596,606 KiB` post-offload; max CPU/GPU sensor `71.979 C`, status `0`).
- Script-verified report:
  `build-logs/carbon-full-review-20261127/device-64B25B52-acceptance/acceptance-result.json`.
