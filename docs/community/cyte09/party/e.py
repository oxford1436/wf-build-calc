from slib import *
# 보어 후보: 지금 / 배러지→애모 / 래비지→애모 / 차지드쉘→애모
B={"now":"Ri+GH+CD+CL+Ba+Ra+El+CS","Ba>AS":"Ri+GH+CD+CL+AS+Ra+El+CS","Ra>AS":"Ri+GH+CD+CL+Ba+AS+El+CS","CS>AS":"Ri+GH+CD+CL+Ba+Ra+El+AS"}
# 사이트-09 (혼자): 추천 298 / 블라인드 레이지→프라임드 컨티뉴어티 199 / 트랜지언트→컨티 243 / 너리시 없음 / 라이즈 없음
V4={k:v for k,v in V5.items()}; V4["sh4"]=""; V4["tau4"]=False
S_={"rec":solo(),"v4":solo(sh=V4),"st199":solo(own=1.99),"st243":solo(own=2.43),"norise":solo(rise=False)}
W_={"wisp":frame(),"wispnohaste":frame(pod=0.0001)}
if __name__=="__main__":
    import sys
    for n,fr in S_.items():
        for fa in FAC: sjob("e_"+n,fr,[(c,"M") for c in B.values()],fa,[65,1450])
    for n,fr in W_.items():
        for fa in FAC: sjob("e_"+n,fr,[(c,"M") for c in B.values()],fa,[65,1450])
