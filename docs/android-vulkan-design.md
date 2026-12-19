# Experimental Android Vulkan: technical design

Design snapshot: 2026-11-07. Stage 3 passed at source commit
`df0e23f1c250484e0c27ebc57e85b4135a7b08ac`. Stage 5 acceptance is a built APK
containing CPU and Vulkan, with no UI changes. Runtime acceleration is a later,
separate device check. The phone is currently disconnected.

## Fixed inputs

Keep React Native 0.87.1, llama.rn 0.13.0-rc.9 and its vendored llama.cpp
`8642541b255bfb5dc39cd351a178be09013a55d6` (v0.8.0/build 11960).
Use the already successful Gradle 9.4.1, app AGP 9.2.1, JDK 17.0.21,
NDK 27.3.13750724 and CMake 3.22.1. Speech's separately selected NDK
28.2.13676358 remains untouched. Full tool inventory and baseline APK fingerprint
are in [android-build-environment.md](android-build-environment.md).

The target's Mali-G925, subgroup 16, Vulkan 1.3.278, FP16 and integer dot support
are user-provided observations. Host compilation cannot validate driver behavior.
Do not infer support for cooperative matrices from these features.

## Existing native graph

`llama.rn/android/build.gradle` forwards source-build options to
`android/src/main/CMakeLists.txt`, which creates JNI wrappers and includes
`rnllama/CMakeLists.txt`. That file builds a full ggml/llama shared core for each
existing CPU feature variant, using `cmake/rnllama-sources.cmake`.
CPU is always compiled with `GGML_USE_CPU`; the combined variant conditionally
includes the existing OpenCL/Hexagon paths. Keep these paths and their checks.
The current package omits the upstream `ggml-vulkan` source folder.

Java's existing loader selects CPU-feature variants and matching JNI wrappers;
on a dotprod+i8mm ARM CPU without the Adreno/Hexagon combination it selects
`rnllama_v8_2_dotprod_i8mm`. This remains a device-verification requirement.
Generic and older ARM variants retain CPU operation.

Upstream's CMake expects `ggml`, `ggml-base` and `ggml_add_backend_library`.
Those targets do not exist in this custom graph. Setting `GGML_VULKAN=ON` alone
does not add its sources, shader generation or registration to this package.
Use a small Android-only CMake adapter for the existing core, rather than
constructing a second ggml runtime or changing llama.cpp APIs.

## Proposed minimal integration

1. Add an explicitly enabled `vulkanDebug` distribution flavor with
   `applicationIdSuffix '.vulkan'` (`com.pocketpalai.vulkan`), using the existing
   debug signing configuration. Exclude Vulkan release/E2E combinations. Reject
   GPU opt-in on production build tasks. Compile this experiment only with
   `-PreactNativeArchitectures=arm64-v8a`; do not narrow official default ABIs.
2. Forward an opt-in `rnllamaVulkan` property to real CMake `GGML_VULKAN`.
   With it OFF, baseline native behavior is unchanged. With it ON, require source
   builds and Android arm64. Add Vulkan to the existing
   `rnllama_v8_2_dotprod_i8mm` core, retain its CPU sources/flags and existing JNI
   wrapper, and preserve the other feature variants. Do not prune OpenCL/Hexagon.
3. Hydrate missing upstream sources reproducibly from the exact vendored commit.
   A preparation script verifies Git identities before copying the missing
   folder. Fetch Vulkan-Headers v1.3.275 at
   `217e93c664ec6704ec2d8c36fa116c1a4a1e2d40` and SPIRV-Headers
   vulkan-sdk-1.3.275.0 at `1c6bb2743599e6eb6f37b2969acc0aef812e32e3`.
   Use matching Vulkan C and C++ headers from that source. The NDK C header
   version is 275 and does not include Vulkan-Hpp. This adds headers, not an
   Android Vulkan driver or desktop SDK DLLs.
4. Reuse the upstream C++17 `vulkan-shaders-gen.cpp` and shader sources. Build
   the generator for the Windows host with portable LLVM-MinGW 20241217 /
   LLVM 19.1.6, separately from the Android NDK compiler. Use NDK r27d's existing
   `shader-tools/windows-x86_64/glslc.exe` (shaderc 2022.3). Record actual tool
   hash/probe results before claiming reproducibility. No published asset hash
   was supplied by the release API; an observed hash is not publisher attestation.
5. An Android CMake helper embeds generated `*.comp.cpp` and
   `ggml-vulkan-shaders.hpp` alongside `ggml-vulkan.cpp`, buffers and debug
   sources into that core. Preserve upstream dependency tracking for shader
   includes. Link the NDK system `vulkan` loader plus platform dependencies;
   never package a substitute `libvulkan.so` or vendor driver. Vulkan-Hpp's
   dynamic dispatch must retain the system-loader lookup path.
6. Define `GGML_USE_VULKAN` in that core, preserving `GGML_USE_CPU` and symbol
   isolation (`-Bsymbolic`). The existing ggml registry already conditionally
   registers `ggml_backend_vk_reg()` and CPU. Do not introduce another registry.
   Verify that null registration is handled when device initialization fails.
7. Cooperative matrix, cooperative matrix2, decode-vector, bfloat and new float
   format paths stay disabled initially. Probe integer-dot GLSL compilation
   using its real feature test and enable its macro only on success. Do not
   assume that hardware support implies old host glslc support. Flash Attention
   remains disabled in the later test configuration; no layer count is forced.

## Planned tracked files

Host prerequisites verified on 2026-11-07: LLVM-MinGW reports clang 19.1.6;
a statically linked C++17 program compiled and printed `host-cxx17-ok`.
Downloaded archive: 149273202 bytes, observed SHA-256
`F4F3AD8616C4183CE7B0D72DF634400945B41EA9816145FC2430DF6003455DB7`.
The NDK r27d glslc integer-dot feature test **failed** with
`extension not supported: GL_EXT_integer_dot_product`. Initial compilation must
therefore leave integer-dot shader support OFF as well, even though the phone's
hardware supports it. Do not upgrade NDK or silently assert shader support.
The existing registry explicitly ignores a null backend registration, so the
upstream Vulkan initialization exception path can leave CPU registered.

| Path | Purpose |
| --- | --- |
| `android/app/build.gradle` | Separate opt-in experimental debug flavor and guard |
| `scripts/prepare-android-vulkan.js` | Exact source/header hydration and prerequisite checks |
| `scripts/android-vulkan/` | Android CMake adapter and host shader-generation helper |
| `patches/llama.rn+0.13.0-rc.9.patch` | Extend existing patch-package Android configuration; preserve existing changes |
| `docs/android-build-environment.md` | Verified tooling, commands and final APK facts |
| `docs/vulkan-development-log.md`, `docs/agent-checkpoint.json`, `docs/changed-files-checkpoint.md` | Recovery records |

No changes to UI, stores, locales, JNI parameter semantics, release keys, iOS,
dependency versions or lockfile are needed in this stage. Generated shaders,
download caches, node_modules, credentials, logs and APKs remain ignored.
Dependency edits must be persisted through the existing patch-package workflow.

## Verification and stopping conditions

- Verify host C++17 compilation/execution, pinned Git identities and GLSL feature
  tests before the Android build. Fail explicitly on missing files or tools.
- Start one `assembleVulkanDebug` with `rnllamaVulkan=true`, source builds and
  arm64 only. Capture `build-logs/vulkan-native-build.log`. After each logical
  native change build and fix the first root error; reuse caches, no clean.
- Require BUILD SUCCESSFUL, APK manifest `com.pocketpalai.vulkan`, arm64 ELF,
  valid existing debug signature and recorded APK size/SHA-256. Use NDK readelf
  on APK-extracted core: **defined** `ggml_backend_vk_reg` and
  `ggml_backend_cpu_reg`, not undefined references or strings alone. Inspect
  system Vulkan loader linkage and ensure no packaged `libvulkan.so`.
- Inspect final compile definitions and shader-generator configuration to show
  CPU retention and absence of cooperative matrix macros. Check that the
  patch reapplies to the confirmed dependency without overwriting existing fixes.
- APK presence and symbols do not prove GPU execution. Device verification,
  native crash checks, timings and CPU fallback behavior remain unverified
  until the phone is available. Stop before installation for user confirmation.
- Observe builds at intervals of at least 180 seconds; after 15 minutes without
  log changes inspect CPU/network/daemon. Maintain independent battery-only
  five-minute monitoring. Checkpoint before the session deadline without killing
  an active build or starting another one.

## Stage6 capability reporting without UI changes

The experimental build enables an application CMake source through
`POCKETPAL_VULKAN_DIAGNOSTICS` and a matching `EXPERIMENTAL_VULKAN`
BuildConfig flag. Ordinary builds keep this query disabled. The existing
HardwareInfo `getGPUInfo` result gains optional typed Vulkan data; no new
TurboModule method or iOS implementation is required.

The query opens the system Vulkan loader, resolves entry points through
`vkGetInstanceProcAddr`, and inspects physical devices using an instance with
API capped at 1.3. It does not create a logical device or model context.
The Vulkan1.2 requirement follows the pinned backend. Device and extension
enumerations are bounded, and the instance/loader have scoped cleanup.
API1.2 promoted feature structures supply FP16/INT8/BDA/scalar-layout data;
integer-dot reporting uses the API1.3 feature or its advertised extension.
The private JNI method returns UTF8 bytes for Kotlin JSON decoding, avoiding
JNI modified-UTF8 assumptions for driver strings. Query failures become an
unavailable result with a reason.

Physical capabilities and ggml compatibility remain separate. The TypeScript
runtime helper additionally requires a device returned by llama.rn with Vulkan
backend and type `gpu` or `igpu`. The Mali core probe reports `igpu`; the old
Android selector currently filters only `gpu` and assumes OpenCL. Keep that
selector and its UI unchanged in this stage. Capability/backend diagnostics
use ordinary application calls and logs; do not resume asynchronous inspector
evaluation after the recorded Hermes crash.

Acceptance requires the assembled APK to contain the query implementation
and JNI export, preserve the verified CPU/Vulkan llama core, and avoid a new
mandatory manifest Vulkan feature or a direct Vulkan import in appmodules.
Then, after separate approval for installation of the changed APK, collect
physical capabilities and the compatible ggml device from in-app logs. The
standalone query already passed on the phone, but does not satisfy the latter
in-app acceptance step or establish model offload/performance.

## Later runtime work and rollback

### Stage7 implementation plan

Keep the experimental choice in the existing ModelStore as an optional
runtime-only setting until a later UI stage. With no explicit experimental
choice, retain the existing selection and initialization behavior. The API
accepts `auto`, `cpu`, or `vulkan`, and layers 0, 8, 16, 24, 32, or `all`.
The pinned llama.cpp maps `all` to -2 (common/arg.cpp) and its model resolves
negative values to every layer plus output; the existing JSI parser passes an
integer unchanged. CPU always uses `devices: ['CPU']`, zero layers, and
`no_gpu_devices: true`. Auto and Vulkan must first pass the existing capability
and actual ggml registry check, and explicitly select the returned Vulkan
device. An unavailable device resolves to CPU with an observable reason.

Load through the current serialized context operation. On a failed Vulkan load,
retry exactly once with explicit CPU parameters; retain the first reason. If a
context was returned but reports no GPU, release it successfully before the
CPU retry. If release fails, propagate the error instead of creating a second
context. Do not retry unrelated legacy selections. A native signal or process
termination cannot be caught by this retry.

The pinned JSI implementation currently allocates a context with `new`, deletes
it on a normal false return, but can leak it if `loadModel` or post-load setup
throws. Convert this ownership to the existing `ContextRef` shared ownership
before enabling exception-driven retries, and register the context only after
result metadata has been assembled. Preserve this change in the existing
llama.rn patch. Unit tests cover selection, every layer mapping, failed Vulkan
load, CPU retry failures, release ordering and no-retry paths. Targeted native
compilation and the single experimental APK build verify the changed bridge.
In-app model execution and injected failures still require device validation.

### Stage8 settings integration plan

The stage7 experimental selection is exposed in the existing device selector
only when Android's optional Vulkan capability report is present. Keep the
existing CPU, OpenCL and Hexagon options intact; add Auto and Vulkan without
renaming an OpenCL device to Vulkan. Selecting Auto/Vulkan uses the stage7
ModelStore API, with a conservative initial layer choice of 8. The existing
CPU selection uses the same API when this experimental selector is active.
Selecting a legacy accelerator clears the experimental selection and follows
the existing path.

Use two compact rows of discrete choices for 0, 8, 16, 24, 32 and All; All is
still translated to -2 only when initializing the pinned llama.cpp. Retain the
existing continuous slider for legacy accelerators. Persist the experimental
selection in the existing ModelStore persistence record; old installations have
no value and retain their previous behavior. A changed setting requires a model
reload, already communicated by the settings screen.

Display the physical device/API/driver and any saved fallback reason. Distinguish
the selected mode and requested layer parameter from the active context's device;
the app has no independent readback of the number of model layers actually
offloaded. Expose Flash Attention off for this initial Vulkan experiment. Preserve
the current CPU/OpenCL/Hexagon behavior and do not advertise Vulkan as OpenCL.
Only English source translations change, consistent with AGENTS.md; other
locales fall back to English until Weblate supplies translations.

Verify controls, persistence, unavailable-device fallback and legacy paths with
focused settings/store tests, typecheck and lint. Build one experimental APK and
verify its identity, signature, CPU/Vulkan core and JNI before separately asking
for installation approval. On-device Vulkan selection, actual offload, fallback
and a matching Gemma benchmark remain separate acceptance checks.

### Capturing observed offload and throughput

The stage7 log currently records selected device and the layer parameter; neither
is an independent measurement of actual offloaded layers. The pinned llama.cpp
emits `load_tensors: offloaded N/M layers to GPU` during model loading. llama.rn
already exposes `toggleNativeLog` and `addNativeLogListener`; the repository's
benchmark runner uses them for native diagnostics. For a later diagnostic change,
attach a bounded listener only around the experimental model load, capture the
offload line and relevant device-buffer lines, then disable native logging and
remove the listener in a `finally` path. Do not log prompts or model contents.

Native logging is process-global; model initialization must remain under the
existing context mutex, and the existing benchmark ownership gate must prevent
concurrent logger owners. If logging or parsing fails, keep the actual offload
count unknown rather than inventing it or blocking CPU fallback. Native callbacks
are queued asynchronously, so verify delivery order on-device. A CPU retry must
not display offload numbers captured from a failed Vulkan attempt as active.

Prompt and generation rates can be recorded from the completion result's existing
timings and from the built-in benchmark result; log numeric measurements without
prompt text. Native signals and device hangs remain outside in-process retry.

### API24 loader compatibility fix

The pinned backend contained three direct C calls to
`vkGetPhysicalDeviceFeatures2` despite otherwise using Vulkan-Hpp's dynamic
dispatcher. NDK r27d's arm64 API24 `libvulkan.so` stub does not export that
symbol; its API28 stub does. Keep the established minSdk and route those calls
through the existing initialized dispatcher instead. A null function pointer
throws through the existing backend registration error path before device
enumeration. `scripts/android-vulkan/ggml-vulkan-loader.patch` records the exact
change, and preparation applies it to the pinned source after copying. Its hash
is recorded in the local preparation manifest. No custom Vulkan loader is added.

This follows the instance-initialization sequence documented by
[Khronos Vulkan-Hpp](https://github.com/KhronosGroup/Vulkan-Hpp/blob/main/docs/Usage.md#extensions--per-device-function-pointers).
The targeted arm64 core subsequently compiled and linked successfully. APK and
device checks are separate; dynamic loading is not proof of driver execution.

Keep the current default CPU device selection and `n_gpu_layers=0` in this stage.
Subsequent stages use existing context/model initialization paths to expose
Auto/CPU/Vulkan and 0/8/16/24/32/All, not a parallel store. Vulkan discovery must
report real API, device and driver values. CPU retry must release a failed GPU
context, retry once with CPU devices/layers 0, and retain the first failure reason.
C++ exception recovery alone cannot catch process termination, device hangs or
native signals; device testing must establish the usable failure boundary.

First device workload: Gemma 3 4B, context 4096, batch 256, ubatch 128, Flash
Attention off. Record backend, actual GPU layers, model load time, prompt and
generation tokens/s and fallback reason. Twelve GB physical RAM is not the
available allocation budget; raise offload gradually after CPU measurements.

Rollback is omission of the Vulkan opt-in and use of the unchanged production
flavor, or a forward revert of experimental commits. Preserve the successful
baseline APK/hash. Do not rewrite history, alter official signatures or disable
security checks. No performance claim is made by this design.

### Isolated integer-dot shader experiment

The G925 physical-device property reports accelerated packed signed 4x8 dot
product. The confirmed NDK27 host `glslc` rejects the pinned feature shader;
NDK28's separate host compiler does as well. An isolated official LunarG SDK
1.4.363.0 host `glslc` (archive SHA256
`94A82D378F7A5E3E54C9DB7D2FB7016AF136E14AC0A18DBF0F2F67A36352D141`,
executable SHA256
`644FE20877B3F54BC8EC7B421632DB56F04555F3251BD053919D87E157AD856F`)
passes the pinned feature test and builds a representative Q4_K shader with
packed `OpSDot`; `spirv-val` passes. This is host evidence only.

Use a separate, explicit Gradle property carrying the host compiler path. If
omitted, retain the established Vulkan build unchanged. If supplied, require
the Vulkan experiment, validate the executable SHA256 and feature test, and
forward the property to CMake as a configuration argument so Gradle can
distinguish its native build directory. Define
`GGML_VULKAN_INTEGER_DOT_GLSLC_SUPPORT` in both the actual core and the host
shader generator, while leaving all other optional shader extensions disabled.
Do not alter target NDK, headers, llama.cpp revision, API level, CPU backend,
security settings, signing, or the already archived APK. Record a candidate
build separately, check actual compile flags and shader symbols, validate APK
and ask separately before installing it. Compare matching CPU and Vulkan
benchmarks and output correctness on device; an accelerated hardware property
does not prove a speedup or correct output.
