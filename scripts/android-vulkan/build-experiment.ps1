param(
    [ValidateSet('ordinary','recovery')][string]$Variant = 'ordinary',
    [switch]$PrecisionUnitTests,
    [switch]$CooperativeMatrix
)
$ErrorActionPreference = 'Stop'
if ($PrecisionUnitTests -and $Variant -ne 'recovery') {
    throw 'Precision unit checks are scoped to the isolated recovery Probe variant'
}
if ($CooperativeMatrix -and ($Variant -ne 'recovery' -or $PrecisionUnitTests)) {
    throw 'Cooperative matrix is scoped to the isolated recovery Probe assemble'
}
$workspace = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
. (Join-Path $env:LOCALAPPDATA 'PocketPalTools/env.ps1')
$env:DEBUG = ''
$env:E2E_BUILD = if ($Variant -eq 'recovery') { 'true' } else { 'false' }
$env:E2E_SKIP_ONBOARDING = if ($Variant -eq 'recovery') { 'true' } else { 'false' }
# Personal builds retain upstream's free Plus features, including E2E probes.
# E2E_BUILD otherwise enables the official-store gate by default.
$env:PLUS_STORE_GATE = 'false'
$target = if ($Variant -eq 'recovery') { 'assembleVulkanProbeDebug' } else { 'assembleVulkanDebug' }
if ($PrecisionUnitTests) { $target = 'testVulkanProbeDebugUnitTest' }
if ($Variant -eq 'recovery') {
    $fixture = Join-Path $PSScriptRoot 'google-services.probe-fixture.json'
    $demo = Get-Content -LiteralPath $fixture -Raw | ConvertFrom-Json
    if ($demo.project_info.project_id -ne 'demo-pocketpal-vulkan' -or
        $demo.client.Count -ne 1 -or
        $demo.client[0].client_info.android_client_info.package_name -ne 'com.pocketpalai.vulkan.probe') {
        throw 'Local probe must use its synthetic demo namespace and package'
    }
    $demoDirectory = Join-Path $workspace 'android/app/src/vulkanProbe'
    New-Item -ItemType Directory -Path $demoDirectory -Force | Out-Null
    $demoDestination = Join-Path $demoDirectory 'google-services.json'
    if (Test-Path -LiteralPath $demoDestination) {
        if ((Get-FileHash -LiteralPath $demoDestination).Hash -ne (Get-FileHash -LiteralPath $fixture).Hash) {
            throw 'Existing probe Firebase config differs; preserve it for review'
        }
    } else { Copy-Item -LiteralPath $fixture -Destination $demoDestination }
}
$tokenPath = Join-Path $workspace 'build-logs/mapping-token.txt'
if (!(Test-Path P:/android) -or !(Test-Path -LiteralPath $tokenPath) -or
    [IO.File]::ReadAllText('P:/build-logs/mapping-token.txt') -ne [IO.File]::ReadAllText($tokenPath)) {
    throw 'Verify the existing P: workspace mapping before building'
}
$statePath = Join-Path $workspace 'build-logs/current-build.json'
if (Test-Path -LiteralPath $statePath) {
    $previous = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
    if ($previous.status -eq 'running') { throw 'Revalidate the recorded active build; do not start another' }
}
$relativeLog = "build-logs/vulkan-recovery-$Variant-build.log"
if ($PrecisionUnitTests) { $relativeLog = 'build-logs/vulkan-precision-unit.log' }
if ($CooperativeMatrix) { $relativeLog = 'build-logs/vulkan-cooperative-matrix-build.log' }
$logPath = Join-Path $workspace $relativeLog
$arguments = @($target, '-PrnllamaVulkan=true',
    '-PrnllamaVulkanDotGlslc=P:/build-logs/shader-tool-experiment/sdk-extract/Bin/glslc.exe',
    '-PrnllamaBuildFromSource=true', '-PreactNativeArchitectures=arm64-v8a',
    '--no-daemon', '--max-workers=2', '--console=plain',
    '-Dorg.gradle.jvmargs=-Xmx2048m -XX:MaxMetaspaceSize=512m -Djava.net.useSystemProxies=true')
if ($Variant -eq 'recovery') { $arguments += '-PrnllamaVulkanLocalProbe=true' }
if ($CooperativeMatrix) { $arguments += '-PrnllamaVulkanCooperativeMatrix=true' }
if ($PrecisionUnitTests) {
    $arguments += '-PrnllamaVulkanPrecisionUnitTest=true'
}
$now = [DateTimeOffset]::UtcNow
$ordinaryFirebase = Join-Path $workspace 'android/app/google-services.json'
$ordinaryFirebaseHash = if (Test-Path -LiteralPath $ordinaryFirebase) { (Get-FileHash -LiteralPath $ordinaryFirebase).Hash } else { $null }
$state = [ordered]@{
    stage = '19: isolated reported-error recovery probe'
    variant = $Variant
    operation = if ($PrecisionUnitTests) { 'precision-unit' } else { 'assemble' }
    headCommit = (& git -C $workspace rev-parse HEAD | Out-String).Trim()
    command = '.\gradlew.bat ' + ($arguments -join ' ')
    arguments = $arguments
    environment = @{E2E_BUILD=$env:E2E_BUILD;E2E_SKIP_ONBOARDING=$env:E2E_SKIP_ONBOARDING;PLUS_STORE_GATE=$env:PLUS_STORE_GATE}
    workingDirectory = 'P:\android'
    wrapperPid = $PID
    wrapperStartUtc = (Get-Process -Id $PID).StartTime.ToUniversalTime().ToString('o')
    status = 'running'
    startedUtc = $now.ToString('o')
    nextBuildPollNotBeforeUtc = $now.AddSeconds(180).ToString('o')
    pollIntervalSeconds = 180
    stalledLogThresholdMinutes = 15
    log = $relativeLog
    ordinaryFirebaseSha256Before = $ordinaryFirebaseHash
}
$utf8 = New-Object Text.UTF8Encoding($false)
[IO.File]::WriteAllText($statePath, ($state | ConvertTo-Json -Depth 6), $utf8)
$writer = New-Object IO.StreamWriter($logPath, $false, $utf8)
$writer.AutoFlush = $true
$buildExit = 1
try {
    Set-Location -LiteralPath 'P:\android'
    $ErrorActionPreference = 'Continue'
    & .\gradlew.bat @arguments 2>&1 | ForEach-Object { $writer.WriteLine($_.ToString()) }
    $buildExit = $LASTEXITCODE
} finally {
    $writer.Dispose()
    $state.status = if ($buildExit -eq 0) { 'succeeded' } else { 'failed' }
    $state['exitCode'] = $buildExit
    $state['finishedUtc'] = [DateTimeOffset]::UtcNow.ToString('o')
    $log = Get-Item -LiteralPath $logPath
    $state['logBytes'] = $log.Length
    $state['lastLogWriteUtc'] = $log.LastWriteTimeUtc.ToString('o')
    $ordinaryFirebaseHashAfter = if (Test-Path -LiteralPath $ordinaryFirebase) { (Get-FileHash -LiteralPath $ordinaryFirebase).Hash } else { $null }
    $state['ordinaryFirebaseConfigUnchanged'] = ($ordinaryFirebaseHash -eq $ordinaryFirebaseHashAfter)
    [IO.File]::WriteAllText($statePath, ($state | ConvertTo-Json -Depth 6), $utf8)
}
Write-Output "$target exited $buildExit; log $relativeLog"
exit $buildExit
