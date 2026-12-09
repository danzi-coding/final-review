param(
    [Parameter(Mandatory = $true)]
    [string]$Version,
    [string]$Notes = ""
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$date = Get-Date -Format "yyyy-MM-dd"

$htmlFiles = Get-ChildItem -Path $root -Recurse -Filter *.html
$changed = 0
foreach ($file in $htmlFiles) {
    $text = Get-Content -LiteralPath $file.FullName -Raw -Encoding UTF8
    $new = [regex]::Replace($text, 'data-version="[^"]*"', "data-version=`"$Version`"", 1)
    $new = [regex]::Replace($new, '((?:\.\./)?theme\.css)(?:\?v=[^"]+)?', '$1?v=' + $Version)
    $new = [regex]::Replace($new, '((?:\.\./)?theme\.js)(?:\?v=[^"]+)?', '$1?v=' + $Version)
    $new = [regex]::Replace($new, '((?:\.\./)?update\.js)(?:\?v=[^"]+)?', '$1?v=' + $Version)
    if ($new -ne $text) {
        Set-Content -LiteralPath $file.FullName -Value $new -Encoding UTF8 -NoNewline
        $changed++
    }
}

if (-not $Notes) {
    $Notes = "内容更新（$date）"
}

$versionObject = [ordered]@{
    version = $Version
    date    = $date
    notes   = $Notes
}
$versionObject | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $root "version.json") -Encoding UTF8

Write-Host "版本已更新为 $Version"
Write-Host "修改页面数：$changed"
Write-Host "下一步：把整个文件夹重新上传到你的静态网站空间。"
