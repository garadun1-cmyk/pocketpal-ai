# Original stage9: current functional baseline PASS

Validated2026-11-15 on ordinary com.pocketpalai.vulkan E0FD500C (1.22.1/159),
matched installed SHA, same PID9028 across CPU/Vulkan generation and reload.
The original stage9 physical scenario is complete in this scope; original
stage10 can start. This does not close full release/CI/function/UI coverage,
real native-fault or driver-hang tests, standalone process-exit diagnosis, or
stage10 peak/thermal/endurance measurements.

| Original criterion | Current direct evidence | Status |
| --- | --- | --- |
| Launch + runtime detection | Current APK cold launch; Mali-G925/1.3.278/driver capabilities and Vulkan0/CPU logs | passed |
| Model/settings | Gemma3 4B Q4_K_M; user verified4096/256/128/8threads/FAoff/F16-F16 and kept unchanged; CPU0 and GPU-2 parameters logged. Numeric native init log lines absent; not invented | passed (manual settings + native backend evidence) |
| Short prompt +>=128 generated tokens | Same130-character user prompt,69 processed tokens each; CPU490/GPU526 generated tokens from selected exports | passed |
| Correct usable text | Both full synthetic Russian answers reviewed, coherent scattering/sunset explanations; stochastic wording differs | passed (functional smoke, not general numerical equivalence) |
| Actual Vulkan | Native parsed35/35 event correlated with successful Vulkan0 load/no fallback, on both GPU loads | passed |
| Unload/reload | CPU unloaded before GPU baseline; actual later GPU Offload/Load verified3951ms. Initial user no-reload clarification not counted | passed |
| CPU/Vulkan comparison | Exact prompt and exported sampler equal; PP21.6115/16.3873 and TG7.9339/12.3966; different output lengths and random seed clearly recorded | passed (diagnostic single case) |
| RAM before/after | CPU and Vulkan process PSS/RSS/SWAP snapshots before loads and after outputs; actual after-reload snapshot saved | passed (not peak/leak proof) |
| Temperature if rootless | Full thermal dumps retained cached/current headings; current HAL snapshots recorded | passed (not endurance/throttling proof) |
| No native crash in scenario | Same PID9028 alive, no fresh captured native fatal, UI/export/reload worked | passed for observed scenario |

Authoritative aggregate: build-logs/stage9-2026-11-15/comparison.json. CPU and
GPU selected exports contain only the explicitly exported synthetic test chat;
raw/unrelated chats not retained. Current load times CPU8480ms/GPU8053ms,
GPU reload3951ms. Collector29036 ended12min deadline and CPU completion was
recovered from scoped buffer; collector14308 ended30min deadline after saving
reload, intentional adbExit-1. Ordinary app/model left running, phone returned.

Earlier ledger below is historical and is retained to show how open items were
resolved. Peak RAM, sustained thermals/time-to-throttling and repeated long-run
stability remain ORIGINAL STAGE10 work, not newly invented stage9 prerequisites.

---

# Original stage 9: physical validation ledger

Reconciled 2026-11-15 from the saved checkpoint and existing evidence. This is
the original functional/stability stage, not a replacement stage or a new
performance experiment. Overall status: **in progress**. Historical passes
remain useful evidence but are not automatically final-artifact passes.

Baseline configuration: Gemma 3 4B Q4_K_M, context 4096, batch 256,
ubatch 128, Flash Attention off, F16/F16 cache, CPU fallback retained.
CPU uses explicit CPU devices/layers 0; Vulkan All is API value -2 and
requires actual native 35/35 offload confirmation.

| Original requirement | Existing evidence and actual result | Remaining validation |
| --- | --- | --- |
| Launch and detect GPU/API/driver/backend | Physical Vulkan capabilities and multiple successful app loads are recorded in agent-checkpoint.json; CPU and Vulkan core symbols verified. Current normal E0FD500C built/verified, approved/installed/hash-matched and cold-launched671ms | Current-artifact native model-load diagnostics still needed; startup alone is not GPU detection |
| Load Gemma with specified settings | Ordinary7C2B5903: native 35/35 Vulkan0, 8.020 s load, context4096/batch256/ubatch128/FAoff/F16-F16. Probe57995F73: 35/35, 9.710 s GPU and 6.164 s CPU recovery | Retain matched final-artifact load settings and native result |
| Short prompt and sensible response | User confirmed both answers in ordinary7C2B5903 chat -> benchmark -> chat cycle, without unloading | Do not infer long-answer correctness from two short answers |
| At least128 generated tokens | Ordinary7C2B5903 actual PP512/TG128/Rep3 benchmark: PP32.4550/TG12.6298 tokens/s, 79116 ms | Benchmark proves workload execution, not a coherent128-token chat response |
| Offload, release and reload | Several prior layer tests unloaded/reloaded successfully. Cold Probe57995F73 released the GPU context exactly once, loaded CPU and generated7 tokens, then released CPU exactly once | Current Probe5817487A cold/warm same-PID recovery/reload passed24 checks each; broader repeated stability remains open |
| CPU/Vulkan same prompt comparison | Standalone one210-token fixed prompt produced identical8 greedy tokens; top-token/logit comparisons recorded | Broader app comparison with a declared numerical/text acceptance criterion; current evidence is narrow |
| CPU/Vulkan speed comparison | Persisted historical long benchmark PP128/TG256/Rep3: CPU43.46/7.04, Vulkan33.14/13.15 tokens/s, 119303/71408 ms | Exact historical APK/native provenance must be matched before treating it as current-build proof; no repeat solely to duplicate known figures |
| RAM before/after/peak | Historical long benchmark records CPU34.2% and Vulkan40.9% peak memory | Matched final-artifact before/after/reload RAM observations; approximate device-wide percentages are not precise per-process heap measurements |
| Temperature/throttling | No matched thermal result established by this reconciliation | Current Probe after-cleanup/current-HAL follow-up saved (about32C CPU/GPU,27.6C battery; status0); matched before/peak/endurance data remain open. Cached81C is not a current reading |
| No native crash | Normal7C2B5903 completed one chat/benchmark/chat cycle; Probe57995F73 stayed alive after verified cleanup and had no fresh PID-specific fatal error | Standalone Mali teardown SIGABRT remains unresolved; app impact not established. One successful app run is not a soak test |
| CPU fallback and reason | Probe57995F73 run1794694797506: real GPU completion, then synthetic reported RNLLAMA_FATAL_DECODE/-3, exactly one CPU replacement and real CPU output, no request replay | Real native-error propagation, recoverable initialization failure and driver-fault behavior are distinct unproven paths; no recovery promise for process abort/hang |
| Usable normal app retained | Current installed E0FD500C retains INTERNET, no Probe/store-gate marker, same CPU/Vulkan core and signing; user voice-button action and host screenshot confirm ASR setup instead of Get Plus | Full voice conversation not run; current-artifact LLM stability still pending; no blanket production-ready claim |

Evidence references:

- `build-logs/quality-2026-11-14/device-regression.log` and `model-load.log`:
  ordinary7C2B5903 sequence and native load.
- `build-logs/recovery-probe-2026-11-14/device-57995F73-20261114T221956/`:
  probe-result.json, host-verification.json and technical-logcat.log.
- Checkpoint keys `modelLogitsProbe`, `userReportedLongBenchmark`,
  `stage18DeviceRegression`: prior numerical results with stated limitations.
- `docs/android-vulkan-recovery-probe-checks.md`: synthetic error scope and
  untested native/driver paths.

The user-requested interruption audit has already been completed in
`docs/progress-integrity-review.md`; do not restart that audit without a new
reason. The Plus report is an additive defect, not cancellation of this stage.
Original stage10 performance work follows an actually stable stage9 baseline,
one parameter at a time in the original order. Its required consolidated
`docs/poco-x8-pm-vulkan-benchmark.md` remains an unfinished deliverable.

## Next current-app scenario prepared - 2026-11-15

Installed ordinary E0FD500C is ready; no new APK is required. Read-only adb
check at12:41UTC returned no device and no mDNS service. User connection/free
unlocked phone is required; updated goal pauses work when attention/action is
needed. Host monitors remain active without model turns.

With phone ready: preserve exact4096/256/128/FAoff/F16-F16/8-thread settings,
collect UID10333 technical logs and before-load process RAM plus FULL thermal
service output (retain cached/current section headings). Current benchmark
history is evidence, not a substitute for this sequential app scenario.
Use a new empty chat and the same fixed synthetic prompt on CPU and Vulkan:
"??????? ???????? ???????, ?????? ???? ???? ???????, ? ?? ?????? ?????? ???????.
??? ??????? ????? ???????? ??150-180???? ??? ???????."
Record actual generated-token count>=128 from completion/message metadata,
quality, load/PP/TG, actual native offload, before/after RAM/current HAL data;
unload and reload between backend changes. No changes to phone lock/security,
no arbitrary performance parameter sweep and no driver fault injection.
If unavoidable UI input is needed, ask for the specific action and pause.

## Current ordinary CPU half completed - 2026-11-15

E0FD500C actual new-chat output490 tokens, load8.480s, PP21.6115/TG7.9339,
TTFT3.234s, response generation61.760s. Exact count and full synthetic output
from user-selected single-chat JSON export; no other chats/raw account data read.
CPU0 layers/no fallback; same PID9028 before/after. Coherent response reviewed.
Record actual exported prompt and sampler for matching Vulkan case; user wording
is slightly different from suggested prompt, so do not substitute the planned
string. Pinned local cache_n=c.n_past is final KV state, not reused-prefix count.

Before/after PSS521101/3782316KiB, RSS382726/2427298KiB,
SWAP PSS227185/1438410KiB. Current HAL CPU/GPU31.529/36.355C,
battery/skin27.8/31.8C. These are snapshots, not peak or long-run leak/throttle
measurements. Stage9 CPU criterion passed; Vulkan/current-app comparison and
reload still pending. Future stage10 peak/endurance work remains separate.

## Ordinary review build status, 2026-11-21

The earlier E0FD500C baseline includes the completed matched Vulkan chat and
reload recorded above. Ordinary review APK 8F1C3887 built successfully, its
installed SHA-256 matched and the native log recorded three successful 35/35
loads in PID 12504 in the two early captures. Those captures ended before
the complete cycle. The 17:53 Kyiv capture verified the device APK digest
again and recorded the full chat/benchmark/chat cycle in PID 23003.

The model loaded with Vulkan0 and 35/35 layers. Between the first completion
at 17:56:34 and the second at 17:59:32, the benchmark recorded PP 512, TG 128,
PL 1, 3 repetitions, 32.832 prompt tokens/s and 12.769 generation tokens/s in
78.423 s. The log contains no model reload, fallback, benchmark error or fatal
signal between those completions. The user confirmed both answers and the
displayed speeds. The collector stopped with exit 0. This closes the ordinary
APK's chat/benchmark/chat regression. Fault recovery and endurance still need
their own evidence. See `build-logs/review-fixes/device-8F1C3887-cycle-20261121T155335/cycle-result.json`.
