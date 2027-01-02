import sys; from riven_vuln import *
pool=['갈바디퓨','배럴디퓨','리썰토렌트','P갬빗','P타겟','P익스펠','딥프리즈','아이소토프','마이트','호넷','크리핑','아네믹']
riv=sys.argv[1].split(','); setr(riv,1.0); L=[]
for c in itertools.combinations(pool,7):
    if {'갈바디퓨','배럴디퓨'}<=set(c) or {'P갬빗','크리핑'}<=set(c): continue
    r=evalb(('리벤',)+c,250)
    if r: L.append((r[0],c))
L.sort(); M=sorted((evalb(('리벤',)+c,3000)[0],c) for _,c in L[:6]); setr(riv,.9); lo=evalb(('리벤',)+M[0][1],3000)[0]; setr(riv,1.1); hi=evalb(('리벤',)+M[0][1],3000)[0]
print(f"{'+'.join(riv):22s} 중간 {M[0][0]:.3f} 최저 {lo:.3f} 최고 {hi:.3f} | {' '.join(M[0][1])} || 2위 {M[1][0]:.3f} {' '.join(M[1][1])}",flush=True)
