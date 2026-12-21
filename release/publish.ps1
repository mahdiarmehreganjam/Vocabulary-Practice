param([Parameter(Mandatory)][string]$Version,[string]$Repo="mahdiarmehreganjam/Vocabulary-Practice")
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$cfg=Get-Content build/payload/config.json -Raw | ConvertFrom-Json
if ($cfg.version -ne $Version -or $cfg.repo -ne $Repo){throw "Version or repo mismatch"}
node release/verify.cjs
if($LASTEXITCODE -ne 0){throw "Signature check failed"}
gh release create "v$Version" build/Vocabulary-Setup-x64.exe build/update.json --repo $Repo --title "Vocabulary Online $Version" --generate-notes --latest
if($LASTEXITCODE -ne 0){throw "Release failed"}
