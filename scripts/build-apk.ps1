<#
.SYNOPSIS
  Builds, aligns, and signs the Synapse Android release APK using Gradle & apksigner.
#>

[CmdletBinding()]
param (
  [string]$OutputDir = "",
  [string]$KeystorePath = "",
  [string]$StorePass = "synapse-secure-pass2026",
  [string]$KeyAlias = "synapse-release",
  [switch]$SkipWebBuild
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Path $PSScriptRoot -Parent
Set-Location -Path $projectRoot

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "       Synapse Android Release APK Builder & Signer       " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# Auto-detect JAVA_HOME if not set (prefer JDK 21 for Capacitor 8, fallback to 17)
if ([string]::IsNullOrWhiteSpace($env:JAVA_HOME) -or !(Test-Path "$env:JAVA_HOME\bin\java.exe")) {
  $jdk = Get-Item "$env:LOCALAPPDATA\Java\jdk-21*" -ErrorAction SilentlyContinue | Select-Object -First 1
  if (!$jdk) {
    $jdk = Get-Item "C:\Program Files\Eclipse Adoptium\jdk-21*" -ErrorAction SilentlyContinue | Select-Object -First 1
  }
  if (!$jdk) {
    $jdk = Get-Item "C:\Program Files\Eclipse Adoptium\jdk-17*" -ErrorAction SilentlyContinue | Select-Object -First 1
  }
  if ($jdk) {
    $env:JAVA_HOME = $jdk.FullName
    $env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
  }
}

# Auto-detect ANDROID_HOME if not set
if ([string]::IsNullOrWhiteSpace($env:ANDROID_HOME) -or !(Test-Path $env:ANDROID_HOME)) {
  $defaultSdk = Join-Path $env:LOCALAPPDATA "Android\Sdk"
  if (Test-Path $defaultSdk) {
    $env:ANDROID_HOME = $defaultSdk
    $env:ANDROID_SDK_ROOT = $defaultSdk
  }
}

if ([string]::IsNullOrWhiteSpace($env:JAVA_HOME) -or !(Test-Path "$env:JAVA_HOME\bin\java.exe")) {
  throw "JAVA_HOME not found. Install OpenJDK 17."
}
if ([string]::IsNullOrWhiteSpace($env:ANDROID_HOME) -or !(Test-Path $env:ANDROID_HOME)) {
  throw "ANDROID_HOME not found. Install Android SDK."
}

Write-Host "Using JAVA_HOME:    $env:JAVA_HOME" -ForegroundColor Gray
Write-Host "Using ANDROID_HOME: $env:ANDROID_HOME" -ForegroundColor Gray

# Output directory
if ([string]::IsNullOrWhiteSpace($OutputDir)) {
  $OutputDir = Join-Path $projectRoot "build\outputs\apk\release"
} elseif (![System.IO.Path]::IsPathRooted($OutputDir)) {
  $OutputDir = Join-Path $projectRoot $OutputDir
}
New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null

# Keystore
if ([string]::IsNullOrWhiteSpace($KeystorePath)) {
  $KeystorePath = Join-Path $projectRoot "release.keystore"
} elseif (![System.IO.Path]::IsPathRooted($KeystorePath)) {
  $KeystorePath = Join-Path $projectRoot $KeystorePath
}

Write-Host "`n[Step 1/5] Checking Release Keystore..." -ForegroundColor Yellow
if (!(Test-Path $KeystorePath) -or (Get-Item $KeystorePath).Length -lt 100) {
  if (Test-Path $KeystorePath) { Remove-Item $KeystorePath -Force }
  $genScript = Join-Path $PSScriptRoot "generate-keystore.ps1"
  & powershell -ExecutionPolicy Bypass -File $genScript -KeystorePath $KeystorePath -Alias $KeyAlias -StorePass $StorePass
}

Write-Host "`n[Step 2/5] Building Web Assets (dist)..." -ForegroundColor Yellow
if (-not $SkipWebBuild) {
  cmd.exe /c "npm run build"
  if ($LASTEXITCODE -ne 0) { throw "npm run build failed with exit code $LASTEXITCODE" }
}

Write-Host "`n[Step 3/5] Syncing Capacitor Android Assets..." -ForegroundColor Yellow
$androidDir = Join-Path $projectRoot "android"
if (!(Test-Path $androidDir)) {
  throw "Android directory not found. Run 'npx cap add android' first."
}
cmd.exe /c "npx cap sync android"
if ($LASTEXITCODE -ne 0) { throw "npx cap sync android failed with exit code $LASTEXITCODE" }

# Write local.properties so Gradle knows sdk.dir
$localProps = Join-Path $androidDir "local.properties"
$escapedSdk = $env:ANDROID_HOME -replace '\\', '\\'
Set-Content -Path $localProps -Value "sdk.dir=$escapedSdk" -Encoding ASCII

Write-Host "`n[Step 4/5] Compiling Android Release APK via Gradle..." -ForegroundColor Yellow
$gradlew = Join-Path $androidDir "gradlew.bat"
if (!(Test-Path $gradlew)) {
  throw "gradlew.bat not found in $androidDir"
}

Push-Location $androidDir
cmd.exe /c "gradlew.bat assembleRelease"
$gradleExit = $LASTEXITCODE
Pop-Location
if ($gradleExit -ne 0) {
  throw "Gradle assembleRelease failed with exit code $gradleExit"
}

$rawApkPath = Join-Path $androidDir "app\build\outputs\apk\release\app-release-unsigned.apk"
if (!(Test-Path $rawApkPath)) {
  throw "Expected unsigned APK not found at $rawApkPath"
}

Write-Host "`n[Step 5/5] Aligning & Signing APK with apksigner..." -ForegroundColor Yellow
$buildToolsDir = Get-ChildItem (Join-Path $env:ANDROID_HOME "build-tools") | Sort-Object Name -Descending | Select-Object -First 1
if (!$buildToolsDir) {
  throw "No Android build-tools found under $env:ANDROID_HOME\build-tools"
}

$zipalign = Join-Path $buildToolsDir.FullName "zipalign.exe"
$apksigner = Join-Path $buildToolsDir.FullName "apksigner.bat"
$alignedApk = Join-Path $OutputDir "synapse-aligned.apk"
$finalApk = Join-Path $OutputDir "synapse-v1.0.0-release-signed.apk"

if (Test-Path $alignedApk) { Remove-Item $alignedApk -Force }
if (Test-Path $finalApk) { Remove-Item $finalApk -Force }

& $zipalign -v -p 4 $rawApkPath $alignedApk | Out-Null
if ($LASTEXITCODE -ne 0) { throw "zipalign failed with exit code $LASTEXITCODE" }

& $apksigner sign `
  --ks $KeystorePath `
  --ks-key-alias $KeyAlias `
  --ks-pass "pass:$StorePass" `
  --key-pass "pass:$StorePass" `
  --out $finalApk `
  $alignedApk
if ($LASTEXITCODE -ne 0) { throw "apksigner sign failed with exit code $LASTEXITCODE" }

if (Test-Path $alignedApk) { Remove-Item $alignedApk -Force }

Write-Host "`nVerifying APK signature..." -ForegroundColor Yellow
& $apksigner verify --verbose $finalApk
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed with exit code $LASTEXITCODE" }

$sha256 = (Get-FileHash -Path $finalApk -Algorithm SHA256).Hash
$checksumFile = "$finalApk.sha256"
Set-Content -Path $checksumFile -Value "$sha256  $([System.IO.Path]::GetFileName($finalApk))"

$apkSize = (Get-Item -Path $finalApk).Length
$apkSizeMB = [Math]::Round($apkSize / 1MB, 2)

Write-Host "`n==========================================================" -ForegroundColor Green
Write-Host "   REAL ANDROID APK BUILD & SIGNING SUCCESSFUL!           " -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Green
Write-Host "Signed APK:       $finalApk"
Write-Host "Size:             $apkSize bytes ($apkSizeMB MB)"
Write-Host "SHA256:           $sha256"
Write-Host "==========================================================" -ForegroundColor Green
