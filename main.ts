import fs from "node:fs";
import path from "node:path";

const CF=[[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51]];
const EF=[[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]];
const CC=[[0,1,2],[0,2,4],[0,4,5],[0,5,1],[3,2,1],[3,4,2],[3,5,4],[3,1,5]];
const EC=[[0,1],[0,2],[0,4],[0,5],[3,1],[3,2],[3,4],[3,5],[2,1],[2,4],[5,4],[5,1]];
const FC={U:0,R:1,F:2,D:3,L:4,B:5};
const MV_NAMES=["U","U2","U'","R","R2","R'","F","F2","F'","D","D2","D'","L","L2","L'","B","B2","B'"];
const CP_B=[[3,0,1,2,4,5,6,7],[4,1,2,0,7,5,6,3],[1,5,2,3,0,4,6,7],[0,1,2,3,5,6,7,4],[0,2,6,3,4,1,5,7],[0,1,3,7,4,5,2,6]];
const CO_B=[[0,0,0,0,0,0,0,0],[2,0,0,1,1,0,0,2],[1,2,0,0,2,1,0,0],[0,0,0,0,0,0,0,0],[0,1,2,0,0,2,1,0],[0,0,1,2,0,0,2,1]];
const EP_B=[[3,0,1,2,4,5,6,7,8,9,10,11],[8,1,2,3,11,5,6,7,4,9,10,0],[0,9,2,3,4,8,6,7,1,5,10,11],[0,1,2,3,5,6,7,4,8,9,10,11],[0,1,10,3,4,5,9,7,8,2,6,11],[0,1,2,11,4,5,6,10,8,9,3,7]];
const EO_B=[[0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0,0,0],[0,1,0,0,0,1,0,0,1,1,0,0],[0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,1,0,0,0,1,0,0,1,1]];

function mulCubie(cpA,coA,epA,eoA,cpB,coB,epB,eoB){
  const cp=new Int8Array(8),co=new Int8Array(8),ep=new Int8Array(12),eo=new Int8Array(12);
  for(let i=0;i<8;i++){const p=cpB[i];cp[i]=cpA[p];co[i]=(coA[p]+coB[i])%3;}
  for(let i=0;i<12;i++){const p=epB[i];ep[i]=epA[p];eo[i]=eoA[p]^eoB[i];}
  return{cp,co,ep,eo};
}
function invertCubie(st){
  const cp=new Int8Array(8),co=new Int8Array(8),ep=new Int8Array(12),eo=new Int8Array(12);
  for(let i=0;i<8;i++){const p=st.cp[i];cp[p]=i;co[p]=(3-st.co[i])%3;}
  for(let i=0;i<12;i++){const p=st.ep[i];ep[p]=i;eo[p]=st.eo[i];}
  return{cp,co,ep,eo};
}
const MV_CP=[],MV_CO=[],MV_EP=[],MV_EO=[];
for(let f=0;f<6;f++){
  let c={cp:Int8Array.from(CP_B[f]),co:Int8Array.from(CO_B[f]),ep:Int8Array.from(EP_B[f]),eo:Int8Array.from(EO_B[f])};
  for(let p=0;p<3;p++){
    MV_CP.push(c.cp);MV_CO.push(c.co);MV_EP.push(c.ep);MV_EO.push(c.eo);
    c=mulCubie(c.cp,c.co,c.ep,c.eo,CP_B[f],CO_B[f],EP_B[f],EO_B[f]);
  }
}
function getTwist(co){let t=0;for(let i=0;i<7;i++)t=t*3+co[i];return t;}
function setTwist(co,t){let s=0;for(let i=6;i>=0;i--){const v=t%3;co[i]=v;s+=v;t=(t/3)|0;}co[7]=(3-(s%3))%3;}
function getFlip(eo){let f=0;for(let i=0;i<11;i++)f=(f<<1)|eo[i];return f;}
function setFlip(eo,f){let p=0;for(let i=10;i>=0;i--){const v=f&1;eo[i]=v;p^=v;f>>=1;}eo[11]=p;}
const C_NK=Array.from({length:13},()=>new Int32Array(5));
for(let n=0;n<=12;n++){C_NK[n][0]=1;for(let k=1;k<=4&&k<=n;k++)C_NK[n][k]=C_NK[n-1][k-1]+C_NK[n-1][k];}
function getSlice(ep){let s=0,x=0;for(let j=11;j>=0;j--)if(ep[j]>=8){s+=C_NK[11-j][x+1];x++;}return s;}
function setSliceClean(ep,s){
  ep.fill(-1);let x=4;
  for(let j=0;j<12;j++)if(x>0&&s>=C_NK[11-j][x]){ep[j]=8+(4-x);s-=C_NK[11-j][x];x--;}
  let k=0;for(let j=0;j<12;j++)if(ep[j]===-1)ep[j]=k++;
}
function getPerm(arr,len){
  let idx=0;
  for(let i=len-1;i>0;i--){let s=0;for(let j=i-1;j>=0;j--)if(arr[j]>arr[i])s++;idx=(idx+s)*i;}
  return idx;
}
function setPerm(arr,len,idx,offset){
  const used=new Uint8Array(len),vals=new Int8Array(len),fact=[1,1,2,6,24,120,720,5040];
  for(let i=len-1;i>=0;i--){
    const f=fact[i],q=(idx/f)|0;idx%=f;let cnt=0;
    for(let v=len-1;v>=0;v--)if(!used[v]){if(cnt===q){vals[i]=v+offset;used[v]=1;break;}cnt++;}
  }
  for(let i=0;i<len;i++)arr[i]=vals[i];
}
const TWIST_MV=new Int16Array(2187*18),FLIP_MV=new Int16Array(2048*18),SLICE_MV=new Int16Array(495*18);
{
  const co=new Int8Array(8),nco=new Int8Array(8);
  for(let i=0;i<2187;i++){setTwist(co,i);for(let m=0;m<18;m++){const mcp=MV_CP[m],mco=MV_CO[m];for(let k=0;k<8;k++)nco[k]=(co[mcp[k]]+mco[k])%3;TWIST_MV[i*18+m]=getTwist(nco);}}
  const eo=new Int8Array(12),neo=new Int8Array(12);
  for(let i=0;i<2048;i++){setFlip(eo,i);for(let m=0;m<18;m++){const mep=MV_EP[m],meo=MV_EO[m];for(let k=0;k<12;k++)neo[k]=eo[mep[k]]^meo[k];FLIP_MV[i*18+m]=getFlip(neo);}}
  const ep=new Int8Array(12),nep=new Int8Array(12);
  for(let i=0;i<495;i++){setSliceClean(ep,i);for(let m=0;m<18;m++){const mep=MV_EP[m];for(let k=0;k<12;k++)nep[k]=ep[mep[k]];SLICE_MV[i*18+m]=getSlice(nep);}}
}
const P2_MVS=[0,1,2,9,10,11,4,7,13,16];
const CP_MV=new Int32Array(40320*10),EP8_MV=new Int32Array(40320*10),SP_MV=new Int8Array(24*10);
{
  const cp=new Int8Array(8),ncp=new Int8Array(8);
  for(let i=0;i<40320;i++){setPerm(cp,8,i,0);for(let mi=0;mi<10;mi++){const mcp=MV_CP[P2_MVS[mi]];for(let k=0;k<8;k++)ncp[k]=cp[mcp[k]];CP_MV[i*10+mi]=getPerm(ncp,8);}}
  const ep=new Int8Array(8),nep=new Int8Array(8);
  for(let i=0;i<40320;i++){setPerm(ep,8,i,0);for(let mi=0;mi<10;mi++){const mep=MV_EP[P2_MVS[mi]];for(let k=0;k<8;k++)nep[k]=ep[mep[k]];EP8_MV[i*10+mi]=getPerm(nep,8);}}
  const sp=new Int8Array(4),nsp=new Int8Array(4);
  for(let i=0;i<24;i++){setPerm(sp,4,i,8);for(let mi=0;mi<10;mi++){const mep=MV_EP[P2_MVS[mi]];for(let k=0;k<4;k++)nsp[k]=sp[mep[8+k]-8];SP_MV[i*10+mi]=getPerm(nsp,4);}}
}
function buildPrun(nA,nB,mvA,mvB,stride,initA,initB){
  const tbl=new Int8Array(nA*nB).fill(-1),q=new Int32Array(nA*nB);
  let head=0,tail=0;const start=initA*nB+initB;tbl[start]=0;q[tail++]=start;
  while(head<tail){
    const idx=q[head++],d=tbl[idx]+1,a=(idx/nB)|0,b=idx%nB,baseA=a*stride,baseB=b*stride;
    for(let m=0;m<stride;m++){const nidx=mvA[baseA+m]*nB+mvB[baseB+m];if(tbl[nidx]===-1){tbl[nidx]=d;q[tail++]=nidx;}}
  }
  return tbl;
}
const PRUN_TS=buildPrun(2187,495,TWIST_MV,SLICE_MV,18,0,0);
const PRUN_FS=buildPrun(2048,495,FLIP_MV,SLICE_MV,18,0,0);
const PRUN_CS=buildPrun(40320,24,CP_MV,SP_MV,10,0,0);
const PRUN_ES=buildPrun(40320,24,EP8_MV,SP_MV,10,0,0);

function parseFacelets(str){
  const s=str.trim(),cp=new Int8Array(8),co=new Int8Array(8),ep=new Int8Array(12),eo=new Int8Array(12);
  for(let i=0;i<8;i++){
    let ori=0;for(;ori<3;ori++){const ch=s[CF[i][ori]];if(ch==="U"||ch==="D")break;}
    const c1=FC[s[CF[i][(ori+1)%3]]],c2=FC[s[CF[i][(ori+2)%3]]];
    for(let j=0;j<8;j++)if(c1===CC[j][1]&&c2===CC[j][2]){cp[i]=j;co[i]=ori%3;break;}
  }
  for(let i=0;i<12;i++){
    const a=FC[s[EF[i][0]]],b=FC[s[EF[i][1]]];
    for(let j=0;j<12;j++){
      if(a===EC[j][0]&&b===EC[j][1]){ep[i]=j;eo[i]=0;break;}
      if(a===EC[j][1]&&b===EC[j][0]){ep[i]=j;eo[i]=1;break;}
    }
  }
  return{cp,co,ep,eo};
}
const ROT_IDX=[[6,3,0,7,4,1,8,5,2],[8,7,6,5,4,3,2,1,0],[2,5,8,1,4,7,0,3,6]];
function copyFace(dst,dOff,src,sOff,rot,rMap){
  const idx=rot===-1?[0,1,2,3,4,5,6,7,8]:ROT_IDX[rot];
  for(let i=0;i<9;i++)dst[dOff+i]=rMap[src[sOff+idx[i]]];
}
function rotZprime(s){
  const out=new Array(54),mp={R:"U",U:"L",L:"D",D:"R",F:"F",B:"B"};
  copyFace(out,0,s,9,2,mp);copyFace(out,36,s,0,2,mp);copyFace(out,27,s,36,2,mp);
  copyFace(out,9,s,27,2,mp);copyFace(out,18,s,18,2,mp);copyFace(out,45,s,45,0,mp);
  return out.join("");
}
function rotX(s){
  const out=new Array(54),mp={F:"U",D:"F",B:"D",U:"B",R:"R",L:"L"};
  copyFace(out,0,s,18,-1,mp);copyFace(out,18,s,27,-1,mp);copyFace(out,27,s,45,1,mp);
  copyFace(out,45,s,0,1,mp);copyFace(out,9,s,9,0,mp);copyFace(out,36,s,36,2,mp);
  return out.join("");
}

function searchCubie(st,budget,initBestLen,p2Cap){
  const tw0=getTwist(st.co),fl0=getFlip(st.eo),sl0=getSlice(st.ep);
  let bestMoves=null,bestLen=initBestLen;
  const p1=new Int32Array(25),p2=new Int32Array(25);
  let nodes=0,p2Nodes=0;
  function applyP1Cubie(len){
    let cp=Int8Array.from(st.cp),ep=Int8Array.from(st.ep);
    const ncp=new Int8Array(8),nep=new Int8Array(12);
    for(let i=0;i<len;i++){
      const m=p1[i],mcp=MV_CP[m],mep=MV_EP[m];
      for(let k=0;k<8;k++)ncp[k]=cp[mcp[k]];
      for(let k=0;k<12;k++)nep[k]=ep[mep[k]];
      cp.set(ncp);ep.set(nep);
    }
    const spArr=new Int8Array(4);for(let k=0;k<4;k++)spArr[k]=ep[8+k];
    return{cp:getPerm(cp,8),ep8:getPerm(ep.subarray(0,8),8),sp:getPerm(spArr,4)};
  }
  function searchP2(cp,ep8,sp,depth,maxD,lastF){
    if(nodes++>budget||p2Nodes++>p2Cap)return false;
    const h=Math.max(PRUN_CS[cp*24+sp],PRUN_ES[ep8*24+sp]);
    if(h>maxD-depth)return false;
    if(h===0)return true;
    for(let mi=0;mi<10;mi++){
      const m=P2_MVS[mi],f=(m/3)|0;
      if(f===lastF||(f>=3&&f-3===lastF))continue;
      p2[depth]=m;
      if(searchP2(CP_MV[cp*10+mi],EP8_MV[ep8*10+mi],SP_MV[sp*10+mi],depth+1,maxD,f))return true;
      if(nodes>budget||p2Nodes>p2Cap)return false;
    }
    return false;
  }
  function searchP1(tw,fl,sl,depth,maxD,lastF){
    if(nodes++>budget)return;
    const h=Math.max(PRUN_TS[tw*495+sl],PRUN_FS[fl*495+sl]);
    if(h>maxD-depth)return;
    if(h===0&&depth===maxD){
      const c2=applyP1Cubie(depth);
      const h2=Math.max(PRUN_CS[c2.cp*24+c2.sp],PRUN_ES[c2.ep8*24+c2.sp]);
      const rem=bestLen-1-depth;
      if(h2<=rem){
        const lastP1F=depth>0?(p1[depth-1]/3)|0:-1;
        p2Nodes=0;
        for(let d2=h2;d2<=rem;d2++){
          if(searchP2(c2.cp,c2.ep8,c2.sp,0,d2,lastP1F)){
            const total=depth+d2;
            if(total<bestLen){
              bestLen=total;bestMoves=[];
              for(let i=0;i<depth;i++)bestMoves.push(p1[i]);
              for(let i=0;i<d2;i++)bestMoves.push(p2[i]);
            }
            break;
          }
          if(nodes>budget||p2Nodes>p2Cap)break;
        }
      }
      return;
    }
    if(depth>=maxD)return;
    for(let m=0;m<18;m++){
      const f=(m/3)|0;
      if(f===lastF||(f>=3&&f-3===lastF))continue;
      p1[depth]=m;
      searchP1(TWIST_MV[tw*18+m],FLIP_MV[fl*18+m],SLICE_MV[sl*18+m],depth+1,maxD,f);
      if(nodes>budget)return;
    }
  }
  const h0=Math.max(PRUN_TS[tw0*495+sl0],PRUN_FS[fl0*495+sl0]);
  for(let d1=h0;d1<bestLen&&d1<=12;d1++){
    searchP1(tw0,fl0,sl0,0,d1,-1);
    if(nodes>budget)break;
  }
  return bestMoves;
}

function mapMoves(mvs,faceMap,inv){
  const out=[];
  if(inv){
    for(let i=mvs.length-1;i>=0;i--){const m=mvs[i],f=faceMap[(m/3)|0],p=m%3;out.push(MV_NAMES[f*3+(p===0?2:p===2?0:1)]);}
  }else{
    for(let i=0;i<mvs.length;i++){const m=mvs[i],f=faceMap[(m/3)|0];out.push(MV_NAMES[f*3+(m%3)]);}
  }
  return out;
}

function solveCube(facelets){
  const s0=facelets.trim(),sZ=rotZprime(s0),sX=rotX(s0);
  const st0=parseFacelets(s0),stZ=parseFacelets(sZ),stX=parseFacelets(sX);
  const dirs=[
    {st:st0,mp:[0,1,2,3,4,5],inv:false},{st:invertCubie(st0),mp:[0,1,2,3,4,5],inv:true},
    {st:stZ,mp:[1,3,2,4,0,5],inv:false},{st:invertCubie(stZ),mp:[1,3,2,4,0,5],inv:true},
    {st:stX,mp:[2,1,3,5,4,0],inv:false},{st:invertCubie(stX),mp:[2,1,3,5,4,0],inv:true},
  ];
  let best=null,bestLen=30;
  for(const[bgt,p2c]of[[400000,2000],[1500000,6000],[4500000,18000]]){
    for(const d of dirs){
      const res=searchCubie(d.st,bgt,bestLen,p2c);
      if(res&&res.length<bestLen){bestLen=res.length;best=mapMoves(res,d.mp,d.inv);}
    }
  }
  return best?best.join(" "):"";
}

function main(){
  const inDir="/input",outDir="/output";
  if(!fs.existsSync(inDir))return;
  for(const id of fs.readdirSync(inDir).sort()){
    const cp=path.join(inDir,id,"cube.txt");
    if(!fs.existsSync(cp))continue;
    const sol=solveCube(fs.readFileSync(cp,"utf8").trim());
    const dd=path.join(outDir,id);
    fs.mkdirSync(dd,{recursive:true});
    fs.writeFileSync(path.join(dd,"solution.txt"),sol+"\n","utf8");
  }
}
if(fs.existsSync("/input"))main();
export{solveCube};
