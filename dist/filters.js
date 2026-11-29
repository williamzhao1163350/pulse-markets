const btcSpotFourHour={spotRangeMomentum:true,exhaustionTags:true};
const ethPerpFourHour={halfBand:.22};
const btcSpotOneHour={trail:3,halfBand:.2,box:1.5,waveSource:"hlc3",waveScale:96,waveSmoothing:.30};
const btcPerpFourHour={bottomVolumeMultiple:2.5,waveScale:93,waveSmoothing:.4,rangeBreakBufferATR:.28,rangeEdge:.27,rangeRejection:true,waveRange:{min:-50,max:60},divergencePivot:1,divergenceLevel:30,divergenceEqualTolerance:.002,divergenceGrade:1};
// BTC spot 4H uses only trailing bars. Open and midpoint separate movement
// already present at the open from the range discovered during the candle.
function btcSpotWaveSeries(bars) {
  const midpoint = bars.map(([, , high, low]) => (high + low) / 2);
  const slow = [], medium = [], openEfficiency = [];
  const ratio = (move, range) => range > 0 ? move / range : 0;

  function windowStats(i, length) {
    const start = Math.max(0, i - length + 1);
    let high = -Infinity, low = Infinity, ranges = 0, travel = 0;
    for (let j = start; j <= i; j++) {
      high = Math.max(high, bars[j][2]);
      low = Math.min(low, bars[j][3]);
      ranges += bars[j][2] - bars[j][3];
      if (j > 0) travel += Math.abs(bars[j][1] - bars[j - 1][1]);
    }
    return { span: high - low, ranges, travel, anchor: Math.max(0, i - length) };
  }

  return bars.map((bar, i) => {
    const mid = midpoint[i], open = bar[1];
    const short = windowStats(i, 5), long = windowStats(i, 15);
    const cycle = windowStats(i, 9), path = windowStats(i, 7);
    slow.push(ratio(mid - midpoint[long.anchor], long.span));
    medium.push(ratio(mid - midpoint[cycle.anchor], cycle.ranges));
    openEfficiency.push(ratio(open - bars[path.anchor][1], path.travel));
    const recent = openEfficiency.slice(-6);
    const averageEfficiency = recent.reduce((sum, v) => sum + v, 0) / recent.length;
    const prior = Math.max(0, i - 1);
    return 8.25 * (slow[i] + slow[prior])
      + ratio(9.31 * (mid - midpoint[short.anchor]) + 5.35 * (open - midpoint[short.anchor]), short.span)
      + 30.16 * (medium[i] + medium[prior])
      + 20.35 * ratio(open - midpoint[cycle.anchor], cycle.ranges)
      + 26.28 * averageEfficiency;
  });
}

// Inputs are chronological [timestamp, open, high, low, close, volume, confirmed].
function pulseFilters(bars,profile={}) {
  const stepTrend=typeof trendStep==="function"?trendStep:require("./trend.js").trendStep;
  const lengths = [21, 55, 100, 200];
  const means = [], result = [];
  let atr = 0, gain = 0, loss = 0, slowWave = 0, stage=0,vol60=0,compressed=false,lastTop, lastBottom;
  const spotWave = profile.spotRangeMomentum ? btcSpotWaveSeries(bars) : null;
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
    const wave = spotWave ? spotWave[i] : slowWave;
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
