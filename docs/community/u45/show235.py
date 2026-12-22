import json,sys
for n in sys.argv[1:]:
    try: d=json.load(open('out_%s.json'%n))
    except Exception as e: print('==',n,'ERR',e, open('/tmp/err_%s.txt'%n).read()[:400]); continue
    if d.get('bad') or d.get('errs'): print('==',n,'BAD',d.get('bad'),d.get('errs'))
    if 'base' not in d: continue
    print('\n=====',n,d['atk'],d.get('evo'),'|',d['base']['lay'],d['base']['stat'])
    print('  ',' · '.join(d['base']['mods']))
    print('  scen',d['scen'])
    for s in d['slots']:
        if s['slot']=='리벤': continue
        print('   ',s['slot'],'->',' / '.join('%s%s %.1f'%(b['ko'],'*' if b['u45'] else '',b['geo']*100) for b in s['best']),'| u45',s.get('u45best'))
    for v in d['variants']:
        if 'err' in v: print('  V ERR',v); continue
        print('  V',v['n'],'%.1f'%(v['geo']*100),[round(x*100) for x in v['per'].values()],'CLASH' if v['clash'] else '',v['arcane'])
    for v in d.get('found',[]):
        print('  F',v['n'],'%.1f'%(v['geo']*100),[round(x*100) for x in v['per'].values()],v['arcane'],v['lay'],'\n      ',' · '.join(v['mods']))
    for q in d.get('pairs',[]): print('  P %.1f'%(q['geo']*100),[round(x*100) for x in q['per'].values()],q['x'],'|',q['y'])
