'use strict';
const waveGroups=[
 ['背离',[
  ['lines','显示背离线',true],['bear','显示顶背离',true],['bull','显示底背离',true],
  ['bearColor','背离 空','#d56552'],['bullColor','背离 多','#56c45d'],
  ['bearCandle','蜡烛 空','#eac638'],['bullCandle','蜡烛 多','#63def7'],['text','显示背离文字',true]]],
 ['样式',[['line','显示指标线',true],['lineColor','指标线颜色','#a3aab9'],['limitColor','超买超卖线','#8b979f']]],
 ['超买超卖',[['blocks','显示颜色',true],['high1','一级超买','#e56568'],['low1','一级超卖','#75b96d'],
  ['high2','二级反转超买','#eac646'],['low2','二级反转超卖','#eac646'],
  ['high3','三级反转超买','#5c76fa'],['low3','三级反转超卖','#5c76fa']]],
 ['突破预警',[['warning','显示灰色突破预警区',true],['warningColor','预警区颜色','#818a94']]]
];
const waveDefaults=Object.fromEntries(waveGroups.flatMap(([,items])=>items.map(([k,,v])=>[k,v])));
let waveDraft=null;
function setupWaveDialog(){
 const dialog=$('waveDialog'), form=$('waveFields');
 function fill(){
  form.replaceChildren();
  for(const [name,items] of waveGroups){
   const group=document.createElement('fieldset'),heading=document.createElement('legend');
   heading.textContent=name;group.append(heading);
   for(const [key,title,initial] of items){
    const row=document.createElement('label'),input=document.createElement('input');
    row.append(title,input);
    if(typeof initial==='boolean'){input.type='checkbox';input.checked=waveDraft[key]}
    else{input.type='color';input.value=waveDraft[key]}
    input.oninput=()=>{waveDraft[key]=input.type==='checkbox'?input.checked:input.value;render()};
    group.append(row);
   }
   form.append(group);
  }
 }
 function open(){waveDraft={...st.waveStyle};fill();dialog.showModal()}
 $('waveSettings').onclick=open;
 $('waveReset').onclick=()=>{waveDraft={...waveDefaults};fill();render()};
 $('waveCancel').onclick=()=>dialog.close();
 $('waveApply').onclick=()=>{st.waveStyle={...waveDraft};save();dialog.close()};
 dialog.onclose=()=>{waveDraft=null;render()};
 return open;
}
function waveStyle(){return waveDraft||st.waveStyle}
function visibleDivs(s){return s.events.filter(e=>waveStyle()[e.side])}
function displayedWave(value, range){
 return Math.max(range?.min ?? -50, Math.min(range?.max ?? 50, value));
}
function drawWave(part,width,x,right,step,ticks,range,offset){
 if(!st.layers.wave || !part.length)return;
 const o=waveStyle(),el=$('wavePlot'),h=el.clientHeight,scale=devicePixelRatio||1;
 el.width=width*scale;el.height=h*scale;
 const ctx=el.getContext('2d');ctx.scale(scale,scale);ctx.font=chartFont();
 const min=range?.min??-50,max=range?.max??50,amp=(h-46)/(max-min),mid=12+max*amp;
 const wy=v=>mid-displayedWave(v,range)*amp;
 function line(x1,y1,x2,y2,color){
  ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
 }
 // Fill each contiguous run once. Adjacent translucent bars would leave seams
 // when zoomed out. Draw first so the grid, waveform and extremes stay legible.
 if(o.warning){
  ctx.fillStyle=o.warningColor+'88';
  for(let first=0; first<part.length;){
   if(!part[first].warning){first++;continue}
   let end=first+1;
   while(end<part.length && part[end].warning)end++;
   const left=x(first)-step/2, last=x(end-1)+step/2;
   ctx.fillRect(left,wy(40),last-left,wy(-40)-wy(40));
   first=end;
  }
 }
 for(const t of ticks)line(x(t.i),0,x(t.i),h-22,chartInk.grid);
 for(let v=min;v<=max;v+=10){
  const y=mid-v*amp;
  line(8,y,right,y,Math.abs(v)===40?o.limitColor:chartInk.grid);
  ctx.fillStyle=chartInk.text;ctx.fillText(String(v),right+6,y+3);
 }
 ctx.save();ctx.beginPath();ctx.rect(8,0,right-8,h);ctx.clip();
 part.forEach((s,i)=>{
  const level=Math.abs(s.wave);
  if(o.blocks && level>=40){
   const edge=s.wave>0?40:-40;
   ctx.fillStyle=o[(edge>0?'high':'low')+(level>=80?3:level>=60?2:1)];
   ctx.fillRect(x(i)-step*.44,wy(edge),Math.max(1,step*.88),wy(s.wave)-wy(edge));
  }
 });
 if(o.line){
  ctx.strokeStyle=o.lineColor;ctx.beginPath();let previousY;
  part.forEach((s,i)=>{
   const y=wy(s.wave);
   if(i===0)ctx.moveTo(x(i),y);else{ctx.lineTo(x(i)-step/2,previousY);ctx.lineTo(x(i)-step/2,y);ctx.lineTo(x(i),y)}
   previousY=y;
  });ctx.stroke();
 }
 part.forEach((s,i)=>visibleDivs(s).forEach(e=>{
  const bear=e.side==='bear',color=bear?o.bearColor:o.bullColor;
  if(o.lines)line(x(e.from-offset),wy(e.startWave),x(e.to-offset),wy(e.endWave),color);
  if(o.text){
   const pivotIndex=e.to-offset;
   if(pivotIndex<0||pivotIndex>=part.length)return;
   const tag=(bear?'空':'多')+(e.grade||''),w=ctx.measureText(tag).width+8;
   const left=Math.max(8,Math.min(right-w,x(pivotIndex)-w/2)),y=Math.max(1,Math.min(h-16,wy(e.endWave)+(bear?-16:3)));
   ctx.fillStyle=color;ctx.fillRect(left,y,w,15);ctx.fillStyle='#182d28';ctx.fillText(tag,left+4,y+11);
  }
 }));
 ctx.restore();
 if(studyProfile(st.s,st.bar)===btcSpotFourHour){
  const value=part.at(-1).wave,text=String(Math.round(value));
  const tx=Math.max(8,Math.min(x(part.length-1)+step/2+4,right-ctx.measureText(text).width-2));
  ctx.fillStyle=chartInk.text;ctx.fillText(text,tx,wy(value)-3);
 }
 drawTime(ctx,ticks,x,candleRight,h);paneCross(ctx,'wavePlot',x,right,0,h-22,yy=>((mid-yy)/amp).toFixed(1));
 if(hover>=0&&hover<rows.length){const text=date(rows[hover][0])+' NZ';badge(ctx,text,Math.max(1,Math.min(right-text.length*7-10,x(hover)-42)),h-10)}
}
