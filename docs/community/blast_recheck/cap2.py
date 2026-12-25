# Corecracker: cheapest capacity of a build in a given slot-polarity set (5 madurai + 2 naramon + the innate universal slot = the user's 6 Forma + 1 naramon)
from functools import lru_cache
C={"프라임드 타겟 크래커":(14,"m"),"프라임드 히티드 차지":(16,"n"),"갈바나이즈드 샷":(12,"v"),"코스틱 포튜이티":(7,"m"),"갈바나이즈드 디퓨젼":(14,"m"),"프라임드 피스톨 갬빗":(12,"m"),"프라임드 펄미네이션":(16,"m"),"마그네틱 마이트":(7,"m"),"리썰 토렌트":(11,"m"),"프라임드 컨벌션":(16,"n"),"피스톨 페스틸런스":(7,"m"),"호넷 스트라이크":(14,"m"),"아네믹 어질리티":(9,"n"),"프라임드 퀵드로우":(12,"n"),"퀵드로우":(7,"n"),"프라임드 슬립 매거진":(14,"n")}
def cost(m,p):
    d,q=C[m]
    if p=="o" or p==q: return -(-d//2)
    return d if p=="-" else int(d*1.25+0.5)
def cap(mods,slots):
    @lru_cache(None)
    def f(i,mask): return 0 if i==len(mods) else min(cost(mods[i],slots[j])+f(i+1,mask|1<<j) for j in range(8) if not mask>>j&1)
    return f(0,0)
