const layerNames={ema:'EMA 21 / 55 / 100 / 200',channel:'三色趋势通道',wave:'波段副图',labels:'趋势标签',structure:'摆动结构线'};
let emaByKey={};
const spans={'1m':60000,'5m':300000,'15m':900000,'1H':3600000,'4H':14400000,'1Dutc':86400000};
let signals=[],swings;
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
  signals=pulseFilters(bars.map(r=>r.length===6?[...r,Number(r[0]+spans[st.bar]<=Date.now())]:r),st.s==='ETH-USDT-SWAP'&&st.bar==='4H'?ethPerpFourHour:undefined);
  swings=swingSeries(bars,signals);
  emaByKey={};
  if(trendVisible() && st.layers.ema)trendOptions().ema.forEach((e,i)=>{
    if(!e.enabled)return;
    const key='ema'+i,name='EMA'+e.period;colors[key]=e.color;emaByKey[key]=e;
    let mean;series[key]=bars.map((r,j)=>{mean=j?mean+(r[4]-mean)*2/(e.period+1):r[4];return j<bars.length-trendOptions().emaHistory?null:mean});
    const value=series[key].at(-1);addReading(name,Number.isFinite(value)?fmt(value):'—');
    const span=document.createElement('span');span.className='emaLegend';span.style.setProperty('--ema-color',e.color);span.textContent=name;$('legend').append(span);
  });
  const log=$('latestSignals');
  log.hidden=!st.layers.labels || !trendVisible() || !trendOptions().labels;
  log.replaceChildren();
  for(let i=signals.length-1; i>=0 && log.children.length<3;i--){
    const s=signals[i], labels=[s.signal===1?'顺势多':s.signal===-1?'顺势空':'',swings.tags[i]||s.trend.tag,...visibleDivs(s).map(e=>(e.side==='bear'?'顶背离 · 空':'底背离 · 多')+(e.grade||''))].filter(Boolean);
    if(!labels.length)continue;
    const row=document.createElement('div');
    row.textContent=date(bars[i][0]+spans[st.bar])+' 收盘 · '+labels.map(labelText).join(' / ');
    log.append(row);
  }
  if(!log.children.length)log.textContent='当前可见历史中暂无已确认信号';
  $('waveSection').hidden=!st.layers.wave;
  const latest=signals.findLast((s,i)=>s.ready && (bars[i][6]===1 || (bars[i][6]===undefined && bars[i][0]+spans[st.bar]<=Date.now())));
  $('studyState').textContent=latest?'最近收盘 · '+({'1':'绿色偏多','0':'灰色震荡','-1':'红色偏空'})[latest.env]+' · 波段 '+latest.wave.toFixed(1):'等待足够的历史 K 线';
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
function emaPriceTags(){
 if(!st.layers.ema || !trendVisible() || !trendOptions().showEmaTags)return [];
 const tags=[];
 for(const [key,option] of Object.entries(emaByKey)){
  const value=series[key].at(-1);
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
function drawLabels(ctx,part,rows,x,y){
 if(!trendVisible())return;
 const offset=signals.length-part.length;
 ctx.save();ctx.beginPath();ctx.rect(7,0,x(part.length-1)-x(0)+12,ctx.canvas.clientHeight-24);ctx.clip();
 if(st.layers.structure && trendOptions().structure && swings){
  const relevant=swings.confirmed.filter(p=>p.i>=offset);
  const earlier=swings.confirmed.findLast(p=>p.i<offset);
  if(earlier)relevant.unshift(earlier);
  ctx.strokeStyle='#dc9c27';ctx.lineWidth=1;ctx.beginPath();
  relevant.forEach((p,j)=>{const xx=x(p.i-offset),yy=y(p.value);if(j)ctx.lineTo(xx,yy);else ctx.moveTo(xx,yy)});
  ctx.stroke();const last=relevant.at(-1);
  if(last && swings.end.i>last.i){ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(x(last.i-offset),y(last.value));ctx.lineTo(x(swings.end.i-offset),y(swings.end.value));ctx.stroke();ctx.setLineDash([])}
  ctx.fillStyle='#dfae62';ctx.font=chartFont();ctx.textAlign='center';
  relevant.forEach((p,j)=>{if(p.i>=offset)ctx.fillText(String(j+1),x(p.i-offset),y(p.value)+(p.peak?-5:12))});
 }
 if(st.layers.labels && trendOptions().labels){
  ctx.font=chartFont();ctx.textAlign='center';let lastX=-Infinity;
  part.forEach((s,i)=>{
   const tag=swings.tags[i+offset]||s.trend.tag||(s.signal===1?'顺势多':s.signal===-1?'顺势空':'');
   if(!tag||x(i)-lastX<48)return;
   const above=['区间回落','潜在顶部','顺势空','回调'].includes(tag);
   const yy=Math.max(10,Math.min(ctx.canvas.clientHeight-39,y(rows[i][above?2:3])+(above?-12:12)));
   const text=labelText(tag),width=ctx.measureText(text).width+6;ctx.fillStyle=alphaColor(trendOptions().tags[tag]);
   ctx.fillRect(x(i)-width/2,yy-7,width,14);ctx.fillStyle='#fff';ctx.fillText(text,x(i),yy+4);lastX=x(i);
  });
 }
 ctx.restore();
}
async function loadResults(){
 try{
 const data=await(await fetch('study.json')).json();
 $('btBody').innerHTML=Object.entries(data).map(([k,r])=>'<tr><th>'+period[k]+'</th><td>'+r.n+'</td><td>'+(r.n?(100*r.wins/r.n).toFixed(1)+'%':'—')+'</td><td class="'+(r.net<0?'down':'up')+'">'+pct(r.net)+'</td><td>'+r.dd.toFixed(2)+'%</td><td>'+r.top+' / '+r.bottom+'</td></tr>').join('');
 }catch{$('btBody').textContent='历史结果暂时无法载入'}
}
function setupComparison(){
 let data;
 const dialog=$('tvCompare'),select=$('compareBar');
 function paint(){
  if(!data)return;
  const rows=data[select.value],el=$('compareCanvas'),w=el.clientWidth,h=190,d=devicePixelRatio||1;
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
  if(eth){const wave=select.value.endsWith('wave');$('compareInfo').textContent='OKX ETH-USDT-SWAP · 0822 样本，11 月 27 日 04:00 UTC。十字线开高低收 1727.82 / 1754.99 / 1725.01 / 1734.31。'+sample.length+' 个截图估读点，'+pairs.length+' 个可配对，平均绝对偏差 '+mae.toFixed(1)+(wave?' 个波段刻度。':' USDT。');return}
  if(hourly){const wave=select.value==='1H-wave';$('compareInfo').textContent='11 月 23 日 14:00（奥克兰），开高低收与截图一致。'+(wave?'副图按显示范围 ±50 比较。':'比较同色通道中线。')+'截图可读 '+sample.length+' 根，其中可配对 '+pairs.length+' 根，平均绝对偏差 '+mae.toFixed(wave?1:0)+(wave?' 个波段刻度。':' USDT。');return}
  $('compareInfo').textContent=select.value==='4H'?'11 月 19 日 16:00 UTC 的开高低收与截图一致。红带共 '+sample.length+' 个截图估读点，平均绝对偏差约 '+Math.round(mae)+' USDT。通道和标签按独立规则计算。':'共 '+sample.length+' 个可辨读数，整段平均绝对偏差 '+mae.toFixed(1)+' 个波段刻度。';
 }
 $('compareTV').onclick=async()=>{select.value=st.s==='ETH-USDT-SWAP'&&st.bar==='4H'?'ETH4H-red':st.bar==='1H'?'1H-red':st.bar==='1Dutc'?'1Dutc':'4H';dialog.showModal();try{if(!data)data=await(await fetch('chart-reference.json')).json();paint()}catch{$('compareInfo').textContent='对照数据载入失败，请稍后重试。'}};
 document.addEventListener('desk-theme-change',()=>{if(dialog.open)paint()});
 select.onchange=paint;$('compareClose').onclick=()=>dialog.close();
 $('spotChart').onclick=()=>{dialog.close();const eth=select.value.startsWith('ETH4H-');st.s=eth?'ETH-USDT-SWAP':'BTC';st.bar=eth?'4H':select.value.split('-')[0];count=st.bar==='1H'?165:st.bar==='4H'?137:154;choose()};
}
