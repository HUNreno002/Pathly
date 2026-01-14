$ErrorActionPreference = 'SilentlyContinue'

$docker = Get-Command docker -ErrorAction SilentlyContinue
if ($docker) {
  docker rm -f otp | Out-Null
  Write-Host 'Stopped OTP container (otp).' -ForegroundColor Green
  exit 0
}

Write-Host 'Docker not found. If OTP is running via Java, stop it with Ctrl+C in that terminal.' -ForegroundColor Yellow
