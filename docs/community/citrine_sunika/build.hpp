#include "sim.hpp"
#include <map>
#include <set>
#include <cstdio>
enum M{MAUL,PREC,DISA,BRUTE,BITE,HSYN,MECHA,BURN,CHILL,SEPS,SHOCK,CULL,IMMU,RADON,MAGC,TAUC,FLAME,FROST,SCOL,VENOM,CAUST,BELL,MSTR,SWIPE,NM};
static const char*MN[NM]={"Maul","PrecisionCond","DisablingCond","BruteCond","Bite","HunterSynergy","MechaOverdrive","BurningClaws","ChillingClaws","SepsisClaws","ShockingClaws","CullTheWeak","ImmunityRes","RadonClaws","MagneticClaws","SensateClaws","FlameGland","FrostJaw","ShockCollar","VenomTeeth","CausticBloodlust","BellRinger","MagneticStrike","Swipe"};
struct Animal{const char*n;double p[3];int inT;double inV;double cc,cd,sc;bool kub;};
static const Animal AN[]={{"Huras",{0,0,350},-1,0,.2,3.5,.05,true},{"Sunika",{0,0,550},-1,0,.075,3.5,.075,true},{"Medjay",{0,0,175},VIR,175,.1,3,.2,true},{"Pharaoh",{0,162,0},GAS,162,.075,2.5,.25,true},{"Vizier",{150,0,0},COR,150,.05,3,.3,true},{"Raksa",{0,250,0},-1,0,.075,2.5,.2,true},{"Panzer",{0,0,45},TOX,45,.25,2,.125,false},{"Adarza",{0,45,45},-1,0,.3,2.5,.05,false},{"Vasca",{0,0,110},-1,0,.15,2,.25,false},{"Crescent",{0,50,0},ELEC,50,.225,2,.175,false},{"Chesa",{275,0,0},-1,0,.15,1.5,.15,true}};
struct Env{double ccP,scP;int posture;double hunterBody;double nour;};
static bool okset(const vector<int>&m,bool kub){int c=0,e=0;for(int x:m){if(x>=PREC&&x<=BRUTE)c++;if(x>=BURN&&x<=SHOCK)e++;if(x==MECHA&&!kub)return false;if(x==SWIPE&&kub)return false;}if(c>1||e>1)return false;set<int>s(m.begin(),m.end());if(s.size()!=m.size())return false;if(c&&s.count(TAUC))return false;return true;}
static Claw make(const Animal&a,const vector<int>&m,const Env&E){Claw c;c.B=a.p[0]+a.p[1]+a.p[2]+a.inV;for(int i=0;i<3;i++)c.phys[i]=a.p[i];if(a.inT>=0)c.innate[a.inT]=a.inV;double ccm=0,cdm=0,scm=0;double pr[4]={0,0,0,0};int conv=-1;int h=0;c.sdur=0;c.rate=1;double ccf=0,scf=0;vector<int>ord;
 for(int x:m)switch(x){case MAUL:c.D+=3.3;break;case PREC:case DISA:case BRUTE:{c.D+=3.85;double p=c.phys[0]+c.phys[1]+c.phys[2];c.phys[0]=c.phys[1]=c.phys[2]=0;c.phys[x==PREC?2:x==DISA?1:0]=p;break;}
  case BITE:ccm+=3.3;cdm+=2.2;break;case HSYN:ccf+=.3*E.ccP;h=1;break;case MECHA:scf+=.6*E.scP;c.sdur+=.9;break;case BURN:conv=0;pr[0]+=3.3;scm+=3.3;break;case CHILL:conv=1;pr[1]+=3.3;scm+=3.3;break;case SHOCK:conv=2;pr[2]+=3.3;scm+=3.3;break;case SEPS:conv=3;pr[3]+=3.3;scm+=3.3;break;
  case CULL:c.co+=.6;c.nc+=2.4;break;case IMMU:c.sdmg+=.5;break;case RADON:c.el[RAD]+=.6;cdm+=.8;break;case MAGC:c.el[MAG]+=.6;c.sdur+=.4;break;case TAUC:c.el[TAU]+=.9;break;
  case FLAME:pr[0]+=.6;scm+=.6;ord.push_back(0);break;case FROST:pr[1]+=.6;scm+=.6;ord.push_back(1);break;case SCOL:pr[2]+=.6;scm+=.6;ord.push_back(2);break;case VENOM:pr[3]+=.6;scm+=.6;ord.push_back(3);break;
  case CAUST:c.el[COR]+=.6;c.rate+=.1;break;case BELL:c.forceImp+=4;break;case MSTR:c.magOnImp=1;break;case SWIPE:c.targets=5;break;}
 static const int PT[4]={HEAT,COLD,ELEC,TOX};
 double inn=0;if(a.inT==TOX||a.inT==ELEC||a.inT==HEAT||a.inT==COLD){ if(conv>=0){c.innate[a.inT]=0;c.innate[PT[conv]]=a.inV;}}
 if(conv>=0){double s=pr[0]+pr[1]+pr[2]+pr[3];c.el[PT[conv]]+=s;c.elOwn[PT[conv]]=s;}
 else{ // combine in order
  auto comb=[&](int x,int y)->int{int q=(1<<x)|(1<<y);switch(q){case 3:return BLAST;case 5:return RAD;case 9:return GAS;case 6:return MAG;case 10:return VIR;case 12:return COR;}return -1;};
  size_t i=0;for(;i+1<ord.size();i+=2){c.el[comb(ord[i],ord[i+1])]+=pr[ord[i]]+pr[ord[i+1]];}if(i<ord.size()){c.el[PT[ord[i]]]+=pr[ord[i]];c.elOwn[PT[ord[i]]]=pr[ord[i]];}
  for(int j=0;j<4;j++)if(pr[j]>0)c.elOwn[PT[j]]=pr[j];}
 c.cc=a.cc*(1+ccm)+ccf;c.cd=a.cd*(1+cdm);c.sc=a.sc*(1+scm)+scf;c.hunter=.25*h+.25*E.hunterBody;
 if(E.posture==0)c.sdur+=.8;else if(E.posture==1)c.ogm=3;else if(E.posture==2)c.forcePun=4;else if(E.posture==3){c.el[IMP]+=.4;}
 return c;}
static vector<int> climb(const Animal&a,const Env&E,Conf k,vector<int>m,int seeds,double&best,bool verbose=false){ // steepest swap ascent (order matters only for elements)
 auto ev=[&](const vector<int>&v){k.c=make(a,v,E);return evalConf(k,seeds);};best=ev(m);
 for(int it=0;it<12;it++){double b=best;vector<int>bm=m;for(size_t i=0;i<m.size();i++)for(int x=0;x<NM;x++){vector<int>v=m;v[i]=x;if(!okset(v,a.kub))continue;double s=ev(v);if(s<b-1e-9){b=s;bm=v;}}
  if(b<best-1e-6){best=b;m=bm;}else break;}
 return m;}
static void show(const vector<int>&m){for(int x:m)printf("%s ",MN[x]);}
