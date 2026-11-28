const productNames={
 SKHYNIX:'SK 海力士',RKLB:'Rocket Lab 火箭实验室',XAU:'黄金 Gold',XAG:'白银 Silver',
 CL:'WTI 原油',BZ:'布伦特原油 Brent',NG:'天然气',XCU:'铜',XPD:'钯金',XPT:'铂金',
 XAUT:'Tether Gold 黄金',PAXG:'PAX Gold 黄金',CSOPSKHYNIX2L:'南方东英 SK 海力士两倍杠杆'
};
const catalog=new Map();
const keyByInstrument=new Map();
function productLabel(p){
 if(p.type==='SPOT')return '现货';
 return p.category==='3'?'股票永续':p.category==='4'?'商品永续':'加密永续';
}
function addProduct(id,type,category){
 if(!/^[\p{L}\p{N}._]+(?:-[\p{L}\p{N}._]+){1,3}$/u.test(id)||!['SPOT','SWAP'].includes(type))return;
 const key=keyByInstrument.get(id)||id;
 const [base,quote]=id.split('-');
 const name=productNames[base]||assets[key]?.[0]||base;
 const p={id,type,category,base,quote,key,name};catalog.set(key,p);
 if(!assets[key])assets[key]=[name,base.slice(0,2),category==='4'?'#a27839':category==='3'?'#5f7289':'#5c8585'];
 return p;
}
function initProducts(){
 for(const key of Object.keys(assets)){
  const spot=['BTC','ETH','SOL'].includes(key);
  const id=key==='BTC-P'?'BTC-USDT-SWAP':key+'-USDT'+(spot?'':'-SWAP');
  keyByInstrument.set(id,key);addProduct(id,spot?'SPOT':'SWAP',spot||key==='BTC-P'?'1':'3');
 }
 addProduct('ETH-USDT-SWAP','SWAP','1');
 if(!st.ethOverlayVersion){if(!st.watch.includes('ETH-USDT-SWAP'))st.watch.push('ETH-USDT-SWAP');st.ethOverlayVersion=1}
 for(const row of st.selectedProducts||[])addProduct(...row);
 st.watch=st.watch.filter(k=>catalog.has(k));
 if(!catalog.has(st.s))st.s='BTC';
}
let productLoad;
async function loadProducts(){
 if(productLoad)return productLoad;
 productLoad=(async()=>{
  try{const rows=await(await fetch('products.json')).json();for(const row of rows)addProduct(...row);
   if(!st.catalogVersion){for(const id of ['SKHYNIX-USDT-SWAP','RKLB-USDT-SWAP','CL-USDT-SWAP','XAU-USDT-SWAP']){
    if(catalog.has(id)&&!st.watch.includes(id))st.watch.push(id)
   }st.catalogVersion=1;saveProducts();list()}
  }catch{}
 })();return productLoad;
}
function saveProducts(){
 st.selectedProducts=[...new Set([...st.watch,st.s])].map(k=>catalog.get(k)).filter(Boolean).map(p=>[p.id,p.type,p.category]);
 save();
}
function openProductSearch(){
 const dialog=$('productDialog'),input=$('productQuery'),group=$('productGroup'),results=$('productResults'),info=$('productInfo');
 const norm=s=>s.toLowerCase().replace(/[\s/–_-]/g,'');
 let state='正在读取目录';
 function paint(){
  const q=norm(input.value),type=group.value;
  const matches=[...catalog.values()].filter(p=>(!type||productLabel(p)===type)&&(!q||norm(p.id+' '+p.name).includes(q)));
  matches.sort((a,b)=>Number(st.watch.includes(b.key))-Number(st.watch.includes(a.key))||Number(b.base.toLowerCase()===q)-Number(a.base.toLowerCase()===q)||a.id.localeCompare(b.id));
  info.textContent=state+' · '+matches.length+' 个匹配'+(matches.length>100?'，显示前 100 个':'');
  results.replaceChildren(...matches.slice(0,100).map(p=>{
   const row=document.createElement('div'),title=document.createElement('strong'),desc=document.createElement('small'),btn=document.createElement('button');
   title.textContent=p.id;desc.textContent=p.name+' · '+productLabel(p);btn.textContent=st.watch.includes(p.key)?'移除':'添加';btn.setAttribute('aria-label',btn.textContent+' '+p.id);
   btn.onclick=()=>{if(st.watch.includes(p.key))st.watch=st.watch.filter(s=>s!==p.key);else st.watch.push(p.key);saveProducts();list();paint()};
   row.append(title,desc,btn);return row;
  }));
 }
 input.value='';group.value='';input.oninput=paint;group.onchange=paint;dialog.showModal();input.focus();paint();
 loadProducts().then(async()=>{
  state='已载入目录 · 正在同步';paint();
  const checks=await Promise.allSettled(['SPOT','SWAP'].map(async type=>{
   const r=await fetch('https://www.okx.com/api/v5/public/instruments?instType='+type,{signal:AbortSignal.timeout(8000)});
   const data=await r.json();if(data.code!=='0'||!data.data.length)throw Error();
   const live=new Set();for(const p of data.data)if(p.state==='live'){live.add(p.instId);addProduct(p.instId,type,p.instCategory)}
   for(const [key,p] of catalog)if(p.type===type&&!live.has(p.id)&&!st.watch.includes(key)&&key!==st.s)catalog.delete(key);
  }));
  state=checks.every(r=>r.status==='fulfilled')?'OKX 最新目录':'部分目录使用历史快照';if(dialog.open)paint();
 });
}
