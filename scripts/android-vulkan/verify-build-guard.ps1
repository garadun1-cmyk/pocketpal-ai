param([string]$OutputDirectory = 'build-logs/recovery-probe-2026-11-14')
$ErrorActionPreference = 'Stop'
if (!$env:JAVA_HOME) { throw 'Load the confirmed JDK environment first' }
$cache = Join-Path $env:USERPROFILE '.gradle/wrapper/dists/gradle-9.4.1-bin'
$groovyJars = @(& rg --files $cache -g 'groovy-4.0.29.jar')
if ($groovyJars.Count -ne 1) { throw 'Expected the confirmed Gradle 9.4.1 Groovy runtime' }
$classpath = Join-Path (Split-Path -Parent $groovyJars[0]) '*'
$cases = @(
    @{id='ordinary-debug';e2e=$false;vulkan=$true;abi='arm64-v8a';tasks=@('assembleVulkanDebug');accepted=$true},
    @{id='isolated-debug';e2e=$true;vulkan=$true;abi='arm64-v8a';tasks=@(':app:assembleE2eDebug');accepted=$true},
    @{id='e2e-code-in-normal-package';e2e=$true;vulkan=$true;abi='arm64-v8a';tasks=@('assembleVulkanDebug');accepted=$false},
    @{id='e2e-target-without-e2e-code';e2e=$false;vulkan=$true;abi='arm64-v8a';tasks=@('assembleE2eDebug');accepted=$false},
    @{id='prod-debug';e2e=$false;vulkan=$true;abi='arm64-v8a';tasks=@('assembleProdDebug');accepted=$false},
    @{id='e2e-release';e2e=$true;vulkan=$true;abi='arm64-v8a';tasks=@('assembleE2eReleaseE2e');accepted=$false},
    @{id='normal-release';e2e=$false;vulkan=$true;abi='arm64-v8a';tasks=@('assembleVulkanRelease');accepted=$false},
    @{id='mixed-task';e2e=$true;vulkan=$true;abi='arm64-v8a';tasks=@('assembleE2eDebug','clean');accepted=$false},
    @{id='no-task';e2e=$false;vulkan=$true;abi='arm64-v8a';tasks=@();accepted=$false},
    @{id='ordinary-wrong-abi';e2e=$false;vulkan=$true;abi='x86_64';tasks=@('assembleVulkanDebug');accepted=$false},
    @{id='e2e-mixed-abi';e2e=$true;vulkan=$true;abi='arm64-v8a,x86_64';tasks=@('assembleE2eDebug');accepted=$false},
    @{id='existing-non-vulkan';e2e=$false;vulkan=$false;abi='x86_64';tasks=@('assembleProdRelease');accepted=$true},
    @{id='offline-probe';e2e=$true;vulkan=$true;localProbe=$true;abi='arm64-v8a';tasks=@('assembleVulkanProbeDebug');accepted=$true},
    @{id='offline-without-e2e';e2e=$false;vulkan=$true;localProbe=$true;abi='arm64-v8a';tasks=@('assembleVulkanProbeDebug');accepted=$false},
    @{id='offline-without-vulkan';e2e=$true;vulkan=$false;localProbe=$true;abi='arm64-v8a';tasks=@('assembleVulkanProbeDebug');accepted=$false},
    @{id='offline-wrong-target';e2e=$true;vulkan=$true;localProbe=$true;abi='arm64-v8a';tasks=@('assembleE2eDebug');accepted=$false},
    @{id='offline-release';e2e=$true;vulkan=$true;localProbe=$true;abi='arm64-v8a';tasks=@('assembleVulkanProbeRelease');accepted=$false},
    @{id='unflagged-offline-target';e2e=$true;vulkan=$true;abi='arm64-v8a';tasks=@('assembleVulkanProbeDebug');accepted=$false},
    @{id='offline-wrong-abi';e2e=$true;vulkan=$true;localProbe=$true;abi='x86_64';tasks=@('assembleVulkanProbeDebug');accepted=$false},
    @{id='precision-unit';e2e=$true;vulkan=$true;localProbe=$true;precisionUnit=$true;abi='arm64-v8a';tasks=@('testVulkanProbeDebugUnitTest');accepted=$true},
    @{id='precision-unit-qualified';e2e=$true;vulkan=$true;localProbe=$true;precisionUnit=$true;abi='arm64-v8a';tasks=@(':app:testVulkanProbeDebugUnitTest');accepted=$true},
    @{id='precision-unit-unflagged';e2e=$true;vulkan=$true;localProbe=$true;abi='arm64-v8a';tasks=@('testVulkanProbeDebugUnitTest');accepted=$false},
    @{id='precision-unit-without-local';e2e=$true;vulkan=$true;precisionUnit=$true;abi='arm64-v8a';tasks=@('testVulkanProbeDebugUnitTest');accepted=$false},
    @{id='precision-unit-without-e2e';e2e=$false;vulkan=$true;localProbe=$true;precisionUnit=$true;abi='arm64-v8a';tasks=@('testVulkanProbeDebugUnitTest');accepted=$false},
    @{id='precision-unit-without-vulkan';e2e=$true;vulkan=$false;localProbe=$true;precisionUnit=$true;abi='arm64-v8a';tasks=@('testVulkanProbeDebugUnitTest');accepted=$false},
    @{id='precision-unit-wrong-abi';e2e=$true;vulkan=$true;localProbe=$true;precisionUnit=$true;abi='x86_64';tasks=@('testVulkanProbeDebugUnitTest');accepted=$false},
    @{id='precision-unit-release';e2e=$true;vulkan=$true;localProbe=$true;precisionUnit=$true;abi='arm64-v8a';tasks=@('assembleVulkanProbeRelease');accepted=$false},
    @{id='precision-unit-assemble';e2e=$true;vulkan=$true;localProbe=$true;precisionUnit=$true;abi='arm64-v8a';tasks=@('assembleVulkanProbeDebug');accepted=$false},
    @{id='precision-unit-mixed';e2e=$true;vulkan=$true;localProbe=$true;precisionUnit=$true;abi='arm64-v8a';tasks=@('testVulkanProbeDebugUnitTest','clean');accepted=$false},
    @{id='precision-unit-non-vulkan';e2e=$false;vulkan=$false;precisionUnit=$true;abi='x86_64';tasks=@('assembleProdRelease');accepted=$false},
    @{id='precision-unit-wrong-test';e2e=$true;vulkan=$true;localProbe=$true;precisionUnit=$true;abi='arm64-v8a';tasks=@('testDebugUnitTest');accepted=$false},
    @{id='precision-unit-no-task';e2e=$true;vulkan=$true;localProbe=$true;precisionUnit=$true;abi='arm64-v8a';tasks=@();accepted=$false},
    @{id='precision-unit-cli-options-remain-rejected';e2e=$true;vulkan=$true;localProbe=$true;precisionUnit=$true;abi='arm64-v8a';tasks=@('testVulkanProbeDebugUnitTest','--tests','com.pocketpal.VulkanPrecisionProbeTest');accepted=$false},
    @{id='coopmat-local-assemble';e2e=$true;vulkan=$true;localProbe=$true;cooperativeMatrix=$true;abi='arm64-v8a';tasks=@(':app:assembleVulkanProbeDebug');accepted=$true},
    @{id='coopmat-ordinary-rejected';e2e=$false;vulkan=$true;cooperativeMatrix=$true;abi='arm64-v8a';tasks=@('assembleVulkanDebug');accepted=$false},
    @{id='coopmat-precision-unit-rejected';e2e=$true;vulkan=$true;localProbe=$true;precisionUnit=$true;cooperativeMatrix=$true;abi='arm64-v8a';tasks=@('testVulkanProbeDebugUnitTest');accepted=$false},
    @{id='coopmat-without-vulkan-rejected';e2e=$true;vulkan=$false;localProbe=$true;cooperativeMatrix=$true;abi='arm64-v8a';tasks=@('assembleVulkanProbeDebug');accepted=$false},
    @{id='coopmat-wrong-abi-rejected';e2e=$true;vulkan=$true;localProbe=$true;cooperativeMatrix=$true;abi='x86_64';tasks=@('assembleVulkanProbeDebug');accepted=$false}
)
New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
$utf8 = New-Object Text.UTF8Encoding($false)
$casePath = Join-Path (Resolve-Path -LiteralPath $OutputDirectory).Path 'build-guard-cases.json'
[IO.File]::WriteAllText($casePath, ($cases | ConvertTo-Json -Depth 5), $utf8)
$originalE2e = $env:E2E_BUILD
$results = @()
try {
    foreach ($mode in @('false','true')) {
        $env:E2E_BUILD = $mode
        $output = & (Join-Path $env:JAVA_HOME 'bin/java.exe') -Xmx256m -cp $classpath groovy.ui.GroovyMain scripts/android-vulkan/verify-build-guard.groovy android/app/build.gradle $casePath
        if ($LASTEXITCODE -ne 0) { throw 'Build guard validation failed' }
        foreach ($entry in ($output | ConvertFrom-Json)) { $results += $entry }
    }
} finally { $env:E2E_BUILD = $originalE2e }
[IO.File]::WriteAllText((Join-Path (Resolve-Path -LiteralPath $OutputDirectory).Path 'build-guard-results.json'), ($results | ConvertTo-Json -Depth 5), $utf8)
if ($results.Count -ne $cases.Count -or @($results | Where-Object { !$_.passed }).Count) {
    throw "Missing or failed build-guard case: $($results.Count) results for $($cases.Count) cases"
}
Write-Output "Build guard: $($results.Count)/$($cases.Count) cases passed using the real Gradle guard fragment"
