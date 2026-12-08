<#
.SYNOPSIS
  Generates an Android release signing keystore for Synapse.
.DESCRIPTION
  Creates release.keystore with 2048-bit RSA key and 25-year validity (10,000 days).
  Configurable via parameters or environment variables.
.EXAMPLE
  .\scripts\generate-keystore.ps1 -Alias "synapse-release" -KeystorePath "android/release.keystore"
#>

[CmdletBinding()]
param (
  [string]$Alias = "synapse-release",
  [string]$KeystorePath = "",
  [string]$StorePass = "synapse-secure-pass2026",
  [string]$KeyPass = "synapse-secure-pass2026",
  [string]$DName = "CN=Synapse Todo, OU=Mobile, O=Synapse Inc, L=San Francisco, ST=California, C=US",
  [int]$ValidityDays = 10000,
  [int]$KeySize = 2048
)

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   Synapse Android Release Keystore Generator             " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# Resolve default keystore path relative to project root
$projectRoot = Split-Path -Path $PSScriptRoot -Parent
if ([string]::IsNullOrWhiteSpace($KeystorePath)) {
  $KeystorePath = Join-Path $projectRoot "release.keystore"
} elseif (![System.IO.Path]::IsPathRooted($KeystorePath)) {
  $KeystorePath = Join-Path $projectRoot $KeystorePath
}
$resolvedPath = [System.IO.Path]::GetFullPath($KeystorePath)

# Ensure output directory exists if path contains a subdirectory
$targetDir = Split-Path -Path $resolvedPath -Parent
if ($targetDir -and !(Test-Path -Path $targetDir)) {
  New-Item -ItemType Directory -Path $targetDir -Force | Out-Null
}

if (Test-Path -Path $resolvedPath) {
  Write-Warning "Keystore already exists at: $resolvedPath"
  $overwrite = Read-Host "Do you want to overwrite it? (y/N)"
  if ($overwrite -ne 'y' -and $overwrite -ne 'Y') {
    Write-Host "Keeping existing keystore. Aborting." -ForegroundColor Yellow
    exit 0
  }
  Remove-Item -Path $resolvedPath -Force
}

# Locate keytool
$keytoolCmd = $null
if (Get-Command keytool -ErrorAction SilentlyContinue) {
  $keytoolCmd = "keytool"
} elseif ($env:JAVA_HOME -and (Test-Path "$env:JAVA_HOME\bin\keytool.exe")) {
  $keytoolCmd = "$env:JAVA_HOME\bin\keytool.exe"
} else {
  # Search common Android Studio / JDK paths on Windows
  $potentialPaths = @(
    "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe",
    "C:\Program Files\Android\Android Studio\jre\bin\keytool.exe",
    "C:\Program Files\Eclipse Adoptium\*\bin\keytool.exe",
    "C:\Program Files\Java\*\bin\keytool.exe"
  )
  foreach ($pathPattern in $potentialPaths) {
    $match = Get-Item -Path $pathPattern -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($match) {
      $keytoolCmd = $match.FullName
      break
    }
  }
}

if ($keytoolCmd) {
  Write-Host "Found keytool: $keytoolCmd" -ForegroundColor Green
  Write-Host "Generating RSA $KeySize-bit key for alias '$Alias'..." -ForegroundColor Gray

  & $keytoolCmd -genkeypair `
    -v `
    -keystore $resolvedPath `
    -alias $Alias `
    -keyalg RSA `
    -keysize $KeySize `
    -validity $ValidityDays `
    -storepass $StorePass `
    -keypass $KeyPass `
    -dname $DName

  if ($LASTEXITCODE -eq 0 -and (Test-Path $resolvedPath)) {
    Write-Host "`nSuccessfully created release keystore at:" -ForegroundColor Green
    Write-Host "  -> $resolvedPath" -ForegroundColor White
    Write-Host "`nKeystore Details:" -ForegroundColor Cyan
    Write-Host "  Alias: $Alias"
    Write-Host "  Validity: $ValidityDays days"
    Write-Host "  Password: [Configured]"
  } else {
    Write-Error "Keytool execution failed with exit code $LASTEXITCODE."
    exit 1
  }
} else {
  Write-Host "Keytool binary not found in PATH or standard JDK directories." -ForegroundColor Yellow
  Write-Host "Creating a placeholder release.keystore for development/pipeline readiness..." -ForegroundColor Yellow

  # Generate deterministic dummy bytes for CI/mock environment
  $dummyBytes = [System.Text.Encoding]::UTF8.GetBytes("SYNAPSE_STANDIN_KEYSTORE_DATA_v1.0")
  [System.IO.File]::WriteAllBytes($resolvedPath, $dummyBytes)

  Write-Host "`nCreated release.keystore placeholder at:" -ForegroundColor Yellow
  Write-Host "  -> $resolvedPath" -ForegroundColor White
  Write-Host "`nTo generate a production cryptographic keystore, install JDK/Android Studio and re-run this script." -ForegroundColor Gray
}

# Create companion release.properties
$propPath = Join-Path (Split-Path $resolvedPath -Parent) "release.properties"
$propContent = @"
# Synapse Release Keystore Configuration
storeFile=$resolvedPath
keyAlias=$Alias
storePassword=$StorePass
keyPassword=$KeyPass
"@
Set-Content -Path $propPath -Value $propContent
Write-Host "Keystore configuration written to: $propPath" -ForegroundColor Green
Write-Host "Keystore generation completed." -ForegroundColor Cyan
