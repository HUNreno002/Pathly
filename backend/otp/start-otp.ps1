param(
  [int]$Port = 8080,
  [string]$Router = 'default',
  [int]$HeapGb = 10
)

$ErrorActionPreference = 'Stop'

function Resolve-DockerCommand {
  $cmd = Get-Command docker -ErrorAction SilentlyContinue
  if ($cmd) { return 'docker' }

  $common = @(
    "$env:ProgramFiles\Docker\Docker\resources\bin\docker.exe",
    "$env:ProgramFiles\Docker\resources\bin\docker.exe",
    "$env:ProgramFiles(x86)\Docker\Docker\resources\bin\docker.exe",
    "$env:LocalAppData\Docker\resources\bin\docker.exe"
  ) | Where-Object { $_ -and (Test-Path $_) }

  $commonArr = @($common)
  if ($commonArr.Count -gt 0) { return $commonArr[0] }
  return $null
}

$root = Resolve-Path (Join-Path $PSScriptRoot '..')
$otpDir = Join-Path $root 'otp'
$graphsDir = Join-Path $otpDir (Join-Path 'graphs' $Router)

Write-Host "OTP folder: $otpDir" -ForegroundColor Cyan
Write-Host "OTP graphs: $graphsDir" -ForegroundColor Cyan

if (-not (Test-Path $graphsDir)) {
  throw "Missing folder: $graphsDir (expected backend/otp/graphs/$Router)"
}

$osm = Join-Path $graphsDir 'hungary-latest.osm.pbf'
if (-not (Test-Path $osm)) {
  throw "Missing OSM file: $osm"
}

$gtfsZips = Get-ChildItem -Path $graphsDir -Filter '*.zip' -File -ErrorAction SilentlyContinue
if (-not $gtfsZips -or $gtfsZips.Count -eq 0) {
  throw "No GTFS zip found in $graphsDir (put at least one .zip here, e.g. budapest_gtfs.zip)"
}

$dockerCmd = Resolve-DockerCommand
if ($dockerCmd) {
  Write-Host 'Docker found. Starting OTP container...' -ForegroundColor Green
  Write-Host "Using docker command: $dockerCmd" -ForegroundColor DarkGray

  # The OTP Docker image entrypoint always uses /var/opentripplanner as the *single* input directory.
  # Therefore we mount backend/otp/graphs/<router> directly to /var/opentripplanner.
  $rootRouterConfig = Join-Path $otpDir 'router-config.json'
  $graphRouterConfig = Join-Path $graphsDir 'router-config.json'
  if ((Test-Path $rootRouterConfig) -and (-not (Test-Path $graphRouterConfig))) {
    Copy-Item -Force $rootRouterConfig $graphRouterConfig
  }

  # If we're using a full path to docker.exe, ensure its folder is on PATH
  # so helpers like docker-credential-desktop.exe can be found.
  if ($dockerCmd -like '*\\*' -and $dockerCmd -like '*.exe') {
    $dockerDir = Split-Path $dockerCmd -Parent
    if ($env:PATH -notlike "*$dockerDir*") {
      $env:PATH = "$dockerDir;$env:PATH"
    }
  }

  try { & $dockerCmd @('rm','-f','otp') | Out-Null } catch { }

  $volume = "${graphsDir}:/var/opentripplanner"

  $dockerArgs = @(
    'run','-d','--name','otp',
    '-p',"$Port`:8080",
    '-v',$volume,
    '-e',"JAVA_OPTS=-Xms1g -Xmx${HeapGb}g",
    'opentripplanner/opentripplanner:latest',
    '--build','--serve'
  )
  & $dockerCmd @dockerArgs | Out-Null

  if ($LASTEXITCODE -ne 0) {
    throw "Failed to start OTP container via Docker (exit code $LASTEXITCODE)."
  }

  Write-Host "OTP starting on http://localhost:$Port/otp (first build can take a while)" -ForegroundColor Green
  Write-Host 'Logs: docker logs -f otp' -ForegroundColor Yellow
  exit 0
}

$java = Get-Command java -ErrorAction SilentlyContinue
if ($java) {
  $jar = Join-Path $otpDir 'otp.jar'
  if (-not (Test-Path $jar)) {
    throw "Docker not found, and OTP jar missing: $jar. Install Docker Desktop OR download OTP jar into backend/otp/otp.jar"
  }

  Write-Host 'Docker not found. Starting OTP via Java...' -ForegroundColor Green
  Push-Location $otpDir
  & java "-Xmx${HeapGb}g" -jar $jar --build --serve | Write-Output
  Pop-Location
  exit 0
}

throw 'Neither Docker nor Java found. Install Docker Desktop (recommended) or install Java 17+ and provide backend/otp/otp.jar.'
