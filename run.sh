#!/usr/bin/env bash
set -euo pipefail

APP_NAME="student-attendance-portal"
APP_VERSION="1.0.0"
JAR_PATH="target/${APP_NAME}-${APP_VERSION}.jar"
MODE="run"

for arg in "$@"; do
  case "$arg" in
    --test-only)
      MODE="test"
      ;;
    --package-only)
      MODE="package"
      ;;
    -h|--help)
      echo "Usage: ./run.sh [--test-only | --package-only]"
      echo "  default         Run JUnit 5/MockMvc tests, package JAR, and start server"
      echo "  --test-only     Run Maven test suite only"
      echo "  --package-only  Run tests and build executable JAR without starting server"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      echo "Run './run.sh --help' for usage." >&2
      exit 1
      ;;
  esac
done

if ! command -v java >/dev/null 2>&1; then
  echo "Error: Java 21+ is required but 'java' was not found on PATH." >&2
  exit 1
fi

JAVA_MAJOR="$(java -version 2>&1 | awk -F '"' '/version/ {print $2}' | cut -d. -f1)"
if [ "${JAVA_MAJOR:-0}" -lt 21 ]; then
  echo "Error: Java 21 or newer is required (detected Java ${JAVA_MAJOR:-unknown})." >&2
  exit 1
fi

if [ -x "./mvnw" ]; then
  MVN_CMD="./mvnw"
elif command -v mvn >/dev/null 2>&1; then
  MVN_CMD="mvn"
else
  echo "Error: Maven ('mvn') or Maven Wrapper ('./mvnw') was not found." >&2
  exit 1
fi

echo "==> Running tests with ${MVN_CMD} (Java ${JAVA_MAJOR})"
if [ "$MODE" = "test" ]; then
  exec "$MVN_CMD" -B -ntp clean test
fi

echo "==> Testing and packaging ${JAR_PATH}"
"$MVN_CMD" -B -ntp clean package

if [ "$MODE" = "package" ]; then
  echo "==> Packaged successfully: ${JAR_PATH}"
  exit 0
fi

if [ ! -f "$JAR_PATH" ]; then
  echo "Error: Expected artifact not found at ${JAR_PATH}" >&2
  exit 1
fi

PORT="${PORT:-8080}"
echo "==> Starting ${APP_NAME} on http://localhost:${PORT}"
exec java -jar "$JAR_PATH" --server.port="${PORT}"
