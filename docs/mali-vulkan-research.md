# Mali Vulkan performance investigation

Checked 2026-11-08 against the device results in `vulkan-development-log.md`.

**Later result:** the integer-dot build and in-app benchmark have since been
completed. With the same Fast preset and full GPU offload, prompt/generation
throughput was 32.34/13.59 tokens/s, compared with 5.21/12.25 for the earlier
Vulkan build and 43.73/7.42 for CPU. Each figure is one short three-repeat run;
individual shader execution and sustained performance have not been verified.
The observations and proposed next steps below describe the earlier stage.

- [llama.cpp issue #22682](https://github.com/ggml-org/llama.cpp/issues/22682) reports Vulkan 3.3 prompt / 5.7 generation tokens/s against CPU 35.9 / 25.7 on Mali-G610, RK3588 Linux and panvk. It is tagged `bug-unconfirmed` and `stale`, and was closed as not planned. This is a different GPU, driver, OS and model; it establishes a similar reported symptom, not a diagnosis for our phone. Its reported `GGML_VK_DISABLE_MMVQ=1` result is only one separate experiment, not a proven fix for this build.
- [llama.cpp discussion #9464](https://github.com/ggml-org/llama.cpp/discussions/9464) records a 2024 report of poor Android Mali Vulkan performance. It does not establish a current universal performance characteristic.
- [PR #18493](https://github.com/ggml-org/llama.cpp/pull/18493) proposed Mali-G720-specific tile and precision tuning. The author closed the draft and said it was to be replaced; this does not establish a validated fix for G925, or that the proposed settings are correct for our pinned revision.
- [Discussion #13483](https://github.com/ggml-org/llama.cpp/discussions/13483) describes faster altered Mali tile settings producing incorrect output in a different diffusion workload. Performance tuning must include correctness checks, not just tokens/s.
- [Issue #26921](https://github.com/ggml-org/llama.cpp/issues/26921) reports incorrect Qwen multimodal results on Mali-G925 MC12, with a reporter-described local tile-selection change. It was closed by the reporter; the issue lists no upstream PR. It concerns a different model/workload and does not prove our Gemma output is wrong, but motivates comparing Vulkan and CPU inference correctness.
- Our current adapter `scripts/android-vulkan/rnllama-vulkan.cmake` explicitly disables optional integer-dot shader compilation because the pinned NDK glslc rejected the required GLSL extension. A separate physical-device query now confirms the signed and unsigned packed 4x8 dot products are marked accelerated on this G925; mixed-signedness packed is not. This does not prove that enabling that path would improve this workload. This is a testable hypothesis, not an established root cause.

Our Gemma 3 4B Q4_K_M Fast runs, context 4096, batch 256, ubatch 128, flash attention off, pp128/tg32/pl1/nr3: CPU 43.73/7.42 prompt/generation tokens/s; Vulkan 8 layers 4.76/1.12; 16 layers 4.96/1.54; 24 layers 5.04/1.99. Native logs separately confirm 8/35, 16/35 and 24/35 offloaded on this device. These are short runs, not a thermal soak or proof of cause. Vulkan 32 layers measured 5.16/4.76, and All (native 35/35) measured 5.21/12.25 prompt/generation tokens/s. The All run is faster than CPU at generation but remains much slower at prompt processing; correctness and sustained performance remain unverified.

Next: finish the controlled layer sweep including All if memory permits; compare deterministic CPU and Vulkan outputs or logits; assess shader compiler capabilities and device accelerated properties before considering an isolated integer-dot build. Keep CPU as the practical performance baseline, retain security settings, and require per-APK installation approval.

An isolated LunarG SDK 1.4.363.0 host glslc passed the extension test and compiled/validated a pinned Q4_K integer-dot shader containing packed `OpSDot`; see the development log for hashes. This is host compilation only, not evidence of runtime correctness or speed.
