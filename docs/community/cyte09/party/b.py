from plib import *
import itertools
FRB=frame(rise=False,energy=700)
C=[("Ri+GH+"+"+".join(c),"O") for c in itertools.combinations(["CD","CL","Ba","Ra","El","CS","AS","VA","PB","Fr","MS"],6)]
if __name__=="__main__":
    print(len(C))
    for i in range(2):
        for fa in FAC: job(f"b{i}",FRB,C[i::2],fa)
