#!/usr/bin/env sh
set -eu
node scripts/benchmark.mjs benchmark-results.json
echo "Raw measurements written to benchmark-results.json. Review and copy them into docs/BENCHMARK_RESULTS.md; do not publish unreviewed numbers."

