param(
    [string]$ApkPath = 'android/app/build/outputs/apk/vulkan/debug/app-vulkan-debug.apk',
    [ValidateSet('com.pocketpalai.vulkan', 'com.pocketpalai.e2e', 'com.pocketpalai.vulkan.probe')]
    [string]$ApplicationId = 'com.pocketpalai.vulkan',
    [string]$OutputDirectory = 'build-logs/vulkan-verification',
    [ValidatePattern('^(?:[A-Fa-f0-9]{64})?$')]
    [string]$ExpectedCoreSha256 = '',
    [switch]$IntegerDot,
    [switch]$CooperativeMatrix,
    [string]$CompileCommands = 'node_modules/llama.rn/android/.cxx/Debug/4h1f5k61/arm64-v8a/compile_commands.json'
)
$ErrorActionPreference = 'Stop'
if ($CooperativeMatrix -and ($ApplicationId -ne 'com.pocketpalai.vulkan.probe' -or !$IntegerDot)) {
    throw 'Cooperative matrix verification requires the isolated integer-dot Probe'
}
$projectRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$apk = (Resolve-Path -LiteralPath $ApkPath).Path
$logs = Join-Path $projectRoot $OutputDirectory
New-Item -ItemType Directory -Path $logs -Force | Out-Null
$sdk = $env:ANDROID_HOME
if (!$sdk) { throw 'Load the confirmed Android build environment first' }
$readelf = Join-Path $sdk 'ndk/27.3.13750724/toolchains/llvm/prebuilt/windows-x86_64/bin/llvm-readelf.exe'
$aapt = Join-Path $sdk 'build-tools/37.0.0/aapt2.exe'
$signer = Join-Path $sdk 'build-tools/37.0.0/apksigner.bat'
$badging = (& $aapt dump badging $apk | Out-String)
if ($LASTEXITCODE -ne 0 -or !$badging.Contains("package: name='$ApplicationId'")) {
    throw 'Experimental applicationId verification failed'
}
$manifest = (& $aapt dump xmltree $apk --file AndroidManifest.xml | Out-String)
if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect APK provider authorities' }
$authorities = @([regex]::Matches($manifest, ':authorities[^=]*="([^"]+)"') | ForEach-Object { $_.Groups[1].Value.Split(';') })
if (!$authorities.Count) { throw 'Expected application providers are missing from manifest inspection' }
foreach ($authority in $authorities) {
    if (!$authority.StartsWith($ApplicationId + '.', [StringComparison]::Ordinal)) { throw "Provider authority is not isolated to the experiment: $authority" }
}
if ($manifest -match ':sharedUserId') { throw 'Experimental app must use its own sandbox' }
if ($ApplicationId -eq 'com.pocketpalai.vulkan.probe') {
    if ($manifest.Contains('android.permission.INTERNET')) { throw 'Offline probe must not have INTERNET permission' }
    if ($manifest -notmatch ':usesCleartextTraffic[^\r\n]*=(?:false|0x0)(?:\s|$)') {
        throw 'Offline probe must explicitly disable cleartext traffic'
    }
    $resources = (& $aapt dump resources $apk | Out-String)
    if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect offline probe resource configuration' }
    $projectResource = [regex]::Match($resources, '(?m)^\s*resource[^\r\n]*string/project_id[^\r\n]*\r?\n[^\r\n]*')
    if (!$projectResource.Success -or $projectResource.Value -notmatch '"demo-pocketpal-vulkan"') {
        throw 'Offline probe APK must contain the synthetic demo Firebase project'
    }
}
$signature = (& $signer verify --verbose --print-certs $apk | Out-String)
if ($LASTEXITCODE -ne 0) { throw 'APK signature verification failed' }
$expectedCertificate = 'fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c'
if ($signature -notmatch $expectedCertificate) { throw 'APK certificate differs from the confirmed baseline debug certificate' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead($apk)
try {
    $bundleEntry = $zip.GetEntry('assets/index.android.bundle')
    if (!$bundleEntry) { throw 'Expected bundled JavaScript/Hermes artifact is missing' }
    $bundleStream = $bundleEntry.Open()
    $bundleMemory = New-Object IO.MemoryStream
    try { $bundleStream.CopyTo($bundleMemory) } finally { $bundleStream.Dispose() }
    try { $bundleText = [Text.Encoding]::ASCII.GetString($bundleMemory.ToArray()) } finally { $bundleMemory.Dispose() }
    $recoveryProbePresent = $bundleText.Contains('VULKAN_RECOVERY_PROBE')
    if ($recoveryProbePresent -ne ($ApplicationId -ne 'com.pocketpalai.vulkan')) {
        throw 'Recovery probe bundle marker does not match the isolated E2E package'
    }
    $plusStoreGatePresent = $bundleText.Contains('PLUS_STORE_GATE_ON')
    if ($ApplicationId -in @('com.pocketpalai.vulkan', 'com.pocketpalai.vulkan.probe') -and $plusStoreGatePresent) {
        throw 'Personal Vulkan builds must expose free Plus features: bundle with PLUS_STORE_GATE=false'
    }
    $libraries = @($zip.Entries | Where-Object { $_.FullName -match '^lib/[^/]+/[^/]+\.so$' })
    $abis = @($libraries | ForEach-Object { $_.FullName.Split('/')[1] } | Sort-Object -Unique)
    if ($abis.Count -ne 1 -or $abis[0] -ne 'arm64-v8a') { throw ('Unexpected APK ABIs: ' + ($abis -join ', ')) }
    if ($libraries.FullName -match '/libvulkan\.so$') { throw 'APK must use the Android system Vulkan loader' }
    $coreName = 'librnllama_v8_2_dotprod_i8mm.so'
    $entry = $zip.GetEntry("lib/arm64-v8a/$coreName")
    if (!$entry) { throw 'Expected CPU/Vulkan core is missing from the APK' }
    $core = Join-Path $logs $coreName
    $inputStream = $entry.Open()
    $outputStream = [IO.File]::Create($core)
    try { $inputStream.CopyTo($outputStream) } finally { $outputStream.Dispose(); $inputStream.Dispose() }
} finally { $zip.Dispose() }
$coreSha256 = (Get-FileHash -LiteralPath $core -Algorithm SHA256).Hash
if ($ExpectedCoreSha256 -and $coreSha256 -ne $ExpectedCoreSha256) {
    throw "Native core differs from the specified reference: expected $ExpectedCoreSha256, actual $coreSha256"
}
$elfHeader = (& $readelf --file-header $core | Out-String)
if ($LASTEXITCODE -ne 0 -or $elfHeader -notmatch 'AArch64' -or $elfHeader -notmatch 'ELF64') { throw 'Core is not AArch64 ELF64' }
$symbols = (& $readelf --dyn-syms --wide $core | Out-String)
if ($LASTEXITCODE -ne 0) { throw 'Cannot read core symbols' }
foreach ($symbol in @('ggml_backend_cpu_reg', 'ggml_backend_vk_reg', 'rnllama_patch_abort_v3')) {
    $defined = @($symbols -split '\r?\n' | Where-Object { $_ -match ('\s' + [regex]::Escape($symbol) + '(?:@@\S+)?\s*$') -and $_ -notmatch '\sUND\s' })
    if (!$defined.Count) { throw "Missing defined core symbol: $symbol" }
}
if ($symbols -match '\sUND\s+vkGetPhysicalDeviceFeatures2(?:@|\s)') { throw 'Core still directly imports the unavailable API24 symbol' }
$dynamic = (& $readelf --dynamic --wide $core | Out-String)
if ($LASTEXITCODE -ne 0 -or $dynamic -notmatch 'Shared library: \[libvulkan\.so\]') { throw 'Android system Vulkan loader dependency is missing' }
$commandsPath = Join-Path $projectRoot $CompileCommands
$commands = Get-Content -LiteralPath $commandsPath -Raw | ConvertFrom-Json
$vulkanCommands = @($commands | Where-Object { $_.command -match 'rnllama_v8_2_dotprod_i8mm\.dir' -and $_.file -match 'ggml-vulkan\.cpp$' })
if (!$vulkanCommands.Count) { throw 'Cannot verify Vulkan target compile definitions' }
foreach ($command in $vulkanCommands) {
    if ($command.command -notmatch '-DGGML_USE_CPU(?:\s|=)' -or $command.command -notmatch '-DGGML_USE_VULKAN(?:\s|=)') { throw 'CPU/Vulkan compile definition missing' }
    if ($command.command -match '-DGGML_VULKAN_(?:COOPMAT2\w*|BFLOAT16|FLOAT_E2M1|FLOAT_E4M3)_GLSLC_SUPPORT(?:\s|=)') { throw 'Unexpected optional shader extension enabled' }
    $coopmatDefined = $command.command -match '-DGGML_VULKAN_COOPMAT_GLSLC_SUPPORT(?:\s|=)'
    if ($coopmatDefined -ne [bool]$CooperativeMatrix) { throw 'Cooperative matrix definition differs from requested verification mode' }
    $dotDefined = $command.command -match '-DGGML_VULKAN_INTEGER_DOT_GLSLC_SUPPORT(?:\s|=)'
    if ($IntegerDot -and !$dotDefined) { throw 'Expected integer-dot definition missing' }
    if (!$IntegerDot -and $dotDefined) { throw 'Unexpected integer-dot definition in baseline' }
}
$result = [ordered]@{
    verifiedUtc = [DateTime]::UtcNow.ToString('o')
    apkPath = $apk
    bytes = (Get-Item -LiteralPath $apk).Length
    sha256 = (Get-FileHash -LiteralPath $apk -Algorithm SHA256).Hash
    applicationId = $ApplicationId
    recoveryProbePresent = $recoveryProbePresent
    plusStoreGatePresent = $plusStoreGatePresent
    offlineProbe = ($ApplicationId -eq 'com.pocketpalai.vulkan.probe')
    demoProjectVerified = ($ApplicationId -eq 'com.pocketpalai.vulkan.probe')
    internetPermission = $manifest.Contains('android.permission.INTERNET')
    providerAuthorities = $authorities
    abis = $abis
    certificateSha256 = $expectedCertificate
    coreSha256 = $coreSha256
    expectedCoreSha256 = $ExpectedCoreSha256
    cpuAndVulkanDefined = $true
    systemVulkanLoader = $true
    directFeatures2Import = $false
    optionalShaderExtensions = [bool]$IntegerDot
    integerDot = [bool]$IntegerDot
    cooperativeMatrix = [bool]$CooperativeMatrix
    otherOptionalShaderExtensions = $false
    installed = $false
    deviceRuntimeVerified = $false
}
$utf8 = New-Object Text.UTF8Encoding($false)
foreach ($item in @(@('aapt-badging.txt', $badging), @('manifest.txt', $manifest), @('apksigner.txt', $signature), @('core-symbols.txt', $symbols), @('core-dynamic.txt', $dynamic))) {
    [IO.File]::WriteAllText((Join-Path $logs $item[0]), $item[1], $utf8)
}
[IO.File]::WriteAllText((Join-Path $logs 'result.json'), ($result | ConvertTo-Json -Depth 5), $utf8)
$result | ConvertTo-Json -Depth 5
