param(
    [Parameter(Mandatory=$true)][string]$Glslc,
    [Parameter(Mandatory=$true)][string]$SpirvVal,
    [Parameter(Mandatory=$true)][string]$SpirvDis
)
$ErrorActionPreference='Stop'
$root=Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$shader=Join-Path $root 'node_modules/llama.rn/vendor/llama.cpp/ggml/src/ggml-vulkan/vulkan-shaders'
$out=Join-Path $root 'build-logs/shader-tool-experiment'
New-Item -ItemType Directory -Path $out -Force | Out-Null
$feature=Join-Path $out 'integer-dot-vulkan13.spv'
$module=Join-Path $out 'mul-mmq-q4k.spv'
$assembly=Join-Path $out 'mul-mmq-q4k.spvasm'
& $Glslc -fshader-stage=compute --target-env=vulkan1.3 -o $feature (Join-Path $shader 'feature-tests/integer_dot.comp')
if($LASTEXITCODE -ne 0){throw 'integer-dot feature shader failed'}
& $Glslc -fshader-stage=compute --target-env=vulkan1.2 -O '-DDATA_A_Q4_K=1' '-DD_TYPE=float' '-DACC_TYPE=float' '-DACC_TYPEV2=vec2' '-DACC_TYPE_VEC4=vec4' '-DFLOAT16=1' '-DFLOAT_TYPE=float16_t' '-DFLOAT_TYPEV2=f16vec2' '-DFLOAT_TYPEV4=f16vec4' '-DFLOAT_TYPEV8=f16mat2x4' -I $shader -o $module (Join-Path $shader 'mul_mmq.comp')
if($LASTEXITCODE -ne 0){throw 'Q4_K integer-dot shader failed'}
& $SpirvVal --target-env vulkan1.2 $module
if($LASTEXITCODE -ne 0){throw 'SPIR-V validation failed'}
& $SpirvDis $module -o $assembly
if($LASTEXITCODE -ne 0){throw 'SPIR-V disassembly failed'}
$text=Get-Content -LiteralPath $assembly -Raw
if($text -notmatch 'OpCapability DotProductInput4x8BitPacked' -or $text -notmatch 'OpSDot.*PackedVectorFormat4x8Bit'){throw 'Packed signed dot instructions missing'}
[ordered]@{glslc=(Resolve-Path -LiteralPath $Glslc).Path;glslcSha256=(Get-FileHash -Algorithm SHA256 -LiteralPath $Glslc).Hash;feature='PASS';q4kShader='PASS';spirvValidation='PASS';packedSignedDot='PRESENT';deviceExecution='NOT_TESTED'} | ConvertTo-Json
