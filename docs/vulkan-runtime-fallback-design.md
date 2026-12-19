# Recoverable Vulkan errors during generation

**Implementation update, 2026-11-09:** recovery now handles the structured
fatal normal-text decode error in an active Vulkan context. It waits for the
generation lease, checks the model and user intent, releases the old context
and initializes CPU once without replaying partial output. Unit and integration
tests cover cancellation, release failure, stale selection and lease ordering.
APK build and ordinary Vulkan chat smoke have passed; stage18 also passed
chat -> benchmark -> chat on 2026-11-14. Controlled device failure validation
is pending. Other native
error paths, process termination and a hung driver remain outside this path.
The analysis below describes the state before implementation.

## Controlled device validation plan, 2026-11-14

Use a separate E2E debug package, synthetic prompts and the existing generation
lease and automation bridge. Avoid OOM, deliberate driver crashes, privileged
input injection or changes to phone security. Do not add a failure trigger to
the normal experimental or production UI.

Proposed trace:

1. Load the verified Gemma fixture through ModelStore with Vulkan/All; assert
   actual Vulkan device and GPU context, not just saved preferences.
2. Acquire the existing generation lease and perform a bounded real GPU
   completion. An E2E-only wrapper can then throw one explicitly labelled
   synthetic `RNLLAMA_FATAL_DECODE status=-3` from that context's completion
   boundary. Count partial events without recording their text.
3. Assert the error reaches the caller, no duplicate native request is made,
   and the context is not released before the lease ends. End the lease in
   finally, then await recovery using a bounded observation of existing store
   state. A timeout reports failure; it must not force-release active native
   work.
4. Verify exactly one replacement context, CPU selection, zero GPU layers,
   preserved model/configuration and a retained explicitly synthetic fallback
   reason. Run a short real CPU completion through a fresh lease. This proves
   application recovery after an injected reported error, not a real GPU
   driver failure or native fatal-error propagation.
5. Release the test context normally and write a bounded JSON result inside
   the E2E app sandbox. Keep chat history and official/experimental app data
   outside the test package untouched.

Before implementation, reconcile this with the existing Gradle guard, which
currently permits Vulkan only for `assembleVulkanDebug`. Any additional E2E
debug target needs explicit package/variant/ABI/build-environment checks;
retain the existing guards for other invocations. Preserve `__E2E__` gating,
restricted-import rules and production-bundle marker checks. Verify that the
new test marker is absent from the ordinary app artifact. No guard has been
changed and no test trigger has been implemented by this design update.

Acceptance includes a unit/integration case for every probe phase, duplicate
start rejection, cleanup, failure and timeout, plus actual device evidence.
The existing cancellation/release/stale-selection tests remain required.
Native fatal-error propagation and real process abort/hang require separate
evidence; do not mark those passed from this synthetic test.

The current experimental fallback retries CPU for a recoverable initialization
failure or an inactive GPU context. It does not recover an error returned by
`LlamaContext.completion` after the model has loaded. Native signals, process
termination and an indefinitely blocked GPU driver cannot be caught by a
JavaScript retry. A complete device validation must distinguish these cases.

## Constraints in the existing architecture

- `GenerationSlot` grants a single lease. `useChatSession` and
  `useStructuredOutput` hold it until their `finally` blocks call `end()`.
- `ModelStore._releaseContextInternal()` calls `generationSlot.abortActive()`
  and waits for the active lease to end, under the context operation mutex.
  Awaiting `releaseContext()` or `initContext()` inside the same engine's
  completion catch would deadlock: the lease cannot end until that catch
  returns. A recovery design must not create that cycle.
- A stream may already contain visible text, reasoning or tool calls. Silently
  retrying the same request on CPU after delivering partial events can duplicate
  output or side effects. Cancellation, user-initiated stop and unrelated model
  errors must not trigger GPU fallback.
- A reload can race a user selecting another model, changing backend, deleting a
  model, entering benchmark mode or stopping generation. The existing context
  mutex, active context identity and selection revision are authoritative.
  Recovery must not resurrect a stale model or overwrite a later choice.
- CPU initialization must use explicit CPU device selection and zero GPU
  layers, preserve multimodal/draft settings where supported, require successful
  release before creating another context, and retain a useful fallback reason.

## Candidate approach to validate before implementing

1. Define a conservative classifier for recoverable, reported Vulkan runtime
   failures using actual error forms exposed by the pinned native bridge. Do not
   assume every exception on a Vulkan context originates in Vulkan.
2. Record failure against the exact context and selection revision. Arrange
   context recovery after the active lease has ended and serialize it with the
   existing context operation mutex; do not await lease drainage from inside the
   failing completion. Reject or ignore stale recovery requests.
3. Preserve partial output and surface the failure. Automatically restore the
   model on CPU for subsequent requests. Only consider retrying the same request
   when no user-visible stream/tool side effects have occurred, cancellation has
   not occurred, and existing ownership semantics permit it; otherwise avoid
   replay. Verify this behavior with tests, not merely by design.
4. Test initialization failure, runtime failure before and after output,
   cancellation, release failure, concurrent model switch, benchmark ownership,
   and exactly one CPU recovery. Device test must use a controlled recoverable
   failure without intentionally causing an OOM, hang or security change.

No implementation or runtime guarantee is claimed by this design. The
integer-dot APK's short in-app benchmark has completed; broader correctness and
standalone teardown `SIGABRT` investigation remain pending independently.

## Pinned bridge observation

The pinned `rn-completion.cpp` normal text path checks the return from
`llama_decode`, logs a failure, sets `has_next_token = false`, and returns its
result after trimming unwritten tokens. It does not necessarily throw a
JavaScript exception that identifies a Vulkan fault. The benchmark path also
handles decode errors separately. Therefore a JavaScript-only exception matcher
cannot satisfy the broader runtime fallback requirement and could misclassify a
truncated result as successful. The precise failure reason and whether the
backend is responsible need a structured, cancellation-aware native signal
before recovery can be attempted. Preserve existing abort, context-full,
multimodal and speculative decoding behavior when designing that signal.

The pinned `llama.h` documents decode results separately: `1` is no KV slot,
`2` is aborted, `-1` is invalid batch and values below `-1` are fatal; the
context code maps `GGML_STATUS_FAILED` to `-3`. Even `-3` on a Vulkan-enabled
context does not by itself prove which scheduled backend failed. A structured
signal should preserve the code and context, avoid labelling it as a proven GPU
driver fault, and must never turn a normal abort or KV-capacity warning into a
GPU fallback. Exact recovery and classification remain to be implemented and
tested.
