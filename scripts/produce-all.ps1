<#
.SYNOPSIS
  Dựng lại cả ba tập (ngang, dọc, preview), kiểm tra và in vị trí file. Chạy lại lệnh là làm tiếp chỗ dở.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\produce-all.ps1
  powershell -ExecutionPolicy Bypass -File scripts\produce-all.ps1 -Episodes tap-02 -Fresh
#>
param(
  [string[]]$Episodes = @('tap-01', 'tap-02', 'tap-03'),
  [ValidateSet('preview', 'balanced', 'high')][string]$Quality = 'high',
  [int]$MinFreeGB = 5,
  [switch]$Fresh
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$root = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path -LiteralPath (Join-Path $root 'pipeline\cli.mjs'))) { Write-Error "Không thấy pipeline\cli.mjs trong $root"; exit 2 }
Set-Location -LiteralPath $root

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) { Write-Error 'Chưa có Node.js 22 trở lên trong PATH.'; exit 2 }
# Cùng một khóa với mọi lệnh khác; mã thoát 3 là đang khóa.
$null = & node pipeline/cli.mjs lock
if ($LASTEXITCODE -ne 0) { Write-Host 'KHÓA SẢN XUẤT đang bật (config/production.json): không dựng phim.'; exit 3 }
$major = [int]((& node --version).TrimStart('v').Split('.')[0])
if ($major -lt 22) { Write-Error "Cần Node.js 22 trở lên, đang có $major."; exit 2 }
$free = [math]::Round((Get-Item -LiteralPath $root).PSDrive.Free / 1GB, 1)
if ($free -lt $MinFreeGB) { Write-Error "Ổ đĩa còn $free GB, cần ít nhất $MinFreeGB GB."; exit 2 }

$logs = Join-Path $root 'output\logs'
New-Item -ItemType Directory -Force -Path $logs | Out-Null
$log = Join-Path $logs ("produce-{0}.log" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))

# Chạy một lệnh, hiện ra màn hình, ghi nhật ký UTF-8, trả về mã thoát. stderr của chương trình
# không phải là lỗi của script.
function Invoke-Step([string[]]$Arguments) {
  $before = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  & node $Arguments 2>&1 | ForEach-Object { $line = "$_"; Write-Host $line; Add-Content -LiteralPath $log -Value $line -Encoding UTF8 }
  $code = $LASTEXITCODE; $ErrorActionPreference = $before
  return $code
}

Write-Host "Thư mục: $root`nỔ đĩa trống: $free GB`nNhật ký: $log`n"
if ((Invoke-Step @('pipeline/cli.mjs', 'doctor')) -ne 0) { Write-Error 'Thiếu Chrome hoặc FFmpeg, xem ở trên.'; exit 2 }

$failed = @()
foreach ($id in $Episodes) {
  Write-Host "`n=== $id ==="
  $arguments = @('pipeline/cli.mjs', 'produce-all', $id, '--mode', '2.5d', '--quality', $Quality)
  if ($Fresh) { $arguments += '--fresh' }
  # Bản tốt đang có chỉ bị thay khi bản mới qua QA cả hai khổ.
  if ((Invoke-Step $arguments) -ne 0) { $failed += $id }
}
Write-Host "`n=== Kết quả ==="
$null = Invoke-Step (@('pipeline/cli.mjs', 'report') + $Episodes + @('--mode', '2.5d', '--quality', $Quality))
Write-Host "`nVideo và báo cáo: $(Join-Path $root 'output')`nSố liệu: $(Join-Path $root 'quality\videos.json')`nNhật ký: $log"
if ($failed.Count) { Write-Host "Chưa đạt: $($failed -join ', '). Chạy lại lệnh này để làm tiếp."; exit 1 }
exit 0
