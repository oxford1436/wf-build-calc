from f import *
PB="Ri+GH+CD+CL+Ba+Ra+El+PB"; PA="Ri+GH+CD+CL+Ba+El+AS+PB"
D=[(AS,"M"),(AS,"O"),(CS,"M"),(PB,"O"),(PA,"O"),(PB,"N"),(PA,"N")]
if __name__=="__main__":
    for fa in FAC:
        sjob("h1",FR["rec"],D,fa,[65,1450]); sjob("h2",FR["rec"],D,fa,[400,750]); sjob("h3",FR["rec"],D[:4],fa,[5050])
        sjob("h4",FR["wisp"],D[:5],fa,[65,1450])
