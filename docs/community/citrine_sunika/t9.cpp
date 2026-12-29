#include "build.hpp"
// FINAL numbers. primary = status mods only (4x 60/60 + Rifle Aptitude 90% => x4.3), gem bonus not counted
static Conf cit(double S=2.43,double aura=.75*1.3225,bool roar=true){Conf k;k.S=S;k.Rg=1.45;k.Du=1.55;k.roar=roar?.3*S:0;k.fac=aura+k.roar;k.castEvery=5;k.clones=3;k.savage=true;k.unl=true;k.stick=true;return k;}
int main(){vector<int>b={MAUL,PREC,BITE,HSYN,MECHA,SHOCK,IMMU,CULL};
 for(int p=0;p<2;p++){Env E{p?.15:.45,p?.57*4.3:.8*4.3,1,2,0};double t0=0;printf("=== %s\n",p?"Torid (Elemental Balance)":"Paris Prime (Elemental Balance)");
 auto T=[&](const char*n,Conf k){double t=evalConf(k,600);if(!t0)t0=t;printf("%-34s %.2fs %+.0f%%\n",n,t,100*(t/t0-1));};
 Conf k=cit();k.c=make(AN[1],b,E);printf("cc %.0f%% cd %.1f sc %.0f%%\n",k.c.cc*100,k.c.cd,k.c.sc*100);T("FINAL",k);{Conf z=k;z.cr=false;T("FINAL, clones without Roar",z);}
 Conf q=k;{Env F=E;F.posture=0;q.stick=false;q.c=make(AN[1],b,F);T("Frenzied",q);}
 q=cit(2.43,.75*1.3225,false);q.c=k.c;T("no Helminth",q);q.nour=.45*2.43;T("Nourish",q);q.nour=0;q.jade=true;T("Jade Stars",q);
 q=k;q.fac=k.roar;T("no Summoner's Wrath",q);q.cp=.18*1.3225;T("Corrosive Projection",q);q=k;q.fac=.75+k.roar;T("no Coaction",q);
 q=k;q.contag=false;T("-Contagious",q);q=k;q.clones=0;T("-Duplex",q);q=k;q.vicious=false;T("-Vicious",q);q=k;q.savage=false;T("-Savagery",q);q=k;q.unl=false;T("-Unleashed",q);q=k;q.gem=false;T("-gem",q);q=k;q.AC=false;T("-Archon Continuity corrosive",q);
 q=k;q.savage=q.unl=false;vector<int>m=b;q.c=make(AN[0],m,E);T("Huras same claws",q);m[7]=FLAME;q.c=make(AN[0],m,E);T("Huras Flame Gland",q);q.atkInt=2;T("Huras stealth half rate",q);q.c=make(AN[0],b,E);T("Huras stealth half, Cull",q);q.atkInt=1;q.c=make(AN[5],b,E);T("Raksa",q);vector<int>v={MAUL,PREC,BITE,FLAME,SWIPE,SHOCK,IMMU,CULL};q.c=make(AN[6],v,E);T("Panzer",q);
 for(int i=0;i<8;i++){vector<int>w=b;w.erase(w.begin()+i);Conf z=k;z.c=make(AN[1],w,E);char n[60];sprintf(n,"claws -%s",MN[b[i]]);T(n,z);}
 for(int a:{FLAME,RADON,MAGC,CAUST}){vector<int>w=b;for(int i:{7,6,0}){w=b;w[i]=a;Conf z=k;z.c=make(AN[1],w,E);char n[60];sprintf(n,"claws %s->%s",MN[b[i]],MN[a]);T(n,z);}}
 {vector<int>w=b;for(int a:{BURN,SEPS,CHILL}){w=b;w[5]=a;Conf z=k;z.c=make(AN[1],w,E);char n[60];sprintf(n,"claws Shocking->%s",MN[a]);T(n,z);}}
 }}
