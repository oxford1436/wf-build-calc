from slib import *
import itertools
C=[("Ri+GH+"+"+".join(c),"M") for c in itertools.combinations(["CD","CL","Ba","Ra","El","CS","AS","VA","PB","Fr","MS"],6) if "CD" in c and ("El" in c or "AS" in c)]
if __name__=="__main__":
    print(len(C))
    for i in range(2):
        for fa in FAC: sjob(f"d{i}",solo(),C[i::2],fa,[1450])
