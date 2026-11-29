const btcSpotFourHour={waveSource:"hl2",closeMomentumBars:10,closeMomentumWeight:.25,waveGainAlpha:2/7.5,waveScale:81,waveSmoothing:.4,exhaustionTags:true};
const ethPerpFourHour={halfBand:.22};
const btcSpotOneHour={trail:3,halfBand:.2,box:1.5,waveSource:"hlc3",waveScale:96,waveSmoothing:.30};
const btcPerpFourHour={bottomVolumeMultiple:2.5,waveScale:93,waveSmoothing:.4,rangeBreakBufferATR:.28,rangeEdge:.27,rangeRejection:true,waveRange:{min:-50,max:60},divergencePivot:1,divergenceLevel:30,divergenceEqualTolerance:.002,divergenceGrade:1};
// Inputs are chronological [timestamp, open, high, low, close, volume, confirmed].
function pulseFilters(bars,profile={}) {
  const stepTrend=typeof trendStep==="function"?trendStep:require("./trend.js").trendStep;
  const lengths = [21, 55, 100, 200];
  const means = [], result = [];
  let atr = 0, gain = 0, loss = 0, slowWave = 0, stage=0,vol60=0,compressed=false,lastTop, lastBottom;
  let previousWaveSource;
  for (let i = 0; i < bars.length; i++) {
    const [, , high, low, close] = bars[i];
    const previous = i ? bars[i-1][4] : close;
    const source = profile.waveSource === "hl2" ? (high+low)/2 : profile.waveSource === "hlc3" ? (high + low + close) / 3 : close;
    const diff = source - (previousWaveSource ?? source);
    previousWaveSource = source;
    const tr = Math.max(high-low, high-previous, previous-low);
    atr = i ? (13*atr+tr)/14 : tr;
    const gainAlpha=profile.waveGainAlpha??1/3;
    gain+=(Math.max(0,diff)-gain)*gainAlpha;
    loss+=(Math.max(0,-diff)-loss)*gainAlpha;
    const momentum = gain+loss ? (profile.waveScale??84)*(gain-loss)/(gain+loss) : 0;
    const waveSmoothing=profile.waveSmoothing??1/3;
    stage+=(momentum-stage)*waveSmoothing;
    slowWave+=(stage-slowWave)*waveSmoothing;
    let wave=slowWave;
    if(profile.closeMomentumBars){
      // Net change relative to the full distance travelled over trailing closes.
      const first=Math.max(0,i-profile.closeMomentumBars);
      let distance=0;
      for(let j=first+1;j<=i;j++)distance+=Math.abs(bars[j][4]-bars[j-1][4]);
      const fastWave=distance?profile.waveScale*(close-bars[first][4])/distance:0;
      wave+=profile.closeMomentumWeight*(fastWave-slowWave);
    }
    lengths.forEach((length,j) => {
      means[j] = i ? means[j]+(close-means[j])*2/(length+1) : close;
    });
    const [fast, mid, slow, base] = means;
    const prev = result[i-1];
    let env = 0, signal = 0, top = false, bottom = false, divergence = '';
    const trend=stepTrend(bars,i,atr,prev?.trend,mid,slow,profile,prev?.atr);
    const events=[];
    function record(side,last,p){
      const delta=Math.abs(result[p].wave-last.wave);
      const grade=profile.divergenceGrade??(delta>=30?3:delta>=20?2:delta>=10?1:0);
      events.push({side,from:last.index,to:p,startWave:last.wave,endWave:result[p].wave,grade});
    }
    if (i>=199) {
      env=trend.env;
      if (bars[i][6]!==0) {
        if (env===1 && low<=fast && close>fast && close>previous && wave>prev.wave) signal=1;
        if (env===-1 && high>=fast && close<fast && close<previous && wave<prev.wave) signal=-1;
        const pivot=profile.divergencePivot??3,p=i-pivot,neighbors=bars.slice(i-2*pivot,i+1).filter((_,j)=>j!==pivot);
        top=neighbors.every(r=>bars[p][2]>r[2]);
        bottom=neighbors.every(r=>bars[p][3]<r[3]);
        const pivotWave=result[p].wave,level=profile.divergenceLevel,tolerance=profile.divergenceEqualTolerance;
        if(top && (level===undefined || pivotWave>=level)) {
          const higherHigh=lastTop&&(tolerance===undefined?bars[p][2]>lastTop.price:bars[p][2]>=lastTop.price*(1-tolerance));
          if(higherHigh && pivotWave<lastTop.wave) {divergence='顶背离';record('bear',lastTop,p)}
          lastTop={index:p,price:bars[p][2],wave:result[p].wave};
        }
        if(bottom && (level===undefined || pivotWave<=-level)) {
          const lowerLow=lastBottom&&(tolerance===undefined?bars[p][3]<lastBottom.price:bars[p][3]<=lastBottom.price*(1+tolerance));
          if(lowerLow && pivotWave>lastBottom.wave) {divergence+='底背离';record('bull',lastBottom,p)}
          lastBottom={index:p,price:bars[p][3],wave:result[p].wave};
        }
      }
    }
    vol60=i?vol60+(tr-vol60)/60:tr;
    if(i>=59 && vol60 && bars[i][6]!==0){
      const window=bars.slice(i-27,i+1);
      const width=Math.max(...window.map(r=>r[2]))-Math.min(...window.map(r=>r[3]));
      if(width<2.4*vol60)compressed=true;
      if(width>4*vol60)compressed=false;
    }
    const warning=compressed && bars[i][6]!==0;
    result.push({trend,atr,warning,events,ema:[...means],hi:trend.cap,lo:trend.floor,env,wave,signal,top,bottom,divergence,ready:i>=199});
  }
  return result;
}
if(typeof module!=='undefined')module.exports=pulseFilters;

if(typeof module!=='undefined'){
  module.exports.btcSpotFourHour=btcSpotFourHour;
  module.exports.ethPerpFourHour=ethPerpFourHour;
  module.exports.btcSpotOneHour=btcSpotOneHour;
  module.exports.btcPerpFourHour=btcPerpFourHour;
}
