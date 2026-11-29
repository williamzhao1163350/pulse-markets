// Closed bars advance the channel; a forming bar can only extend the dotted swing.
function trendStep(bars,i,atr,previous,midEMA,slowEMA,profile={},priorATR=atr){
 const [, ,h,l,c,,confirmed]=bars[i];
 if(previous && confirmed===0)return {...previous,tag:''};
 const {trail=2,halfBand=.28,box=1.5}=profile;
 const mid=(h+l)/2, pad=Math.max(atr*halfBand,c*.0001);
 let env=previous?.env ?? (c>=midEMA?1:-1),cap=previous?.cap??h,floor=previous?.floor??l;
 if(env){
  const broken=previous && (env===1?c<floor-pad:c>cap+pad);
  if(broken){
   env=0;
   cap=c+box*atr;
   floor=c-box*atr;
  }else if(env===1){
   floor=Math.max(previous?.floor??-Infinity,mid-trail*atr);cap=floor+2*pad;
  }else{
   cap=Math.min(previous?.cap??Infinity,mid+trail*atr);floor=cap-2*pad;
  }
 }else if(i>0){
  const priorClose=bars[i-1][4];
  const multiplier=profile.rangeBreakBufferATR??0;
  const buffer=atr*multiplier,priorBuffer=priorATR*multiplier;
  if(c>cap+buffer && priorClose>cap+priorBuffer && c>midEMA){env=1;floor=mid-trail*atr;cap=floor+2*pad}
  if(c<floor-buffer && priorClose<floor-priorBuffer && c<midEMA){env=-1;cap=mid+trail*atr;floor=cap-2*pad}
 }
 let tag='';
 if(i>20 && previous){
  const p=bars[i-1];
  if(env===0){
   const edge=(cap-floor)*(profile.rangeEdge??.23),upper=cap-edge,lower=floor+edge;
   if(h>=upper && (profile.rangeRejection?c<upper:c<p[4] && c<bars[i][1]))tag='区间回落';
   else if(l<=lower && (profile.rangeRejection?c>lower:c>p[4] && c>bars[i][1]))tag='区间反弹';
  }else if(env<0 && c>p[2] && c>bars[i][1])tag='反弹';
  else if(env>0 && c<p[3] && c<bars[i][1])tag='回调';
 }
 return {env,cap,floor,tag};
}

// Evaluate the rejection on its own closed bar, using the preceding 20 bars for context.
function exhaustionTag(bars,i,prior,volumeMultiple=3){
 if(i<20 || !prior?.ready || !prior.env || bars[i][6]===0)return '';
 const [, ,hi,lo,close,volume]=bars[i],span=hi-lo;
 if(span<1.5*prior.atr || span<=0)return '';
 const window=bars.slice(i-20,i),avgVolume=window.reduce((total,r)=>total+r[5],0)/20;
 if(!(avgVolume>0 && volume>=volumeMultiple*avgVolume))return '';
 const mid=(hi+lo)/2;
 if(prior.env<0 && close>mid && lo<Math.min(...window.map(r=>r[3])))return '潜在底部';
 if(prior.env>0 && close<mid && hi>Math.max(...window.map(r=>r[2])))return '潜在顶部';
 return '';
}
function swingSeries(bars,studies,profile={}){
 let bottomArmed=true;
 let direction=0,high=0,low=0,last,confirmed=[],tags=[];
 for(let i=1;i<bars.length;i++){
  if(profile.exhaustionTags)tags[i]=exhaustionTag(bars,i,studies[i-1]);
  if(profile.bottomVolumeMultiple && bars[i][6]!==0){
   // Re-arm after the preceding closed oscillator has left the oversold zone.
   const prior=studies[i-1];
   if(prior.wave>-40)bottomArmed=true;
   else if(bottomArmed && exhaustionTag(bars,i,prior,profile.bottomVolumeMultiple)==='潜在底部'){
    tags[i]='潜在底部';
    bottomArmed=false;
   }
  }
  const r=bars[i],threshold=3.2*studies[i].atr;
  if(r[2]>=bars[high][2])high=i;
  if(r[3]<=bars[low][3])low=i;
  if(r[6]===0)continue;
  const down=direction>=0 && high<i && bars[high][2]-r[4]>=threshold;
  const up=direction<=0 && low<i && r[4]-bars[low][3]>=threshold;
  if(!down&&!up)continue;
  const peak=down && (!up || high>low);
  last={i:peak?high:low,value:peak?bars[high][2]:bars[low][3],peak,known:i};
  confirmed.push(last);
  if(!profile.exhaustionTags && !tags[i] && (peak || !profile.bottomVolumeMultiple))tags[i]=peak?'潜在顶部':'潜在底部';
  direction=peak?-1:1;
  high=i;low=i;
 }
 const end=direction===1?{i:high,value:bars[high][2]}:{i:low,value:bars[low]?.[3]};
 return {confirmed,end,tags};
}
if(typeof module!=='undefined')module.exports={trendStep,swingSeries};
