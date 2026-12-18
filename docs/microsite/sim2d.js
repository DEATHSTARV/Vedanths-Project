// The Escaped Pixel v0.8: simulation and v0.3 renderer, unchanged from the original file.
{
const VERSION='0.8',SOCW=3,FAMW=1.8,CURW=2,ISOW=3,CRN=8,TAU=Math.PI*2,Q=2,EK=6,PL=8,LG=16,NT=7,NK=6,CCELL=30;
const FORMATS={
  land32:{name:'3:2 landscape',W:1500,H:1000,sizes:[[3000,'Proof 3000 × 2000'],[6000,'Print 6000 × 4000']]},
  landA:{name:'A-series landscape',W:1500,H:1061,sizes:[[2480,'Proof 2480 × 1754 (A4 300 dpi)'],[4961,'A3 4961 × 3508 (300 dpi)'],[7016,'A2 7016 × 4961 (300 dpi)']]},
  portA:{name:'A-series portrait',W:1061,H:1500,sizes:[[1754,'Proof 1754 × 2480 (A4 300 dpi)'],[3508,'A3 3508 × 4961 (300 dpi)'],[4961,'A2 4961 × 7016 (300 dpi)']]}};
let W=1500,H=1000,CW=50,CH=34,FMT='land32';
function setFormat(k){FMT=FORMATS[k]?k:'land32';const f=FORMATS[FMT];W=f.W;H=f.H;CW=Math.ceil(W/CCELL);CH=Math.ceil(H/CCELL)}
const MODES=['Wander','Approach','Accompany','Practice','Withdraw','Rest','Revisit','Search'];
const MC=['#7b8fff','#4fd1a5','#ffd166','#ff6b9a','#ff8c42','#8a8f99','#c792ea','#58c4dd'];
const TN=['Curiosity','Familiarity seeking','Sociability','Attachment','Repetition','Imitation','Independence'];
const CUR=0,FAM=1,SOC=2,ATT=3,REP=4,IMI=5,IND=6;
const COND=['Escape','Curiosity','Encounter','Attachment','Memory','Isolation','Discovery','Belonging','Identity','Becoming'];
const EV={ESC:1,MEET:2,BOND:3,REUN:4,LOSS:5,DISC:6,ADOPT:7,JOIN:8,LEAVE:9,ORIG:10,COLL:11,MISS:12};
const EVN=['','escaped the grid','first met','became attached to','was reunited with','lost','discovered new ground','adopted a movement watched in','joined community','lost its community','returned to its origin','collapsed in a crowd','lost track of'];
const EVK={1:5,2:1,3:1,4:1,5:2,6:0,7:3,8:1,9:2,10:5,11:2,12:2}; // experience kind: 0 discovery,1 connection,2 loss,3 culture,4 solitude,5 origin
const EVV={2:1,3:1,4:1,5:-1,6:1,8:1,9:-1,11:-1};               // valence of the place where it happened
const EDITIONS=[184729,928173,381742,561903,740281,315892,802164,437510,691274,153807];
const TITLES=['Escape','Curiosity','Encounter','Attachment','Memory','Isolation','Discovery','Belonging','Identity','Becoming'];
const $=id=>document.getElementById(id);
const cl=(v,a,b)=>v<a?a:v>b?b:v;
const wrap=a=>{while(a>Math.PI)a-=TAU;while(a<-Math.PI)a+=TAU;return a};
function rngF(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function makeNoise(r){
  const p=new Uint16Array(512),v=new Float32Array(256);
  for(let i=0;i<256;i++){p[i]=i;v[i]=r()}
  for(let i=255;i>0;i--){const j=(r()*(i+1))|0,t=p[i];p[i]=p[j];p[j]=t}
  for(let i=0;i<256;i++)p[i+256]=p[i];
  const h=(x,y,z)=>v[p[p[p[x&255]+(y&255)]+(z&255)]],f=t=>t*t*(3-2*t),l=(a,b,s)=>a+(b-a)*s;
  return(x,y,z)=>{const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),u=f(x-X),w=f(y-Y),t=f(z-Z);
    return l(l(l(h(X,Y,Z),h(X+1,Y,Z),u),l(h(X,Y+1,Z),h(X+1,Y+1,Z),u),w),l(l(h(X,Y,Z+1),h(X+1,Y,Z+1),u),l(h(X,Y+1,Z+1),h(X+1,Y+1,Z+1),u),w),t)}}
function worldOf(cfg){
  if(!cfg.seedWorld)return{t:[0,0,0,0,0,0,0],spd:1,rig:1,grid:.95};
  const r=rngF((cfg.seed^0x5bd1e995)>>>0),f=(a,b)=>+(a+r()*(b-a)).toFixed(2);
  return{t:[0,0,0,0,0,0,0].map(()=>+((r()-.5)*.14).toFixed(3)),spd:f(.85,1.2),rig:f(.6,1.6),grid:f(.88,1)};
}

class Sim{
  constructor(cfg){
    this.cfg=cfg;const A=cfg.abl,r=this.r=rngF(cfg.seed>>>0),wm=this.wm=worldOf(cfg);
    this.noise=makeNoise(r);
    // the world's colour vocabulary: one direction on the hue wheel per kind of experience
    const cen=(-20+r()*45)*Math.PI/180,spr=(160+r()*80)*Math.PI/180,ord=[0,1,2,3,4,5];for(let k=5;k>0;k--){const j=(r()*(k+1))|0,t=ord[k];ord[k]=ord[j];ord[j]=t}
    this.kAng=ord.map(o=>cen+spr*(o/5-.5));this.vocab={cen:+(cen*180/Math.PI).toFixed(0),spr:+(spr*180/Math.PI).toFixed(0)};
    const cols=Math.round(Math.sqrt(cfg.agents*W/H)),rows=Math.round(cfg.agents/cols),N=this.N=cols*rows;this.cols=cols;
    const sp=this.sp=Math.min(W*wm.grid/(cols-1),H*wm.grid/(rows-1)),ox=(W-sp*(cols-1))/2,oy=(H-sp*(rows-1))/2;
    const F=n=>new Float32Array(n||N),U=n=>new Uint8Array(n||N),I=(v,n)=>new Int32Array(n||N).fill(v||0),U16=n=>new Uint16Array(n||N);
    Object.assign(this,{x:F(),y:F(),px:F(),py:F(),vx:F(),vy:F(),hd:F(),hx:F(),hy:F(),g:F(),free:U(),mode:U(),tm:new Int16Array(N),age:I(),escStep:I(-1),
      T:F(N*NT),T0:F(N*NT),en:F(),ar:F(),lon:F(),gr:F(),unc:F(),sig:F(),evMark:F(),
      fam:new Uint8Array(N*CW*CH),lastCell:I(-1),newRun:U16(),lastDisc:I(-99999),discEver:U(),away:U(),alone:U16(),lastColl:I(-99999),
      plX:F(N*PL),plY:F(N*PL),plV:F(N*PL),plS:F(N*PL),plR:U(N*PL),
      eId:I(-1,N*EK),eEp:U16(N*EK),eSh:F(N*EK),eAtt:F(N*EK),eLast:I(0,N*EK),eSt:U(N*EK),eLX:F(N*EK),eLY:F(N*EK),
      met:U(),everAtt:U(),losses:U16(),reunions:U16(),
      gA:F(),gC:F(),gB:F(),gR:F(),gT:F(),cyc:new Uint32Array(N),cycFlag:U(),cycPrev:U(),
      oA:F(),oC:F(),oB:F(),oR:F(),oN:U16(),oSrc:I(-1),oSrcN:U(),adopts:U16(),
      comm:I(0),commSince:I(0),cL:F(),ca:F(),cb:F(),E:F(N*NK),
      lgT:U(N*LG),lgS:I(0,N*LG),lgO:I(-1,N*LG),lgX:F(N*LG),lgY:F(N*LG),lgP:U(),lgN:U16(),
      tgX:F(),tgY:F(),tgK:U(),tgR:I(-1),cond:U16(),dist:F(),bondEvt:I(-1),crX:F(N*CRN),crY:F(N*CRN),crN:I(0),pIdx:I(0)}); // crumbs: each pixel's recent path, perceptible to those who know it // bondEvt: output-only flag for the renderer
    for(let i=0;i<N;i++){
      this.hx[i]=this.x[i]=this.px[i]=ox+(i%cols)*sp;this.hy[i]=this.y[i]=this.py[i]=oy+((i/cols)|0)*sp;
      for(let k=0;k<NT;k++)this.T[i*NT+k]=this.T0[i*NT+k]=cl(.5+wm.t[k]+(r()-.5)*.04,.02,.98);
      this.en[i]=.85+r()*.1;this.gA[i]=(r()-.5)*.02;this.gC[i]=.04+r()*.02;this.gB[i]=28+r()*4;this.gR[i]=.08+r()*.04;this.cL[i]=.62;
    }
    this.TW=Math.ceil(W/5);this.TH=Math.ceil(H/5);this.trail=new Float32Array(this.TW*this.TH);this.trail2=new Float32Array(this.TW*this.TH);
    const R=cfg.radius;this.HW=Math.ceil(W/R);this.HH=Math.ceil(H/R);
    this.start=new Int32Array(this.HW*this.HH+1);this.fillp=new Int32Array(this.HW*this.HH+1);this.idx=new Int32Array(N);this.cellOf=new Int32Array(N);
    this.FW=Math.ceil(W/20)+1;this.FH=Math.ceil(H/20)+1;this.flow=new Float32Array(this.FW*this.FH);this.flowM=new Float32Array(this.FW*this.FH);this.psi=new Float32Array((this.FW+2)*(this.FH+2));
    this.nbl=new Int32Array(32);this.U=new Float64Array(8);
    this.step=0;this.nFree=0;this.comms=new Map();this.nextComm=1;this.archive=[];
    this.stat={esc:0,meet:0,bond:0,reun:0,loss:0,miss:0,disc:0,adopt:0,join:0,leave:0,orig:0,coll:0,born:0,split:0,merge:0,dissolve:0,trad:0,logged:0};
    this.m={condFrac:new Float32Array(10),attF:0,isoNever:0,isoBereaved:0,div:0,modes:new Array(8).fill(0),trad:0,comms:0};
  }
  ti(i,k){return this.T[i*NT+k]}
  tadd(i,k,d){const j=i*NT+k;this.T[j]=cl(this.T[j]+d,.02,.98)}
  updFlow(){ // curl noise: the current turns and swirls rather than gathering anyone anywhere
    const{FW,FH,flow,flowM,noise,psi}=this,t=this.step*.0012,PW=FW+2;
    for(let j=0;j<FH+2;j++)for(let i=0;i<PW;i++)psi[j*PW+i]=noise((i-1)*.05,(j-1)*.05,t);
    for(let j=0;j<FH;j++)for(let i=0;i<FW;i++){const c=(j+1)*PW+i+1,dx=psi[c+1]-psi[c-1],dy=psi[c+PW]-psi[c-PW];flow[j*FW+i]=Math.atan2(-dx,dy);flowM[j*FW+i]=Math.min(1,Math.hypot(dx,dy)*12)}}
  buildHash(){
    const{N,x,y,HW,HH,start,fillp,idx,cellOf,free}=this,R=this.cfg.radius;start.fill(0);
    for(let i=0;i<N;i++){const c=free[i]?cl((x[i]/R)|0,0,HW-1)+cl((y[i]/R)|0,0,HH-1)*HW:-1;cellOf[i]=c;if(c>=0)start[c+1]++}
    for(let k=1;k<start.length;k++)start[k]+=start[k-1];
    fillp.set(start);for(let i=0;i<N;i++)if(cellOf[i]>=0)idx[fillp[cellOf[i]]++]=i;
  }
  startPath(i,j){ // begin following j's path from the point of it nearest to me
    const n=this.crN[j],lo=Math.max(0,n-CRN);let best=lo,bd=1e18;for(let a=lo;a<n;a++){const q=j*CRN+a%CRN,d=(this.crX[q]-this.x[i])**2+(this.crY[q]-this.y[i])**2;if(d<bd){bd=d;best=a}}this.pIdx[i]=best}
  followPath(i,j,steer){ // walk j's path forward in time; true when it has caught up with j
    const n=this.crN[j],R=this.cfg.radius;let a=this.pIdx[i];if(a<n-CRN)a=n-CRN;const dj=Math.hypot(this.x[j]-this.x[i],this.y[j]-this.y[i]);
    if(a>=n||dj<R){steer(this.x[j],this.y[j],.2);this.pIdx[i]=a;return dj<R}
    const q=j*CRN+a%CRN;steer(this.crX[q],this.crY[q],.2);if(Math.hypot(this.crX[q]-this.x[i],this.crY[q]-this.y[i])<15)a++;this.pIdx[i]=a;return false}
  diffuse(){const{trail:T,trail2:T2,TW,TH}=this;for(let y=0;y<TH;y++){const y0=y>0?y-1:y,y1=y<TH-1?y+1:y;for(let x=0;x<TW;x++){const x0=x>0?x-1:x,x1=x<TW-1?x+1:x;
    T2[y*TW+x]=(T[y*TW+x]*4+T[y*TW+x0]+T[y*TW+x1]+T[y0*TW+x]+T[y1*TW+x])*.125*.92}}this.trail=T2;this.trail2=T}
  trailAt(x,y){const X=x/5|0,Y=y/5|0;return X<0||Y<0||X>=this.TW||Y>=this.TH?-1:this.trail[Y*this.TW+X]}
  famAt(i,x,y){if(x<0||y<0||x>=W||y>=H)return 255;return this.fam[i*CW*CH+(y/CCELL|0)*CW+(x/CCELL|0)]}
  // a significant event: rare by construction, it marks the pixel, its colour, its memory and its tendencies
  ev(i,type,mag,other,ex,ey){
    const A=this.cfg.abl,X=ex===undefined?this.x[i]:ex,Y=ey===undefined?this.y[i]:ey,key=['','esc','meet','bond','reun','loss','disc','adopt','join','leave','orig','coll','miss'][type];this.stat[key]++;
    this.sig[i]=Math.min(1.5,this.sig[i]+mag);this.evMark[i]=Math.max(this.evMark[i],mag);this.E[i*NK+EVK[type]]+=mag*(type===EV.DISC?.4:type===EV.ESC?.4:1); // common events colour a life less than rare ones
    if(mag>=.3){const p=this.lgP[i],b=i*LG+p;this.lgT[b]=type;this.lgS[b]=this.step;this.lgO[b]=other===undefined?-1:other;this.lgX[b]=X;this.lgY[b]=Y;this.lgP[i]=(p+1)%LG;this.lgN[i]++;this.stat.logged++}
    const v=EVV[type];if(v&&mag>=.45&&A.memory)this.addPlace(i,X,Y,v,mag);
    const t=(k,d)=>this.tadd(i,k,d),T=k=>this.ti(i,k),imp=A.imprint;
    switch(type){
      case EV.DISC:t(CUR,.03*(1-T(CUR))*this.en[i]);t(FAM,-.01*T(FAM));if(imp)this.g[i]=Math.max(0,this.g[i]-.08);break;
      case EV.MEET:if(imp)this.g[i]=Math.max(0,this.g[i]-.03);break;
      case EV.BOND:this.bondEvt[i]=other;t(SOC,.03*(1-T(SOC)));t(ATT,.03*(1-T(ATT)));this.everAtt[i]=1;if(imp)this.g[i]=Math.max(0,this.g[i]-.06);break;
      case EV.REUN:t(ATT,.03*(1-T(ATT)));this.unc[i]*=.5;this.lon[i]*=.5;this.reunions[i]++;break;
      case EV.LOSS:this.unc[i]=Math.min(1,this.unc[i]+.3);if(T(IND)>.5){t(ATT,-.05*T(ATT));t(IND,.04*(1-T(IND)))}else{t(SOC,.04*(1-T(SOC)));t(FAM,.02*(1-T(FAM)))}break;
      case EV.ADOPT:t(IMI,.01*(1-T(IMI)));if(imp)this.g[i]=Math.max(0,this.g[i]-.02);break;
      case EV.JOIN:if(imp)this.g[i]=Math.max(0,this.g[i]-.04);this.lon[i]*=.6;break;
      case EV.LEAVE:this.gr[i]=Math.min(1,this.gr[i]+.2);this.lon[i]=Math.min(1,this.lon[i]+.2);break;
      case EV.ORIG:t(FAM,.02*(1-T(FAM)));break;
      case EV.COLL:t(SOC,-.02*T(SOC));t(IND,.02*(1-T(IND)));break;
      case EV.MISS:this.unc[i]=Math.min(1,this.unc[i]+.1);break;
    }
    if(type!==EV.ESC)this.tm[i]=0; // significant events interrupt what it was doing
  }
  addPlace(i,X,Y,v,s){const b=i*PL;let w=-1,ws=9;
    for(let k=0;k<PL;k++){const j=b+k;if(this.plS[j]>.01&&Math.sign(this.plV[j])===Math.sign(v)&&Math.hypot(this.plX[j]-X,this.plY[j]-Y)<40){this.plS[j]=Math.min(2,Math.max(this.plS[j],s)+.1*s);this.plR[j]=Math.min(255,this.plR[j]+1);return}
      if(this.plS[j]<ws){ws=this.plS[j];w=j}}
    if(ws<s){this.plX[w]=X;this.plY[w]=Y;this.plV[w]=v;this.plS[w]=s;this.plR[w]=0}}
  slotOf(i,j){const b=i*EK;for(let k=0;k<EK;k++)if(this.eId[b+k]===j)return b+k;return -1}
  newSlot(i,j){const b=i*EK;let w=-1,ws=9;
    for(let k=0;k<EK;k++){const s=b+k;if(this.eId[s]<0){w=s;ws=-1;break}const sc=this.eAtt[s]*3+this.famOf(s);if(sc<ws){ws=sc;w=s}}
    if(ws>.45)return -1; // it can't hold everyone in mind
    this.eId[w]=j;this.eEp[w]=0;this.eSh[w]=0;this.eAtt[w]=0;this.eSt[w]=0;
    if(!this.met[i]){this.met[i]=1;this.ev(i,EV.MEET,.5,j)}return w}
  seen(i,s,j){if(this.eSt[s]!==1){if(this.eSt[s]===3&&this.eAtt[s]>.3)this.ev(i,EV.REUN,Math.min(1,this.eAtt[s]+.2),j);this.eEp[s]++;this.eSt[s]=1}
    this.eLast[s]=this.step;this.eLX[s]=this.x[j];this.eLY[s]=this.y[j]}
  famOf(s){return 1-Math.exp(-(this.eEp[s]*.35+this.eSh[s]/120))} // familiarity: repeated meetings and time spent together
  escape(i){const r=this.r;this.free[i]=1;this.nFree++;this.escStep[i]=this.step;this.mode[i]=0;this.tm[i]=20+((r()*40)|0);
    const a=r()*TAU;this.hd[i]=a;this.vx[i]=Math.cos(a)*.6;this.vy[i]=Math.sin(a)*.6;this.g[i]=this.cfg.abl.imprint?1:0;this.en[i]=1;this.ev(i,EV.ESC,1)}
  tick(){
    const c=this.cfg,A=c.abl,r=this.r,N=this.N,R=c.radius,R2=R*R,RC2=(R*.55)**2,wm=this.wm,CWH=CW*CH;
    const{x,y,px,py,vx,vy,hd,hx,hy,g,free,mode,tm,age,T,en,ar,lon,gr,unc,sig,fam,eId,eEp,eSh,eAtt,eLast,eSt,eLX,eLY,plX,plY,plV,plS,plR,
      gA,gC,gB,gR,gT,cycFlag,cycPrev,oA,oC,oB,oR,oN,oSrc,oSrcN,comm,cL,ca,cb,E,nbl,flow,FW,HW,HH,start,idx}=this;
    const step=++this.step;if(step%20===1)this.updFlow();
    this.buildHash();this.diffuse();
    if(A.memory&&step%1500===0)for(let k=0;k<fam.length;k++)fam[k]>>=1;
    if(A.memory){const d=c.memFade;for(let k=0;k<plS.length;k++)if(plS[k]>0){plS[k]*=1-d/(1+plR[k]);if(plS[k]<.01)plS[k]=0}}
    this.evMark.fill(0);this.bondEvt.fill(-1);cycPrev.set(cycFlag);cycFlag.fill(0);
    const cols=this.cols;
    for(let i=0;i<N;i++){
      px[i]=x[i];py[i]=y[i];
      if(!free[i]){ // held pixels stay fixed; escape spreads from freed grid neighbours
        const gc=i%cols;let gN=0;if(gc>0&&free[i-1])gN++;if(gc<cols-1&&free[i+1])gN++;if(i>=cols&&free[i-cols])gN++;if(i+cols<N&&free[i+cols])gN++;
        if(r()<c.esc*(.5+T[i*NT+CUR])*(.008+3*gN)/wm.rig)this.escape(i);continue}
      age[i]++;const ti=i*NT,eb=i*EK;
      // ---- perceive ----
      const gx0=cl((x[i]/R)|0,0,HW-1),gy0=cl((y[i]/R)|0,0,HH-1);
      let n=0,nb=0,cx=0,cy=0,sx=0,sy=0;
      for(let gy=gy0-1;gy<=gy0+1;gy++){if(gy<0||gy>=HH)continue;
        for(let gx=gx0-1;gx<=gx0+1;gx++){if(gx<0||gx>=HW)continue;const cell=gy*HW+gx;
          for(let k=start[cell],e=start[cell+1];k<e;k++){const j=idx[k];if(j===i)continue;
            const dx=x[j]-x[i],dy=y[j]-y[i],d2=dx*dx+dy*dy;if(d2>R2)continue;
            n++;cx+=dx;cy+=dy;if(nb<32)nbl[nb++]=j;if(d2<36){const f=1/(d2+1);sx-=dx*f;sy-=dy*f}
            if(A.rel){let s=this.slotOf(i,j);if(s>=0)this.seen(i,s,j);
              if(d2<RC2){if(s<0){s=this.newSlot(i,j);if(s>=0)this.seen(i,s,j)}
                if(s>=0){eSh[s]+=1;if(this.famOf(s)>.5){const old=eAtt[s],sync=(1+Math.cos(hd[i]-hd[j]))*.5;
                  eAtt[s]=old+.01*(.3+T[ti+ATT])*(.4+.6*sync)*(1-old);if(old<.5&&eAtt[s]>=.5)this.ev(i,EV.BOND,.8,j)}}}}
            if(A.imit&&cycPrev[j]&&mode[j]===3&&(Math.abs(gA[j]-gA[i])/.1+Math.abs(gC[j]-gC[i])/.1+Math.abs(gB[j]-gB[i])/20+Math.abs(gR[j]-gR[i])/.3)>=.5){ // watching someone perform a movement unlike its own
              const d=Math.abs(gA[j]-oA[i])/.1+Math.abs(gC[j]-oC[i])/.1+Math.abs(gB[j]-oB[i])/20+Math.abs(gR[j]-oR[i])/.3;
              if(oN[i]>0&&d<.8){const k2=1/(oN[i]+1);oA[i]+=(gA[j]-oA[i])*k2;oC[i]+=(gC[j]-oC[i])*k2;oB[i]+=(gB[j]-oB[i])*k2;oR[i]+=(gR[j]-oR[i])*k2;oN[i]++;if(j!==oSrc[i]&&oSrcN[i]<9){oSrcN[i]++;oSrc[i]=j}}
              else if(oN[i]<2){oA[i]=gA[j];oC[i]=gC[j];oB[i]=gB[j];oR[i]=gR[j];oN[i]=1;oSrc[i]=j;oSrcN[i]=1}}}}}
      // ---- relationships over time ----
      let pAtt=0,pJ=-1,bs=0,missS=-1,missA=0,presentN=0,pBond=0;
      if(A.rel)for(let k=0;k<EK;k++){const s=eb+k;if(eId[s]<0)continue;let st=eSt[s];
        if(st===1&&eLast[s]<step){st=2}
        if(st===2){eAtt[s]*=1-.0008*(1-.5*T[ti+ATT]);if(eAtt[s]>.35&&step-eLast[s]>80+220*T[ti+IND]){st=3;eSt[s]=3;this.ev(i,EV.MISS,.25,eId[s])}}
        else if(st===3){eAtt[s]*=1-.0004;if(A.loss&&step-eLast[s]>700){st=4;eSt[s]=4;this.losses[i]++;const a=Math.max(.35,eAtt[s]);
          this.gr[i]=Math.min(1,gr[i]+eAtt[s]*.8);this.ev(i,EV.LOSS,a,eId[s],eLX[s],eLY[s])}}
        else if(st===4)eAtt[s]*=1-.002;
        eSt[s]=st;
        if(st===1){presentN++;if(eAtt[s]>pAtt){pAtt=eAtt[s];pJ=eId[s]}const bv=eAtt[s]+.5*this.famOf(s);if(bv>pBond)pBond=bv}
        if(st<4&&eAtt[s]>bs)bs=eAtt[s];
        if(st===3&&eAtt[s]>missA){missA=eAtt[s];missS=s}}
      // attached pixels change each other
      if(pJ>=0&&pAtt>.3){const tj=pJ*NT,k=.0002*pAtt;for(let q=0;q<NT;q++)T[ti+q]+=(T[tj+q]-T[ti+q])*k;const kc=.004*pAtt;ca[i]+=(ca[pJ]-ca[i])*kc;cb[i]+=(cb[pJ]-cb[i])*kc}
      // ---- personal memory of places ----
      let novHere=.5;
      if(A.memory){const cell=cl((y[i]/CCELL)|0,0,CH-1)*CW+cl((x[i]/CCELL)|0,0,CW-1),fb=i*CWH,v=fam[fb+cell];
        if(cell!==this.lastCell[i]){if(v===0){this.newRun[i]++;if(this.newRun[i]>=4&&step-this.lastDisc[i]>(this.discEver[i]?1500:0)){this.ev(i,EV.DISC,this.discEver[i]?.45:1);this.lastDisc[i]=step;this.discEver[i]=1;this.newRun[i]=0}}else this.newRun[i]=0;this.lastCell[i]=cell}
        if(age[i]%4===0&&fam[fb+cell]<255)fam[fb+cell]++;novHere=1-v/(v+8)}
      const dh=Math.hypot(hx[i]-x[i],hy[i]-y[i]);if(dh>300)this.away[i]=1;else if(dh<25&&this.away[i]){this.away[i]=0;this.ev(i,EV.ORIG,.5)}
      // ---- internal states ----
      const sp0=Math.hypot(vx[i],vy[i]),inComm=comm[i]>0;
      if(n===0)this.alone[i]=Math.min(65000,this.alone[i]+1);else this.alone[i]=0;
      if(this.alone[i]>200)E[i*NK+4]+=.0015;
      if(pAtt>.3)E[i*NK+1]+=.0012*pAtt; // time with someone it is attached to
      if(gr[i]>.1)E[i*NK+2]+=.001*gr[i]; // carrying grief
      const lonT=(pAtt>.3||(inComm&&n>0))?0:T[ti+SOC]*(this.everAtt[i]?1.3:.9)*(n>0?.7:1);lon[i]+=(lonT-lon[i])*.002;
      ar[i]+=(cl((n-5)/10,0,1)*.6+cl(sp0/2.5,0,1)*.4+Math.min(1,sig[i])*.3-ar[i])*.02;
      // rest restores most where it feels safe: known ground, known others, its own people. an independent life can rest anywhere
      const Tsi=T[ti+SOC],Tni=T[ti+IND],safe=Math.min(1,(1-novHere)*.6+(presentN>0?.3+.4*pAtt:0)+(inComm&&n>0?.3:0)),rq=Tni*.6+(1-Tni*.6)*(.06+.94*safe),crowd=4+18*Tsi;
      en[i]=cl(en[i]-.0011*sp0-(n>crowd?.002:0)+(pJ>=0?.0006:0)+(mode[i]===5?.006*rq:0),.02,1);
      gr[i]*=.9997;unc[i]*=.995;sig[i]*=.996;
      if(en[i]<.08&&n>10&&step-this.lastColl[i]>500){this.lastColl[i]=step;this.ev(i,EV.COLL,.4)}
      // slow drifts from sustained conditions
      if(this.alone[i]>300){if(en[i]>.5&&lon[i]<.3)this.tadd(i,IND,.0002);if(lon[i]>.5||gr[i]>.3){this.tadd(i,FAM,.0002);this.tadd(i,REP,.0002)}}
      if(!this.everAtt[i]&&age[i]>800){this.tadd(i,IND,.00005);this.tadd(i,SOC,-.00005)}
      // company settles a life; loneliness sets it roaming (identity drifts with how it lives)
      if(pAtt>.3||(inComm&&n>0)){this.tadd(i,CUR,-.0003*(1-T[ti+IND]));this.tadd(i,FAM,.0003*(1-T[ti+FAM]))}
      else if(lon[i]>.35){this.tadd(i,CUR,.0002*(1-T[ti+CUR]));this.tadd(i,FAM,-.0001*T[ti+FAM])}
      // ---- decide ----
      if(--tm[i]<=0){
        const U=this.U,Tc=T[ti+CUR],Tf=T[ti+FAM],Ts=T[ti+SOC],Ta=T[ti+ATT],Tr=T[ti+REP],Ti=T[ti+IMI],Tn=T[ti+IND];
        let comN=0;if(inComm)for(let q=0;q<nb;q++)if(comm[nbl[q]]===comm[i])comN++;
        // revisit: where would its own memory take it?
        let rv=0,rvX=0,rvY=0,rvK=0;const tir=cl((.55-en[i])/.35,0,1); // only real tiredness sends a life home
        if(A.memory){for(let k=0;k<PL;k++){const s=i*PL+k;if(plS[s]<.05)continue;const d=Math.hypot(plX[s]-x[i],plY[s]-y[i]);if(d<30)continue;
            const v=plS[s]*(plV[s]>0?(Tf+.5*lon[i]+.2)*(1+2.5*tir):gr[i]*1.2)/(1+d/600);if(v>rv){rv=v;rvX=plX[s];rvY=plY[s];rvK=1}}
          if(A.imprint&&g[i]>.05&&dh>40){const v=g[i]*.6*(lon[i]+gr[i]+.5*Tf+tir)/(1+dh/900);if(v>rv){rv=v;rvX=hx[i];rvY=hy[i];rvK=2}}}
        // seek someone it already knows but cannot see
        let kS=-1,kV=0;if(A.rel)for(let k=0;k<EK;k++){const s=eb+k;if(eId[s]<0||eSt[s]===1||eSt[s]===4)continue;const v=this.famOf(s)+eAtt[s];if(v>kV&&v>.3){kV=v;kS=s}}
        if(inComm){const rec=this.comms.get(comm[i]);if(rec&&rec.px!==undefined){const d=Math.hypot(rec.px-x[i],rec.py-y[i]);if(d>40){const v=.45*(.5+Ts)*(.5+lon[i]+2*tir)/(1+d/700);if(v>rv){rv=v;rvX=rec.px;rvY=rec.py;rvK=4}}}}
        U[0]=Tc*(.3+en[i])*(.5+novHere)+.25*Tn*(1-gr[i]);
        U[1]=Ts*(n>0?1.2:kS>=0?.8:.6)*(.5+lon[i])*(1-.5*ar[i]);
        U[2]=A.rel?pBond*1.2*(.3+Ts)*(.5+Ta)+(inComm?.5*(comN>0?1:.3):0):0;
        U[3]=Tr*(.3+(1-ar[i]))+.3*gr[i]*Tf+.2*g[i];
        U[4]=n>crowd?(n-crowd)/6*(.5+Tn)*1.5:.03+.2*ar[i]*Tn;
        U[5]=(1-en[i])**2*1.6*(.4+.6*rq);
        U[6]=rv*(1-.5*Tc);
        U[7]=missS>=0?missA*(1-.5*Tn)*1.5:0;
        const avail=[1,1,(pBond>.3||comN>0||inComm)?1:0,1,n>0?1:0,1,rvK>0?1:0,missS>=0?1:0];for(let k=0;k<8;k++)if(!avail[k])U[k]=-1;
        let m1=0,m2=0;for(let k=0;k<8;k++){if(U[k]>m1){m2=m1;m1=U[k]}else if(U[k]>m2)m2=U[k]}
        if(m1>0&&m2>.9*m1)unc[i]=Math.min(1,unc[i]+.15); // two pulls nearly equal: conflict
        const tau=.12+.3*unc[i];let tot=0;for(let k=0;k<8;k++){U[k]=U[k]<0?0:Math.exp((U[k]-m1)/tau);tot+=U[k]}
        let pick=r()*tot,m=0;while(m<7&&(pick-=U[m])>0)m++;mode[i]=m;this.tgR[i]=-1;
        if(m===1){let bj=-1,bv=-1;for(let q=0;q<nb;q++){const j=nbl[q],s=A.rel?this.slotOf(i,j):-1,v=s>=0?this.famOf(s)+eAtt[s]:0;if(v>bv&&!(s>=0&&eAtt[s]>.5)){bv=v;bj=j}}this.tgR[i]=bj;
          if(bj<0&&kS>=0){if(eAtt[kS]>.3&&this.crN[eId[kS]]>0){this.startPath(i,eId[kS]);this.tgR[i]=-3-eId[kS]}else{this.tgR[i]=-2;this.tgX[i]=eLX[kS];this.tgY[i]=eLY[kS]}}}
        else if(m===6){this.tgX[i]=rvX;this.tgY[i]=rvY;this.tgK[i]=rvK}
        else if(m===7){this.tgX[i]=eLX[missS];this.tgY[i]=eLY[missS];this.tgK[i]=3;const j=eId[missS];if(this.crN[j]>0){this.startPath(i,j);this.tgK[i]=5;this.tgR[i]=j}}
        tm[i]=(12+(20+60*Tr)*r())|0;
        // imitation: only of something seen performed repeatedly, preferably by someone it knows
        if(A.imit&&oN[i]>=3){const s=A.rel?this.slotOf(i,oSrc[i]):-1,close=s>=0?this.famOf(s)+eAtt[s]:0;
          const p=.25*Ti*(1+.5*g[i])*(.3+close)*(.5+Math.min(1,oSrcN[i]/3));
          if(r()<p){const d=Math.abs(oA[i]-gA[i])/.1+Math.abs(oC[i]-gC[i])/.1+Math.abs(oB[i]-gB[i])/20+Math.abs(oR[i]-gR[i])/.3,e=c.mut;
            gA[i]+=(oA[i]-gA[i])*.5+(r()-.5)*e*.2;gC[i]=Math.max(0,gC[i]+(oC[i]-gC[i])*.5+(r()-.5)*e*.2);gB[i]=cl(gB[i]+(oB[i]-gB[i])*.5+(r()-.5)*e*40,6,120);gR[i]=cl(gR[i]+(oR[i]-gR[i])*.5+(r()-.5)*e*.4,0,.8);
            if(d>=1.5)this.ev(i,EV.ADOPT,cl(.2+d*.1,.35,.8),oSrc[i]);else{this.stat.adopt++;this.tadd(i,IMI,.004*(1-T[ti+IMI]));this.E[i*NK+3]+=.05}this.adopts[i]++;oN[i]=0}}
        // a community's tradition can teach newcomers even after its founders are gone
        if(A.imit&&inComm){const rec=this.comms.get(comm[i]);if(rec&&rec.est>=0&&r()<.1*Ti){const k=.15;gA[i]+=(rec.ta-gA[i])*k;gC[i]+=(rec.tc-gC[i])*k;gB[i]+=(rec.tb-gB[i])*k;gR[i]+=(rec.tr-gR[i])*k}}
      }
      // ---- move ----
      const fq=cl((y[i]/20)|0,0,this.FH-1)*FW+cl((x[i]/20)|0,0,FW-1),m=mode[i],fa=flow[fq];
      const steer=(tx,ty,rate)=>{const d=wrap(Math.atan2(ty-y[i],tx-x[i])-hd[i]);hd[i]+=cl(d,-rate,rate)};
      if(A.current!==false)hd[i]+=Math.sin(fa-hd[i])*c.flow*.05*this.flowM[fq]; // weather influences, never directs
      if(A.imprint&&g[i]>0){hd[i]+=-Math.sin(4*hd[i])*.008*g[i];g[i]=Math.max(0,g[i]-.00025)} // the old system's directions, fading with time and experience
      if(m===0||m===1||m===2)hd[i]+=gA[i]*.6; // its practised way of turning shapes all its free movement
      let spf=1;
      if(m===0){ // wander toward what IT has not yet experienced
        { // weigh its own novelty against the presence of others, by who it has become
          // the same presence of others, read differently by each life:
          // social → follow it; curious → follow it where it leads somewhere unfamiliar to me; lonely → keep away from it
          const SD=40,a=hd[i],wN=A.memory?(.3+T[ti+CUR])-FAMW*T[ti+FAM]:0,wS=SOCW*T[ti+SOC]*(1-.6*T[ti+IND]),wC=CURW*T[ti+CUR],wI=ISOW*lon[i]*(.5+T[ti+IND]);let best=0,bv=-1e9;
          for(let q=-1;q<=1;q++){const b=a+q*.6,X=x[i]+Math.cos(b)*SD,Y=y[i]+Math.sin(b)*SD,fm=A.memory?this.famAt(i,X,Y):0,tr=this.trailAt(X,Y),pr=tr<0?0:tr/(tr+3),nv=1-fm/(fm+8);
            const v=(tr<0?-9:pr*(wS+wC*nv-wI))-wN*(1-nv)+(q===0?.01:0);if(v>bv){bv=v;best=q}}
          if(best)hd[i]+=best*.22}
        if(A.imprint&&g[i]>0)steer(hx[i],hy[i],.01*g[i]*(1-T[ti+CUR]))}
      else if(m===1){const j=this.tgR[i];if(j>=0&&Math.hypot(x[j]-x[i],y[j]-y[i])<R*3)steer(x[j],y[j],.2);
        else if(j===-2){steer(this.tgX[i],this.tgY[i],.2);if(Math.hypot(this.tgX[i]-x[i],this.tgY[i]-y[i])<20)this.tgR[i]=-1}
        else if(j<=-3){if(this.followPath(i,-3-j,steer))this.tgR[i]=-1}
        else{const SD=R*.8,a=hd[i],f=this.trailAt(x[i]+Math.cos(a)*SD,y[i]+Math.sin(a)*SD),l=this.trailAt(x[i]+Math.cos(a-.6)*SD,y[i]+Math.sin(a-.6)*SD),rr=this.trailAt(x[i]+Math.cos(a+.6)*SD,y[i]+Math.sin(a+.6)*SD);
          if(f<l||f<rr)hd[i]+=(l>rr?-1:1)*.25}spf=1.1}
      else if(m===2){let qx=0,qy=0,qa=0,qb=0,qn=0;
        if(A.rel)for(let k=0;k<EK;k++){const s=eb+k;if(eSt[s]===1&&eAtt[s]+.5*this.famOf(s)>.3){const j=eId[s];qx+=x[j];qy+=y[j];qa+=Math.cos(hd[j]);qb+=Math.sin(hd[j]);qn++}}
        if(qn===0&&comm[i]>0)for(let q=0;q<nb;q++){const j=nbl[q];if(comm[j]===comm[i]){qx+=x[j];qy+=y[j];qa+=Math.cos(hd[j]);qb+=Math.sin(hd[j]);qn++}}
        if(qn>0){const mx=qx/qn,my=qy/qn;if(Math.hypot(mx-x[i],my-y[i])>R*.55)steer(mx,my,.15);else hd[i]+=cl(wrap(Math.atan2(qb,qa)-hd[i]),-.15,.15)}
        else{const rec=comm[i]?this.comms.get(comm[i]):null;if(rec&&rec.px!==undefined&&Math.hypot(rec.px-x[i],rec.py-y[i])>R)steer(rec.px,rec.py,.15);else tm[i]=Math.min(tm[i],1)}}
      else if(m===3){gT[i]+=1;const ph=TAU*gT[i]/gB[i];hd[i]+=gA[i]+gC[i]*Math.sin(ph);spf=1+gR[i]*Math.cos(ph);
        if(gT[i]>=gB[i]){gT[i]-=gB[i];cycFlag[i]=1;this.cyc[i]++;const e=c.mut*(.3+T[ti+IND]);gA[i]=cl(gA[i]+(r()-.5)*e*.05,-.12,.12);gC[i]=cl(gC[i]+(r()-.5)*e*.05,0,.3);gB[i]=cl(gB[i]+(r()-.5)*e*8,6,120);gR[i]=cl(gR[i]+(r()-.5)*e*.1,0,.8);
          if(r()<e*.7){const q=(r()*4)|0;if(q===0)gA[i]=(r()-.5)*.24;else if(q===1)gC[i]=r()*.3;else if(q===2)gB[i]=6+r()*114;else gR[i]=r()*.8}
          this.tadd(i,REP,.003*(1-T[ti+REP]));if(A.imprint)g[i]=Math.max(0,g[i]-.002);E[i*NK+3]+=.02}}
      else if(m===4){if(n>0)steer(x[i]-cx/n,y[i]-cy/n,.3);spf=1.3}
      else if(m===5)spf=0;
      else if(m===7&&this.tgK[i]===5){if(this.followPath(i,this.tgR[i],steer)){mode[i]=0;tm[i]=40}}
      else{const tx=this.tgX[i],ty=this.tgY[i];steer(tx,ty,.2);
        if(Math.hypot(tx-x[i],ty-y[i])<20){
          if(m===6&&this.tgK[i]===1){for(let k=0;k<PL;k++){const s=i*PL+k;if(Math.hypot(plX[s]-tx,plY[s]-ty)<1){plR[s]=Math.min(255,plR[s]+1);plS[s]=Math.min(2,plS[s]+.1);if(plV[s]<0)gr[i]*=.7}}}
          if(m===6&&en[i]<.45){mode[i]=5;tm[i]=(30+50*T[ti+FAM])|0} // arriving somewhere it belongs, it stays a while
          else{tm[i]=0;if(m===7){mode[i]=0;tm[i]=40}}}}
      hd[i]+=(r()-.5)*(.04+.3*unc[i]);
      // the boundary is perceived as void
      {const L=30,nx=(x[i]<L?1:0)-(x[i]>W-L?1:0),ny=(y[i]<L?1:0)-(y[i]>H-L?1:0);if(nx||ny){const na=Math.atan2(ny,nx),d=wrap(na-hd[i]);if(Math.abs(d)>.6)hd[i]+=cl(d,-.45,.45)}} // perceiving void ahead: turn until facing back into the world
      const base=(.8+1.5*en[i])*(1+.5*ar[i])*wm.spd*spf;
      vx[i]+=(Math.cos(hd[i])*base-vx[i])*.3+sx*.3;vy[i]+=(Math.sin(hd[i])*base-vy[i])*.3+sy*.3;
      x[i]=cl(x[i]+vx[i],1,W-1);y[i]=cl(y[i]+vy[i],1,H-1);this.dist[i]+=Math.hypot(vx[i],vy[i]);
      {const X=x[i]/5|0,Y=y[i]/5|0;if(X>=0&&Y>=0&&X<this.TW&&Y<this.TH)this.trail[Y*this.TW+X]+=1}
      if(age[i]%30===0){const q=i*CRN+(this.crN[i]%CRN);this.crX[q]=x[i];this.crY[q]=y[i];this.crN[i]++}
      // ---- colour: the kinds of experience it has had ----
      let sa=0,sb=0,st=0;for(let k=0;k<NK;k++){const e=E[i*NK+k]*=.9993,w=e*e;sa+=w*Math.cos(this.kAng[k]);sb+=w*Math.sin(this.kAng[k]);st+=e}
      const hn=Math.hypot(sa,sb),C=hn>1e-6?.05+.2*(1-Math.exp(-st/1)):0,ta=hn>1e-6?C*sa/hn:0,tb=hn>1e-6?C*sb/hn:0,tL=.52+.34*en[i];
      ca[i]+=(ta-ca[i])*.015;cb[i]+=(tb-cb[i])*.015;cL[i]+=(tL-cL[i])*.02;
    }
    if(step%30===0&&A.rel&&A.comm)this.communities();
    if(step%15===0)this.measure();
  }
  communities(){
    const{N,free,eId,eAtt,eSt,comm,step}=this,par=new Int32Array(N);for(let i=0;i<N;i++)par[i]=i;
    const find=a=>{while(par[a]!==a){par[a]=par[par[a]];a=par[a]}return a};
    for(let i=0;i<N;i++){if(!free[i])continue;for(let k=0;k<EK;k++){const s=i*EK+k,j=eId[s];if(j<0||j<i||eAtt[s]<.45||eSt[s]>3)continue;
      const t=this.slotOf(j,i);if(t>=0&&eAtt[t]>.45&&eSt[t]<=3){const a=find(i),b=find(j);if(a!==b)par[Math.max(a,b)]=Math.min(a,b)}}}
    const groups=new Map();for(let i=0;i<N;i++){if(!free[i])continue;const rt=find(i);if(rt===i&&!groups.has(i)){}let gl=groups.get(rt);if(!gl){gl=[];groups.set(rt,gl)}gl.push(i)}
    const comps=[...groups.values()].filter(g=>g.length>=3).sort((a,b)=>b.length-a.length||a[0]-b[0]);
    const claimed=new Set(),newComm=new Int32Array(N);
    for(const g of comps){const cnt=new Map();for(const i of g)if(comm[i])cnt.set(comm[i],(cnt.get(comm[i])||0)+1);
      const opts=[...cnt.entries()].sort((a,b)=>b[1]-a[1]||a[0]-b[0]);let id=0;for(const[o]of opts)if(!claimed.has(o)){id=o;break}
      if(opts.length>1)this.stat.merge+=opts.filter(([o])=>o!==id&&!claimed.has(o)).length>0?1:0;
      if(!id){id=this.nextComm++;const parent=opts.length?opts[0][0]:0;this.comms.set(id,{id,birth:step,parent,size:0,agree:0,est:-1,ta:0,tc:0,tb:0,tr:0,founders:null,splits:0});
        if(parent){this.stat.split++;const pr=this.comms.get(parent);if(pr)pr.splits++}else this.stat.born++}
      claimed.add(id);for(const i of g)newComm[i]=id}
    for(const[id,rec]of this.comms)if(!claimed.has(id)){rec.dissolved=step;this.archive.push(rec);this.comms.delete(id);this.stat.dissolve++}
    for(let i=0;i<N;i++){const o=comm[i],nw=newComm[i];if(o===nw)continue;
      if(!o&&nw){comm[i]=nw;this.commSince[i]=step;if(!this.comms.get(nw).founders||this.comms.get(nw).birth!==step)this.ev(i,EV.JOIN,.5,nw);else this.ev(i,EV.JOIN,.5,nw)}
      else if(o&&!nw){if(step-this.commSince[i]>300)this.ev(i,EV.LEAVE,.5,o);comm[i]=0}
      else{comm[i]=nw}}
    // shared practice → tradition
    const{gA,gC,gB,gR}=this;
    for(const[id,rec]of this.comms){const mem=[];for(const g of comps)if(newComm[g[0]]===id){for(const i of g)mem.push(i);break}
      rec.size=mem.length;let a=0,c=0,b=0,rr=0;for(const i of mem){a+=gA[i];c+=gC[i];b+=gB[i];rr+=gR[i]}const k=1/mem.length;a*=k;c*=k;b*=k;rr*=k;
      let d=0;for(const i of mem)d+=Math.abs(gA[i]-a)/.1+Math.abs(gC[i]-c)/.1+Math.abs(gB[i]-b)/20+Math.abs(gR[i]-rr)/.3;d*=k;rec.disp=d;
      let cx=0,cy=0;for(const i of mem){cx+=this.x[i];cy+=this.y[i]}rec.cx=cx*k;rec.cy=cy*k;
      let tx=0,ty=0,tn=0;for(const i of mem){for(let q=0;q<EK;q++){const sl=i*EK+q,j=this.eId[sl];if(j>=0&&this.eSt[sl]===1&&newComm[j]===id){tx+=this.x[i];ty+=this.y[i];tn++;break}}}
      if(tn>0){if(rec.px===undefined){rec.px=tx/tn;rec.py=ty/tn}else{rec.px+=(tx/tn-rec.px)*.1;rec.py+=(ty/tn-rec.py)*.1}}
      let learned=0;for(const i of mem)if(this.adopts[i]>0)learned++;rec.learned=learned/mem.length;
      if(d<.6&&rec.learned>=.5)rec.agree+=30;else rec.agree=Math.max(0,rec.agree-60); // shared AND learned from each other
      if(rec.est<0&&rec.agree>=600){rec.est=step;rec.ta=a;rec.tc=c;rec.tb=b;rec.tr=rr;rec.founders=new Set(mem);this.stat.trad++}
      else if(rec.est>=0){const e=.1;rec.ta+=(a-rec.ta)*e;rec.tc+=(c-rec.tc)*e;rec.tb+=(b-rec.tb)*e;rec.tr+=(rr-rec.tr)*e;let f=0;for(const i of mem)if(rec.founders.has(i))f++;rec.foundersHere=f}}
  }
  measure(){
    const{N,free,T,T0,mode,eSt,eAtt,lon,gr,comm,g,age}=this,m=this.m,cf=new Float32Array(10),mean=new Float32Array(NT);let nf=0,att=0,isoN=0,isoB=0;m.modes.fill(0);
    for(let i=0;i<N;i++){if(!free[i])continue;nf++;for(let k=0;k<NT;k++)mean[k]+=T[i*NT+k]}
    for(let k=0;k<NT;k++)mean[k]/=Math.max(1,nf);let dsum=0;const snap=this.step%300===0;
    for(let i=0;i<N;i++){if(!free[i])continue;let c=0,hasAtt=0,enc=0,mem=0;
      for(let k=0;k<EK;k++){const s=i*EK+k;if(this.eId[s]<0)continue;if(eAtt[s]>.5&&eSt[s]<4)hasAtt=1;if(eSt[s]===1&&this.famOf(s)<.5)enc=1}
      let dd=0,dc=0;for(let k=0;k<NT;k++){dd+=(T[i*NT+k]-mean[k])**2;dc+=(T[i*NT+k]-T0[i*NT+k])**2}dd=Math.sqrt(dd);dsum+=dd;
      const md=mode[i];m.modes[md]++;
      if(g[i]>.3)c|=1;if(md===0)c|=2;if(enc)c|=4;if(hasAtt){c|=8;att++}if(md===6||md===7)c|=16;
      if(lon[i]>.35){c|=32;if(this.everAtt[i])isoB++;else isoN++}if(this.step-this.lastDisc[i]<200)c|=64;if(comm[i])c|=128;if(dd>.12&&age[i]>800)c|=256;if(Math.sqrt(dc)>.0)c|=0;
      if(snap){const ch=Math.sqrt(dc);this.chg=this.chg||new Float32Array(N);if(Math.abs(ch-this.chg[i])>.004)c|=512;this.chg[i]=ch}else if(this.cond[i]&512)c|=512;
      this.cond[i]=c;for(let k=0;k<10;k++)if(c&(1<<k))cf[k]++}
    for(let k=0;k<10;k++)cf[k]/=Math.max(1,nf);m.condFrac=cf;m.attF=att/Math.max(1,nf);m.isoNever=isoN;m.isoBereaved=isoB;m.div=dsum/Math.max(1,nf);m.nf=nf;
    let t=0;for(const rec of this.comms.values())if(rec.est>=0)t++;m.trad=t;m.comms=this.comms.size;
  }
}

// ---------- renderer: the original v0.3 engine (lines 481–555 of v0.3), connected through an adapter ----------
const K=4;
// colour roles: openness, distance, intensity, discovery, uncertainty
const PAL=[
 [[244,242,236],[74,98,255],[255,64,52],[255,150,40],[196,72,255]],
 [[238,240,244],[40,150,255],[255,48,104],[255,196,60],[150,90,255]],
 [[246,240,232],[110,120,255],[255,90,40],[255,214,90],[226,80,210]],
 [[236,238,246],[60,190,255],[250,60,70],[255,160,80],[130,80,240]],
 [[244,236,226],[90,110,230],[240,72,56],[250,176,70],[180,96,220]]];
const BG='#050507';
const cache=new Map();
function col(r,g,b,a,mono){if(mono){const l=r*.3+g*.59+b*.11;r=g=b=l}r=cl(r,0,255);g=cl(g,0,255);b=cl(b,0,255);const ai=Math.round(a*40),k=(((r|0)>>3)<<21)|(((g|0)>>3)<<16)|(((b|0)>>3)<<11)|ai;
  let s=cache.get(k);if(!s){s=`rgba(${(r|0)&~7},${(g|0)&~7},${(b|0)&~7},${ai/40})`;cache.set(k,s)}return s}
function acol(sim,i,a,k2){const f=.55+.45*sim.en[i],r=sim.cr[i],g=sim.cg[i],b=sim.cb[i],l=r*.3+g*.59+b*.11,k=1.35+.8*sim.eInt[i];const m=(k2||1)*f;
  return col((l+(r-l)*k)*m,(l+(g-l)*k)*m,(l+(b-l)*k)*m,a,sim.cfg.mono)}
function wcol(sim,i,a,w){const r=sim.cr[i],g=sim.cg[i],b=sim.cb[i],k=1.3;const l=r*.3+g*.59+b*.11,R=l+(r-l)*k,G=l+(g-l)*k,B=l+(b-l)*k;return col(R+(255-R)*w,G+(228-G)*w,B+(165-B)*w,a,sim.cfg.mono)}
function prim(t,sh,X,Y,z,vx,vy){const u=Math.max(1,z/3);
  if(sh===0)t.fillRect(X-z/2,Y-z/2,z,z);
  else if(sh===1){t.fillRect(X-z/2,Y-u/2,z,u);t.fillRect(X-u/2,Y-z/2,u,z)}
  else if(sh===2){Math.abs(vx)>=Math.abs(vy)?t.fillRect(X-z,Y-u/2,2*z,u):t.fillRect(X-u/2,Y-z,u,2*z)}
  else if(sh===3)t.fillRect(X-u,Y-u,2*u,2*u);
  else{const b=Math.max(1,z/5);t.fillRect(X-z/2,Y-z/2,z,b);t.fillRect(X-z/2,Y+z/2-b,z,b);t.fillRect(X-z/2,Y-z/2,b,z);t.fillRect(X+z/2-b,Y-z/2,b,z);if(sh===5)t.fillRect(X-b,Y-b,2*b,2*b)}}
const snap=(v,s)=>Math.round(v/Q)*Q*s;
function arcTo(p,x1,y1,x2,y2,sg,s){const dx=x2-x1,dy=y2-y1;p.moveTo(x1*s,y1*s);p.quadraticCurveTo(((x1+x2)/2-dy*.3*sg)*s,((y1+y2)/2+dx*.3*sg)*s,x2*s,y2*s)}
function initTrace(sim,t,s){}
function v3DrawTrace(sim,t,s,o){
  const{N,free,x,y,px,py,hx,hy,hd,vx,vy,eInt,en,stamp,bondEvt,gShape,gSize,gCurve,rel,relS,org}=sim,mono=sim.cfg.mono,u=Q*s,n0=sim.pal[0];
  if(!t.canvas._ep8){t.globalCompositeOperation='source-over';t.fillStyle='#000';t.fillRect(0,0,W*s,H*s);t.canvas._ep8=1}
  // the record ages: fresh light is warm, then cools through orange and magenta into violet before it disappears
  if(sim.step%8===0){t.globalCompositeOperation='multiply';t.fillStyle='rgb(244,222,242)';t.fillRect(0,0,W*s,H*s);t.globalCompositeOperation='source-over';t.fillStyle='rgba(0,0,0,.014)';t.fillRect(0,0,W*s,H*s)}
  t.globalCompositeOperation=o.additive===false?'source-over':'lighter';
  const P=new Map(),P2=new Map();
  for(let i=0;i<N;i++){if(!free[i])continue;const X=snap(x[i],s),Y=snap(y[i],s),sm=stamp[i];
    const og=org[i];
    // escape: the home cell breaks into fragments thrown along the direction of departure
    if(sm===2){t.fillStyle=col(n0[0],n0[1],n0[2],.55,mono);const cx=Math.cos(hd[i]),sy=Math.sin(hd[i]);for(let k=0;k<4;k++)t.fillRect(snap(hx[i]+cx*k*4,s)-u*.5,snap(hy[i]+sy*k*4,s)-u*.5,u*(1-k*.18),u*(1-k*.18))}
    // a practice beat stamps the pixel's mark: still geometric while it is digital, dissolving to a dot as it becomes organic
    else if(sm===1){if(og<.5){t.fillStyle=acol(sim,i,.55);prim(t,gShape[i],X,Y,(gSize[i]+1)*u,vx[i],vy[i])}else{t.fillStyle=acol(sim,i,.35);prim(t,3,X,Y,u*1.2,0,0)}}
    const dx=x[i]-px[i],dy=y[i]-py[i];
    if(dx*dx+dy*dy>.36){if(og<.4&&(sim.step+i)%6===0){t.strokeStyle=wcol(sim,i,.3,.35);t.lineWidth=.6*s;t.strokeRect(X-u*.5,Y-u*.5,u,u)}
      {const k=wcol(sim,i,.15+.4*og,.6+.3*og),M=og<.6?P:P2;let p=M.get(k);if(!p){p=new Path2D();M.set(k,p)}p.moveTo(px[i]*s,py[i]*s);p.lineTo(x[i]*s,y[i]*s)}}
    else if(og<.5){t.fillStyle=acol(sim,i,.2);t.fillRect(X,Y,u,u)}          // lingering: a pixel of presence
    else{t.fillStyle=acol(sim,i,.16);t.fillRect(X+u*.2,Y+u*.2,u*.6,u*.6)}}  // or, for an organic life, a grain of cloud
  t.lineCap='round';t.lineWidth=(.6*s);for(const[k,p]of P){t.strokeStyle=k;t.stroke(p)}t.lineWidth=(.75*s);for(const[k,p]of P2){t.strokeStyle=k;t.stroke(p)}
  t.lineWidth=(u*.35);
  for(let i=0;i<N;i++){const j=bondEvt[i];if(j<0)continue;const p=new Path2D();arcTo(p,x[i],y[i],x[j],y[j],gCurve[i]>=0?1:-1,s);t.strokeStyle=acol(sim,i,.3);t.stroke(p)}
  if(sim.step%12===0){const p=new Path2D();for(let i=0;i<N;i++){if(!free[i])continue;for(let k=0;k<K;k++){const j=rel[i*K+k];if(j>i&&relS[i*K+k]>.6&&free[j])arcTo(p,x[i],y[i],x[j],y[j],gCurve[i]>=0?1:-1,s)}}
    t.strokeStyle=col(n0[0],n0[1],n0[2],.06,mono);t.lineWidth=(s*.6);t.stroke(p)}
  t.globalCompositeOperation='source-over';
}
function v3Composite(ctx,sim,trace,s,o){
  const{N,free,x,y,vx,vy,hx,hy,gShape,gSize,gCurve,st,rel,relS,integ,cr,cg,cb,en,L,S,CR,CG,CB,org}=sim,mono=sim.cfg.mono,u=Q*s,n0=sim.pal[0],mode=o.mode;
  ctx.globalAlpha=1;ctx.setLineDash([]);ctx.globalCompositeOperation='source-over';ctx.fillStyle=BG;ctx.fillRect(0,0,W*s,H*s);
  // the original system: held cells blink in binary; empty cells wear down where traffic passes
  const h=sim.sp*s*.44,lw=(.5*s),FR=new Path2D(),ON=new Path2D(),OFF=new Path2D(),F0=new Path2D(),F1=new Path2D(),F2=new Path2D(),tk=sim.step>>4;
  for(let i=0;i<N;i++){
    if(!free[i]){const X=x[i]*s,Y=y[i]*s,bit=o.blink===true?((Math.imul(i,2654435761)+Math.imul(tk,40503))>>>28)&1:1;FR.rect(X-h,Y-h,2*h,2*h);bit?ON.rect(X-h*.3,Y-h*.3,h*.6,h*.6):OFF.rect(X-h*.1,Y-h*.1,h*.2,h*.2);continue}
    const a=integ[i];if(a<.06)continue;const X=hx[i]*s,Y=hy[i]*s;
    if(a>.6)F0.rect(X-h,Y-h,2*h,2*h);else if(a>.3){F1.moveTo(X-h,Y+h);F1.lineTo(X-h,Y-h);F1.lineTo(X+h,Y-h)}else F2.rect(X-h,Y-h,u*.8,u*.8)}
  ctx.lineWidth=lw;ctx.strokeStyle=col(n0[0],n0[1],n0[2],.22,mono);ctx.stroke(FR);ctx.fillStyle=col(n0[0],n0[1],n0[2],.18,mono);ctx.fill(ON);
  ctx.fillStyle=col(n0[0],n0[1],n0[2],.3,mono);ctx.fill(OFF);ctx.strokeStyle=col(n0[0],n0[1],n0[2],.13,mono);ctx.stroke(F0);ctx.strokeStyle=col(n0[0],n0[1],n0[2],.09,mono);ctx.stroke(F1);ctx.fillStyle=col(n0[0],n0[1],n0[2],.22,mono);ctx.fill(F2);
  if(o.trails!==false){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(mode==='trace'?1:mode==='field'?.35:1)*(o.traceAlpha??1);ctx.drawImage(trace,0,0,W*s,H*s);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    // luminous accumulation: the record, softened, added back as light — dense histories glow, sparse ones do not
    if(o.glow!==false&&mode==='pixel'){const gw=Math.max(8,Math.round(W*s/10)),gh=Math.max(6,Math.round(H*s/10));let gc=composite._g;if(!gc||gc.width!==gw||gc.height!==gh){gc=composite._g=document.createElement('canvas');gc.width=gw;gc.height=gh}
      const gx=gc.getContext('2d');gx.clearRect(0,0,gw,gh);gx.imageSmoothingQuality='high';gx.drawImage(trace,0,0,gw,gh);ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.45*(o.traceAlpha??1);ctx.imageSmoothingQuality='high';ctx.drawImage(gc,0,0,W*s,H*s);ctx.restore()}}
  if(mode==='field'){const c=FMC*s,MW=sim.FMW;let mx=1e-6;for(let k=0;k<L.length;k++)if(L[k]>mx)mx=L[k];
    for(let k=0;k<L.length;k++){const v=L[k];if(v<mx*.04)continue;const a=Math.min(1,Math.pow(v/mx,.6)),z=Math.ceil(a*4)/4*c*.9;
      ctx.fillStyle=col(CR[k]/v,CG[k]/v,CB[k]/v,.35+.6*a,mono);ctx.fillRect((k%MW)*c+(c-z)/2,((k/MW)|0)*c+(c-z)/2,z,z);
      if(S[k]>.25){ctx.fillStyle='rgba(255,255,255,.75)';ctx.fillRect((k%MW)*c+c*.35,((k/MW)|0)*c+c*.35,c*.3,c*.3)}}}
  if(mode==='pixel'&&o.blocks!==false){ // gatherings read as larger pixels
    const B=16,BW=Math.ceil(W/B),BH=Math.ceil(H/B),cnt=new Uint16Array(BW*BH),R=new Float32Array(BW*BH),G=new Float32Array(BW*BH),Bl=new Float32Array(BW*BH),z=B*s;
    const wt=new Float32Array(BW*BH); // gatherings of still-digital pixels read as larger pixels; organic gatherings show as light instead
    for(let i=0;i<N;i++){if(!free[i])continue;const k=cl((y[i]/B)|0,0,BH-1)*BW+cl((x[i]/B)|0,0,BW-1),f=.6+.4*en[i],d=1-org[i];wt[k]+=d;cnt[k]++;R[k]+=cr[i]*f;G[k]+=cg[i]*f;Bl[k]+=cb[i]*f}
    ctx.lineWidth=(.8*s);
    for(let k=0;k<cnt.length;k++){const c=wt[k],n=cnt[k];if(c<3)continue;const r=R[k]/n,g=G[k]/n,b=Bl[k]/n,X=(k%BW)*z,Y=((k/BW)|0)*z;
      ctx.fillStyle=col(r,g,b,Math.min(.6,.06*c),mono);ctx.fillRect(X+z*.07,Y+z*.07,z*.86,z*.86);
      if(c>=6){ctx.strokeStyle=col(r*1.25,g*1.25,b*1.25,.75,mono);ctx.strokeRect(X+z*.14,Y+z*.14,z*.72,z*.72)}
      if(c>=11){ctx.fillStyle=col(255,250,244,.85,mono);ctx.fillRect(X+z*.38,Y+z*.38,z*.24,z*.24)}}}
  if(o.bonds){const R4=(sim.cfg.radius*2.5)**2,P=[new Path2D(),new Path2D(),new Path2D()];
    for(let i=0;i<N;i++){if(!free[i])continue;for(let k=0;k<K;k++){const v=relS[i*K+k];if(v<.08)continue;const j=rel[i*K+k];if(!free[j])continue;
      const dx=x[j]-x[i],dy=y[j]-y[i];if(dx*dx+dy*dy>R4)continue;arcTo(P[v<.3?0:v<.6?1:2],x[i],y[i],x[j],y[j],gCurve[i]>=0?1:-1,s)}}
    const fm=(mode==='field'?.5:1)*(o.bondBoost||1);
    ctx.strokeStyle=col(n0[0],n0[1],n0[2],.16*fm,mono);ctx.lineWidth=(.6*s);ctx.setLineDash([1.5*s,3*s]);ctx.stroke(P[0]);ctx.setLineDash([]);
    ctx.strokeStyle=col(n0[0],n0[1],n0[2],.22*fm,mono);ctx.lineWidth=(.8*s);ctx.stroke(P[1]);
    ctx.strokeStyle=col(n0[0],n0[1],n0[2],.45*fm,mono);ctx.lineWidth=(1.1*s);ctx.stroke(P[2])}
  for(let i=0;i<N;i++){if(!free[i])continue;const X=snap(x[i],s),Y=snap(y[i],s),sp=Math.hypot(vx[i],vy[i]);
    ctx.fillStyle=o.debug?MC[st[i]]:acol(sim,i,1,1.1);
    if(mode==='trace'){ctx.fillRect(X,Y,u,u);continue}
    const og=org[i],z=(gSize[i]+1)*u;
    if(og<.33){if(st[i]===3||st[i]===5)prim(ctx,gShape[i],X,Y,z,vx[i],vy[i]);else{ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.6*s;ctx.strokeRect(X-u*.75,Y-u*.75,u*1.5,u*1.5);ctx.fillRect(X-u*.25,Y-u*.25,u*.5,u*.5)}} // digital: outlined cell, its mark when practising
    else if(og<.66)ctx.fillRect(X-u*.4,Y-u*.4,u*.8,u*.8);                                                       // between: a fragment
    else{ctx.fillStyle=o.debug?MC[st[i]]:wcol(sim,i,.95,.8);ctx.beginPath();ctx.arc(x[i]*s,y[i]*s,u*.45,0,TAU);ctx.fill()}}  // organic: a bright head, off the lattice                                                      // organic: a grain, off the lattice
  if(o.debug){ctx.beginPath();for(let i=0;i<N;i++)if(free[i]){ctx.moveTo(x[i]*s,y[i]*s);ctx.lineTo((x[i]+vx[i]*8)*s,(y[i]+vy[i]*8)*s)}
    ctx.strokeStyle='rgba(255,255,255,.35)';ctx.lineWidth=s;ctx.stroke();ctx.font=`${12*s}px ui-monospace,monospace`;
    for(let k=0;k<8;k++){const i=Math.floor((k+.5)*N/8);ctx.strokeStyle='rgba(255,255,255,.6)';ctx.beginPath();ctx.arc(x[i]*s,y[i]*s,sim.cfg.radius*s,0,TAU);ctx.stroke();
      ctx.fillStyle='#fff';ctx.fillText(`#${i} ${free[i]?MODES[st[i]]:'Grid'}`,(x[i]+sim.cfg.radius+3)*s,y[i]*s)}}}


// ---------- adapter: translates v0.4 agent state into the signals the v0.3 renderer reads ----------
// It holds no randomness and is rebuilt on replay, so the same seed gives the same image.
const FMC=10;
function familyOfUnused(sim,i){if(sim.cyc[i]===0&&sim.adopts[i]===0)return 0;const a=sim.gA[i]>.02?2:sim.gA[i]<-.02?0:1;return 1+((a*4+(sim.gC[i]>.1?2:0)+(sim.gB[i]>40?1:0))%4)} // shared practice → shared colour family
class V3{
  constructor(sim){const N=sim.N,F=n=>new Float32Array(n||N);this.sim=sim;
    const r=rngF((sim.cfg.seed^0x2f6b9e3d)>>>0);this.pal=PAL[(r()*PAL.length)|0];
    Object.assign(this,{cr:F(),cg:F(),cb:F(),eDis:F(),stamp:new Uint8Array(N),prevMode:new Uint8Array(N),prevBeat:new Int16Array(N).fill(-1),
      gShape:new Uint8Array(N),gSize:new Uint8Array(N).fill(1),gCurve:F(),rel:new Int32Array(N*K).fill(-1),relS:F(N*K),last:-1,
      org:F(),g0:F(N*4)});
    for(let i=0;i<N;i++){const b=i*4;this.g0[b]=sim.gA[i];this.g0[b+1]=sim.gC[i];this.g0[b+2]=sim.gB[i];this.g0[b+3]=sim.gR[i]}
    const n0=this.pal[0];for(let i=0;i<N;i++){this.cr[i]=n0[0];this.cg[i]=n0[1];this.cb[i]=n0[2]}}
  update(){const s=this.sim;if(this.last===s.step)return;this.last=s.step;
    const{N,free,mode,ar,lon,unc,en,age,E,gA,gC,gB,gR,gT,cyc,adopts,escStep,newRun,lastDisc,step,eId,eAtt,eSt,T,T0,g,cL,ca,cb:okb}=s,pal=this.pal,{cr,cg,cb,stamp,rel,relS,org,g0}=this,SH=[0,1,3,4,5];
    stamp.fill(0);const top=[];
    // colour is read against the world: what a life lived that others did not. a shared experience no longer floods every pixel with one hue
    let ma=0,mb=0,mn=0;for(let i=0;i<N;i++)if(free[i]){ma+=ca[i];mb+=okb[i];mn++}if(mn){ma/=mn;mb/=mn}
    for(let i=0;i<N;i++){if(!free[i])continue;
      // mark vocabulary from the practised movement (v0.3 had these as copied genes)
      const fresh=cyc[i]===0&&adopts[i]===0;this.gShape[i]=fresh?0:SH[(((gR[i]*8)|0)+((gC[i]*16)|0)*3)%5];this.gSize[i]=gB[i]<35?1:gB[i]<70?2:3;this.gCurve[i]=gA[i]>=0?1:-1;
      // stamps: escape (2), practice beats (1)
      const m=mode[i];
      if(escStep[i]===step)stamp[i]=2;
      if(m===3){const b=Math.floor(gT[i]*4/gB[i]);if(this.prevBeat[i]>=0&&b!==this.prevBeat[i]&&!stamp[i])stamp[i]=1;this.prevBeat[i]=b}else this.prevBeat[i]=-1;
      this.prevMode[i]=m;
      // bonds: the four strongest relationships that are not lost
      top.length=0;for(let k=0;k<EK;k++){const q=i*EK+k;if(eId[q]>=0&&eSt[q]<=3&&eAtt[q]>0)top.push(q)}top.sort((a,b)=>eAtt[b]-eAtt[a]);
      for(let k=0;k<K;k++){const q=top[k];rel[i*K+k]=q===undefined?-1:eId[q];relS[i*K+k]=q===undefined?0:eAtt[q]}
      // colour: the pixel's own experience colour (v0.4/v0.5 model), handed to v0.3's colour transform
      {const c0=Math.hypot(ca[i],okb[i])*1.25,A0=ca[i]+(ca[i]-ma)*1.6,B=okb[i]+(okb[i]-mb)*1.6,A=A0<0&&B>0?-A0*.8:A0,cn=Math.hypot(A,B)||1,c=oklab(Math.min(.95,cL[i]+.06),A/cn*c0,B/cn*c0);cr[i]=c[0];cg[i]=c[1];cb[i]=c[2]}
      // digital → organic: how far experience (not age) has carried this life from its origin
      {const b=i*4,gd=Math.abs(gA[i]-g0[b])/.1+Math.abs(gC[i]-g0[b+1])/.1+Math.abs(gB[i]-g0[b+2])/20+Math.abs(gR[i]-g0[b+3])/.3;
       let lv=0;for(let k=0;k<5;k++)lv+=E[i*NK+k];let dc=0;for(let k=0;k<NT;k++)dc+=(T[i*NT+k]-T0[i*NT+k])**2;
       const tgt=cl((.45*(1-Math.exp(-gd/1.2))+.35*(1-Math.exp(-lv/2.5))+.25*Math.min(1,Math.sqrt(dc)/.15))*(1-.6*g[i]),0,1);org[i]+=(tgt-org[i])*.02}}}
  view(o){const s=this.sim,cr=this.cr,cg=this.cg,cb=this.cb;
    return{N:s.N,free:s.free,x:s.x,y:s.y,px:s.px,py:s.py,hx:s.hx,hy:s.hy,hd:s.hd,vx:s.vx,vy:s.vy,en:s.en,eInt:s.ar,stamp:this.stamp,bondEvt:s.bondEvt,gShape:this.gShape,gSize:this.gSize,gCurve:this.gCurve,
      rel:this.rel,relS:this.relS,integ:s.g,cr,cg,cb,org:this.org,st:s.mode,pal:this.pal,sp:s.sp,step:s.step,cfg:{mono:!!o.mono,radius:s.cfg.radius},FMW:Math.ceil(W/FMC)}}
}
function oklab(L,a,b){const l_=L+.3963377774*a+.2158037573*b,m_=L-.1055613458*a-.0638541728*b,s_=L-.0894841775*a-1.291485548*b,l=l_**3,m=m_**3,s=s_**3;
  const R=4.0767416621*l-3.3077115913*m+.2309699292*s,G=-1.2684380046*l+2.6097574011*m-.3413193965*s,B=-.0041960863*l-.7034186147*m+1.707614701*s,f=v=>{v=cl(v,0,1);return Math.round(255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055))};return[f(R),f(G),f(B)]}
const commRGB=id=>{const h=(id*2.39996)%TAU;return oklab(.74,.15*Math.cos(h),.15*Math.sin(h))};
const ad=sim=>{const a=sim.v3||(sim.v3=new V3(sim));a.update();return a};
// ---------- the five layers, all in the v0.3 visual language ----------
function drawTrace(sim,t,s,o){const V=ad(sim).view(o);v3DrawTrace(V,t,s,o)}
function composite(ctx,sim,trace,s,o){
  const V=ad(sim).view(o),v=o.view,base={debug:o.debug,bonds:o.bondsOn===true,trails:o.trails,blocks:true,glow:o.glow};
  if(v==='memory'){ // v0.3's Field drawing, fed by every pixel's personal place memories
    const MW=V.FMW,MH=Math.ceil(H/FMC),n=MW*MH,L=new Float32Array(n),S=new Float32Array(n),CR=new Float32Array(n),CG=new Float32Array(n),CB=new Float32Array(n);
    for(let i=0;i<sim.N;i++){if(!sim.free[i])continue;for(let k=0;k<PL;k++){const q=i*PL+k,sal=sim.plS[q];if(sal<.05)continue;const c=cl((sim.plY[q]/FMC)|0,0,MH-1)*MW+cl((sim.plX[q]/FMC)|0,0,MW-1);
      L[c]+=sal;CR[c]+=V.cr[i]*sal;CG[c]+=V.cg[i]*sal;CB[c]+=V.cb[i]*sal;if(sim.plR[q]>2)S[c]+=.3}}
    Object.assign(V,{L,S,CR,CG,CB});v3Composite(ctx,V,trace,s,{...base,mode:'field',bonds:false});return}
  if(v==='history'){v3Composite(ctx,V,trace,s,{...base,mode:'trace',bonds:false,traceAlpha:.22});
    const u=Q*s;ctx.lineWidth=(.6*s);
    for(let i=0;i<sim.N;i++){if(!sim.free[i])continue;const n=Math.min(LG,sim.lgN[i]);if(n<2)continue;const p=new Path2D();let px_=0,py_=0;
      for(let k=0;k<n;k++){const q=i*LG+(sim.lgP[i]-n+k+LG*2)%LG,X=sim.lgX[q],Y=sim.lgY[q];if(k)arcTo(p,px_,py_,X,Y,V.gCurve[i],s);px_=X;py_=Y;
        ctx.fillStyle=acol(V,i,.7);prim(ctx,V.gShape[i],snap(X,s),snap(Y,s),(V.gSize[i]+1)*u,1,0)}
      ctx.strokeStyle=acol(V,i,.45);ctx.stroke(p)}return}
  if(v==='bonds'){v3Composite(ctx,V,trace,s,{...base,mode:'pixel',bonds:true,traceAlpha:.35,bondBoost:2.2,blocks:false});return}
  if(v==='community'){v3Composite(ctx,V,trace,s,{...base,mode:'pixel',bonds:false,traceAlpha:.35,blocks:false});
    // v0.3's gathering blocks, counted and coloured by community
    const B=16,BW=Math.ceil(W/B),BH=Math.ceil(H/B),cnt=new Uint16Array(BW*BH),who=new Int32Array(BW*BH),z=B*s;
    for(let i=0;i<sim.N;i++){if(!sim.free[i]||!sim.comm[i])continue;const k=cl((sim.y[i]/B)|0,0,BH-1)*BW+cl((sim.x[i]/B)|0,0,BW-1);cnt[k]++;who[k]=sim.comm[i]}
    ctx.lineWidth=(.8*s);for(let k=0;k<cnt.length;k++){const c=cnt[k];if(!c)continue;const[r,g,b]=commRGB(who[k]),X=(k%BW)*z,Y=((k/BW)|0)*z;
      ctx.fillStyle=col(r,g,b,Math.min(.6,.12+.08*c),o.mono);ctx.fillRect(X+z*.07,Y+z*.07,z*.86,z*.86);if(c>=3){ctx.strokeStyle=col(r*1.2,g*1.2,b*1.2,.8,o.mono);ctx.strokeRect(X+z*.14,Y+z*.14,z*.72,z*.72)}}
    const p=new Path2D();for(let i=0;i<sim.N;i++){if(!sim.comm[i])continue;for(let k=0;k<K;k++){const j=V.rel[i*K+k];if(j>i&&sim.comm[j]===sim.comm[i]&&V.relS[i*K+k]>.45)arcTo(p,sim.x[i],sim.y[i],sim.x[j],sim.y[j],V.gCurve[i],s)}}
    ctx.strokeStyle=col(240,240,236,.45,o.mono);ctx.lineWidth=(.8*s);ctx.stroke(p);return}
  v3Composite(ctx,V,trace,s,{...base,mode:'pixel'});
}

// ---------- minimal runner for the microsite: the simulation alone, moving through the ten lives ----------
const cvs=document.getElementById('sim2d'),cx2=cvs.getContext('2d');
setFormat('land32');cvs.width=W;cvs.height=H;
const ro={view:'life',trails:true,additive:true,mono:false,debug:false,bondsOn:false,glow:true};
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const cfgFor=seed=>({seed,agents:3500,radius:26,mut:.03,esc:.0005,flow:.15,memFade:.0005,seedWorld:true,
  abl:{memory:true,rel:true,loss:true,imit:true,comm:true,imprint:true,current:true}});
let idx=0,sim,trace,tctx,visible=false,paused=reduce;
const count=document.getElementById('simCount'),pauseBtn=document.getElementById('simPause');
function load(i){
  idx=(i+EDITIONS.length)%EDITIONS.length;
  sim=new Sim(cfgFor(EDITIONS[idx]));
  trace=document.createElement('canvas');trace.width=W;trace.height=H;tctx=trace.getContext('2d');
  composite(cx2,sim,trace,1,ro);
  count.textContent=String(idx+1).padStart(2,'0')+' / '+EDITIONS.length;
}
function frame(){
  if(visible&&!paused){const n=sim.step<600?4:2;for(let k=0;k<n;k++){sim.tick();drawTrace(sim,tctx,1,ro)}composite(cx2,sim,trace,1,ro)}
  requestAnimationFrame(frame);
}
document.getElementById('simPrev').onclick=()=>load(idx-1);
document.getElementById('simNext').onclick=()=>load(idx+1);
pauseBtn.onclick=()=>{paused=!paused;pauseBtn.textContent=paused?'Play':'Pause';pauseBtn.setAttribute('aria-pressed',!paused)};
pauseBtn.textContent=paused?'Play':'Pause';pauseBtn.setAttribute('aria-pressed',!paused);
new IntersectionObserver(([e])=>{visible=e.isIntersecting},{rootMargin:'100px'}).observe(cvs);
load(0);requestAnimationFrame(frame);
}
