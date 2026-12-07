#!/usr/bin/env bash
set -euo pipefail

rm -rf out dist
mkdir -p out/main out/test dist

mapfile -t SRC_FILES < <(find src -name '*.java')
javac --release 17 -encoding UTF-8 -d out/main "${SRC_FILES[@]}"

mapfile -t TEST_FILES < <(find test -name '*.java')
javac --release 17 -encoding UTF-8 -d out/test -cp "out/main:lib/junit-4.13.2.jar:lib/hamcrest-core-1.3.jar" "${TEST_FILES[@]}"

java -cp "out/main:out/test:lib/junit-4.13.2.jar:lib/hamcrest-core-1.3.jar" \
  org.junit.runner.JUnitCore \
  bookingengine.config.BookingConfigTest \
  bookingengine.core.BookingManagerTest \
  bookingengine.core.ReportServiceTest \
  bookingengine.persistence.JsonCodecTest \
  bookingengine.persistence.StateStoreTest \
  bookingengine.api.BookingApiServerTest

jar --create --file dist/booking-engine.jar --main-class bookingengine.Main -C out/main .
echo "Build and tests succeeded. JAR: dist/booking-engine.jar"
