param([Parameter(Mandatory=$true)][string]$ProjectRoot)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Windows.Forms
$logRoot=Join-Path $ProjectRoot 'build-logs'
$statePath=Join-Path $logRoot 'power-status.json'
$stopPath=Join-Path $logRoot 'stop-power-monitor'
$endUtc=[DateTimeOffset]::UtcNow.AddHours(12)
$utf8=New-Object System.Text.UTF8Encoding($false)
$sourceId='PocketPalPowerModeChanged'
$samples=New-Object 'System.Collections.Generic.List[object]'
$lastMode=$null
$nextBatterySample=[DateTimeOffset]::MinValue
function Save-PowerState {
    param([System.Collections.IDictionary]$State,[bool]$BatterySample)
    $json=$State|ConvertTo-Json -Compress
    $historyName=if($BatterySample){'battery-status.jsonl'}else{'power-source-events.jsonl'}
    [System.IO.File]::AppendAllText((Join-Path $logRoot $historyName),$json+[Environment]::NewLine,$utf8)
    $tempPath=$statePath+'.tmp'
    [System.IO.File]::WriteAllText($tempPath,$json,$utf8)
    $file=[System.IO.File]::Open($tempPath,[System.IO.FileMode]::Open,[System.IO.FileAccess]::Write,[System.IO.FileShare]::Read)
    try{$file.Flush($true)}finally{$file.Dispose()}
    Move-Item -LiteralPath $tempPath -Destination $statePath -Force
}
Register-ObjectEvent -InputObject ([Microsoft.Win32.SystemEvents]) -EventName PowerModeChanged -SourceIdentifier $sourceId|Out-Null
try {
    while([DateTimeOffset]::UtcNow -lt $endUtc -and -not(Test-Path -LiteralPath $stopPath)) {
        try {
            $now=[DateTimeOffset]::UtcNow
            $power=[System.Windows.Forms.SystemInformation]::PowerStatus
            $line=$power.PowerLineStatus.ToString()
            $charging=($power.BatteryChargeStatus -band [System.Windows.Forms.BatteryChargeStatus]::Charging) -ne 0
            $mode=if($line -eq 'Online' -or $charging){'external-power'}elseif($line -eq 'Offline'){'battery'}else{'unknown'}
            $changed=$mode -ne $lastMode
            if($changed){$samples.Clear();$nextBatterySample=$now}
            if($changed -or ($mode -ne 'external-power' -and $now -ge $nextBatterySample)) {
                $percent=$null;$remaining=$null;$rate=$null
                $level=if($mode -eq 'external-power'){'external-power'}else{'unknown'}
                if($mode -eq 'battery') {
                    $percent=[Math]::Round($power.BatteryLifePercent*100,1)
                    if($percent -lt 0 -or $percent -gt 100 -or $power.BatteryChargeStatus.ToString() -match 'NoSystemBattery'){$percent=$null}
                    $remaining=$power.BatteryLifeRemaining
                    $samples.Add([pscustomobject]@{at=$now;percent=$percent})
                    while($samples.Count -gt 3){$samples.RemoveAt(0)}
                    $elapsed=($now-$samples[0].at).TotalMinutes
                    if($percent -ne $null -and $samples[0].percent -ne $null -and $elapsed -ge 4.9){$rate=[Math]::Round(($samples[0].percent-$percent)/$elapsed,2)}
                    if($percent -ne $null){$level=if($percent -le 10){'critical'}elseif($percent -le 30){'warning'}elseif($percent -le 40 -and $rate -ge 1){'fast-discharge'}else{'normal'}}
                }
                $nextBatterySample=$now.AddSeconds(300)
                $state=[ordered]@{observedUtc=$now.ToString('o');monitorPid=$PID;mode=$mode;powerLine=$line;charging=$charging;chargePercent=$percent;remainingSeconds=$remaining;dischargePercentPerMinute=$rate;level=$level;warningPercent=30;criticalPercent=10;sampleIntervalSeconds=300;samplingPolicy='battery-only-event-driven';nextBatterySampleUtc=if($mode -eq 'battery'){$nextBatterySample.ToString('o')}else{$null}}
                Save-PowerState -State $state -BatterySample ($mode -eq 'battery')
            }
            $lastMode=$mode
            # PowerModeChanged delivery can be missed in a hidden PowerShell host. A 60-second source watchdog reads no charge percentage on external power.
            $waitSeconds=if($mode -eq 'external-power'){60}else{[Math]::Min(60,[Math]::Ceiling(($nextBatterySample-[DateTimeOffset]::UtcNow).TotalSeconds))}
            if($waitSeconds -gt 0){$event=Wait-Event -SourceIdentifier $sourceId -Timeout ([int]$waitSeconds);if($event){Remove-Event -EventIdentifier $event.EventIdentifier}}
        } catch {
            [System.IO.File]::AppendAllText((Join-Path $logRoot 'power-monitor-errors.log'),([DateTimeOffset]::UtcNow.ToString('o')+' '+$_.Exception.Message+[Environment]::NewLine),$utf8)
            Start-Sleep -Seconds 60
        }
    }
} finally {
    Unregister-Event -SourceIdentifier $sourceId -ErrorAction SilentlyContinue
}
