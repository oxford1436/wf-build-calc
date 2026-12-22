#!/bin/bash
export NODE_PATH=$(npm root -g); cd /home/claude/wf-build-calc/docs/community/brysko
printf '%s\n' "$@" | xargs -P 2 -I{} bash -c 'timeout 1500 node ../u45/recheck.js {}.json > out_{}.json 2> /tmp/err_b_{}.txt'
