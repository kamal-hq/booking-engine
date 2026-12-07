$ErrorActionPreference = "Stop"

if (Test-Path "out") { Remove-Item -Recurse -Force "out" }
if (Test-Path "dist") { Remove-Item -Recurse -Force "dist" }

New-Item -ItemType Directory -Force -Path "out\main" | Out-Null
New-Item -ItemType Directory -Force -Path "out\test" | Out-Null
New-Item -ItemType Directory -Force -Path "dist" | Out-Null

$srcFiles = Get-ChildItem -Path "src" -Recurse -Filter "*.java" | ForEach-Object { $_.FullName }
& javac --release 17 -encoding UTF-8 -d "out\main" @srcFiles
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$testFiles = Get-ChildItem -Path "test" -Recurse -Filter "*.java" | ForEach-Object { $_.FullName }
$testCp = "out\main;lib\junit-4.13.2.jar;lib\hamcrest-core-1.3.jar"
& javac --release 17 -encoding UTF-8 -d "out\test" -cp $testCp @testFiles
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$runCp = "out\main;out\test;lib\junit-4.13.2.jar;lib\hamcrest-core-1.3.jar"
& java -cp $runCp org.junit.runner.JUnitCore `
    bookingengine.config.BookingConfigTest `
    bookingengine.core.BookingManagerTest `
    bookingengine.core.ReportServiceTest `
    bookingengine.persistence.JsonCodecTest `
    bookingengine.persistence.StateStoreTest `
    bookingengine.api.BookingApiServerTest
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

& jar --create --file "dist\booking-engine.jar" --main-class bookingengine.Main -C "out\main" .
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Build and tests succeeded. JAR: dist\booking-engine.jar"
