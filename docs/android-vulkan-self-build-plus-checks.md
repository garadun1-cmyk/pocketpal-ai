# Self-build Plus regression

Scope: the personal Android Vulkan build wrapper and APK verifier. Existing
Plus, purchase, voice and Babel implementations remain unchanged. This is a
build-configuration fix using the upstream contract in CONTRIBUTING.md.
No production entitlement, purchase validation or security check changes.

Baseline: the user reported a voice Plus teaser in the latest test app.
`build-logs/recovery-probe-2026-11-14/plus-self-build-baseline.json` confirms
`PLUS_STORE_GATE_ON` in Probe 57995F73 and its absence in ordinary 7C2B5903.
The screenshot's foreground package was not independently confirmed.
`E2E_BUILD=true` defaults to a gated build unless `PLUS_STORE_GATE=false`.

Acceptance criteria:

- Both personal build variants explicitly bundle with PLUS_STORE_GATE=false,
  regardless of an inherited shell setting. Record the value in build metadata.
- The APK verifier rejects a personal Vulkan APK containing the store-gate marker;
  generic online E2E verification retains its existing behavior.
- Bundled flags and existing voice UI tests prove free local feature access
  without a purchase. Official store behavior is preserved.
- The final APK retains its existing native reference, CPU/Vulkan backends,
  package, signing and variant-specific network isolation checks.
- A device check of the final artifact remains required before claiming the
  reported screen is fixed on the phone. Voice ASR/TTS/model setup and hardware
  requirements still apply; unfinished upstream features are not made functional
  by the Plus build flag.

Risk: high because this concerns a feature-access build flag. The change uses
the documented self-build configuration and does not alter purchase handling.
Rollback: retain the previously installed APK and separately archived Probe;
never reinstall without the user's artifact-specific approval.

Function and process inventory (before validation):

| ID | Symbol/process | Contract and branches | Validation | Status |
| --- | --- | --- | --- | --- |
| SB1 | build-experiment.ps1 top-level variant setup | Ordinary/recovery set free Plus even if inherited true; existing E2E flags retained | Parsed wrapper/Babel6 cases passed; actual recovery build metadata false and APK free verified | passed |
| SB2 | verify-apk.ps1 top-level bundle validation | Reject gated personal APK; accept ungated; preserve online E2E distinction | Known gated57995F73 rejected; current ordinary E0FD500C and Probe5817487A accepted with native reference | passed |
| SB3 | babel.config.js cache callback and configuration export (unchanged) | E2E default gated, explicit false free, cache distinguishes flags | __tests__/babel.config.test.js | passed |
| SB4 | isPlusUnlocked/isPlusAvailable/openPlus (unchanged) | Free build opens features without purchase UI | services/plus gate tests | passed |
| SB5 | VoiceModeStore.isUnlocked / entitlement source (unchanged) | Free voice unlocked with no purchase; explicit test override retained | VoiceModeStore tests | passed |
| SB6 | ChatScreen voice button handler (unchanged) | Free build opens voice setup rather than teaser | ChatScreen.voiceMode tests | passed |

PowerShell top-level processes are not assigned invented function-coverage
percentages. This table is a scoped behavior map, not a full inventory or 100%
coverage claim for unchanged ChatScreen, purchase or voice modules.

UI inventory (existing controls; no UI source changes):

| ID | Screen/control | Action/assertion | Status |
| --- | --- | --- | --- |
| SU1 | Chat voice-mode-button, free build | Press with no purchase; no voice-mode-lock or voice-teaser; setup opens; no paywall request | passed (component automation) |
| SU2 | Chat voice-mode-button, gated build | Existing locked/owned regression assertions retained | passed (component automation) |
| SU3 | Physical Android voice entry, final personal APK E0FD500C | User pressed exact voice button; host screenshot confirms Whisper Base setup, no Get Plus | passed (manual device), device automation not run |

No real payment is executed. A build or absent marker alone does not prove a
working voice conversation. This task is additive to the existing recovery,
original stage 9 and later performance sequence.

Validation observed 2026-11-14T22:56Z:

- Four existing suites /71 cases passed, including automated voice button
  assertions. Command exit1: repository-default whole-source60% coverage gate
  failed for this focused selection (statement9.44%, branch4.06%, function5.50%,
  line9.56%). This is not a green full-suite gate. No threshold/config changed.
- Unchanged gate.ts:8/8 functions,26/26 statements,15/15 branches executed;
  VoiceModeStore:14/14,28/28,12/12; entitlement:2/2 functions,3/3 statements,
  no branches. Full ChatScreen:11/26 functions,56/108 statements,30/70 branches.
  These whole-file counts are retained; this run is not full ChatScreen coverage.
- Evidence: self-build-plus-jest.log, self-build-plus-test-result.json and
  self-build-plus-coverage-final.json under build-logs/recovery-probe-2026-11-14/.
- Actual parsed wrapper settings and real Babel configuration:6/6 combinations
  of ordinary/recovery and inherited unset/true/false passed. This does not
  substitute for building the final APK.
- Physical voice setup/session and final artifact gates remain not run.

Artifact regression checks: the updated verifier rejected gated Probe57995F73
with the expected Plus-specific reason and accepted archived ordinary7C2B5903
at22:59:08 UTC with Plus marker absent, INTERNET retained, matching certificate
and native reference. Evidence: plus-gated-negative-result.json and
plus-ungated-positive-check/result.json. The historical positive result does
not replace verification of the current build.

Final ordinary APK E0FD500C passed the updated verifier23:04:22 UTC: Plus marker
absent, INTERNET retained, no Probe marker, same certificate and exact a012
native reference. Its build started before the explicit wrapper flag change;
actual bundled free mode was checked, not assumed from the environment.
A fresh Probe is now building from e529604 with PLUS_STORE_GATE=false recorded
in current-build.json. No new artifact has been installed.

Physical E0FD500C check23:11 UTC: exact approved APK installed via ordinary
adb install -r; installed baseAPK SHA matched. Cold launch671ms, PID31685 alive.
User pressed the actual voice-mode button; host inspected
ordinary-E0FD500C-voice-confirmed.png showing ASR setup Whisper Base82MB,
Download/Cancel and no Get Plus teaser. Earlier screenshot was the Pal/model
selector and was not accepted as voice evidence. No microphone permission or
asset download was forced. Full ASR/TTS conversation remains not run.
Device activation was manual (Xiaomi event injection unavailable); automatic
component assertions passed, but no full physical UI automation claim is made.
UID-scoped logcat exit0 returned only2 header lines and zero filtered events;
the empty capture does not establish a native model load or long-term stability.
Phone returned to user; fresh availability required for another GPU test.

Corrected Probe5817487A finished23:15:24 UTC, exit0, BUILD SUCCESSFUL in10m3s,
source e529604, actual wrapper metadata PLUS_STORE_GATE=false. Strict verifier
passed23:15:51 UTC: no store-gate marker, recovery marker present, offline demo
isolation retained, same signature/CPU/Vulkan/integer-dot/a012 reference.
Archived copy SHA verified. It has not been installed; fresh exact-hash approval
is required. Existing ordinary E0FD500C access result remains unchanged.
