const fs=require('node:fs');
const filters=require('../dist/filters.js');
const folder=process.argv[2],start=Date.UTC(2025,10,28), end=Date.UTC(2026,10,28);
const cost=.0007;
const results={}, tape=['period,side,entry_utc,exit_utc,entry_open,exit_price,net_return_pct'],seed={};
for(const bar of ['15m','1H','4H','1Dutc']){
 const bars=JSON.parse(fs.readFileSync(folder+'/'+bar+'.json')), f=filters(bars);
 seed['BTC-P_'+bar]=bars.slice(-650);
 const begin=bars.findIndex(r=>r[0]>=start);
 let capital=1,peak=1,dd=0,position=null,wins=0,n=0,top=0,bottom=0;
 function mark(v){peak=Math.max(peak,v);dd=Math.max(dd,1-v/peak)}
 function equity(price,exitFee){return position.base*(1+position.side*(price/position.entry-1)-cost-(exitFee?cost*price/position.entry:0))}
 function close(price,time){
   const value=equity(price,true),ret=value/position.base-1;
   tape.push([bar,position.side===1?'long':'short',new Date(position.time).toISOString(),new Date(time).toISOString(),position.entry,price,(ret*100).toFixed(5)].join(','));
   wins+=ret>0;n++;capital=value;position=null;mark(value);
 }
 for(let i=begin;i<bars.length;i++){
   const [time,open,,,price]=bars[i], sig=f[i-1];
   // The first evaluation bar starts flat. Only signals inside the window may enter.
   if(position && (sig.env!==position.side || (position.side===1?sig.top:sig.bottom)))close(open,time);
   if(!position && i>begin && sig.signal)position={side:sig.signal,entry:open,time,base:capital};
   mark(position?equity(price,false):capital);
   top+=f[i].top;bottom+=f[i].bottom;
 }
 if(position)close(bars.at(-1)[4],end);
 results[bar]={n,wins,net:100*(capital-1),dd:dd*100,top,bottom,bars:bars.length-begin,buyHold:100*(bars.at(-1)[4]/bars[begin][1]-1)};
}
fs.writeFileSync('dist/study.json',JSON.stringify(results));
fs.writeFileSync('dist/trades.csv',tape.join('\n'));
fs.writeFileSync('dist/perp-seed.json',JSON.stringify(seed));
console.log(results);
