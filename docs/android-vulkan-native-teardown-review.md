# Standalone Mali teardown: bounded source review

Reviewed the pinned sources identified by the current compile_commands.json;
no app or native implementation was changed. This is evidence and a test
boundary, not a root-cause fix.

Saved model-logits-crash-filtered.log confirms three older standalone PIDs
aborted in mali-mem-purge, with pthread_mutex_lock on a destroyed mutex and
vendor libGLES_mali.so frames. It does not identify the owner of that mutex or
prove PocketPal crashes. Shell exit0 was insufficient evidence of clean exit.
Removing dlclose did not remove the prior symptom; the diagnostic3-second sleep
changed observations but is not a production fix.

Pinned implementation facts:

- llama.cpp/src/llama.cpp149: llama_backend_free only calls ggml_quantize_free.
  It is not an explicit Vulkan device shutdown API. A printed backend-free
  marker therefore does not prove the driver worker threads stopped.
- llama-context.cpp586: the context destructor synchronizes before releasing
  output buffers. Adding a duplicate synchronization is not a demonstrated fix.
- ggml-vulkan.cpp331/4948 and ggml-vulkan-types.h1321: global vk_instance owns
  cached shared device references. Releasing a model/context does not necessarily
  destroy the Vulkan logical device; successful same-process reuse does not
  exercise all process-global destructors.
- ggml-vulkan.cpp13337 releases a backend context; vk_device_struct destructor
  at16559 separately destroys fences, pools, pipelines, layouts and device.
  These are distinct ownership levels, not interchangeable cleanup calls.
- ggml-backend-reg.cpp176 intentionally avoids unloading dynamically loaded
  backend handles because backend resource/thread teardown is incomplete.
  Our selected CPU/Vulkan core is monolithic; this warning alone is not proof
  that registry unload caused the observed vendor crash.

Current Probe5817487A cold/warm tests verified two model/context cycles in one
live PID with proper application leases/releases and no fresh fatal in captured
technical logs. The probe was force-stopped only after those results. This
does not establish orderly standalone C++ process-exit safety or a real native
failure reaching JavaScript.

Next investigation: preserve the crash and source identities; distinguish
model/context release, cached logical-device destruction and process exit in
an isolated instrumented lifecycle experiment before any production patch.
Do not add a teardown sleep, forced backend unload, destructor bypass or a
driver-fault injection as an assumed fix. A physical experiment requires fresh
phone availability. Real native-error propagation needs its own separately
labelled test; the existing reported-error probe remains explicitly synthetic.

## Native error boundary source check - 2026-11-15

rn-completion.cpp emits RNLLAMA_FATAL_DECODE for decode status<-1 when no abort
was requested. RNLlamaJSI.cpp CompletionScope calls endCompletion on unwind and
ContextClaim owns its busy claim. JSIUtils.cpp catches worker std::exception,
copies the message and schedules JS promise rejection; TaskFinishGuard keeps
task accounting until the JS callback finishes. This source inspection found
no confirmed missing-cleanup bug to patch. It is not physical proof that a real
native fatal-decode error reaches ModelStore recovery. No native changes or
fault injection were made.

Current ordinary E0FD500C and earlier7C2B5903 have identical a012 native core
but different JS bundle SHA (18480004 vs18477052 bytes). Saved component proof:
build-logs/ordinary-stage9-component-lineage.json. Do not equate a matching core
with an identical whole-app test. Resume the original current-app scenario
before further optimization or an unproven native cleanup modification.
