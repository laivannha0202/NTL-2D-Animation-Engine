<#
.SYNOPSIS
  Mở NTL Studio từ thư mục dự án: hỏi chủ đề, xem tiến độ, làm tiếp, kiểm tra máy.
.EXAMPLE
  Bấm đúp START-NTL-STUDIO.cmd
#>
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
[Console]::InputEncoding = [Text.Encoding]::UTF8
$root = $PSScriptRoot
Set-Location -LiteralPath $root

# Node trong PATH, hoặc bản riêng của studio.
$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) { $own = Join-Path $env:LOCALAPPDATA 'ntl-studio\node\node.exe'; if (Test-Path -LiteralPath $own) { $node = $own } }
if (-not $node) { Write-Host 'Chưa có Node.js 22 trở lên. Cài từ https://nodejs.org rồi mở lại.'; exit 2 }
if ([int]((& $node --version).TrimStart('v').Split('.')[0]) -lt 22) { Write-Host 'Node.js cũ quá, cần bản 22 trở lên.'; exit 2 }

while ($true) {
  Write-Host "`n=== NTL STUDIO ===`n 1. Kể một câu chuyện mới`n 2. Xem tiến độ`n 3. Làm tiếp việc bị ngắt`n 4. Dừng việc đang chạy`n 5. Kiểm tra máy`n 6. Chạy thử kỹ thuật (dữ liệu mô phỏng, dưới 30 giây)`n 0. Thoát"
  $command = switch (Read-Host 'Chọn') { '1' { @() } '2' { @('status') } '3' { @('resume') } '4' { @('cancel') } '5' { @('doctor') } '6' { @('test') } '0' { exit 0 } default { $null } }
  if ($null -eq $command) { Write-Host 'Hãy gõ một số từ 0 đến 6.'; continue }
  # Chương trình tự hỏi chủ đề: chủ đề không bao giờ nằm trong dòng lệnh.
  & $node 'pipeline/thegioi.mjs' @command
}
