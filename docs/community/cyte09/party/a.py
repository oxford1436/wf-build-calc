from plib import *
U="Ri+GH+CD+CL+Ba+Ra+El+CS"
C=[(U,"M"),(U,"O"),("Ri+GH+CD+CL+AS+Ra+El+CS","M"),("Ri+GH+CD+CL+AS+Ra+El+CS","O"),("Ri+GH+CD+PB+AS+Ra+El+CS","O"),("Ri+GH+CD+PB+VA+Ra+El+CS","O")]
FR={"now":frame(),"roar":frame(hel="Roar"),"shock":frame(hel="Shock"),"thermal":frame(hel="Thermal"),"eclipse":frame(hel="Eclipse"),"none":frame(hel=""),
    "roar_corr":frame(hel="Roar",gp=0,strip=.18),"roar_bat":frame(hel="Roar",rise=False,energy=700)}
if __name__=="__main__":
    for n,fr in FR.items():
        for fa in FAC: job("a_"+n,fr,C,fa)
