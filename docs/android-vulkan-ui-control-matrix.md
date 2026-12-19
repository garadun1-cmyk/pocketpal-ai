# Vulkan UI behavior matrix — 2026-11-14

This is a partial traceability matrix for the changed workflows, not an inventory-completeness claim for the entire Settings or Benchmark screens. Initial AST discovery contains129 JSX identifier/handler candidates; rendered/dynamic controls and direct caller/callee scope still need reconciliation. Missing mapping is not an exclusion. Runtime GPU compatibility is a separate physical-device gate.

Automated layer below: React Native Testing Library with mocked native boundaries, `src/screens/SettingsScreen/__tests__/SettingsScreen.test.tsx`. The combined Settings/Benchmark session passed115 tests in2 suites, exit0; evidence: `build-logs/quality-2026-11-14/jest-settings-benchmark-result.json`. This table does not assert native persistence after app restart.

| ID / selector | State and action | Required result assertion | Test / status |
| --- | --- | --- | --- |
| device-option-vulkan | Runtime supports Vulkan; press | Setter receives backend vulkan and default layers8 | `offers Vulkan, Auto and discrete layers while showing detected hardware`, passed |
| device-option-auto | After layers24; press | Setter receives backend auto, layers24 | Same test, passed |
| device-option-cpu | After Auto; press | Setter receives backend cpu, layers24 | Same test, passed |
| vulkan-layers-0 | Vulkan selected, different current value; press | Exactly one additional setter call with numeric0; state updated; checked true | `selects and displays Vulkan GPU layers 0`, passed |
| vulkan-layers-8 | First choose24, then press8 | Exactly one additional setter call with numeric8; state updated; checked true | Parameterized test, passed |
| vulkan-layers-16 | Press16 | Exactly one additional setter call with numeric16; state updated; checked true | Parameterized test, passed |
| vulkan-layers-24 | Press24 | Exactly one additional setter call with numeric24; state updated; checked true | Parameterized test, passed |
| vulkan-layers-32 | Press32 | Exactly one additional setter call with numeric32; state updated; checked true | Parameterized test, passed |
| vulkan-layers-all | PressAll | Exactly one additional setter call with string all; state updated; checked true | Parameterized test, passed |
| device-option-vulkan / unavailable | Loader unavailable; attempt press | Disabled accessibility state, reason shown, no setter call | `disables explicit Vulkan when the loader is unavailable`, passed |
| flash-attention-on | Vulkan enabled; pressOn; switch to OpenCL | On allowed for Vulkan; OpenCL forces off and disablesOn | `allows Flash Attention for Vulkan and keeps OpenCL restricted`, passed |
| Flash Attention Auto / Off controls | Direct activation and assertions for each option | UI/state update and restart persistence | Mapping and execution pending; not run for this matrix |
| Draft model menu | Open and select; long label geometry | Correct model setter; window bounds/ellipsis; close behavior | Existing tests and prior device screenshot available; full per-state mapping pending |
| Benchmark parameters PP / TG / repetitions | Change each input incl bounds and presets | Correct effective native arguments and visible values | Existing component tests available; complete per-control mapping pending |
| Benchmark Start / running / error | Press; reject invalid throughput; retry | No invalid result stored; error visible; duplicate run disabled | BenchmarkScreen suite passed in focused115-test run; includes invalid-result cases and retry assertions |
| Chat → benchmark → chat | User performs same-context physical workflow | Two completed answers; valid pp512/tg128/rep3 result; no reload or decode error | Manual device passed, technical log assertions passed; not UI automation |

Automatic state checks above use mock observable settings. Physical stage18 upgrade retained preferences and model, but this is not automatic per-option restart verification. The full automation gate remains open until discovery, case mapping, missing states and persistence checks are completed.

## Additional test-package label observation - 2026-11-14

Actual probe86D72FF8 APK has application label PocketPal Vulkan Probe but
MainActivity launcher label PocketPal. Separate package/provider sandbox was
verified. Launcher-label clarity remains a minor follow-up for the isolated
test app; no label/UI change was mixed into the offline crash fix.
