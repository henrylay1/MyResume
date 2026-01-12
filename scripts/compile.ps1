# Robust PowerShell compile script: resolves repository root and ensures build/ exists
param([string]$target = 'versions/swe-resume.tex')

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
$repoRoot = Split-Path -Parent $scriptDir
$buildDir = Join-Path $repoRoot 'build'
if (-not (Test-Path $buildDir)) { New-Item -ItemType Directory -Path $buildDir | Out-Null }

$texFile = Join-Path $repoRoot $target
if (-not (Test-Path $texFile)) {
	Write-Error "TeX file not found: $texFile"
	exit 1
}

pdflatex -interaction=nonstopmode -halt-on-error -output-directory="$buildDir" "$texFile"
pdflatex -interaction=nonstopmode -halt-on-error -output-directory="$buildDir" "$texFile"
