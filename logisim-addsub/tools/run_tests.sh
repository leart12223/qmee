#!/usr/bin/env bash
# Regenerate addsub.circ, check its wiring and run every test-vector file against it.
# Usage: tools/run_tests.sh path/to/logisim-generic-2.7.1.jar
set -euo pipefail
JAR=$(realpath "${1:?path to a Logisim jar}")
cd "$(dirname "$0")"
javac -cp "$JAR" Dump.java TestRunner.java
python3 gen_circ.py "$JAR"
python3 check_conn.py "$JAR" ../addsub.circ
python3 make_vectors.py
status=0
for c in HA FA AddSub4 PriorityEncoder ResultCheck Complement BCD7Seg DisplayControl main; do
  java -cp "$JAR:." TestRunner ../addsub.circ "$c" "../tests/$c.txt" 2>/dev/null || status=1
done
exit $status
