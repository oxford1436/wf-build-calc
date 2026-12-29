import re,json,subprocess,sys,math
sys.stdout.reconfigure(encoding='utf-8')
js=subprocess.run(['node','-e',"global.window={};require('./data/weapons_full.js');const W=window.WF_WEAPONS||globalThis.WF_WEAPONS;console.log(JSON.stringify(W.map(w=>({ko:w.ko,en:w.en,slot:w.slot,cls:w.cls,type:w.type}))))"],capture_output=True,text=True,encoding='utf-8').stdout
W={w['ko']:w for w in json.loads(js)}
W['파라세시스']['slot']='melee'
best={}
for l in open('docs/sweep/report.md',encoding='utf-8'):
    c=[x.strip() for x in l.strip().strip('|').split('|')]
    if len(c)!=5: continue
    m=re.fullmatch(r'([\d.]+|—|-|∞) / ([\d.]+|—|-|∞) / ([\d.]+|—|-|∞)',c[4])
    if not m: continue
    try: v=[float(x) for x in m.groups()]
    except: continue
    if min(v)<=0: v=[max(x,.01) for x in v]
    g=math.exp(sum(map(math.log,v))/3)
    if c[0] not in best or g<best[c[0]][0]: best[c[0]]=(g,c[1],c[4],c[2],c[3])
rank={}
for s in ('primary','secondary','melee'):
    L=sorted((best[k][0],k) for k in best if W.get(k,{}).get('slot')==s)
    for i,(g,k) in enumerate(L): rank[k]=(s,i+1,len(L))
    print(s,len(L),'상위 25:',', '.join(f'{k} {g:.1f}' for g,k in L[:25]))
print('슬롯 없음',[k for k in best if k not in rank][:20])
fam=json.loads(sys.argv[1]) if len(sys.argv)>1 else []
q='AX-52;다크 소드;마기스타,생티 마기스타;벡티스,벡티스 프라임;뷰보니코,코다 뷰보니코;세도,세도 프라임;글랙시온,글랙시온 반달,테넷 글랙시온;듀얼 클리버즈,프리즈마 듀얼 클리버즈;바스무;보어,보어 프라임;세라믹 대거;나타루크;레이텀;버스튼,버스튼 프라임;본다르;브래튼,브래튼 반달,브래튼 프라임;스커지,스커지 프라임;시뮬러,사이노이드 시뮬러;아에그리트;오그리스,쿠바 오그리스;자르,쿠바 자르;케라티노스;콤,쿠바 콤;타이시스,코다 타이시스;아룸 스피노사;아지마;오큐코어;제니스;케스트렐,케스트렐 프라임;쿠바 브람마;테넷 디플로스;아르카 플라즈모어,테넷 아르카 플라즈모어;아퓨리스,아퓨리스 프라임;울프 슬레지;카두스;코다 바소시스트;테넷 엑제크;톤코어,쿠바 톤코어;트럼나,트럼나 프라임;파라세시스;펜모어;헥,베이코어 헥,쿠바 헥;판타즈마,판타즈마 프라임;플링크스,테넷 플링크스;티그리스,생티 티그리스,티그리스 프라임;패소시스트,코다 패소시스트;헤스파르'
for f in q.split(';'):
    o=[]
    for k in f.split(','):
        if k in best: s,r,n=rank[k]; o.append(f'{k}: {r}/{n} ({100*r/n:.0f}%) {best[k][0]:.1f}s [{best[k][1]}] {best[k][2]}')
        else: o.append(f'{k}: 표에 없음')
    print(' || '.join(o))
