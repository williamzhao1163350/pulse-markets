'use strict';
const $=id=>document.getElementById(id), assets={
 'BTC-P':['Bitcoin 永续','₿','#c47b26'],BTC:['Bitcoin','₿','#f79820'],ETH:['Ethereum','♦','#6e80b9'],SOL:['Solana','≋','#382e54'],NVDA:['NVIDIA','N','#609c2b'],AAPL:['Apple','A','#626e72'],TSLA:['Tesla','T','#ce4951'],MSFT:['Microsoft','⊞','#388bc0'],AMZN:['Amazon','a','#c17c22'],GOOGL:['Alphabet','G','#4e80cb'],META:['Meta','∞','#307cf2']};
const inst=s=>catalog.get(s).id, period={'1m':'1分','5m':'5分','15m':'15分','1H':'1小时','4H':'4小时','1Dutc':'日线'}, colors={BOLL:'#9776ae'};
const defaults={s:'BTC',bar:'4H',watch:['BTC','BTC-P','ETH','SOL','NVDA','AAPL','TSLA','MSFT'],inds:{BOLL:[false,20]},type:'candle'};
let st=structuredClone(defaults);try{Object.assign(st,JSON.parse(localStorage.pulseDesk||'{}'))}catch{}
initProducts();st.trendStyle=st.trendStyle||trendDefaults();
st.inds={BOLL:st.inds?.BOLL ?? defaults.inds.BOLL};
st.waveStyle={...waveDefaults,...st.waveStyle};
st.layers={structure:true,ema:true,channel:true,wave:true,labels:true,...st.layers};
if(!st.studyVersion){if(!st.watch.includes('BTC-P'))st.watch.splice(1,0,'BTC-P');st.studyVersion=1}
const save=()=>localStorage.pulseDesk=JSON.stringify(st),fmt=n=>Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:n!==0&&Math.abs(n)<1?Math.min(12,Math.max(4,2-Math.floor(Math.log10(Math.abs(n))))):2}),date=t=>new Date(t).toLocaleString('zh-CN',{timeZone:'Pacific/Auckland',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
let db={},tick={},fresh={},filter='全部',count=135,hover=-1,rows=[],series={},generation=0;
const key=()=>st.s+'_'+st.bar, active=()=>db[key()]||[], change=(n,o)=>o?(n/o-1)*100:0, pct=n=>(n>=0?'+':'')+n.toFixed(2)+'%';
function quote(s){if(tick[s])return tick[s];let a=db[s+'_1H'];if(!a?.length)return null;let end=a.at(-1),prev=a.findLast(r=>r[0]<=end[0]-86400000);return [end[4],change(end[4],prev?.[4]),false]}
function buttons(id,opts,val,action){$(id).replaceChildren(...Object.entries(opts).map(([k,v])=>{let b=document.createElement('button');b.textContent=v;b.classList.toggle('sel',k===val);b.onclick=()=>action(k);return b}))}
function controls(){buttons('bars',period,st.bar,k=>{st.bar=k;choose()});buttons('filters',{'全部':'全部','币':'加密','股':'股票','商品':'商品'},filter,k=>{filter=k;controls();list()});$('chartType').value=st.type}
function list(){let a=st.watch.filter(s=>filter==='全部'||({'1':'币','3':'股','4':'商品'}[catalog.get(s).category]===filter));$('list').replaceChildren(...a.map(s=>{let [name,icon,color]=assets[s],q=quote(s),b=document.createElement('button');b.className='row '+(s===st.s?'sel':'');b.innerHTML='<i class="coin" style="background:'+color+'19;color:'+color+'">'+icon+'</i><span><strong>'+catalog.get(s).base+'</strong><small>'+catalog.get(s).id+' · '+productLabel(catalog.get(s))+'</small></span><span class="num"><b>'+(q?fmt(q[0]):'—')+'</b><em class="'+(q?.[1]>=0?'up':'down')+'">'+(q?pct(q[1]):'—')+'</em></span>';b.title=q?.[2]?'OKX 24 小时涨跌幅':'历史快照 · 约 24 小时涨跌幅';b.onclick=()=>{st.s=s;choose()};return b}));if(!a.length)$('list').textContent='　此分类暂无自选标的。'}
function indicators(){
  series={};
  $('legend').replaceChildren();
  const [enabled,period]=st.inds.BOLL;
  if(!enabled)return;
  const prices=active().map(row=>row[4]);
  series.BOLL=prices.map((_,i)=>{
    if(i+1<period)return null;
    const window=prices.slice(i+1-period,i+1);
    const mean=window.reduce((sum,v)=>sum+v,0)/period;
    const deviation=Math.sqrt(window.reduce((sum,v)=>sum+(v-mean)**2,0)/period);
    return [mean-2*deviation,mean,mean+2*deviation];
  });
  const legend=document.createElement('span');
  legend.style.color=colors.BOLL;
  legend.textContent='━ BOLL '+period;
  $('legend').append(legend);
}
function render(){let a=active(),p=catalog.get(st.s);$('chartName').textContent=p.base+' / '+p.quote+' · '+period[st.bar]+' · OKX '+productLabel(p);let live=Date.now()-(fresh[key()]||0)<65000;$('status').textContent=live?'OKX 行情已连接':'历史快照 · 等待更新';controls();list();indicators();calcStudy(a);draw()}
function draw(){let el=$('chart'),w=el.clientWidth,h=el.clientHeight;if(!w)return;let d=devicePixelRatio||1;el.width=w*d;el.height=h*d;let ctx=el.getContext('2d');ctx.scale(d,d);let a=active();const end=Math.min(a.length,Math.max(count,candleEnd(a,viewTime)));
const start=Math.max(0,end-count);
rows=a.slice(start,end);
$('goLive').hidden=viewTime===null;
const source=$('source');
if(viewTime!==null&&rows.length){
 source.textContent='历史 · '+date(rows[0][0])+' — '+date(rows.at(-1)[0]);
}else{
 const live=Date.now()-(fresh[key()]||0)<65000;
 source.textContent='OKX · '+(live?'已同步 ':'快照 ')+(a.length?date(a.at(-1)[0])+' 开盘':'暂无数据');
}
if(!rows.length){const wave=$('wavePlot');wave.getContext('2d').clearRect(0,0,wave.width,wave.height);$('tip').hidden=true;ctx.font=chartFont();ctx.fillStyle=chartInk.text;ctx.fillText('等待 OKX 行情',18,30);return}ctx.font=chartFont();
const tags=emaPriceTags(end-1),x0=8,top=14,bottom=h-29;
const lastBar=a.at(-1),ticker=tick[st.s],market=ticker?.[2]&&Number.isFinite(ticker[0])?ticker[0]:lastBar[4];
let part=signals.slice(start,end),signalOffset=start,waveEvents=new Map();part.forEach(s=>visibleDivs(s).forEach(e=>{const i=e.to-signalOffset;if(i>=0&&i<part.length&&!waveEvents.has(i))waveEvents.set(i,e)}));let channels=st.layers.channel&&trendVisible()?part.filter((s,i)=>s.ready&&i>=part.length-trendOptions().channelHistory&&trendOptions().bands[s.env<0?'bear':s.env>0?'bull':'neutral'].enabled).flatMap(s=>[s.hi,s.lo]):[];const visibleSeries=Object.entries(series).map(([k,values])=>[k,values.slice(start,end).map((v,i)=>emaByKey[k]&&start+i<end-trendOptions().emaHistory?null:v)]);let ext=visibleSeries.flatMap(([,v])=>v.flat().filter(Number.isFinite)),lo=Math.min(viewTime===null?market:Infinity,...rows.map(v=>v[3]),...ext,...channels),hi=Math.max(viewTime===null?market:-Infinity,...rows.map(v=>v[2]),...ext,...channels),pad=(hi-lo)*.08||1;lo-=pad;hi+=pad;let y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top);
const axisWidth=Math.ceil(Math.max(...[lo,hi,market].map(v=>ctx.measureText(fmt(v)).width)))+12;
const right=w-axisWidth;
const tagWidth=tags.length?Math.min(Math.ceil(Math.max(...tags.map(t=>ctx.measureText(t.text).width)))+25,Math.max(0,(right-x0)*.45)):0;
candleRight=right-tagWidth;
const step=(candleRight-x0)/rows.length,x=i=>x0+(i+.5)*step;
function path(points,c,dash=[]){ctx.beginPath();ctx.strokeStyle=c;ctx.setLineDash(dash);points.forEach(([xx,yy],i)=>i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy));ctx.stroke();ctx.setLineDash([])}
ctx.font=chartFont();ctx.fillStyle=chartInk.text;
const spacing=tickSpacing(hi-lo,Math.max(4,(bottom-top)/38));
for(let k=Math.ceil(lo/spacing);k<=Math.floor(hi/spacing);k++){let val=k*spacing,yy=y(val);path([[x0,yy],[right,yy]],chartInk.grid);ctx.fillText(fmt(val),right+5,yy+3)}
const ticks=timeTicks(rows,spans[st.bar],candleRight-x0);for(const t of ticks)path([[x(t.i),top],[x(t.i),bottom]],chartInk.grid);
drawChannel(ctx,part,x,y,step);rows.forEach((r,i)=>{let xx=x(i),col=r[4]>=r[1]?'#469783':'#d45149',bw=Math.max(1,step*.65);const event=st.layers.wave?waveEvents.get(i):null;
if(event)col=event.side==='bear'?waveStyle().bearCandle:waveStyle().bullCandle;
if(st.type==='candle'){path([[xx,y(r[2])],[xx,y(r[3])]],col);ctx.fillStyle=col;ctx.fillRect(xx-bw/2,Math.min(y(r[1]),y(r[4])),bw,Math.max(1,Math.abs(y(r[4])-y(r[1]))))}});
if(st.type==='line')path(rows.map((v,i)=>[x(i),y(v[4])]),'#27866b');for(let [k,sub] of visibleSeries){ctx.lineWidth=emaByKey[k]?.width||1;for(let j=0;j<(k==='BOLL'?3:1);j++)path(sub.flatMap((v,i)=>v==null?[]:[[x(i),y(Array.isArray(v)?v[j]:v)]]),colors[k])}
ctx.lineWidth=1;drawLabels(ctx,part,rows,x,y,start);drawWave(part,w,x,right,step,ticks,studyProfile(st.s,st.bar)?.waveRange,start);
const yy=y(market),priceColor=market>=lastBar[1]?'#287663':'#ae423e';
const showMarket=yy>=top&&yy<=bottom;
if(showMarket)path([[x0,yy],[right,yy]],priceColor,[3,4]);
path([[right,0],[right,h]],chartInk.grid);
drawEmaTags(ctx,tags,candleRight,right,y,top,bottom);
if(!st.layers.wave)drawTime(ctx,ticks,x,candleRight,h);
paneCross(ctx,'chart',x,right,top,bottom,yy=>fmt(lo+(bottom-yy)/(bottom-top)*(hi-lo)));
// The market badge owns the final canvas layer, including when the crosshair meets it.
if(showMarket){ctx.fillStyle=priceColor;ctx.fillRect(right,yy-9,axisWidth,18);
ctx.fillStyle='#fff';ctx.fillText(fmt(market),right+5,yy+4,axisWidth-9);}
if(hover>=0&&hover<rows.length){let r=rows[hover];$('tip').textContent=date(r[0])+' NZ　开 '+fmt(r[1])+'　高 '+fmt(r[2])+'　低 '+fmt(r[3])+'　收 '+fmt(r[4])+'　波段 '+part[hover].wave.toFixed(1)+(waveStyle().warning && part[hover].warning?'　突破预警':'');$('tip').hidden=false}else $('tip').hidden=true}
async function api(endpoint,allowEmpty=false){let r=await fetch('https://www.okx.com/api/v5/market/'+endpoint,{signal:AbortSignal.timeout(10000),cache:'no-store'}),j=await r.json();if(j.code!=='0'||!Array.isArray(j.data)||(!allowEmpty&&!j.data.length))throw Error('行情不可用');return j.data}
const loadingHistory=new Set();
async function warmHistory(k,s,b){
 for(let page=0;page<2 && db[k]?.length<620;page++){
  if(!await loadOlder(k,s,b))break;
 }
}
const historyRetry=new Map(),historyEnd=new Map();
async function loadOlder(k,s,b){
 const before=db[k]?.[0]?.[0];
 if(!before||loadingHistory.has(k)||historyEnd.get(k)===before||Date.now()<(historyRetry.get(k)||0))return false;
 loadingHistory.add(k);
 try{
     const raw=await api('history-candles?instId='+inst(s)+'&bar='+b+'&after='+before+'&limit=300',true);
     const older=raw.filter(r=>+r[0]<before).map(r=>[...r.slice(0,6).map(Number),+r[8]]).sort((a,b)=>a[0]-b[0]);
     if(before!==db[k][0][0])return false;
     if(!older.length){historyEnd.set(k,before);return false}
     db[k]=older.concat(db[k]);
     if(k===key())render();
     return true;
 }catch{historyRetry.set(k,Date.now()+5000);return false}finally{loadingHistory.delete(k)}
}
async function sync(){let s=st.s,b=st.bar,k=key(),id=++generation;try{let rows=await api('candles?instId='+inst(s)+'&bar='+b+'&limit=220');if(id!==generation)return;const merged=new Map((db[k]||[]).map(r=>[r[0],r]));
for(const r of rows)merged.set(+r[0],[...r.slice(0,6).map(Number),+r[8]]);
const sorted=[...merged.values()].sort((a,b)=>a[0]-b[0]);let first=sorted.length-1;
while(first>0 && (catalog.get(s).category!=='1'||sorted[first][0]-sorted[first-1][0]===spans[b]))first--;
db[k]=viewTime===null && !loadingHistory.has(k)?sorted.slice(first):sorted;fresh[k]=Date.now();warmHistory(k,s,b)}catch{}if(id===generation)render()}
async function quotes(){await Promise.all(['SPOT','SWAP'].map(async type=>{try{let data=await api('tickers?instType='+type);const byId=new Map(data.map(t=>[t.instId,t]));for(let s of new Set([...st.watch,st.s])){let t=byId.get(inst(s));if(t)tick[s]=[+t.last,change(+t.last,+t.open24h),true]}}catch{for(let s of st.watch)if(catalog.get(s).type===type)delete tick[s]}}));render()}
function choose(){finishDrag();viewTime=null;hover=-1;pointer.pane='';save();render();sync()}
function modal(kind){$('mtitle').textContent=kind==='ind'?'指标设置':'管理自选行情';let box=$('body');box.replaceChildren();for(let k of Object.keys(kind==='ind'?st.inds:assets)){let l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.checked=kind==='ind'?st.inds[k][0]:st.watch.includes(k);l.append(c,kind==='ind'?'BOLL 布林带（±2σ）':k+' · '+assets[k][0]);c.onchange=()=>{if(kind==='ind')st.inds[k][0]=c.checked;else st.watch=c.checked?[...st.watch,k]:st.watch.filter(v=>v!==k);save();render()};if(kind==='ind'){let n=document.createElement('input');n.type='number';n.min=2;n.max=120;n.value=st.inds[k][1];n.setAttribute('aria-label',k+' 周期');n.onchange=()=>{n.value=Math.max(2,Math.min(120,Math.round(+n.value||20)));st.inds[k][1]=+n.value;save();render()};l.append(n)}box.append(l)}if(kind==='ind')filterControls(box);$('modal').showModal()}
$('settings').onclick=()=>modal('ind');$('manage').onclick=openProductSearch;$('trendSettings').onclick=openTrendSettings;$('close').onclick=$('done').onclick=()=>$('modal').close();$('chartType').onchange=e=>{st.type=e.target.value;save();draw()};wireCharts();
let eq=$('equity');['NVDA','AAPL','TSLA','MSFT','AMZN','GOOGL','META','RKLB'].forEach(s=>eq.add(new Option(s+' · '+(assets[s]?.[0]||'Rocket Lab'),s)));function stock(){let wrap=$('tv');wrap.replaceChildren();let host=document.createElement('div');host.style.height='100%';host.className='tradingview-widget-container';let inner=document.createElement('div');inner.className='tradingview-widget-container__widget';inner.style.height='100%';let sc=document.createElement('script');sc.src='https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';sc.async=true;sc.textContent=JSON.stringify({autosize:true,symbol:'NASDAQ:'+eq.value,interval:'D',timezone:'Pacific/Auckland',theme:root.dataset.theme,locale:'zh_CN',allow_symbol_change:true,studies:['STD;EMA','STD;SMA'],hide_side_toolbar:false});let link=document.createElement('a');link.href='https://www.tradingview.com/chart/?symbol=NASDAQ%3A'+eq.value;link.target='_blank';link.rel='noopener';link.textContent='在 TradingView 打开 '+eq.value;inner.append(link);host.append(inner,sc);wrap.append(host)}eq.onchange=stock;
document.querySelectorAll('.nav').forEach(b=>b.onclick=()=>{let stocks=b.dataset.page==='stocks';$('stocks').hidden=!stocks;$('market').hidden=stocks;$('status').hidden=stocks;document.querySelector('h1').textContent=stocks?'美股正股':'行情工作台';document.querySelectorAll('.nav').forEach(n=>n.classList.toggle('active',n===b));if(stocks)stock();else render()});function clock(){$('clock').textContent=new Date().toLocaleTimeString('en-GB',{timeZone:'Pacific/Auckland'})+' NZ'}clock();setInterval(clock,1000);
async function start(){try{db=Object.assign({},...await Promise.all(['snapshot.json','perp-seed.json'].map(async url=>(await fetch(url)).json())))}catch{}render();sync();quotes();setInterval(()=>{if(!document.hidden){sync();quotes()}},20000)}const openWaveDialog=setupWaveDialog();setupComparison();setupThemeSwitch();loadProducts();start();
