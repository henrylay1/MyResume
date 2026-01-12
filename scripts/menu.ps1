# Interactive menu: select version to build or clean

$repoRoot = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Definition)
$versionsDir = Join-Path $repoRoot 'versions'

# Get all .tex files in versions/
$versions = Get-ChildItem -Path $versionsDir -Filter '*.tex' -File | Sort-Object Name

if ($versions.Count -eq 0) {
    Write-Error "No .tex files found in $versionsDir"
    exit 1
}

# Build menu
$menu = @()
$versions | ForEach-Object { $menu += $_.BaseName }
$menu += "Clean"

Write-Host "`n=== Resume Build Menu ===" -ForegroundColor Cyan
for ($i = 0; $i -lt $menu.Count; $i++) {
    Write-Host "$($i+1). $($menu[$i])"
}

$choice = Read-Host "`nSelect (1-$($menu.Count))"
$selected = $menu[[int]$choice - 1]

if ($selected -eq 'Clean') {
    Write-Host "Cleaning build/ ..." -ForegroundColor Yellow
    $buildDir = Join-Path $repoRoot 'build'
    if (Test-Path $buildDir) {
        Remove-Item "$buildDir\*" -Force -ErrorAction SilentlyContinue
        Write-Host "Clean complete." -ForegroundColor Green
    }
} else {
    $targetFile = "versions\$selected.tex"
    Write-Host "Building $selected ..." -ForegroundColor Yellow
    & (Join-Path $repoRoot 'scripts\compile.ps1') $targetFile
}
