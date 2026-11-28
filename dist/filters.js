const ethPerpFourHour={halfBand:.22};
// Inputs are chronological [timestamp, open, high, low, close, volume, confirmed].
function pulseFilters(bars,profile={}) {
  const stepTrend=typeof trendStep==="function"?trendStep:require("./trend.js").trendStep;
  const lengths = [21, 55, 100, 200];
  const means = [], result = [];
  let atr = 0, gain = 0, loss = 0, wave = 0, stage=0,vol60=0,compressed=false,lastTop, lastBottom;
  for (let i = 0; i < bars.length; i++) {
    const [, , high, low, close] = bars[i];
    const previous = i ? bars[i-1][4] : close;
    const diff = close - previous;
    const tr = Math.max(high-low, high-previous, previous-low);
    atr = i ? (13*atr+tr)/14 : tr;
    gain+=(Math.max(0,diff)-gain)/3;
    loss+=(Math.max(0,-diff)-loss)/3;
    const momentum = gain+loss ? 84*(gain-loss)/(gain+loss) : 0;
    stage+=(momentum-stage)/3;wave+=(stage-wave)/3;
    lengths.forEach((length,j) => {
      means[j] = i ? means[j]+(close-means[j])*2/(length+1) : close;
    });
    const [fast, mid, slow, base] = means;
    const prev = result[i-1];
    let env = 0, signal = 0, top = false, bottom = false, divergence = '';
    const trend=stepTrend(bars,i,atr,prev?.trend,mid,slow,profile);
    const events=[];
    function record(side,last,p){
      const delta=Math.abs(result[p].wave-last.wave);
      const grade=delta>=30?3:delta>=20?2:delta>=10?1:0;
      events.push({side,from:last.index,to:p,startWave:last.wave,endWave:result[p].wave,grade});
    }
    if (i>=199) {
      env=trend.env;
      if (bars[i][6]!==0) {
        if (env===1 && low<=fast && close>fast && close>previous && wave>prev.wave) signal=1;
        if (env===-1 && high>=fast && close<fast && close<previous && wave<prev.wave) signal=-1;
        const p=i-3, neighbors=bars.slice(i-6,i+1).filter((_,j)=>j!==3);
        top=neighbors.every(r=>bars[p][2]>r[2]);
        bottom=neighbors.every(r=>bars[p][3]<r[3]);
        if(top) {
          if(lastTop && bars[p][2]>lastTop.price && result[p].wave<lastTop.wave) {divergence='顶背离';record('bear',lastTop,p)}
          lastTop={index:p,price:bars[p][2],wave:result[p].wave};
        }
        if(bottom) {
          if(lastBottom && bars[p][3]<lastBottom.price && result[p].wave>lastBottom.wave) {divergence+='底背离';record('bull',lastBottom,p)}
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

if(typeof module!=='undefined')module.exports.ethPerpFourHour=ethPerpFourHour;
