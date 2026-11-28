const themeKey='pulseDeskTheme';
const root=document.documentElement;
function readTheme(){
 try{return localStorage.getItem(themeKey)==='light'?'light':'dark'}catch{return 'dark'}
}
function setTheme(value){
 root.dataset.theme=value;
 document.querySelector('meta[name="theme-color"]').content=value==='dark'?'#101218':'#ffffff';
}
setTheme(readTheme());
function chartPalette(){
 const css=getComputedStyle(root);
 const color=name=>css.getPropertyValue('--'+name).trim();
 return {text:color('text'),grid:color('grid'),cross:color('cross'),reference:color('reference')};
}
let chartInk=chartPalette();
function setupThemeSwitch(){
 const button=document.getElementById('themeSwitch');
 function label(){button.textContent=root.dataset.theme==='dark'?'☀ 浅色':'☾ 深色';button.setAttribute('aria-label','切换到'+(root.dataset.theme==='dark'?'浅色':'深色')+'主题')}
 function apply(value){
  setTheme(value);chartInk=chartPalette();label();render();
  if(!document.getElementById('stocks').hidden)stock();
  document.dispatchEvent(new Event('desk-theme-change'));
 }
 button.onclick=()=>{const next=root.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem(themeKey,next)}catch{}apply(next)};
 window.addEventListener('storage',e=>{if(e.key===themeKey)apply(readTheme())});
 label();
}
