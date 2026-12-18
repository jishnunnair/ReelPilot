#Requires -Version 7.0
# Run with pwsh from an unpacked source tree on Windows x64.
$ErrorActionPreference = 'Stop'
if (!$IsWindows) { throw 'Use a Windows x64 build host.' }
. (Join-Path $PSScriptRoot 'tools.ps1')
$version = (Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') {throw 'A three-part numeric version is required.'}
if ($env:GITHUB_REF_TYPE -eq 'tag' -and $env:GITHUB_REF_NAME -ne "v$version") {throw 'Tag must match package.json.'}
$dist = Join-Path $root "dist/v$version"
$stage = Join-Path $cache ('stage-' + [Guid]::NewGuid().ToString('N'))
$payload = Join-Path $stage 'ReelPilot'
$source = Join-Path $stage "ReelPilot-$version"
$name = "ReelPilot-$version"
$files = @(
    'package.json','server.js','CONNECT.md','sample.mp4',
    'public/app.js','public/index.html','public/style.css','public/video.svg','public/wing.svg',
    'public/fonts/LICENSE','public/fonts/files/dm-sans-latin-wght-normal.woff2',
    'src/engine.js','src/platforms.js','src/schedule.js','src/store.js'
)
$sourceOnly = @(
    '.gitignore','.gitattributes','.github/workflows/test.yml','.github/workflows/release.yml',
    'README.md','LICENSE','CONTRIBUTING.md','SECURITY.md','CHANGELOG.md','RELEASING.md',
    'Start ReelPilot.cmd','test/reelpilot.test.js','windows/build.ps1','windows/tools.ps1','publisher/api/meta.mjs',
    'windows/smoke.ps1','windows/setup.iss','windows/Launcher.cs','windows/Icon.cs'
)
function Copy-ReleaseFile([string]$From,[string]$To) {
    New-Item -ItemType Directory -Path (Split-Path -Parent $To) -Force | Out-Null
    Copy-Item -LiteralPath $From -Destination $To
}
function Write-ReleaseZip([string]$Tree,[string]$Path) {
    $zip = [IO.Compression.ZipFile]::Open((Join-Path $stage ([IO.Path]::GetFileName($Path))), 'Create')
    try {
        foreach ($f in (Get-ChildItem -LiteralPath $Tree -File -Force -Recurse | Sort-Object FullName)) {
            $relative = [IO.Path]::GetRelativePath($stage,$f.FullName).Replace('\','/')
            [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$f.FullName,$relative,'Optimal') | Out-Null
        }
    } finally { $zip.Dispose() }
    Copy-Item -LiteralPath (Join-Path $stage ([IO.Path]::GetFileName($Path))) -Destination $Path -Force
}
New-Item -ItemType Directory -Path $dist,$stage -Force | Out-Null
foreach ($item in $files) {
    Copy-ReleaseFile (Join-Path $root $item) (Join-Path "$payload/app" $item)
}
foreach ($item in ($files + $sourceOnly)) {
    Copy-ReleaseFile (Join-Path $root $item) (Join-Path $source $item)
}
# Optional publisher setting. Only the public Desktop client ID can enter a binary build.
if ($env:REELPILOT_GOOGLE_CLIENT_ID) {
    if ($env:REELPILOT_GOOGLE_CLIENT_ID -cnotmatch '^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$') {
        throw 'Expected a Google Desktop OAuth client ID.'
    }
    $package = Get-Content -LiteralPath "$payload/app/package.json" -Raw | ConvertFrom-Json
    $package | Add-Member -NotePropertyName googleDesktopClientId -NotePropertyValue $env:REELPILOT_GOOGLE_CLIENT_ID
    $package | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath "$payload/app/package.json" -Encoding utf8
}
if ($env:REELPILOT_META_ORIGIN) {
    if ($env:REELPILOT_META_ORIGIN -cnotmatch '^https://[a-z0-9.-]+$') {throw 'Expected an HTTPS origin with no path.'}
    $package = Get-Content -LiteralPath "$payload/app/package.json" -Raw | ConvertFrom-Json
    $package | Add-Member -NotePropertyName metaOrigin -NotePropertyValue $env:REELPILOT_META_ORIGIN
    $package | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath "$payload/app/package.json" -Encoding utf8
}
Copy-ReleaseFile $nodeExe "$payload/runtime/node.exe"
Copy-ReleaseFile "$nodeDir/LICENSE" "$payload/runtime/LICENSE.txt"
Copy-ReleaseFile "$root/LICENSE" "$payload/LICENSE.txt"
Copy-ReleaseFile "$root/README.md" "$payload/README.md"
Copy-ReleaseFile "$root/CHANGELOG.md" "$payload/CHANGELOG.md"
Copy-ReleaseFile "$root/CONNECT.md" "$payload/CONNECT.md"
Push-Location $source
try {
    & $nodeExe --check public/app.js
    if ($LASTEXITCODE) {throw 'Browser script syntax check failed.'}
    & $nodeExe --test test/reelpilot.test.js
    if ($LASTEXITCODE) {throw 'Tests failed in clean source staging.'}
} finally { Pop-Location }
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$icon = Join-Path $stage 'reelpilot.ico'
& $csc /nologo /target:exe /reference:System.Drawing.dll "/out:$stage\icon.exe" "$root\windows\Icon.cs"
if ($LASTEXITCODE) {throw 'Icon compilation failed.'}
& "$stage\icon.exe" $icon
if ($LASTEXITCODE) {throw 'Icon rendering failed.'}
$info = Join-Path $stage 'Version.cs'
Set-Content -LiteralPath $info -Value ('[assembly: System.Reflection.AssemblyVersion("' + $version + '.0")]') -Encoding ascii
& $csc /nologo /target:winexe /platform:x64 /optimize+ /reference:System.Drawing.dll /reference:System.Windows.Forms.dll "/win32icon:$icon" "/out:$payload\ReelPilot.exe" "$root\windows\Launcher.cs" $info
if ($LASTEXITCODE) {throw 'Launcher compilation failed.'}
& $iscc /Qp "/DProductVersion=$version" "/DPayload=$payload" "/DReleaseDir=$dist" "/DAppIcon=$icon" "$root\windows\setup.iss"
if ($LASTEXITCODE) {throw 'Setup compilation failed.'}
Write-ReleaseZip $payload "$dist/$name-windows-x64-portable.zip"
Write-ReleaseZip $source "$dist/$name-source.zip"
$assets = @("$name-windows-x64-setup.exe","$name-windows-x64-portable.zip","$name-source.zip")
$lines = foreach ($asset in $assets) {
    $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $dist $asset)).Hash.ToLowerInvariant()
    "$hash  $asset"
}
Set-Content -LiteralPath "$dist/SHA256SUMS.txt" -Value $lines -Encoding ascii
Write-Host "Built $dist"
