const layerNames={ema:'EMA 21 / 55 / 100 / 200',channel:'三色趋势通道',wave:'波段副图',labels:'趋势标签',structure:'摆动结构线'};
let emaByKey={};
const spans={'1m':60000,'5m':300000,'15m':900000,'1H':3600000,'4H':14400000,'1Dutc':86400000};
let signals=[],swings;
function studyProfile(symbol,bar){
 if(symbol==='BTC'&&bar==='4H')return btcSpotFourHour;
 if(symbol==='BTC'&&bar==='1H')return btcSpotOneHour;
 if(symbol==='BTC-P'&&bar==='4H')return btcPerpFourHour;
 if(symbol==='ETH-USDT-SWAP'&&bar==='4H')return ethPerpFourHour;
 return undefined;
}
function studyBars(bars,bar){
 return bars.map(r=>r.length===6?[...r,Number(r[0]+spans[bar]<=Date.now())]:r);
}
function filterControls(box){
  for(const [key,name] of Object.entries(layerNames)){
    const label=document.createElement('label'),input=document.createElement('input');
    input.type='checkbox';input.checked=st.layers[key];label.append(input,name);box.append(label);
    input.onchange=()=>{st.layers[key]=input.checked;save();render()};
    if(key==='wave'){
      const settings=document.createElement('button');
      settings.textContent='波段过滤器设置';
      settings.onclick=()=>{$('modal').close();openWaveDialog()};
      box.append(settings);
    }
  }
}
function calcStudy(bars){
  signals=pulseFilters(studyBars(bars,st.bar),studyProfile(st.s,st.bar));
  swings=swingSeries(studyBars(bars,st.bar),signals,studyProfile(st.s,st.bar));
  emaByKey={};
  if(trendVisible() && st.layers.ema)trendOptions().ema.forEach((e,i)=>{
    if(!e.enabled)return;
    const key='ema'+i,name='EMA'+e.period;colors[key]=e.color;emaByKey[key]=e;
    let mean;series[key]=bars.map((r,j)=>{mean=j?mean+(r[4]-mean)*2/(e.period+1):r[4];return mean});
    const span=document.createElement('span');span.className='emaLegend';span.style.setProperty('--ema-color',e.color);span.textContent=name;$('legend').append(span);
  });
  $('waveSection').hidden=!st.layers.wave;
  const lastIndex=bars.length-1,lastBar=bars[lastIndex];
  const forming=lastBar && (lastBar[6]===0 || (lastBar[6]===undefined && lastBar[0]+spans[st.bar]>Date.now()));
  const live=forming&&signals[lastIndex]?.ready?signals[lastIndex]:null;
  const latest=live||signals.findLast((s,i)=>s.ready && (bars[i][6]===1 || (bars[i][6]===undefined && bars[i][0]+spans[st.bar]<=Date.now())));
  const freshness=live?'当前周期未收盘':'最近收盘';
  $('studyState').textContent=latest?freshness+' · '+({'1':'绿色偏多','0':'灰色震荡','-1':'红色偏空'})[latest.env]+' · 波段 '+latest.wave.toFixed(1)+(waveStyle().warning && latest.warning?' · 突破预警中':''):'等待足够的历史 K 线';
}
function drawChannel(ctx,part,x,y,step){
 if(!st.layers.channel || !trendVisible())return;
 const {bear,bull,neutral}=trendOptions().bands;
 for(let i=0;i<part.length;i++){
  const s=part[i];
  if(!s.ready||i<part.length-trendOptions().channelHistory)continue;
  const left=x(i)-step/2,top=y(s.hi),base=y(s.lo),height=base-top;
  const band=s.env<0?bear:s.env>0?bull:neutral;if(!band.enabled)continue;ctx.fillStyle=alphaColor(band);
  ctx.fillRect(left,top,step+.3,height);
  if(s.env===0){
   ctx.fillStyle=alphaColor(bear);if(bear.enabled)ctx.fillRect(left,top,step+.3,height*.24);
   ctx.fillStyle=alphaColor(bull);if(bull.enabled)ctx.fillRect(left,base-height*.24,step+.3,height*.24);
  }
 }
}
function emaPriceTags(index){
 if(!st.layers.ema || !trendVisible() || !trendOptions().showEmaTags)return [];
 const tags=[];
 for(const [key,option] of Object.entries(emaByKey)){
  const value=series[key][index];
  if(Number.isFinite(value))tags.push({value,color:option.label,text:'EMA'+option.period+': '+fmt(value)});
 }
 return tags;
}
function drawEmaTags(ctx,tags,dataRight,axis,y,top,bottom){
 if(!tags.length)return;
 // Keep the pointer at the true EMA height when nearby labels need to stack.
 const left=dataRight+5,end=axis-5,spacing=18;
 const sorted=tags.map(t=>({...t,anchor:y(t.value)})).sort((a,b)=>a.anchor-b.anchor);
 let lowerBound=top+7;
 for(const t of sorted){t.center=Math.max(lowerBound,t.anchor);lowerBound=t.center+spacing}
 let upperBound=bottom-7;
 for(const t of sorted.reverse()){
  t.center=Math.min(upperBound,t.center);upperBound=t.center-spacing;
  const cy=t.center,body=left+8;
  ctx.fillStyle=t.color;
  ctx.beginPath();ctx.moveTo(left,cy);ctx.lineTo(body,cy-7);ctx.lineTo(end,cy-7);
  ctx.lineTo(end,cy+7);ctx.lineTo(body,cy+7);ctx.closePath();ctx.fill();
  if(Math.abs(t.anchor-cy)>1){
   ctx.strokeStyle=t.color;ctx.beginPath();ctx.moveTo(dataRight,t.anchor);ctx.lineTo(left,cy);ctx.stroke();
  }
  ctx.fillStyle='#fff';ctx.fillText(t.text,body+3,cy+4,end-body-6);
 }
}
function drawLabels(ctx,part,rows,x,y,offset){
 if(!trendVisible())return;

 ctx.save();ctx.beginPath();ctx.rect(7,0,x(part.length-1)-x(0)+12,ctx.canvas.clientHeight-24);ctx.clip();
 if(st.layers.structure && trendOptions().structure && swings){
  const end=offset+part.length;
  const relevant=swings.confirmed.filter(p=>p.i>=offset && p.i<end);
  const next=swings.confirmed.find(p=>p.i>=end);
  if(next)relevant.push(next);
  const earlier=swings.confirmed.findLast(p=>p.i<offset);
  if(earlier)relevant.unshift(earlier);
  ctx.strokeStyle='#dc9c27';ctx.lineWidth=1;ctx.beginPath();
  relevant.forEach((p,j)=>{const xx=x(p.i-offset),yy=y(p.value);if(j)ctx.lineTo(xx,yy);else ctx.moveTo(xx,yy)});
  ctx.stroke();const last=relevant.at(-1);
  if(!next && last && swings.end.i>last.i){ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(x(last.i-offset),y(last.value));ctx.lineTo(x(swings.end.i-offset),y(swings.end.value));ctx.stroke();ctx.setLineDash([])}
  ctx.fillStyle='#dfae62';ctx.font=chartFont();ctx.textAlign='center';
  relevant.forEach((p,j)=>{if(p.i>=offset && p.i<end)ctx.fillText(String(j+1),x(p.i-offset),y(p.value)+(p.peak?-5:12))});
 }
 if(st.layers.labels && trendOptions().labels){
  ctx.font=chartFont();ctx.textAlign='center';let lastX=-Infinity,lastRangeX=-Infinity;
  const profile=studyProfile(st.s,st.bar);
  const rangePriority=profile?.rangeRejection;
  part.forEach((s,i)=>{
   const tag=swings.tags[i+offset]||s.trend.tag||(s.signal===1?'顺势多':s.signal===-1?'顺势空':'');
   const rangeTag=rangePriority&&(tag==='区间回落'||tag==='区间反弹');
   const potential=(profile?.exhaustionTags && swings.tags[i+offset]) || (profile?.bottomVolumeMultiple && tag==='潜在底部');
   if(!tag||(!potential&&(rangeTag?x(i)-lastRangeX<40:x(i)-lastX<48)))return;
   const above=['区间回落','潜在顶部','顺势空','回调'].includes(tag);
   const yy=Math.max(10,Math.min(ctx.canvas.clientHeight-39,y(rows[i][above?2:3])+(above?-12:12)));
   const text=labelText(tag),width=ctx.measureText(text).width+6;ctx.fillStyle=alphaColor(trendOptions().tags[tag]);
   ctx.fillRect(x(i)-width/2,yy-7,width,14);ctx.fillStyle='#fff';ctx.fillText(text,x(i),yy+4);lastX=x(i);if(rangeTag)lastRangeX=x(i);
  });
 }
 ctx.restore();
}
function setupComparison(){
 let data;
 const dialog=$('tvCompare'),select=$('compareBar');
 function spotWaveReplay(key){
  if(key==='4H-wave')return data.btcSpot4hReplay;
  if(key==='4H-circled-wave')return [...data.btcSpot4hReplay.slice(0,-1),data.btcSpot4hCircledBar];
  if(key==='4H-late-wave')return [...data.btcSpot4hReplay.slice(0,-1),data.btcSpot4hLateBar];
 }
 function comparisonRows(key,samples){
  const replay=spotWaveReplay(key);
  let symbol='BTC',bar;
  if(key.startsWith('ETH4H-')){symbol='ETH-USDT-SWAP';bar='4H'}
  else if(key.startsWith('1H-'))bar='1H';
  else if(key==='1Dutc')bar='1Dutc';
  else if(key==='4H'||replay)bar='4H';
  else return null;
  const bars=replay||db[symbol+'_'+bar];
  if(!bars?.length)return null;
  const profile=studyProfile(symbol,bar);
  const studies=pulseFilters(studyBars(bars,bar),profile);
  const wave=key.endsWith('-wave')||key==='1Dutc',side=key.endsWith('-green')?'bull':'bear';
  const values=new Map(studies.map((s,i)=>{
   let value=displayedWave(s.wave,profile?.waveRange);
   if(!wave){
    if(s.env===0)value=side==='bear'?s.hi-(s.hi-s.lo)*.12:s.lo+(s.hi-s.lo)*.12;
    else if((side==='bear'&&s.env<0)||(side==='bull'&&s.env>0))value=(s.hi+s.lo)/2;
    else value=null;
   }
   return [bars[i][0],value];
  }));
  return samples.map(p=>[p[0],values.get(p[0])??null,p[2]]);
 }
 function paint(){
  if(!data)return;
  const rows=comparisonRows(select.value,data[select.value]);
  if(!rows){$('compareInfo').textContent='行情历史尚未载入，无法计算对照。';return}
  const el=$('compareCanvas'),w=el.clientWidth,h=190,d=devicePixelRatio||1;
  el.width=w*d;el.height=h*d;
  const ctx=el.getContext('2d');ctx.scale(d,d);ctx.font=chartFont();
  const vals=rows.flatMap(p=>p.slice(1).filter(Number.isFinite)),lo=Math.min(...vals)-1,hi=Math.max(...vals)+1;
  const x=i=>45+(w-60)*i/(rows.length-1),y=v=>12+(hi-v)/(hi-lo)*145;
  for(let i=0;i<5;i++){const v=lo+(hi-lo)*i/4;ctx.fillStyle=chartInk.text;ctx.fillText(Math.round(v),2,y(v)+4);ctx.fillStyle=chartInk.grid;ctx.fillRect(43,y(v),w-55,1)}
  ctx.strokeStyle=chartInk.text;ctx.beginPath();let connected=false;rows.forEach((p,i)=>{if(p[1]===null){connected=false;return}if(connected)ctx.lineTo(x(i),y(p[1]));else ctx.moveTo(x(i),y(p[1]));connected=true});ctx.stroke();
  ctx.fillStyle=chartInk.reference;const sample=rows.filter(p=>p[2]!==null);
  rows.forEach((p,i)=>{if(p[2]!==null){ctx.beginPath();ctx.arc(x(i),y(p[2]),2,0,2*Math.PI);ctx.fill()}});
  ctx.fillStyle=chartInk.text;ctx.fillText(new Date(rows[0][0]).toISOString().slice(0,10),44,183);
  ctx.fillText(new Date(rows.at(-1)[0]).toISOString().slice(0,10),w-83,183);
  const pairs=sample.filter(p=>p[1]!==null),mae=pairs.reduce((sum,p)=>sum+Math.abs(p[2]-p[1]),0)/pairs.length;
  const hourly=select.value.startsWith('1H-');$('hourExample').hidden=!hourly;
  const eth=select.value.startsWith('ETH4H-');$('spotChart').textContent=eth?'查看 ETH 永续 4 小时图表':'查看此现货图表';
  const replay=spotWaveReplay(select.value);
  if(replay){
   const early=select.value==='4H-wave';
   const captured=early?'11 月 29 日 21:11':select.value==='4H-late-wave'?'11 月 29 日 23:49':'11 月 30 日 00:21';
   const forming=pulseFilters(replay,btcSpotFourHour).at(-1).wave;
   $('compareInfo').textContent='BTC/USDT 现货 4 小时 · '+pairs.length+' 根收盘样本，显示波形平均绝对偏差 '+mae.toFixed(2)+' 点。'+captured+'（奥克兰）未收盘读数：TV '+(early?'−27':'−35')+'，工作台 '+forming.toFixed(2)+'。';
   return;
  }
  if(eth){const wave=select.value.endsWith('wave');$('compareInfo').textContent='OKX ETH-USDT-SWAP · 0822 样本，11 月 27 日 04:00 UTC。十字线开高低收 1727.82 / 1754.99 / 1725.01 / 1734.31。'+sample.length+' 个截图估读点，'+pairs.length+' 个可配对，平均绝对偏差 '+mae.toFixed(1)+(wave?' 个波段刻度。':' USDT。');return}
  if(hourly){const wave=select.value==='1H-wave';$('compareInfo').textContent='11 月 23 日 14:00（奥克兰），开高低收与截图一致。'+(wave?'副图按显示范围 ±50 比较。':'比较同色通道中线。')+'截图可读 '+sample.length+' 根，其中可配对 '+pairs.length+' 根，平均绝对偏差 '+mae.toFixed(wave?1:0)+(wave?' 个波段刻度。':' USDT。');return}
  $('compareInfo').textContent=select.value==='4H'?'11 月 19 日 16:00 UTC 的开高低收与截图一致。红带共 '+sample.length+' 个截图估读点，平均绝对偏差约 '+Math.round(mae)+' USDT。通道和标签按独立规则计算。':'共 '+sample.length+' 个可辨读数，整段平均绝对偏差 '+mae.toFixed(1)+' 个波段刻度。';
 }
 $('compareTV').onclick=async()=>{select.value=st.s==='ETH-USDT-SWAP'&&st.bar==='4H'?'ETH4H-red':st.s==='BTC'&&st.bar==='4H'?'4H-circled-wave':st.bar==='1H'?'1H-red':st.bar==='1Dutc'?'1Dutc':'4H';dialog.showModal();try{if(!data)data=await(await fetch('chart-reference.json')).json();paint()}catch{$('compareInfo').textContent='对照数据载入失败，请稍后重试。'}};
 document.addEventListener('desk-theme-change',()=>{if(dialog.open)paint()});
 select.onchange=paint;$('compareClose').onclick=()=>dialog.close();
 $('spotChart').onclick=()=>{dialog.close();const eth=select.value.startsWith('ETH4H-');st.s=eth?'ETH-USDT-SWAP':'BTC';st.bar=eth?'4H':select.value.split('-')[0];count=st.bar==='1H'?165:st.bar==='4H'?137:154;choose()};
}
