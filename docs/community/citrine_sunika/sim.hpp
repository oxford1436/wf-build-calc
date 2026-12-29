// Independent companion + Citrine kill simulation (written from the wiki rules, not from the repo's engine)
#include <vector>
#include <cmath>
#include <cstdlib>
#include <cstring>
#include <algorithm>
#include <random>
#include <string>
using namespace std;
enum T{IMP,PUN,SLA,HEAT,COLD,ELEC,TOX,BLAST,RAD,GAS,MAG,VIR,COR,TAU,NT};
struct Rng{uint64_t s;Rng(uint64_t x):s(x*0x9E3779B97F4A7C15ull+1){}double u(){s^=s<<13;s^=s>>7;s^=s<<17;return (s>>11)*(1.0/9007199254740992.0);} };
struct Claw{ // final claw numbers
  double phys[3]={0,0,0}; double el[NT]={0};   // el: fraction of base (elemental mods) already combined
  double innate[NT]={0};                       // innate element share, absolute base
  double B=0;                                  // total base
  double D=0;                                  // additive base damage
  double co=0;                                 // per status type
  double nc=0;                                 // non-crit bonus
  double cc=0,cd=1,sc=0,sdmg=0,sdur=0,rate=1,ogm=0;
  double elOwn[NT]={0};                        // matching elemental mod bonus for DoT
  int forcePun=0,forceImp=0,magOnImp=0,targets=1; double hunter=0; // hunter set: base damage vs slashed targets
  double viralAdd=0;
};
struct Conf{ Claw c; double fac=0;            // companion faction-type bonus (Summoner's Wrath + Roar)
  double S=1,Rg=1,Du=1; double roar=0; bool AC=true,AV=false; bool jade=false; double thH=0,thC=0; double nour=0; int motePer=4;
  bool contag=true,vicious=true; int clones=0; double momentum=0; double castEvery=0; bool savage=false; double cp=0; bool gem=true; bool stick=false; bool unl=false; bool cr=true; double atkInt=1.0; double kill=0;};
static const double CAP=2700;
struct Stat{double hp,sh,ar;};
static double bl(double d,const double*c){double f1=1+c[0]*pow(max(0.0,d),c[1]),f2=1+c[2]*pow(max(0.0,d),c[3]);if(d<=70)return f1;if(d>=80)return f2;double t=(d-70)/10,s=t*t*(3-2*t);return f1*(1-s)+f2*s;}
static double og(double L){double d=max(0.0,L-1),f1=1+0.0015*pow(d,4),f2=1+260*pow(d,0.9);if(d<45)return 12*f1;if(d>50)return 12*f2;double t=(d-45)/5,s=t*t*(3-2*t);return 12*(f1*(1-s)+f2*s);}
// factions: 0 grineer 1 corpus 2 corrupted 3 infested
static Stat est(int f,int heavy,double L){static const double r=sqrt(5.0)/5;static const double H[4][4]={{0.015,2.12,24*r,0.72},{0.015,2.12,30*r,0.55},{0.015,2.1,24*r,0.685},{0.0225,2.12,36*r,0.72}};
 static const double SH[4]={0.02,1.76,2.0,0.76},AR[4]={0.005,1.75,0.4,0.75};
 static const double U[4][2][4]={{{1,100,100,0},{8,300,500,0}},{{1,60,0,150},{15,350,0,250}},{{1,60,200,0},{8,300,500,0}},{{1,80,0,0},{1,400,0,0}}};
 const double*u=U[f][heavy];double d=max(0.0,L-u[0]);Stat s;s.hp=2.5*u[1]*bl(d,H[f]);s.sh=2.5*u[3]*bl(d,SH);s.ar=u[2]>0?min(CAP,max(200.0,u[2]*bl(d,AR))):0;return s;}
static inline double fm(int f,int t){ if(f==0)return(t==IMP||t==COR)?1.5:1; if(f==1)return(t==PUN||t==MAG)?1.5:1; if(f==2)return(t==PUN||t==VIR)?1.5:(t==RAD?0.5:1); return(t==SLA||t==HEAT)?1.5:1;}
const int SL=760; // 0.1 s slots
const int DOT=5; static const int dt_[DOT]={SLA,HEAT,ELEC,TOX,GAS}; static inline int di(int t){switch(t){case SLA:return 0;case HEAT:return 1;case ELEC:return 2;case TOX:return 3;case GAS:return 4;}return -1;}
struct En{double x,y,hp,sh,og,ar;double strip;bool dead;double hx=0; 
  vector<float> tk[3][DOT];            // scheduled ticks per source/type (heat not used)
  vector<float> cntE[DOT],mbdE[DOT];   // stacks that expire at slot
  double cnt[DOT],mbd[DOT];
  // heat pooled
  double hTick;int hFirst;int hEnd;int hStart;double hN,hMbd;
  int st[NT][10];                      // expiry of non-dot stacks
  int abil;int freeze;};
struct Sim{ Conf k;int f;double L;Rng R;vector<En>e;int t=0;double tend;int alive;int killsC=0;
 double motes=7;double gemCd[5];
 Sim(const Conf&k_,int f_,double L_,uint64_t s):k(k_),f(f_),L(L_),R(s){}
 int ns(En&a,int ty){int n=0;for(int i=0;i<10;i++)if(a.st[ty][i]>t)n++;return n;}
 void addst(En&a,int ty,double dur,int n){if(a.og>0&&ty!=MAG&&ty!=COLD&&ty!=TAU&&ty!=COR&&ty!=VIR&&ty!=IMP&&ty!=PUN&&ty!=RAD&&ty!=BLAST)return;for(int q=0;q<min(n,10);q++){int j=0;for(int i=1;i<10;i++)if(a.st[ty][i]<a.st[ty][j])j=i;a.st[ty][j]=t+(int)(dur*10);}}
 int types(En&a){int n=0;for(int d=0;d<DOT;d++){if(d==1){if(a.hEnd>t)n++;}else if(a.cnt[d]>0.5)n++;}for(int ty:{IMP,PUN,COLD,BLAST,RAD,MAG,VIR,COR,TAU})for(int i=0;i<10;i++)if(a.st[ty][i]>t){n++;break;}return n;}
 double armor(En&a){double A=a.ar*(1-k.cp)*max(0.0,1-a.strip);int c=ns(a,COR);if(c>0)A*=1-min(0.8,0.2+0.06*c);if(a.hEnd>t){double s=(t-a.hStart)/10.0;double q=s<0.5?0:s<1?0.15:s<1.5?0.3:s<2?0.4:0.5;A*=1-q;}return min(A,CAP);}
 double dr(En&a){double A=armor(a);return A>0?1-0.9*sqrt(A/CAP):1;}
 double vir(En&a){int n=ns(a,VIR);return n?2+0.25*(n-1):1;}
 // src:0 companion,1 citrine,2 clone. returns true if dead
 bool dmg(En&a,double D,int ty,int src,bool dot){ if(a.dead)return true; double x=D*fm(f,ty);
   if(a.og>0){double y=D;int m=ns(a,MAG);if(m)y*=2+0.25*(m-1);if(src!=1)y*=1+k.c.ogm;if(src==0&&k.unl)y*=4;a.og-=y;if(a.og<0)a.og=0;return false;}
   if(a.sh>0&&ty!=TOX){double y=x;int m=ns(a,MAG);if(m)y*=2+0.25*(m-1);if(a.sh>=y){a.sh-=y;return false;}double left=(y-a.sh)/y;a.sh=0;x*=(f==1?0.05:1)*left;}
   double q=(ty==SLA&&dot)?1:dr(a); a.hp-=x*q*vir(a); if(a.hp<=0){die(a,src);return true;}return false;}
 double dist(En&a,En&b){return hypot(a.x-b.x,a.y-b.y);}
 void die(En&a,int src){a.dead=true;alive--; if(src==0)killsC++;
   if(src==0&&k.contag){double sum=0;double n[DOT];for(int d=0;d<DOT;d++){if(d==1){n[d]=a.hEnd>t?a.hN:0;if(n[d]>0.5)sum+=a.hMbd/a.hN;}else{n[d]=a.cnt[d];if(n[d]>0.5)sum+=a.mbd[d]/n[d];}}
     int nd[NT];for(int ty=0;ty<NT;ty++)nd[ty]=0;for(int ty:{IMP,PUN,COLD,BLAST,RAD,MAG,VIR,COR,TAU})nd[ty]=ns(a,ty)/2;
     for(auto&b:e)if(!b.dead&&dist(a,b)<=9){for(int ty=0;ty<NT;ty++)if(nd[ty])addst(b,ty,6*(1+k.c.sdur),nd[ty]);
       for(int d=0;d<DOT;d++){int m=min(100,(int)floor(n[d]/2+1e-6));if(m>0)proc(b,dt_[d],0,sum,m,true);}}}
 }
 // add DoT procs: mbd = modded base damage (faction already in it when it comes from a hit)
 void proc(En&a,int ty,int src,double mbd,int n,bool spread=false){ if(n<=0||a.dead)return;int s=src; int d=di(ty);double facS=src==1?k.roar:(src==2&&!k.cr?k.fac-k.roar:k.fac);double sd=src==1?0:k.c.sdmg;double dur=src==1?6*(1+k.Du):6*(1+k.c.sdur);
   double elb=src==1?(ty==HEAT?k.thH:0):k.c.elOwn[ty];
   if(d<0){addst(a,ty,(ty==COR||ty==TAU?8.0/6:1)*dur,n);return;}
   double mult=ty==SLA?0.35:0.5;
   if(ty==HEAT){ if(a.hEnd<=t){a.hFirst=s;a.hTick=0;a.hStart=t;a.hN=0;a.hMbd=0;}
     double fb=a.hFirst==1?k.roar:(a.hFirst==2&&!k.cr?k.fac-k.roar:k.fac), eb=a.hFirst==1?k.thH:k.c.elOwn[HEAT];
     a.hTick+=n*mult*mbd*(1+sd)*(1+fb)*(1+eb);a.hN+=n;a.hMbd+=n*mbd;a.hEnd=max(a.hEnd,t+(int)(dur*10)+1);return;}
   double tick=n*mult*mbd*(1+sd)*(1+facS)*(1+(ty==SLA?0:elb)); int N=(int)floor(dur+1e-6);int st=ty==ELEC?0:10;
   for(int i=0;i<N;i++){int z=t+st+10*i;if(ty==ELEC&&i==0)z=t+1;if(z<SL)a.tk[s][d][z]+=tick;}
   a.cnt[d]+=n;a.mbd[d]+=n*mbd;int z=t+(int)(dur*10);if(z<SL){a.cntE[d][z]+=n;a.mbdE[d][z]+=n*mbd;} }
 int np(double x){int n=(int)floor(x);if(R.u()<x-n)n++;return n;}
 void mote(En&a){ // jade star at a
   double r=4*k.Rg;double h=1+k.thH,c=k.thC,v=k.nour;double tot=h+c+v;double base=500*k.S*(1+k.roar);
   for(auto&b:e)if(!b.dead&&dist(a,b)<=r){double sc=k.S*(1+(k.gem?k.S:0))*(1+0.1*ns(b,TAU));int n=np(sc);b.abil=t;
     if(dmg(b,base*h,HEAT,1,false))continue;if(c>0&&dmg(b,base*c,COLD,1,false))continue;if(v>0&&dmg(b,base*v,VIR,1,false))continue;
     int nh=0,nc=0,nv=0;for(int i=0;i<n;i++){double u=R.u()*tot;if(u<h)nh++;else if(u<h+c)nc++;else nv++;}
     if(nh>0&&k.AV)nh++;proc(b,HEAT,1,base,nh);proc(b,COLD,1,base,nc);proc(b,VIR,1,base,nv);} }
 void fire(En&a){ if(k.jade&&motes>=1&&!a.dead){motes-=1;mote(a);} }
 void beam(En&a){double b=1000*k.S*(1+k.roar);static const int ty[4]={HEAT,COLD,ELEC,TOX};a.abil=t;for(int i=0;i<4;i++){if(a.dead)return;if(dmg(a,b,ty[i],1,false))return;proc(a,ty[i],1,b,ty[i]==HEAT&&k.AV?2:1);if(ty[i]==TOX&&k.AC)proc(a,COR,1,b,1);if(i<k.motePer)fire(a);}}
 void hit(En&a,int src,double mulD=1){ if(a.dead)return;Claw&c=k.c;double D=1+c.D+c.co*types(a)+(c.hunter>0&&a.cnt[0]>0.5?c.hunter:0);double cc=c.cc;int tier=(int)floor(cc);if(R.u()<cc-tier)tier++;
   int cs=ns(a,COLD);double fl=cs>=10?1.0:cs>0?0.1+0.05*(cs-1):0;double cm=tier>0?1+tier*(c.cd+fl-1):1+c.nc;
   double base=c.B*D*cm*(1+(src==2&&!k.cr?k.fac-k.roar:k.fac))*mulD;double w[NT],tot=0;for(int i=0;i<NT;i++){double q=0;if(i<3)q=c.phys[i]/c.B;q+=c.innate[i]/c.B+c.el[i];if(i==VIR)q+=k.nour;w[i]=q;tot+=q;}
   double sc=c.sc*(1+0.1*ns(a,TAU));int n=np(sc);
   for(int i=0;i<NT;i++)if(w[i]>0)if(dmg(a,base*w[i],i,src,false)){ return;}
   if(k.vicious&&src==0){a.strip+=0.15;if(a.abil>t-100)for(auto&b:e)if(&b!=&a&&!b.dead&&dist(a,b)<=9)b.strip+=0.15;}
   int cn[NT]={0};for(int i=0;i<n;i++){double u=R.u()*tot;for(int j=0;j<NT;j++){u-=w[j];if(u<0){cn[j]++;break;}}}
   cn[PUN]+=c.forcePun;cn[IMP]+=c.forceImp;if(c.magOnImp)cn[MAG]+=cn[IMP];
   for(int j=0;j<NT;j++)if(cn[j])proc(a,j,src,base,cn[j]);
 }

 int lastT[5]={-1,-1,-1,-1,-1},lastB[5]={0,0,0,0,0};bool hunt=false;double exT=0;int exN=0;vector<int> born,dieAt;
 void spawn(int i){En&a=e[i];double r=8*sqrt(R.u()),th=6.283185307*R.u();a.x=r*cos(th);a.y=r*sin(th);int hv=i>=8&&i<11;Stat s=est(f,hv,L);a.hp=s.hp;a.sh=s.sh;a.ar=s.ar;a.og=i==11?og(L):0;a.strip=0;a.dead=false;a.hTick=0;a.hEnd=0;a.hN=0;a.hMbd=0;a.hFirst=0;a.hStart=0;a.abil=-1000;for(int d=0;d<DOT;d++){for(int q=0;q<3;q++)a.tk[q][d].assign(SL,0);a.cntE[d].assign(SL,0);a.mbdE[d].assign(SL,0);a.cnt[d]=a.mbd[d]=0;}memset(a.st,0,sizeof(a.st));}
 // keeps 12 enemies coming (each comes back `back` s after it dies); returns kills per minute over 60 s; exT = mean life of the Eximus
 double sustained(double back,double*exLife=nullptr){e.resize(12);born.assign(12,0);dieAt.assign(12,-1);for(int i=0;i<12;i++)spawn(i);alive=12;for(double&g:gemCd)g=0;double nextA[5];int nA=1+k.clones;for(int i=0;i<nA;i++)nextA[i]=0.3+0.25*i;double nextC=0.5,sav=R.u()*20,hnt=R.u()*10;int kills=0;double exL=0;int exC=0;
  for(t=0;t<600;t++){double now=t*0.1;motes=min(7.0,motes+0.5);
   for(int i=0;i<12;i++){if(e[i].dead){if(dieAt[i]<0){dieAt[i]=t;kills++;if(i==11){exL+=(t-born[i])*0.1;exC++;}}else if(t-dieAt[i]>=back*10){spawn(i);born[i]=t;dieAt[i]=-1;alive++;}}}
   for(auto&a:e){if(a.dead)continue;for(int d=0;d<DOT;d++)if(d!=1&&a.cnt[d]>0){a.cnt[d]-=a.cntE[d][t];a.mbd[d]-=a.mbdE[d][t];if(a.cnt[d]<0.5){a.cnt[d]=0;a.mbd[d]=0;}}
     for(int d=0;d<DOT&&!a.dead;d++){if(d==1){if(a.hEnd>t&&t>a.hStart&&(t-a.hStart)%10==0)dmg(a,a.hTick,HEAT,a.hFirst,true);continue;}for(int s=0;s<3&&!a.dead;s++){float v=a.tk[s][d][t];if(v>0){if(d==2||d==4){double ex=a.x,ey=a.y;int ty=dt_[d];for(auto&b:e)if(!b.dead&&hypot(b.x-ex,b.y-ey)<=3)dmg(b,v,ty,s,true);}else dmg(a,v,dt_[d],s,true);}}}}
   for(int q=0;q<nA;q++)if(now>=nextA[q]){vector<int>al;for(int i=0;i<12;i++)if(!e[i].dead)al.push_back(i);if(al.empty())break;nextA[q]=now+k.atkInt/k.c.rate;int src=q==0?0:2;int g=al[(int)(R.u()*al.size())%al.size()];if(k.stick){if(lastT[q]>=0&&!e[lastT[q]].dead&&born[lastT[q]]<=lastB[q])g=lastT[q];lastT[q]=g;lastB[q]=t;}
     if(q==0&&k.savage&&now>=sav){sav=now+20;int c=0;vector<int>o=al;for(size_t i=o.size();i>1;i--)swap(o[i-1],o[(int)(R.u()*i)%i]);for(int i:o){if(c++>=8)break;hit(e[i],0);if(!e[i].dead&&k.gem&&c==1)beam(e[i]);}continue;}
     if(q==0&&hunt&&now>=hnt){hnt=now+10;int c=0;for(int i:al)if(dist(e[g],e[i])<=3.5&&c<4){c++;hit(e[i],0,1.2);if(!e[i].dead){e[i].x=e[g].x+0.5*R.u();e[i].y=e[g].y+0.5*R.u();}}if(!e[g].dead&&k.gem)beam(e[g]);continue;}
     En&a=e[g];hit(a,src);if(k.c.targets>1){vector<pair<double,int>>o;for(int i=0;i<12;i++)if(i!=g&&!e[i].dead)o.push_back({dist(a,e[i]),i});sort(o.begin(),o.end());for(int i=0;i<(int)o.size()&&i<k.c.targets-1;i++)if(o[i].first<=4)hit(e[o[i].second],src);}
     if(k.gem&&now>=gemCd[q]&&!a.dead){gemCd[q]=now+0.4;beam(a);}}
   if(k.castEvery>0&&now>=nextC){nextC=now+k.castEvery;double b=500*k.S*(1+k.roar);for(int i=0;i<12;i++){En&a=e[i];if(a.dead||R.u()>0.6)continue;if(dmg(a,b,IMP,1,false)||dmg(a,b,SLA,1,false))continue;proc(a,IMP,1,b,1);proc(a,SLA,1,b,1);fire(a);if(k.gem&&!a.dead)beam(a);}}}
  if(exLife)*exLife=exC?exL/exC:60;return kills;}
 double run(double*killed=nullptr,double tmax=40){
   e.resize(12);for(int i=0;i<12;i++){En&a=e[i];double r=8*sqrt(R.u()),th=6.283185307*R.u();a.x=r*cos(th);a.y=r*sin(th);int hv=i>=8&&i<11;Stat s=est(f,hv,L);a.hp=s.hp;a.sh=s.sh;a.ar=s.ar;a.og=i==11?og(L):0;a.strip=0;a.dead=false;a.hTick=0;a.hEnd=0;a.hN=0;a.hMbd=0;a.hFirst=0;a.hStart=0;a.abil=-1000;
     for(int d=0;d<DOT;d++){for(int q=0;q<3;q++)a.tk[q][d].assign(SL,0);a.cntE[d].assign(SL,0);a.mbdE[d].assign(SL,0);a.cnt[d]=a.mbd[d]=0;}memset(a.st,0,sizeof(a.st));}
   alive=12;for(double&g:gemCd)g=0;double nextA[5];int nA=1+k.clones;for(int i=0;i<nA;i++)nextA[i]=0.3+0.25*i;double nextC=0.5;int tgt=-1;double sav=R.u()*20;double area=0;
   int TM=min(SL-1,(int)(tmax*10));
   for(t=0;t<TM&&alive>0;t++){ double now=t*0.1; motes=min(7.0,motes+0.5);
     for(auto&a:e){if(a.dead)continue; for(int d=0;d<DOT;d++)if(d!=1&&a.cnt[d]>0){a.cnt[d]-=a.cntE[d][t];a.mbd[d]-=a.mbdE[d][t];if(a.cnt[d]<0.5){a.cnt[d]=0;a.mbd[d]=0;}}
       for(int d=0;d<DOT&&!a.dead;d++){ if(d==1){if(a.hEnd>t&&t>a.hStart&&(t-a.hStart)%10==0)dmg(a,a.hTick,HEAT,a.hFirst,true);continue;}
         for(int s=0;s<3&&!a.dead;s++){float v=a.tk[s][d][t];if(v>0){ if(d==2||d==4){double ex=a.x,ey=a.y;int ty=dt_[d];for(auto&b:e)if(!b.dead&&hypot(b.x-ex,b.y-ey)<=3)dmg(b,v,ty,s,true);}else dmg(a,v,dt_[d],s,true);}}}}
     if(alive<=0)break;
     for(int q=0;q<nA;q++)if(now>=nextA[q]){nextA[q]=now+k.atkInt/k.c.rate; vector<int>al;for(int i=0;i<12;i++)if(!e[i].dead)al.push_back(i);if(al.empty())break;
        int src=q==0?0:2;int g=al[(int)(R.u()*al.size())%al.size()];
        if(q==0&&k.savage&&now>=sav){sav=now+20;int c=0;vector<int>o=al;for(size_t i=o.size();i>1;i--)swap(o[i-1],o[(int)(R.u()*i)%i]);for(int i:o){if(c++>=8)break;hit(e[i],0);if(!e[i].dead&&k.gem&&c==1){beam(e[i]);}}continue;}
        En&a=e[g];hit(a,src); if(k.c.targets>1){vector<pair<double,int>>o;for(int i=0;i<12;i++)if(i!=g&&!e[i].dead)o.push_back({dist(a,e[i]),i});sort(o.begin(),o.end());for(int i=0;i<(int)o.size()&&i<k.c.targets-1;i++)if(o[i].first<=4)hit(e[o[i].second],src);}
        if(k.gem&&now>=gemCd[q]&&!a.dead){gemCd[q]=now+0.4;beam(a);} }
     if(k.castEvery>0&&now>=nextC){nextC=now+k.castEvery;double b=500*k.S*(1+k.roar);for(int i=0;i<12;i++){En&a=e[i];if(a.dead||R.u()>0.6)continue;if(dmg(a,b,IMP,1,false)||dmg(a,b,SLA,1,false))continue;proc(a,IMP,1,b,1);proc(a,SLA,1,b,1);fire(a);if(k.gem&&!a.dead)beam(a);}}
     area+=alive;
   }
   if(killed)*killed=12-alive; return area*0.1/12; // mean life of an enemy (s), 40 = never
 }
};
static vector<double> LV={250,400,1000,2500};
static double evalConf(const Conf&k,int seeds,double*all=nullptr,double*kl=nullptr,double tmax=40){double s=0;int n=0;double kk=0;for(int f=0;f<3;f++)for(double L:LV)for(int i=0;i<seeds;i++){Sim m(k,f,L,1000+i*7919+f*31+(int)L);double c;double r=m.run(&c,tmax);s+=r;kk+=c;n++;if(all)all[f]+=r/seeds/LV.size();}if(kl)*kl=kk/n/12;return s/n;}
