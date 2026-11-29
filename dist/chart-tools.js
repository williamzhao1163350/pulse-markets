const chartFont = () => '11px '+getComputedStyle(document.documentElement).getPropertyValue('--desk-font');
const nzDay=new Intl.DateTimeFormat('zh-CN',{timeZone:'Pacific/Auckland',month:'2-digit',day:'2-digit'});
const nzClock=new Intl.DateTimeFormat('en-GB',{timeZone:'Pacific/Auckland',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function tickSpacing(span,steps){
 const target=span/steps,power=10**Math.floor(Math.log10(target)),n=target/power;
 return (n<=1?1:n<=2?2:n<=2.5?2.5:n<=5?5:10)*power;
}
function timeTicks(rows,span,width){
 const capacity=Math.max(2,Math.floor(width/68));
 const intervals=[1,2,5,10,15,30,60,120,180,240,360,720,1440,2880,4320,7200,10080,20160,43200,86400,172800];
 const wanted=rows.length*span/capacity/60000;
 const interval=(intervals.find(n=>n>=wanted)||Math.ceil(wanted))*60000;
 const result=[];let prev=-1,lastX=-Infinity;
 for(let i=0;i<rows.length;i++){
  const t=rows[i][0],day=nzDay.format(t),bucket=Math.floor(t/interval);
  if(bucket!==prev && i*width/rows.length-lastX>=55){const clock=nzClock.format(t);
   result.push({i,text:interval>=86400000?day:(i===0||day!==nzDay.format(rows[Math.max(0,i-1)][0])?day+' '+clock:clock)});lastX=i*width/rows.length}
  prev=bucket;
 }return result;
}
let candleRight=0;
const pointer={pane:'',y:0};
// A timestamp keeps the right edge on the same candle across quote updates and history prepends.
let viewTime=null,drag=null;
function candleEnd(bars,time){
 if(time===null)return bars.length;
 let low=0,high=bars.length;
 while(low<high){
  const mid=Math.floor((low+high)/2);
  if(bars[mid][0]<=time)low=mid+1;else high=mid;
 }
 return low;
}
function panFrom(anchor,shift){
 const bars=active();
 if(!bars.length)return;
 const end=Math.min(bars.length,Math.max(Math.min(count,bars.length),candleEnd(bars,anchor)+shift));
 viewTime=end===bars.length && !(shift<0&&bars.length<=count)?null:bars[end-1][0];
 if(shift<0 && end-count<Math.max(12,count/4))loadOlder(key(),st.s,st.bar);
 hover=-1;pointer.pane='';draw();
}
function finishDrag(){
 if(!drag)return;
 const {el,id}=drag;drag=null;el.classList.remove('panning');
 if(el.hasPointerCapture(id))el.releasePointerCapture(id);
}
function wireCharts(){
 const zoom=by=>{count=Math.max(12,Math.min(Math.max(20,Math.min(900,active().length)),Math.round(count*by)));hover=-1;draw()};
 $('plus').onclick=()=>zoom(.72);$('minus').onclick=()=>zoom(1.4);
 $('goLive').onclick=()=>{finishDrag();viewTime=null;hover=-1;draw()};
 for(const id of ['chart','wavePlot']){
  const el=$(id);
  el.onwheel=e=>{e.preventDefault();zoom(e.deltaY>0?1.15:.86)};
  el.onpointerdown=e=>{
   if(drag||!e.isPrimary||e.button!==0||!rows.length||candleRight<=8)return;
   drag={el,id:e.pointerId,x:e.clientX,anchor:rows.at(-1)[0],size:rows.length,step:(candleRight-8)/rows.length};
   el.setPointerCapture(e.pointerId);
  };
  el.onpointermove=e=>{
   if(drag){
    if(e.pointerId!==drag.id)return;
    const distance=e.clientX-drag.x;
    if(!el.classList.contains('panning')&&Math.abs(distance)<4)return;
    count=drag.size;el.classList.add('panning');panFrom(drag.anchor,-Math.round(distance/drag.step));return;
   }
   const box=el.getBoundingClientRect(),px=e.clientX-box.left;pointer.pane=id;pointer.y=e.clientY-box.top;
   hover=Math.floor((px-8)/(candleRight-8)*rows.length);draw();
  };
  el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{if(drag?.id===e.pointerId)finishDrag()};
  el.onpointerleave=()=>{if(!drag){hover=-1;pointer.pane='';draw()}};
 }
 new ResizeObserver(draw).observe($('chart'));
}
function drawTime(ctx,ticks,x,right,h){
 ctx.font=chartFont();ctx.fillStyle=chartInk.text;
 for(const t of ticks){const xx=Math.max(3,Math.min(right-ctx.measureText(t.text).width,x(t.i)-12));ctx.fillText(t.text,xx,h-6)}
}
function crossLine(ctx,x1,y1,x2,y2){
 ctx.save();ctx.strokeStyle=chartInk.cross;ctx.setLineDash([4,3]);ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.restore();
}
function badge(ctx,text,x,y){ctx.font=chartFont();const w=ctx.measureText(text).width+8;ctx.fillStyle='#424859';ctx.fillRect(x,y-8,w,16);ctx.fillStyle='#fff';ctx.fillText(text,x+4,y+4)}
function paneCross(ctx,id,x,right,top,bottom,valueAtY){
 if(hover<0||hover>=rows.length)return;
 crossLine(ctx,x(hover),top,x(hover),bottom);
 if(pointer.pane===id && pointer.y>=top && pointer.y<=bottom){
  crossLine(ctx,8,pointer.y,right,pointer.y);badge(ctx,valueAtY(pointer.y),right+1,pointer.y);
 }
}
