$nvmDir = "$env:LOCALAPPDATA\nvm"
$node24Dir = "$nvmDir\v24.22.3"
$nodeSymlink = "C:\Program Files\nodejs"

if (Test-Path $nvmDir) {
    $env:Path = "$nvmDir;$nodeSymlink;$node24Dir;$env:Path"
}

if (Get-Command nvm -ErrorAction SilentlyContinue) {
    nvm use 24 | Out-Null
}

Write-Host "Node version: $(node -v)"
