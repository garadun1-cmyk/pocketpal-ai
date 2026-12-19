# Android Vulkan implementation comparison

Reviewed 2026-11-08. Upstream repositories and their documentation are primary sources, but their claims were not independently tested on our phone. Projects use different models, drivers, architectures and build versions, so throughput figures are not comparable benchmarks.

**Later result:** an opt-in integer-dot build has since been installed and
tested in PocketPal. With full offload, the same Fast preset measured
32.34 prompt and 13.59 generation tokens/s; see the development log for the
configuration, baseline comparison and limitations. The host compiler and
performance descriptions below capture the earlier stage of investigation.

## PocketPal experiment

- `llama.rn` 0.13.0-rc.9 / pinned llama.cpp b11960; React Native and existing store; CPU and Vulkan built into one selected llama.rn core for arm64. Adapter: `scripts/android-vulkan/rnllama-vulkan.cmake`.
- `src/utils/vulkanModelInit.ts` checks runtime capability, selects the named Vulkan device, uses requested layers (`all` becomes -2 in this pinned API), checks reported context device and retries CPU once on initialization failure. The CPU path explicitly disables GPU devices. These checks do not recover from a native process abort, device hang, or every failure during later generation; actual failure fallback on device remains unverified.
- Auto means Vulkan if the capability check passes and layers are nonzero; it does not benchmark backends or select layers based on model size, available memory, prompt length or speed. The settings screen initializes Auto/Vulkan at 8 layers. On our Gemma run 8 was much slower than CPU; full offload 35/35 accelerated generation, while prefill remained slow. Thus capability-based Auto at 8 is a real practical limitation on this device, not evidence that Vulkan is universally slow.
- Physical GPU, API, driver, requested layers, native offload-attempt count, load time, fallback reason, and completion/benchmark rates are logged. Correlate the offload-attempt line with a successful model load; a logged attempt by itself is not proof the resulting context uses the GPU.
- The current host shader compiler is the pinned NDK glslc. Optional integer-dot GLSL path is disabled after a feature probe failed; the device reports accelerated signed packed 4x8 dot products. Its effect on Gemma remains unmeasured. Flash Attention was explicitly off for all comparable runs.

## Other implementations

### PocketLlama Android proof of concept

[PocketLlama README](https://github.com/technobird22/llama-Android-example/blob/main/README.md) describes Kotlin/JNI and llama.cpp with GGUF, user-selected GPU layer count, a model reload after changing that count, and prefill/generation timing. These are the same broad concepts as ours. Its build-time switch allows one GPU backend at a time; its stated target and reported Vulkan issue concern Adreno 830, not our Mali. It uses NDK 29/minSdk 35, so its build choices are not a drop-in change for our pinned NDK27/minSdk24.

### Android dual-backend prebuilt libraries

[llama-android-prebuilt build recipe and JNI example](https://github.com/xentron-bit/llama-android-prebuilt) describe separate CPU, OpenCL and Vulkan shared libraries, NDK r27c, API29 and host `glslc`/Vulkan headers. This contrasts with our existing llama.rn monolithic core and host NDK glslc. Its README explicitly says its Mali/Xclipse coverage is pending physical-device tests; do not treat the backend matrix as validated on our GPU. Its build recipe alone does not establish whether its specific compiler enabled integer-dot shaders.

### LlamaNode Android RPC server

[LlamaNode README](https://github.com/adil-adysh/llama-cpp-android-node/blob/main/README.md) describes a separate Android RPC server with Auto/Vulkan/CPU and a claimed fallback; it reports NDK r28/API28 and a Vulkan SDK 1.4 host shader toolchain. Its stated G715 measurements use Llama 3.2 1B over RPC with caching, not our Gemma 3 4B local app, so comparing the numbers would be misleading. Its README does not establish our error-recovery guarantees or integer-dot configuration. A separate server would be an architecture change, not a drop-in fix.

### llama.cpp upstream

[Upstream build guidance](https://github.com/ggml-org/llama.cpp/blob/master/docs/build.md) supports multiple backends and warns that zero GPU layers alone may still allow some GPU operations. Our explicit CPU device selection addresses that distinction. The relevant build is pinned, so current upstream API behavior must be checked before copying code or flags.

## Concrete next steps

1. Evaluate an isolated, reproducible newer host shader compiler against the exact pinned llama.cpp integer-dot feature test. Preserve the working compiler, dependency versions, CPU backend and package identity; do not infer a speedup from the device capability flag. If a new APK is produced, verify it and obtain separate approval before installation.
2. Consider a model- and memory-aware Auto policy with explicit user control. Our single-device measurements favor All for generation but CPU for prompt processing; a device-specific default needs more repeated model, memory, thermal and correctness coverage. Never assume full offload fits every model.
3. Expand CPU/Vulkan correctness tests beyond the current two prompts and eight greedy tokens, and investigate the standalone test's timing-sensitive teardown SIGABRT. Do not hide it with a production sleep.
4. Test CPU fallback under a controlled recoverable initialization failure on device; never promise recovery from process termination or a hung driver.
