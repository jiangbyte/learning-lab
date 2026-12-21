#!/usr/bin/env bash
set -euo pipefail

# 无论从哪个目录执行脚本，都先切到实验工程根目录。
cd "$(dirname "${BASH_SOURCE[0]}")"

# 编译主代码并由 Maven 计算出 CGLIB、ASM 等依赖的完整 classpath。
mvn -q -DskipTests compile dependency:build-classpath \
    -Dmdep.outputFile=target/classpath.txt

# target/classes 放本工程编译结果，classpath.txt 放第三方依赖路径。
classpath="target/classes:$(cat target/classpath.txt)"

# CGLIB 3.3.0 在 JDK 17+ 上需要开放 java.lang，否则动态生成类时会抛 InaccessibleObjectException。
java \
    --add-opens java.base/java.lang=ALL-UNNAMED \
    -cp "$classpath" \
    com.jiangbyte.lab.proxy.ProxyLabMain
