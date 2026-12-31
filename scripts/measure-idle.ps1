param([Parameter(Mandatory)][string]$Exe, [int]$Seconds = 60)
$ErrorActionPreference = 'Stop'
if (Get-Process topglint -ErrorAction SilentlyContinue) { throw 'Quit Topglint first' }
function Read-IslandSample($Process) {
    $Process.Refresh()
    if ($Process.HasExited) { throw 'App exited during sample' }
    $threads = Get-CimInstance Win32_PerfRawData_PerfProc_Thread -Filter "IDProcess=$($Process.Id)"
    if (!$threads) { throw 'Thread counters unavailable' }
    $counts = @{}
    foreach ($thread in $threads) { $counts[$thread.IDThread] = $thread.ContextSwitchesPersec }
    @{ time = Get-Date; cpu = $Process.CPU; memory = $Process.WorkingSet64; counts = $counts }
}
# Keep release builds from migrating configured agent hooks to the test binary.
$app = Start-Process -FilePath (Resolve-Path $Exe) -WindowStyle Hidden -PassThru -Environment @{ TOPGLINT_IDLE_BENCH = '1' }
try {
    Start-Sleep 15
    $first = Read-IslandSample $app
    Start-Sleep $Seconds
    $last = Read-IslandSample $app
    $elapsed = ($last.time - $first.time).TotalSeconds
    $switches = 0
    foreach ($key in $first.counts.Keys) {
        if ($last.counts.ContainsKey($key)) { $switches += [long]$last.counts[$key] - [long]$first.counts[$key] }
    }
    [pscustomobject]@{
        Seconds = $elapsed
        CpuPercentOneCore = 100 * ($last.cpu - $first.cpu) / $elapsed
        FinalWorkingSetMiB = $last.memory / 1MB
        ContextSwitchesPerSecond = $switches / $elapsed
    } | Format-List
} finally {
    if (!$app.HasExited) { Stop-Process -InputObject $app }
}
