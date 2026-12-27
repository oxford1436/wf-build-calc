x=$1; node "$WFREPO/docs/community/riven_pick/mc_detail.js" job_$x.json > out_$x.json 2>> err.txt
TRIALS=250 GAP=${2:-0.19} node "$WFREPO/docs/community/riven_pick/boar_sim.js" out_$x.json > sim_$x.json 2>> err.txt
