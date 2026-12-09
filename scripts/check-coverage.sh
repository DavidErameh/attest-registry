#!/usr/bin/env bash
set -euo pipefail
cd contracts
forge coverage --report lcov --no-match-coverage "(script|test|lib)" >/dev/null
awk -F: '
  /^LF:/{lf+=$2} /^LH:/{lh+=$2} /^BRF:/{brf+=$2} /^BRH:/{brh+=$2}
  END{
    lp=(lf?lh*100/lf:100); bp=(brf?brh*100/brf:100);
    printf "lines %.1f%% branches %.1f%%\n", lp, bp;
    if (lp<95 || bp<90) exit 1
  }' lcov.info
