param(
    [Parameter(Mandatory = $true)]
    [string]$Version,
    [string]$Notes = ""
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$date = Get-Date -Format "yyyy-MM-dd"

# Only version the website, never snapshots or imported source pages.
$htmlFiles = @(Get-Item -LiteralPath (Join-Path $root 'index.html'))
foreach ($dir in Get-ChildItem -LiteralPath $root -Directory) {
    if ($dir.Name -notmatch '^[._]' -and (Test-Path -LiteralPath (Join-Path $dir.FullName 'index.html'))) {
        $htmlFiles += Get-ChildItem -LiteralPath $dir.FullName -File -Filter '*.html'
    }
}
$changed = 0
foreach ($file in $htmlFiles) {
    $text = Get-Content -LiteralPath $file.FullName -Raw -Encoding UTF8
    $new = [regex]::Replace($text, 'data-version="[^"]*"', "data-version=`"$Version`"", 1)
    $new = [regex]::Replace($new, '((?:\.\./)?theme\.css)(?:\?v=[^"]+)?', '$1?v=' + $Version)
    $new = [regex]::Replace($new, '((?:\.\./)?(?:theme|courses|art|practice)\.js)(?:\?v=[^"]+)?', '$1?v=' + $Version)
    $new = [regex]::Replace($new, '((?:\.\./)?update\.js)(?:\?v=[^"]+)?', '$1?v=' + $Version)
    if ($new -ne $text) {
        Set-Content -LiteralPath $file.FullName -Value $new -Encoding UTF8 -NoNewline
        $changed++
    }
}

if (-not $Notes) {
    $Notes = "课程资料已更新。"
}

$versionObject = [ordered]@{
    version = $Version
    date    = $date
    notes   = $Notes
}
$versionObject | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $root "version.json") -Encoding UTF8

Write-Host "版本已更新为 $Version"
Write-Host "修改页面数：$changed"
Write-Host "请先检查发布范围，排除内部文档、原始资料和备份。"
