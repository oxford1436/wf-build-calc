#!/bin/sh
for f in "$@"; do o="${f%.args.json}.out.json"; [ -s "$o" ] && continue; node search.js 5 "$(cat $f)" > "$o" 2> "${f%.args.json}.err"; done
