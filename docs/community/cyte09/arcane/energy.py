"""에너지 90% 이상을 지키는 시간의 비율 (사이트-09, 너리시 켜짐). 초 단위 흐름만 보는 간단한 계산, 난수 없음(위상만 바꿔 평균).
가정: 회복 초당 8.4(에너지 넥서스 3 × 너리시, 11-19 영상 8.3과 일치), 사격 중에도 같음. 오브 없음.
스컬프터: 물건을 만드는 시전 뒤 12초 동안 효율 175%. 꺼진 상태의 첫 시전은 원래 비용."""
import sys
BASE={"resup":50,"nour":75,"seek":25}
def run(emax,mag_s,sculpt=True,on=None,cost_on=18.0,duty=(1e9,0),regen=8.4,T=1800,dt=.05,eff=.45):
    # duty=(교전 초, 쉬는 초): 쉬는 동안은 시전 없음
    e=emax; t=0; sc=-1e9; nx={"resup":0,"nour":0.0,"seek":20.0}; ok=fire=0; dry=0; low=0
    full=lambda b:b*(2-eff)
    while t<T:
        cyc=duty[0]+duty[1]; fighting=(t%cyc)<duty[0]
        for k,per in (("nour",43),("seek",60),("resup",mag_s)):
            if t>=nx[k] and (fighting or k!="resup"):
                b=BASE[k]; act=sculpt and t-sc<12
                c=(cost_on*b/50 if act else full(b))
                if e>=c:
                    e-=c; nx[k]=t+per
                    if k in("resup","seek"): sc=t
                else: dry+=dt
        e=min(emax,e+regen*dt); low=low
        if fighting:
            fire+=dt; ok+= e>=.9*emax*dt/dt and dt or 0
        t+=dt
    return ok/fire,dry/fire,e/emax
if __name__=="__main__":
    print("최대에너지 탄창초 스컬프터 시전비용 교전/휴식 -> 90%이상 비율 / 에너지 바닥 비율")
    for lab,emax,sc in (("지금 아케인",655,True),("라이즈→배터리",700,True),("스컬프터→배터리",700,False)):
        for gl,ms in (("애모스톡",3.41),("차지드쉘",2.02),("애모+위습연사",1.99),("차지드+위습연사",1.18)):
            for co in ((12.5,17.5,19) if sc else (0,)):
                r=[run(emax,ms,sc,cost_on=co,duty=d) for d in ((1e9,0),(20,10),(8,5))]
                print(lab.ljust(9),gl.ljust(8),co,"|"," ".join(f"{a*100:.0f}%/{b*100:.0f}%" for a,b,_ in r))
