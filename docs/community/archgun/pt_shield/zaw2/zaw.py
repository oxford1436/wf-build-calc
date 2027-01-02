# formula of the Profit-Taker calculator sheet: base*2/3*(1+B+V)*(1+V+swap)*fac*stance*vuln*crit ; cap/need 162,993 ; +1.2 cd bond
import itertools
CH=162993
Z={'크리파스':(205,.36,2.2,1,1.116),'발라':(216,.32,2.0,2,1.166)}
def crit(cc,cd): t=int(cc+1e-9); f=cc-t; return [(1-f,1+t*(cd-1)),(f,1+(t+1)*(cd-1))]
def exp_throws(pv):
    from collections import defaultdict
    st={0.:1.};E=0
    for n in range(15):
        nx=defaultdict(float)
        for s,q in st.items():
            E+=q
            for p,v in pv:
                if p>1e-9 and s+v<1: nx[round(s+v,5)]+=q*p
        st=nx
        if not st: break
    return E
def run(z,B,cc,cd,fac,V=8.195,swap=0,bond=1.2,el=dict(전기=.9,가스=1.8,부식=2.4,바이러스=1.341)):
    b,c0,d0,st,_=Z[z]; cc=c0*(1+cc); cd=d0*(1+cd)+bond
    k=b*(1+B+V)*(1+V+swap)*fac*st; C=crit(cc,cd); R={}
    for n,m in (('충격',2/3),('관통',1),('베기',2/3)): R[n]=[(p,k*m*x/CH) for p,x in C]
    for n,w in el.items(): R[n]=[(p,2*w*k*x/CH) for p,x in C]
    R['폭발틱']=[(p,k*x/CH) for p,x in C]; R['전기틱']=[(p,k*el['전기']*x/CH) for p,x in C]
    return {n:(round(exp_throws(v),2),round(min(x for p,x in v if p>1e-9),2)) for n,v in R.items()},cc,cd
def show(n,*a,**k):
    R,cc,cd=run(*a,**k); ips=sum(R[x][0] for x in('충격','관통','베기'))/3
    print(f"{n:38s} 치확{cc*100:4.0f}% 배율{cd:5.2f} 물리평균 {ips:.2f} | "+' '.join(f'{t}{v[0]}({v[1]})' for t,v in R.items()))
if __name__=='__main__':
    for sw in (0,1.65):
        print('비거러스 스왑',sw)
        show('지금: 크리파스 오르건섀터+퓨리','크리파스',1.375,2.75,.9,1.55,swap=sw)
        show('새 세팅 리벤 최저','크리파스',1.375,2.75+1.8225,.91125,1.55,swap=sw)
        show('새 세팅 리벤 최고','크리파스',1.375,2.75+2.2275,1.11375,1.55,swap=sw)
        show('발라 같은 모드(오르건섀터), 리벤 없음','발라',1.375,2.75,.9,1.55,swap=sw)
    print('--- 견고성(스왑 0)')
    for n,kw in (('본드 꺼짐',dict(bond=0)),('위력 250%',dict(V=6.875)),('위력 200%',dict(V=5.5)),('벡스 절반',dict(V=4.1)),('벡스 절반+스왑',dict(V=4.1,swap=1.65))):
        show('발라 '+n,'발라',1.375,2.75,.9,1.55,**kw); show('크리파스 리벤최저 '+n,'크리파스',1.375,2.75+1.8225,.91125,1.55,**kw); show('크리파스 리벤최고 '+n,'크리파스',1.375,2.75+2.2275,1.11375,1.55,**kw)
    show('크리파스 리벤최저, 몰튼·피버 랭크2','크리파스',1.375,2.75+1.8225,.91125,1.55,el=dict(전기=.9,가스=.9,부식=2.4,바이러스=1.341))
    show('발라 세트 랭크7','발라',1.0,2.0,.9,1.55)
    print('스탠스 2배가 직격에 안 걸린다면'); Z['발라']=(216,.32,2.0,1,1.166); show('발라 x1','발라',1.375,2.75,.9,1.55)
    print('공속 크리파스',1.116*1.3,1.116*(1.55+.556),1.116*(1.55+.679),'발라 P퓨리',1.166*1.55)
