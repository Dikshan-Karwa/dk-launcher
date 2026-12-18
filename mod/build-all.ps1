# Builds our mod for every supported version and puts the files where the launcher picks them up.
# Run from the mod folder:  .\build-all.ps1
# Java writes a note to the error stream, so failures are judged by the exit code instead.
$ErrorActionPreference = 'Continue'
$versions = [ordered]@{
    '26.4.1'  = '0.169.5+26.4.1'
    '26.4'    = '0.169.4+26.4'
    '26.3'    = '0.169.4+26.3'
    '26.2'    = '0.161.2+26.2'
    '26.1.2'  = '0.155.5+26.1.2'
    '26.1.1'  = '0.145.4+26.1.1'
    '26.1'    = '0.145.1+26.1'
    '1.21.11' = '0.141.7+1.21.11'
    '1.21.10' = '0.138.4+1.21.10'
    '1.21.9'  = '0.134.1+1.21.9'
    '1.21.8'  = '0.136.1+1.21.8'
    '1.21.7'  = '0.129.0+1.21.7'
    '1.21.6'  = '0.128.2+1.21.6'
    '1.21.5'  = '0.128.2+1.21.5'
    '1.21.4'  = '0.119.4+1.21.4'
    '1.21.3'  = '0.114.1+1.21.3'
    '1.21.2'  = '0.106.1+1.21.2'
    '1.21.1'  = '0.116.19+1.21.1'
    '1.21'    = '0.102.0+1.21'
    '1.20.6'  = '0.100.8+1.20.6'
    '1.20.5'  = '0.97.8+1.20.5'
    '1.20.4'  = '0.97.3+1.20.4'
    '1.20.3'  = '0.91.1+1.20.3'
    '1.20.2'  = '0.91.6+1.20.2'
    '1.20.1'  = '0.92.13+1.20.1'
    '1.20'    = '0.83.0+1.20'
    '1.19.4'  = '0.87.2+1.19.4'
    '1.19.3'  = '0.76.1+1.19.3'
    '1.19.2'  = '0.77.0+1.19.2'
    '1.19.1'  = '0.58.5+1.19.1'
    '1.19'    = '0.58.0+1.19'
}
# Without this, Java on this PC fails with "Unable to establish loopback connection".
New-Item -ItemType Directory -Force "$PSScriptRoot\.gradle\tmp" | Out-Null
$env:JAVA_TOOL_OPTIONS = "-Djdk.net.unixdomain.tmpdir=$PSScriptRoot\.gradle\tmp"
$out = "$PSScriptRoot\..\launcher\resources\mods"
$modVersion = ((Get-Content "$PSScriptRoot\gradle.properties" | Where-Object { $_ -like 'mod_version=*' }) -split '=')[1].Trim()
New-Item -ItemType Directory -Force $out | Out-Null
# 26.x needs Java 25 and a newer Loom. Set DK_JDK25 to a Java 25 folder if your own Gradle settings pin another Java.
$jdkArg = @()
if ($env:DK_JDK25) { $jdkArg = @("-Dorg.gradle.java.home=$($env:DK_JDK25)".Replace('\', '/')) }
foreach ($version in $versions.Keys) {
    $loom = if ($version -like '26.*') { '1.20.2' } else { '1.17-SNAPSHOT' }
    & "$PSScriptRoot\gradlew.bat" -p $PSScriptRoot build -q "-Pminecraft_version=$version" "-Pfabric_api_version=$($versions[$version])" "-Ploom_version=$loom" @jdkArg
    if ($LASTEXITCODE -ne 0) { throw "Build for $version failed." }
    Copy-Item "$PSScriptRoot\build\libs\dklauncher-mc$version-$modVersion.jar" "$out\dklauncher-$version.jar" -Force
    Write-Host "Built $version"
}
