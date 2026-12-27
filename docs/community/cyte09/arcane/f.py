from slib import *
import itertools
AS="Ri+GH+CD+CL+Ba+Ra+El+AS"; CS="Ri+GH+CD+CL+Ba+Ra+El+CS"
C=[(AS,"M"),(AS,"O"),(AS,"N"),(CS,"M"),(CS,"O")]
FR={"rec":solo(),"bat":solo(rise=False,energy=700),"rise700":solo(energy=700),"rise1000":solo(energy=1000),"bat1000":solo(rise=False,energy=1000),"wisp":frame(),"wispbat":frame(rise=False,energy=700)}
if __name__=="__main__":
    for n,fr in FR.items():
        for fa in FAC: sjob("f_"+n,fr,C,fa,[65,1450])
