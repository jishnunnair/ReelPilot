#Requires -Version 7.0
# Run on an idle Windows build machine. Uses a fresh profile directory and local sample only.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$version = (Get-Content -LiteralPath "$root/package.json" -Raw | ConvertFrom-Json).version
$dist = Join-Path $root "dist/v$version"
$setup = Join-Path $dist "ReelPilot-$version-windows-x64-setup.exe"
$testRoot = Join-Path $root ('.build/Windows check ' + [Guid]::NewGuid().ToString('N'))
$appDir = Join-Path $testRoot 'Installed app'
$profileDir = Join-Path $testRoot 'Local AppData'
$origin = 'http://127.0.0.1:4317'
$headers = @{Origin=$origin;'X-ReelPilot'='1'}
$registry = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{61D346BB-9709-418C-8E30-8CF05F58DE27}_is1'
if ((Test-Path $registry) -or (Test-Path ($registry.Replace('Software\', 'Software\WOW6432Node\')))) {
    throw 'An installed copy exists. Use a clean test account.'
}
if (Get-NetTCPConnection -State Listen -LocalPort 4317 -ErrorAction SilentlyContinue) {throw 'Port 4317 is busy.'}
New-Item -ItemType Directory -Path $profileDir -Force | Out-Null
function Invoke-ReelPilotInstaller {
    $p = Start-Process -FilePath $setup -ArgumentList ('/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /NOICONS /TASKS="" /DIR="' + $appDir + '" /LOG="' + $testRoot + '\setup.log"') -WindowStyle Hidden -PassThru -Wait
    if ($p.ExitCode -ne 0 -or !(Test-Path "$appDir/ReelPilot.exe")) {throw "Setup failed. Inspect $testRoot."}
}
function Start-TestInstance([string]$Path) {
    $start = [Diagnostics.ProcessStartInfo]::new()
    $start.FileName = Join-Path $Path 'ReelPilot.exe'
    $start.UseShellExecute = $false
    $start.WindowStyle = 'Hidden'
    $start.WorkingDirectory = $Path
    $start.Arguments = '--no-browser'
    $start.EnvironmentVariables['LOCALAPPDATA'] = $profileDir
    $start.EnvironmentVariables['PATH'] = "$env:WINDIR\System32;$env:WINDIR"
    return [Diagnostics.Process]::Start($start)
}
function Read-ReelPilotState($Process) {
    for ($i=0; $i -lt 40; $i++) {
        if ($Process.HasExited) {throw "Launcher exited with $($Process.ExitCode)."}
        try { return Invoke-RestMethod -Uri "$origin/api/state" -TimeoutSec 2 -NoProxy } catch {Start-Sleep -Milliseconds 250}
    }
    throw 'Timed out waiting for the bundled server.'
}
function Stop-TestInstance($Process) {
    if (!$Process -or $Process.HasExited) {return}
    Invoke-RestMethod -Uri "$origin/api/stop" -Method Post -Body '{}' -ContentType 'application/json' -Headers $headers -NoProxy | Out-Null
    if (!$Process.WaitForExit(15000) -or $Process.ExitCode -ne 0) {throw 'Launcher did not close cleanly.'}
}
function Invoke-ApplicationCheck([string]$Path, [bool]$First) {
    $launcher = Start-TestInstance $Path
    try {
        $state = Read-ReelPilotState $launcher
        if ($state.version -ne $version -or $state.accounts.PSObject.Properties.Name) {throw 'Unexpected profile or version.'}
        if ($First) {
            if ($state.posts.Count) { throw 'Unexpected preexisting posts.' }
            $second = Start-TestInstance $Path
            if (!$second.WaitForExit(8000) -or $second.ExitCode -ne 0) {throw 'Second launcher did not exit cleanly.'}
            $meta = @{title='Release check';mode='smart';destinations=@('youtube','instagram','trial');draft=$true} | ConvertTo-Json -Compress
            $upload = $headers.Clone()
            $upload['X-Post'] = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($meta))
            Invoke-RestMethod -Uri "$origin/api/upload" -Method Post -InFile "$root/sample.mp4" -ContentType 'video/mp4' -Headers $upload -NoProxy | Out-Null
            $state = Read-ReelPilotState $launcher
        }
        if ($state.posts.Count -ne 3 -or ($state.posts | Where-Object status -ne 'draft')) {throw 'Draft recovery failed.'}
        foreach ($asset in @('/','/app.js','/style.css','/CONNECT.md','/fonts/files/dm-sans-latin-wght-normal.woff2',('/video/'+$state.posts[0].id))) {
            $result = Invoke-WebRequest -Uri ($origin+$asset) -NoProxy -UseBasicParsing
            if ($result.StatusCode -ne 200 -or !$result.RawContentLength) {throw "Asset missing $asset."}
        }
    } finally {Stop-TestInstance $launcher}
}
Invoke-ReelPilotInstaller
try {
    Invoke-ApplicationCheck $appDir $true
    Write-Host 'Clean installation, duplicate launch, HTTP assets and local sample passed.'
    Invoke-ReelPilotInstaller
    Invoke-ApplicationCheck $appDir $false
    Write-Host 'Reinstallation preserved three drafts.'
} finally {
    $uninstaller = Join-Path $appDir 'unins000.exe'
    if (Test-Path -LiteralPath $uninstaller) {
        $uninstalled = Start-Process -FilePath $uninstaller -ArgumentList '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART' -PassThru -Wait -WindowStyle Hidden
        if ($uninstalled.ExitCode -ne 0) {throw 'Uninstall failed.'}
    }
}
if ((Test-Path "$appDir/ReelPilot.exe") -or (Test-Path $registry)) {throw 'App still installed.'}
if (!(Test-Path "$profileDir/ReelPilot/data/reelpilot.sqlite")) {throw 'Test profile was removed.'}
Write-Host 'Uninstall removed the program and retained isolated user data.'
Expand-Archive -LiteralPath "$dist/ReelPilot-$version-windows-x64-portable.zip" -DestinationPath "$testRoot/Portable"
Invoke-ApplicationCheck "$testRoot/Portable/ReelPilot" $false
Write-Host 'Portable launcher and saved drafts passed.'
