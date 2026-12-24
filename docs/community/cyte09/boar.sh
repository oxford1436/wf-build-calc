#!/bin/bash
# 보어 프라임: mc_detail → 변형·팩션별로 나눠 boar_sim
cd "$(dirname "$0")"; export NODE_PATH=$(npm root -g)
node ../riven_pick/mc_detail.js raw/boar_jobs.json > raw/boar_out.json
python3 - <<'P'
import json
for x in json.load(open('raw/boar_out.json')): json.dump([x],open('/tmp/cy_'+x['name'].replace('|','__').replace('>','_')+'.json','w'))
P
rm -f /tmp/cysim_*; ls /tmp/cy_*.json | xargs -P 2 -I{} sh -c 'TRIALS=${TRIALS:-400} node ../riven_pick/boar_sim.js {} > /tmp/cysim_$(basename {})'
python3 - <<'P'
import json,glob,math,os
R={}
for p in glob.glob('/tmp/cysim_cy_*.json'):
    n,f=os.path.basename(p)[9:-5].split('__'); o=list(json.load(open(p)).values())[0]
    R.setdefault(n,{})[f]={(c,l):math.log(12/(T+1/o['rate'])) for c,lv in o['T'].items() for l,T in lv.items()}
b=R['now'];out={}
for n,r in R.items():
    g=lambda sel:round(100*math.exp(sum(r[f][k]-b[f][k] for f in r for k in r[f] if sel(f,k))/sum(1 for f in r for k in r[f] if sel(f,k))),1)
    out[n]={'all':g(lambda f,k:1),**{l:g(lambda f,k,l=l:k[1]==l) for l in('lo','hi','top')},**{f[:6]:g(lambda q,k,f=f:q==f) for f in r}}
for n,v in sorted(out.items(),key=lambda x:-x[1]['all']): print(n.ljust(12),v)
json.dump(out,open('raw/boar_rel.json','w'),ensure_ascii=False,indent=0)
P
