# Android build environment audit

Audited on 2026-11-07. Scope: repository protection and environment audit
(stages 0 and 1). No APK build or Vulkan integration was performed.

## Repository

- Upstream: `https://github.com/a-ghorbani/pocketpal-ai.git`.
- Base commit: `34f561bf8cdcf63b85ecaa58a535541bd07dd3ff` (`main`, 2026-11-06).
- Working branch: `feature/android-vulkan`.
- The downloaded source directory initially had no `.git`. A shallow copy of
  upstream `main` was obtained separately. Comparing its tree to the existing
  sources produced no differences; its `.git` was then moved into the project.
- Before the stage 0 changes, `git status --short --branch` reported a clean tree.

## Versions declared by the project

| Component | Observed value | Source |
| --- | --- | --- |
| PocketPal | 1.22.1; Android version code 159 | `package.json`, `android/app/build.gradle` |
| React Native | 0.87.1 | `package.json`, `yarn.lock` |
| llama.rn | 0.13.0-rc.9 | `package.json`, `yarn.lock`, package's `package.json` |
| llama.cpp | v0.8.0; build 11960; commit `8642541b255bfb5dc39cd351a178be09013a55d6` | llama.rn `vendor/VERSIONS`, `src/version.ts` |
| Package manager | Yarn Classic 1.22.22 | `package.json` `packageManager` |
| Node.js | 22.21.0 in `.nvmrc` and CI; engine constraint `>=22.21.0` | `.nvmrc`, `package.json`, `.github/workflows/ci.yml` |
| JDK | CI uses Temurin 17 | `.github/workflows/ci.yml` |
| Gradle Wrapper | 9.4.1 | `android/gradle/wrapper/gradle-wrapper.properties` |
| AGP | React Native Gradle plugin pins 9.2.1 | `node_modules/@react-native/gradle-plugin/gradle/libs.versions.toml` |
| Kotlin Android plugin | 2.2.0 | `android/build.gradle` |
| Build Tools | 37.0.0 | `android/build.gradle` |
| compileSdk / targetSdk / minSdk | 37 / 36 / 24 | `android/build.gradle` |
| NDK | 27.3.13750724 | `android/build.gradle` |
| CMake | No exact version pinned in the app; app requires at least 3.13, llama.rn JNI at least 3.10, its core at least 3.12 | `android/app/src/main/jni/CMakeLists.txt`, llama.rn `android/src/main/CMakeLists.txt`, `android/src/main/rnllama/CMakeLists.txt` |
| Android ABIs | arm64-v8a, x86_64 | `android/gradle.properties`, `android/app/build.gradle` |

The root AGP dependency has no explicit version. The llama.rn subproject also
declares AGP 7.2.1 in its own buildscript. The versions above are declarations;
Gradle dependency resolution for an application build has not been executed.
Gradle's embedded Kotlin reported by `--version` is 2.3.0, separate from the
project's Kotlin Android plugin 2.2.0.

## Tools actually checked

The checks below used Windows 11 amd64 with this session environment:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned -Force
. "$env:LOCALAPPDATA\PocketPalTools\env.ps1"
```

The execution policy setting applies only to that PowerShell process. A
`PocketPalTools\env.cmd` file is also available for Command Prompt. Tools were
installed under the user's local application directory, outside this repository.

| Check | Actual result |
| --- | --- |
| `git --version` | 2.56.0.windows.4 |
| `node --version` | v22.21.0 |
| `npm.cmd --version` | 10.9.4 |
| `yarn.cmd --version` | 1.22.22 |
| `java -version` | Temurin OpenJDK 17.0.21+9 |
| `javac -version` | 17.0.21 |
| `adb version` | Android Debug Bridge 1.0.41; platform-tools 37.0.1-15733141 |
| `Get-Command cmake -ErrorAction SilentlyContinue` | Not found; `cmake/3.22.1/bin/cmake.exe` is absent |
| `android\gradlew.bat --version` | Gradle 9.4.1; Launcher JVM 17.0.21; no APK task executed |
| Command-line Tools 19.0 `sdkmanager.bat --version` | 19.0 |
| Command-line Tools 23.0 `sdkmanager.bat --version` | Android CLI 1.1.16717390 |

Local paths checked:

```text
Git:          %LOCALAPPDATA%\Programs\Git
Node:         %LOCALAPPDATA%\PocketPalTools\node-v22.21.0-win-x64
Yarn:         %LOCALAPPDATA%\PocketPalTools\yarn\node_modules\.bin
JAVA_HOME:    %LOCALAPPDATA%\PocketPalTools\jdk-17.0.21+9
ANDROID_HOME: %LOCALAPPDATA%\PocketPalTools\android-sdk
```

## Incomplete installations

Tool and JavaScript dependency installations were started under the preceding
request, before the stages 0/1-only instructions arrived. Remaining installer
processes, including the root `patch-package` process, were stopped after those
instructions. Downloaded files and caches were preserved.

- Android platform-tools is installed and `adb version` succeeds.
- Platform 37.0, Build Tools 37.0.0, NDK 27.3.13750724 and CMake 3.22.1 are not
  verified installed. Their expected package metadata or executable files are
  absent. Downloads or partial extraction do not establish installation success.
- The current Google Android CLI catalog names the API 37 package
  `platforms/android-37.0`. The Java SDK Manager 19.0 did not find the older
  requested name `platforms;android-37`.
- `node_modules` exists and llama.rn's package metadata and relevant sources
  are readable, but the installation was interrupted and `.yarn-integrity` is
  absent. Completion of all lifecycle scripts and patch application is unverified.
- No exact CMake version is specified by the app. Version 3.22.1 was selected for
  the preceding tool installation attempt; it is not a newly added project pin.
- Git commit author name and email are not configured in this environment.

Checks of SDK package metadata and binaries:

```powershell
Test-Path "$env:ANDROID_HOME\platform-tools\adb.exe"
Test-Path "$env:ANDROID_HOME\platforms\android-37.0\source.properties"
Test-Path "$env:ANDROID_HOME\platforms\android-37.0\package.xml"
Test-Path "$env:ANDROID_HOME\build-tools\37.0.0\source.properties"
Test-Path "$env:ANDROID_HOME\ndk\27.3.13750724\source.properties"
Test-Path "$env:ANDROID_HOME\ndk\27.3.13750724\toolchains\llvm\prebuilt\windows-x86_64\bin\clang.exe"
Test-Path "$env:ANDROID_HOME\cmake\3.22.1\bin\cmake.exe"
Test-Path node_modules/.yarn-integrity
```

## Existing inference integration

| Responsibility | Confirmed location and behavior |
| --- | --- |
| GPU layer setting | `src/store/ModelStore.ts`: `contextInitParams`, `setNGPULayers`, `getEffectiveContextInitParams` |
| Device selection | `src/utils/deviceSelection.ts`: `getAvailableDevices`, `getDeviceOptions`, `resolveDeviceSelection`; `ModelStore.setDevices` saves the selected devices |
| Android CPU normalization | `resolveDeviceSelection` maps missing/empty devices and explicit CPU to `devices: ['CPU']`, `n_gpu_layers: 0`; an unavailable HTP selection also resolves to CPU |
| Backend classification | `src/utils/flashAttnCompatibility.ts`: `inferBackendType`; its current `BackendType` union has no Vulkan value and Android GPU devices are classified as OpenCL |
| Hardware gating | `src/utils/deviceCapabilities.ts`: Android OpenCL support checks Adreno, i8mm and dotprod |
| Context creation | `src/store/ModelStore.ts`: `initContext` calls `initLlama` with effective context settings |
| TypeScript/native entry | llama.rn `src/index.ts`: `initLlama` calls the JSI `llamaInitContext` function |
| Native parameter parsing | llama.rn `cpp/jsi/JSIParams.cpp`: `n_gpu_layers` is read into `common_params.n_gpu_layers`; `cpp/jsi/RNLlamaJSI.cpp` implements context initialization |
| Model settings UI | `src/screens/SettingsScreen/SettingsScreen.tsx`: device options, GPU layers, context, batch, ubatch, Flash Attention |
| Android library selection | llama.rn `android/src/main/java/com/rnllama/RNLlama.java`: selects CPU feature variants and the combined Hexagon/OpenCL variant when its checks pass |
| Native builds | llama.rn `android/build.gradle`, `android/src/main/CMakeLists.txt`, `android/src/main/rnllama/CMakeLists.txt`, `cmake/rnllama-sources.cmake` |

The existing Android core builds include CPU (`GGML_USE_CPU`), an OpenCL variant
with Adreno kernels, and conditional Hexagon support. Hexagon requires its SDK
and generated/prebuilt components. llama.rn's `android/gradle.properties` sets
`rnllamaBuildFromSource=true`. No Vulkan build is configured in this Android
integration. The npm package's file exclusions omit `ggml-vulkan`; that directory
is absent from the locally available package. A mention of Vulkan in a comment
does not establish that the backend is built or available at runtime.

The repository uses `patch-package` 8.0.1 through `scripts/postinstall.sh`, which
runs `npx patch-package --error-on-fail` and prepares additional OpenCL headers.
Its existing patches are:

- `@fugood+react-native-audio-pcm-stream+1.1.4.patch`
- `@nozbe+watermelondb+0.28.0.patch`
- `llama.rn+0.13.0-rc.9.patch`
- `onnxruntime-react-native+1.24.3.patch`
- `react-native-image-viewing+0.2.2.patch`
- `react-native-paper+5.15.3.patch`
- `whisper.rn+0.7.4.patch`

No application source, dependency version, lockfile, release signing
configuration or iOS code was changed during stages 0/1. Local ignored `.env`
and CI-style `android/app/google-services.json` had already been prepared under
the preceding request; they are not production service credentials.

## Audit verification

```powershell
git status --short --branch
git diff --check
git diff --name-only
git check-ignore --no-index node_modules/probe android/.gradle/probe android/.cxx/probe android/app/build/probe probe.apk probe.aab probe.gguf build-log.txt adb-logcat.txt vulkan-pipeline-cache.bin android/local.properties release.keystore release.jks probe.token .env android/app/google-services.json
```

## Subsequent environment preparation

The user subsequently gave explicit `CONTINUE` authorization for dependency
installation, builds and later stages without intermediate pauses, until user
action is required. The stage 0/1 observations above describe that earlier audit.

Checks performed after resuming:

- NDK `source.properties` reports 27.3.13750724 (r27d).
- Build Tools `source.properties` reports 37.0.0.
- The installed platform's `package.xml` identifies `platforms;android-37.0`, API
  37.0, revision 2. `android.jar` exists; this platform has no `source.properties`.
- `cmake --version` reports `3.22.1-g37088a8-dirty` from the Google SDK package.
- Official Python 3.12.10 embeddable Windows x64 was installed for llama.rn's
  existing `find_package(Python3 REQUIRED)`. Its executable's Authenticode status
  was `Valid`, signed by the Python Software Foundation; `python --version`
  reports 3.12.10.
- The interrupted platform-tools directory had only `package.xml`. Its binaries
  were restored from Google's `platform-tools_r37.0.2-win.zip`, verified against
  the official catalog's SHA1. `adb version` now reports
  `1.0.41`, `37.0.2-16765528`.
- The reversible `subst P:` mapping points to this workspace to provide a short
  path for Windows Android/CMake tools. It does not copy or overwrite sources.
- During baseline configuration, Gradle installed NDK 28.2.13676358 (r28c) while
  configuring `@pocketpalai/react-native-speech`. Its `android/build.gradle` does
  not specify `ndkVersion` and explicitly sets CMake 3.22.1. The app and llama.rn
  still specify NDK 27.3.13750724; no dependency version was changed.

## Successful original Android debug build

The unchanged application sources built successfully on 2026-11-07 with:

```powershell
# Working directory: P:\android
.\gradlew.bat assembleProdDebug --no-daemon --max-workers=2 --console=plain "-Dorg.gradle.jvmargs=-Xmx2048m -XX:MaxMetaspaceSize=512m -Djava.net.useSystemProxies=true"
```

Result: exit code 0, `BUILD SUCCESSFUL in 1h 20m 50s`, 918 actionable tasks
(908 executed, 10 up-to-date). Full log: `build-logs/baseline-debug.log`.
The earlier network failure is preserved in `baseline-debug-attempt1.log`.

| Artifact check | Observed result |
| --- | --- |
| APK | `android/app/build/outputs/apk/prod/debug/app-prod-debug.apk` |
| Size | 379,917,715 bytes (362.32 MiB) |
| SHA-256 | `CF0CD9ABBA7F457E1F502002C3FDEAD99E9B1F26FDD6CC74958A9B40F9AA743F` |
| applicationId | `com.pocketpalai` |
| Version | 1.22.1 / 159 |
| ABIs in the APK | arm64-v8a, x86_64 |
| Signature | `apksigner verify` succeeded; APK Signature Scheme v2 |
| Signer | Existing Android Debug certificate |
| Certificate SHA-256 | `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` |

The APK manifest was inspected with Build Tools 37.0.0 `aapt2 dump badging`.
NDK 27.3.13750724 `llvm-readelf --dyn-syms --wide` confirmed defined
`ggml_backend_cpu_reg` and `rnllama_patch_abort_v3` symbols in the arm64
`librnllama_v8_2_dotprod_i8mm.so`. The existing combined Hexagon/OpenCL-named
library additionally defines `ggml_backend_opencl_reg`. Neither inspected core
defines `ggml_backend_vk_reg`; Vulkan has not yet been added. Hexagon was
not compiled on this host because its SDK is absent, as reported by the build.

Verification commands:

```powershell
Get-FileHash android/app/build/outputs/apk/prod/debug/app-prod-debug.apk -Algorithm SHA256
& "$env:ANDROID_HOME\build-tools\37.0.0\apksigner.bat" verify --verbose --print-certs P:\android\app\build\outputs\apk\prod\debug\app-prod-debug.apk
& "$env:ANDROID_HOME\build-tools\37.0.0\aapt2.exe" dump badging P:\android\app\build\outputs\apk\prod\debug\app-prod-debug.apk
& "$env:ANDROID_HOME\ndk\27.3.13750724\toolchains\llvm\prebuilt\windows-x86_64\bin\llvm-readelf.exe" --dyn-syms --wide build-logs/baseline-elf/librnllama_v8_2_dotprod_i8mm.so
```

For that baseline build, application sources, package versions, lockfile and
signing configuration were unchanged from the original main snapshot. The baseline APK was not installed;
physical-device behavior and Vulkan hardware support remain unverified. The
separate experimental applicationId was implemented in stage 5 below.

## Experimental Vulkan build (stage 5 PASS)

Design: [android-vulkan-design.md](android-vulkan-design.md). The APK build and
artifact checks passed. Device execution and acceleration remain unverified.

Host tool: portable LLVM-MinGW 20241217, clang 19.1.6, from
`https://github.com/mstorsjo/llvm-mingw/releases/download/20241217/llvm-mingw-20241217-ucrt-x86_64.zip`.
Archive size 149273202 bytes; observed SHA-256
`F4F3AD8616C4183CE7B0D72DF634400945B41EA9816145FC2430DF6003455DB7`.
Extract under `%LOCALAPPDATA%\PocketPalTools`. A static C++17 compilation and
execution probe passed. This tool is only for the Windows shader generator;
Android code still uses the confirmed NDK compiler.

NDK r27d glslc reports shaderc v2022.3 / spirv-tools v2022.4 / glslang ndk-r26c.
Its actual `integer_dot.comp` feature test failed (extension unsupported), so the
initial experiment disables integer-dot and cooperative-matrix shader macros.
No NDK upgrade was made. Vulkan and SPIR-V header/source pins are recorded in the
preparation script; no desktop Vulkan loader or driver is packaged.

With the existing source-build dependency patches installed:

```powershell
# Workspace root, after loading PocketPalTools/env.ps1
node scripts/prepare-android-vulkan.js
# Working directory: P:\android
.\gradlew.bat assembleVulkanDebug -PrnllamaVulkan=true -PrnllamaBuildFromSource=true -PreactNativeArchitectures=arm64-v8a --no-daemon --max-workers=2 --console=plain "-Dorg.gradle.jvmargs=-Xmx2048m -XX:MaxMetaspaceSize=512m -Djava.net.useSystemProxies=true"
```

The preparation script checks exact cached Git commits and the vendored API
header before copying omitted sources into ignored node_modules. CRLF/LF
differences are normalized for this header identity check. The restricted
execution sandbox returned EPERM for Node spawning the host compiler; the same
authorized preparation succeeded with sandbox escalation. Windows security
settings were not changed.

Full experimental build output: `build-logs/vulkan-native-build.log`.
The debug applicationId is `com.pocketpalai.vulkan`; the opt-in is restricted
to the explicit experimental debug task and arm64 property. Local ignored debug
Firebase configuration includes a client for this package so the existing
Google Services validation remains enabled. Real Firebase service behavior has
not been tested with that local configuration.

### Successful experimental APK

The command above exited 0: `BUILD SUCCESSFUL in 37m 44s`, 896 actionable tasks
(74 executed, 822 up-to-date). Original failed full-build output was preserved
as `build-logs/vulkan-native-build-attempt1.log` before the successful run reused
`build-logs/vulkan-native-build.log`.

| Check | Verified result |
| --- | --- |
| APK | `android/app/build/outputs/apk/vulkan/debug/app-vulkan-debug.apk` |
| Size | 272,354,141 bytes (259.74 MiB) |
| SHA-256 | `6DE50352B67A6DC25FF3BC4DE8DC84ED91282D15CE57D2DEF388F82FE692D697` |
| applicationId | `com.pocketpalai.vulkan` |
| Version | 1.22.1 / 159 |
| APK native ABI | arm64-v8a only |
| SDK | min 24, target 36, compile 37 |
| Signature | Valid APK Signature Scheme v2; original debug certificate |
| Certificate SHA-256 | `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` |
| Provider isolation | All seven authorities start with `com.pocketpalai.vulkan.`; no sharedUserId |
| Extracted core | AArch64 ELF64 `librnllama_v8_2_dotprod_i8mm.so` |
| Defined symbols | `ggml_backend_cpu_reg`, `ggml_backend_vk_reg`, `rnllama_patch_abort_v3` |
| Loader | DT_NEEDED `libvulkan.so`; no packaged loader replacement |
| Direct Features2 import | Absent; calls use initialized dynamic dispatcher |
| Optional shader macros | Cooperative-matrix, integer-dot, bfloat16 and float8 feature macros OFF |
| Device execution | Not installed or runtime-verified at this checkpoint |

Verification (load the confirmed environment and keep the existing `P:` mapping):

```powershell
Set-Location P:\
.\scripts\android-vulkan\verify-apk.ps1
```

The verifier checks actual APK entries, manifest providers, signature and
extracted ELF, plus the confirmed arm64 Debug CMake compile-command cache.
Details are saved locally under `build-logs/vulkan-verification/`, including
`result.json`. Its exact applicationId guard also rejected the original APK.

Both dependency patches were independently reapplied to clean source files:
the npm tarball SHA-512 matched `yarn.lock`, all 18 dependency-patch files matched,
and the loader patch matched the compiled source. The complete preparation
workflow then passed twice in an isolated workspace. Its patched C++ output is
normalized to LF, independent of Git autocrlf behavior. The original baseline
APK's SHA-256 was rechecked and remains unchanged.

No UI, runtime offload selection, GPU-layer controls or performance claim is
part of this minimal build checkpoint. Gemma/device/fallback validation belongs
to subsequent stages. Obtain the user's explicit confirmation before installation.

### Read-only device preflight

After the user connected the phone and accepted its USB debugging prompt, ADB
reported `device`. No APK was installed. The official `com.pocketpalai` package
is present; `com.pocketpalai.vulkan` is absent. Device serial and raw command
outputs remain only in ignored local logs.

| Observed property | Result |
| --- | --- |
| Model / manufacturer | 2602BPC18G / Xiaomi |
| SoC platform | MT6991 |
| Android / API / ABI | 16 / 36 / arm64-v8a |
| Kernel page size | 4096 |
| CPU features relevant to loader | asimddp (dotprod), i8mm present |
| Vulkan physical device | Mali-G925-Immortalis MC11 |
| Vulkan API | 1.3.278 |
| Vendor / device ID | 5045 / 3627024400 |
| Driver version (raw) | 205524992 |
| Driver info | `v1.r49p1-03bet0.4505ac1771886c7c25f13653ad4cdff7` |
| Subgroup size | 16 |
| Compute queue | Available (queue flags 23, queue count 2) |
| shaderFloat16 / shaderInt8 | true / true |
| shaderIntegerDotProduct | true |
| bufferDeviceAddress / scalarBlockLayout | true / true |

GPU evidence came from Android's existing `cmd gpu vkjson` service. Promoted
features were read from core12/core13; the JSON also contains legacy extension
aliases with unpopulated fields, which must not override the core feature bits.
Hardware integer-dot support is present, while the confirmed host glslc still
does not support its GLSL extension, so the initial compiled path remains OFF.

This preflight does not establish app startup, compatible ggml Vulkan device
initialization, model offload, fallback, stability or performance. Those require
the subsequent runtime stages and confirmation before APK installation.

## Stage6 installed runtime verification — 2026-11-07T21:57:48.177Z

The approved updated experimental APK SHA2562A2A2D36EA962F0BC724324E5AC8A554A7CDF447F356CB84717DE177D44E6472 was manually installed through the system installer. Installed base hash matched. Ordinary Settings calls reported the physical capabilities above and llama.rn devices Vulkan0(typeigpu) plusCPU; runtime_support.available=true. The official app remained installed. New app JNI query uses the system loader dynamically; extracted core CPU/Vulkan hash unchanged. No model/context/inference or benchmark; this verifies discovery only. Historical preflight statements about absence/installation apply to their original timestamps, not this updated state.
