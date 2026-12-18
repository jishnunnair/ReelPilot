# Pinned Windows toolchain. No machine-wide compiler or runtime installation.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$root = Split-Path -Parent $PSScriptRoot
$cache = Join-Path $root '.build'
New-Item -ItemType Directory -Path $cache -Force | Out-Null

function Get-VerifiedDownload([string]$Url, [string]$Sha256) {
    $path = Join-Path $cache ([IO.Path]::GetFileName($Url))
    if (!(Test-Path -LiteralPath $path)) {
        Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile $path
    }
    if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $Sha256) {
        throw "Download failed verification. Check $path before building."
    }
    return $path
}

$inno = Get-VerifiedDownload 'https://github.com/jrsoftware/issrc/releases/download/is-6_7_4/innosetup-6.7.4.exe' 'a549929319f9120716677c685535ca4671e4b937b5fdc87e2585f32d8eb30e8c'
$nodeArchive = Get-VerifiedDownload 'https://nodejs.org/dist/v24.24.0/node-v24.24.0-win-x64.zip' '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc'
$compiler = Join-Path $cache 'inno-6.7.4'
$iscc = Join-Path $compiler 'ISCC.exe'
if (!(Test-Path -LiteralPath $iscc)) {
    $tool = Start-Process -FilePath $inno -ArgumentList ('/PORTABLE=1 /CURRENTUSER /VERYSILENT /SUPPRESSMSGBOXES /NORESTART /DIR="' + $compiler + '"') -Wait -PassThru -WindowStyle Hidden
    if ($tool.ExitCode -ne 0) { throw "Inno Setup extraction failed ($($tool.ExitCode))." }
}
if (!(Test-Path -LiteralPath $iscc)) {throw 'Inno Setup compiler missing.'}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$nodeDir = Join-Path $cache 'node-24.24.0'
New-Item -ItemType Directory -Path $nodeDir -Force | Out-Null
$archive = [IO.Compression.ZipFile]::OpenRead($nodeArchive)
try {
    foreach ($name in @('node.exe','LICENSE')) {
        $entry = $archive.GetEntry("node-v24.24.0-win-x64/$name")
        [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, (Join-Path $nodeDir $name), $true)
    }
} finally { $archive.Dispose() }
$nodeExe = Join-Path $nodeDir 'node.exe'
if ((& $nodeExe --version) -ne 'v24.24.0') {throw 'Unexpected runtime version.'}
Write-Host 'Verified Node.js 24.24.0 and prepared Inno Setup 6.7.4.'
