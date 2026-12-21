param([Parameter(Mandatory)][string]$Origin,[Parameter(Mandatory)][string]$Keys,[Parameter(Mandatory)][string]$NodeLicense,[string]$Repo="mahdiarmehreganjam/Vocabulary-Practice",[string]$Version="2.0.0")
$ErrorActionPreference="Stop"
$Keys=(Resolve-Path $Keys).Path
$NodeLicense=(Resolve-Path $NodeLicense).Path
Set-Location (Split-Path $PSScriptRoot)
if ($Keys.StartsWith((Get-Location).Path,[StringComparison]::OrdinalIgnoreCase)){throw "Keep signing keys outside this repository"}
if ((node -p "process.arch + process.versions.node.split('.')[0]") -ne 'x6424'){throw 'Use Node 24 x64'}
$csc="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
function Confirm-BuildStep { if($LASTEXITCODE -ne 0){throw 'Build failed'} }
New-Item -ItemType Directory build/payload -Force | Out-Null
if (Get-ChildItem build/payload -Force){throw "Use a clean build directory"}
Copy-Item web/*.html,web/*.js,web/style.css,desktop/server.cjs,desktop/updater.cjs,LICENSE build/payload
Copy-Item (Get-Command node.exe).Source build/payload/node.exe
Copy-Item $NodeLicense build/payload/node-license.txt
node release/sign.cjs config $Keys $Version $Repo $Origin
Confirm-BuildStep
(Get-Content desktop/Setup.cs -Raw -Encoding UTF8).Replace('__VERSION__',$Version) | Set-Content build/Setup.cs -Encoding UTF8
& $csc /nologo /target:winexe /codepage:65001 /out:build\payload\Practice.exe desktop\Launcher.cs
Confirm-BuildStep
& $csc /nologo /target:winexe /codepage:65001 /out:build\payload\Remove.exe desktop\Remove.cs
Confirm-BuildStep
Compress-Archive -Path build/payload/* -DestinationPath build/package.zip -Force
& $csc /nologo /target:winexe /platform:x64 /codepage:65001 /r:System.IO.Compression.dll /resource:build\package.zip,payload /out:build\Vocabulary-Setup-x64.exe build\Setup.cs
Confirm-BuildStep
node release/sign.cjs sign $Keys $Version $Repo $Origin
Confirm-BuildStep
Write-Output "Release v$Version ready in build"

