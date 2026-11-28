const chartIcons={
 trendSettings:'M3 18h18 M3 14l5-5 4 3 8-8',
 settings:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h2m4 0h12 M7 4v4m6 2v4m-8 2v4',
 compareTV:'M3 6h8v12H3z M14 6h7v12h-7z',
 manage:'M12 4v16 M4 12h16',
 plus:'M10 5v10 M5 10h10 M15 15l5 5',minus:'M5 10h10 M15 15l5 5',
 waveSettings:'M2 12h4l3-7 5 14 3-7h5'
};
for(const [id,path] of Object.entries(chartIcons)){
 const button=document.getElementById(id);if(['manage','plus','minus'].includes(id))button.textContent='';
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','deskIcon');svg.setAttribute('aria-hidden','true');p.setAttribute('d',path);
 svg.append(p);button.prepend(svg);
}
