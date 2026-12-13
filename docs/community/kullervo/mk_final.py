# final frame config for the weapon ranking: start = each weapon's app-run build under the base config (out_weapons.json)
import json
j=json.load(open('jobs_frame.json')); d=json.load(open('out_weapons.json'))
W=[]
for w in d['weapons']:
    if 'start' not in w: continue
    st=w['start']; starts=[{"ids":v['ids'],"arcane":v['arcane']} for v in w['v']]
    W.append({"w":w['w'],"a":w['a'],"start":st,"starts":starts})
F={"fa1":"아케인 스트라이크","aura":"corrosive_projection"}
V=[{"n":"최종: 로어 · 퓨리+스트라이크 · 코로시브 · 위력 313","f":F},
   {"n":"워크라이 · 퓨리+스트라이크 · 코로시브","f":dict(F,helminth="Warcry")}]
for tag,W8 in [("main",None),("lv300",{"crowd+{\"level\":300}":1,"single+{\"tier\":\"heavy\",\"level\":300}":1,"boss+{\"level\":300}":1})]:
    job={"weapons":W,"base":j['base'],"variants":V}
    if W8: job["weights"]=W8
    json.dump(job,open(f"jobs_wfinal_{tag}.json","w"),ensure_ascii=False)
print(len(W))
