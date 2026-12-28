# GForo in your terminal. Paste this line into PowerShell and follow what it says:
#   irm __GFORO_SITE__/install.ps1 | iex
#
# 它做这些事，别的都不碰：
#   .gforo\app     这个工具，一个文件，下载后核对指纹
#   .gforo\node    电脑上没有 Node 20.9 以上时才有：nodejs.org 的官方版，核对官方公布的指纹
#   .gforo\bin     gforo.cmd，加进你自己的 PATH，不用管理员
# 再运行一次没有关系。都拿掉：gforo uninstall
& {
  $ErrorActionPreference = 'Stop'
  # 旧的 PowerShell 画进度条会慢好几倍
  $ProgressPreference = 'SilentlyContinue'
  $site = '__GFORO_SITE__'
  $sum = '__GFORO_SHA256__'
  $dist = 'https://nodejs.org/dist/latest-v24.x'
  $zh = (Get-UICulture).Name -like 'zh*'
  function Say($a, $b) { if ($zh) { Write-Host "  $a" } else { Write-Host "  $b" } }
  function Works($node) {
    if (-not $node) { return $false }
    try { & $node -e 'var v = process.versions.node.split(/[.]/); process.exit(+v[0] > 20 || (+v[0] === 20 && +v[1] >= 9) ? 0 : 1)' 2>$null | Out-Null; return $LASTEXITCODE -eq 0 } catch { return $false }
  }
  function Fingerprint($file) { (Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash.ToLowerInvariant() }

  $base = Join-Path $env:USERPROFILE '.gforo'
  $work = Join-Path $base ('new.' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
  $ready = $false
  Write-Host ''
  try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    foreach ($folder in "$base\app", "$base\bin", $work) { New-Item -ItemType Directory -Force -Path $folder | Out-Null }

    $node = "$base\node\node.exe"
    if (-not (Works $node)) {
      $found = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
      $node = if ($found) { $found.Path } else { $null }
      if (-not (Works $node)) {
        $chip = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64' -or $env:PROCESSOR_ARCHITEW6432 -eq 'ARM64') { 'arm64' } else { 'x64' }
        Say '这台电脑上还没有 Node，给你放一份官方的（只放在 .gforo 里，大约 35 MB）…' "Node isn't on this computer yet. Getting the official one (only into .gforo, about 35 MB)..."
        Invoke-WebRequest -UseBasicParsing "$dist/SHASUMS256.txt" -OutFile "$work\sums"
        $line = Get-Content "$work\sums" | Where-Object { $_ -match "^[0-9a-f]{64}  node-v24\.\d+\.\d+-win-$chip\.zip$" } | Select-Object -First 1
        if (-not $line) { throw 'node' }
        $want, $file = $line -split '  ', 2
        Invoke-WebRequest -UseBasicParsing "$dist/$file" -OutFile "$work\node.zip"
        if ((Fingerprint "$work\node.zip") -ne $want) { throw 'checksum' }
        Expand-Archive -LiteralPath "$work\node.zip" -DestinationPath "$work\node"
        $name = $file -replace '\.zip$', ''
        New-Item -ItemType Directory -Force -Path "$base\node" | Out-Null
        Copy-Item -Force "$work\node\$name\node.exe", "$work\node\$name\LICENSE" "$base\node"
        $node = "$base\node\node.exe"
        if (-not (Works $node)) { throw 'node' }
      }
    }

    Invoke-WebRequest -UseBasicParsing "$site/cli/gforo.cjs" -OutFile "$work\gforo.cjs"
    if ((Fingerprint "$work\gforo.cjs") -ne $sum) { throw 'checksum' }
    Move-Item -Force "$work\gforo.cjs" "$base\app\gforo.cjs"

    # 先用自己带的 Node，再用装的时候找到的，再用 PATH 里的
    $cmd = @(
      '@echo off', 'setlocal', 'set "node=%~dp0..\node\node.exe"',
      ('if not exist "%node%" set "node=' + ($node -replace '%', '%%') + '"'),
      'if not exist "%node%" set "node=node"', '"%node%" "%~dp0..\app\gforo.cjs" %*'
    ) -join "`r`n"
    [IO.File]::WriteAllText("$base\bin\gforo.cmd", "$cmd`r`n", [Text.Encoding]::Default)

    # 照原样读写 PATH，不把里面的 %变量% 展开
    $key = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment', $true)
    $path = [string]$key.GetValue('Path', '', 'DoNotExpandEnvironmentNames')
    if (($path -split ';') -notcontains "$base\bin") {
      $kind = if ($path) { $key.GetValueKind('Path') } else { [Microsoft.Win32.RegistryValueKind]::ExpandString }
      $key.SetValue('Path', ((@("$base\bin") + @($path -split ';' | Where-Object { $_ })) -join ';'), $kind)
      # 告诉别的程序 PATH 变了，新开的窗口就认得
      [Environment]::SetEnvironmentVariable('GFORO_INSTALL', $null, 'User')
      Say '把 gforo 加进了你自己的 PATH，新开的窗口都认得。' 'Added gforo to your own PATH, so every new window knows it.'
    }
    if (($env:Path -split ';') -notcontains "$base\bin") { $env:Path = "$base\bin;$env:Path" }
    $about = @{ launcher = "$base\bin\gforo.cmd"; path = "$base\bin" } | ConvertTo-Json
    [IO.File]::WriteAllText("$base\installed.json", $about, (New-Object Text.UTF8Encoding $false))
    $ready = $true
  } catch {
    Write-Host ''
    if ("$_" -eq 'checksum') { Say '✗ 下载的东西和公布的指纹对不上，没有用它。' "x The download doesn't match the published checksum, so it wasn't used." }
    elseif ("$_" -eq 'node') { Say '✗ 没有拿到能用的 Node。先从 https://nodejs.org 装好它。' "x Couldn't get a Node that works here. Install it from https://nodejs.org first." }
    else { Say "✗ 没有装好：$_" "x Not installed: $_" }
    Say '  看看网络，再贴一次刚才那一行。' '  Check the network, then paste the same line again.'
    Write-Host ''
  } finally {
    Remove-Item -Recurse -Force -LiteralPath $work -ErrorAction SilentlyContinue
  }
  if ($ready) {
    Say '✓ 装好了。以后打 gforo 就能进来。' 'Installed. From now on, just type gforo.'
    $env:GFORO_INSTALLER = if ($zh) { 'zh' } else { 'en' }
    try { & "$base\bin\gforo.cmd" login } finally { Remove-Item Env:GFORO_INSTALLER -ErrorAction SilentlyContinue }
  }
}
