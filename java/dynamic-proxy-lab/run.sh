#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"

mvn -q -DskipTests compile dependency:build-classpath \
    -Dmdep.outputFile=target/classpath.txt

classpath="target/classes:$(cat target/classpath.txt)"

java \
    --add-opens java.base/java.lang=ALL-UNNAMED \
    -cp "$classpath" \
    com.jiangbyte.lab.proxy.ProxyLabMain
