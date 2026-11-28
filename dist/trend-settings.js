const signalDefaults={'反弹':'#7bc2ba','回调':'#e25a56','顺势多':'#60bcb1','顺势空':'#d56a99','区间反弹':'#3c897e','区间回落':'#e25a56','潜在顶部':'#e79329','潜在底部':'#e79329'};
const shortLabels=['弹','调','多','空','区弹','区落','潜顶','潜底'];
const enLabels=['Bounce','Pullback','Trend long','Trend short','Range bounce','Range drop','Potential top','Potential low'];
function trendDefaults(){
 return {showEmaTags:true,emaHistory:500,channelHistory:500,language:'中文全称',
  ema:[21,55,100,200].map((period,i)=>({enabled:true,period,color:i?'#7a8282':'#eee94e',width:1,label:'#7a8282'})),
  bands:{bull:{enabled:true,color:'#3c897e',transparency:65},bear:{enabled:true,color:'#d45149',transparency:65},neutral:{enabled:true,color:'#7a8282',transparency:70}},
  tags:Object.fromEntries(Object.entries(signalDefaults).map(([k,color])=>[k,{color,transparency:0}])),
  visibility:{'1m':true,'5m':true,'15m':true,'1H':true,'4H':true,'1Dutc':true},structure:true,labels:true};
}
let trendDraft=null;
const trendOptions=()=>trendDraft||st.trendStyle;
const trendVisible=()=>trendOptions().visibility[st.bar];
function alphaColor(o){return o.color+Math.round(255*(100-o.transparency)/100).toString(16).padStart(2,'0')}
function labelText(t){const i=Object.keys(signalDefaults).indexOf(t),lang=trendOptions().language;return (lang==='English'?enLabels[i]:lang==='中文简称'?shortLabels[i]:t)||t}
function openTrendSettings(){
 const dialog=$('trendDialog'),body=$('trendFields');trendDraft=structuredClone(st.trendStyle);
 let tab='Inputs';
 function form(){
  const o=trendDraft;body.replaceChildren();
  buttons('trendTabs',{Inputs:'Inputs · 参数',Style:'Style · 样式',Visibility:'Visibility · 周期'},tab,k=>{tab=k;form()});
  function section(title){const h=document.createElement('h3');h.textContent=title;body.append(h)}
  function row(){const el=document.createElement('div');el.className='inputRow';body.append(el);return el}
  function field(el,name,obj,k,type,range){
   const l=document.createElement('label'),input=document.createElement(type==='select'?'select':'input');l.append(name);input.setAttribute('aria-label',name);
   if(type==='select'){for(const v of range)input.add(new Option(v,v));input.value=obj[k]}
   else{input.type=type;if(type==='checkbox')input.checked=obj[k];else input.value=obj[k];if(range){[input.min,input.max]=range}}
   input.onchange=()=>{let v=input.value;if(type==='checkbox')v=input.checked;
    if(type==='number'){v=Math.round(Math.min(+input.max,Math.max(+input.min,Number(v)||0)));input.value=v}
    obj[k]=v;render()};
   if(type==='number')input.oninput=()=>{const value=input.valueAsNumber;if(Number.isInteger(value)&&value>=+input.min&&value<=+input.max){obj[k]=value;render()}};
   l.append(input);el.append(l);
  }
  if(tab==='Visibility'){section('显示趋势过滤器的图表周期');for(const [k,n] of Object.entries(period))field(row(),n,o.visibility,k,'checkbox');return}
  if(tab==='Style'){section('主图叠加');field(row(),'摆动结构线',o,'structure','checkbox');field(row(),'信号标签',o,'labels','checkbox');}
  if(tab==='Inputs'){
   section('EMA 均线组');field(row(),'显示 EMA 标签',o,'showEmaTags','checkbox');field(row(),'均线历史显示长度',o,'emaHistory','number',[1,900]);
   o.ema.forEach((e,i)=>{const r=row(),n='EMA'+(i+1);field(r,n,e,'enabled','checkbox');field(r,n+' 周期',e,'period','number',[1,500]);field(r,'线色',e,'color','color');field(r,'宽',e,'width','number',[1,5]);field(r,'标签色',e,'label','color')});
   section('趋势通道');for(const [k,n] of Object.entries({bull:'多头',bear:'空头',neutral:'震荡'})){const r=row(),b=o.bands[k];field(r,'显示'+n+'通道',b,'enabled','checkbox');field(r,'颜色',b,'color','color');field(r,'透明度',b,'transparency','number',[0,100])}
   field(row(),'通道历史显示长度',o,'channelHistory','number',[1,900]);
  }
  section('信号标签');field(row(),'标签语言',o,'language','select',['中文全称','中文简称','English']);
  for(const [name,obj] of Object.entries(o.tags)){const r=row();field(r,name+' 标签底色',obj,'color','color');field(r,'透明度',obj,'transparency','number',[0,100])}
 }
 form();dialog.showModal();$('trendReset').onclick=()=>{trendDraft=trendDefaults();form();render()};
 $('trendCancel').onclick=()=>dialog.close();$('trendOk').onclick=()=>{st.trendStyle=structuredClone(trendDraft);save();dialog.close()};
 dialog.onclose=()=>{trendDraft=null;render()};
}
