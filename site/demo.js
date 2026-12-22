// Preview a selection on Pages. Only a user-initiated launch opens a simulator.
const scene=document.getElementById('demo-scene');
const level=document.getElementById('demo-level');
const ordinary=document.getElementById('demo-ordinary');
const abstract=document.getElementById('demo-abstract');
const launch=document.getElementById('demo-launch');
const help=document.getElementById('demo-help');
const hriHelp=document.getElementById('demo-hri-help');

function updateLink(){
  const lang=document.documentElement.lang.startsWith('zh')?'zh':'en';
  const hri=level.value==='L5'||level.value==='L6';
  const url=new URL(hri?'http://82.157.251.121:4219/':'https://play.arc-agi-3d.com/');
  url.searchParams.set('lang',lang);
  url.searchParams.set('collection',abstract.checked?'abstract':'ordinary');
  url.searchParams.set('play',scene.value+'-'+level.value);
  url.hash='demo';
  launch.href=url.href;
  help.hidden=hri;
  hriHelp.hidden=!hri;
  launch.setAttribute('aria-describedby',hri?'demo-hri-help':'demo-help');
}
function selectTask(){
  updateLink();
  const url=new URL(location.href);
  url.searchParams.set('play',scene.value+'-'+level.value);
  history.replaceState(history.state,'',url);
}
for(const field of [scene,level])field.addEventListener('change',selectTask);
for(const field of [ordinary,abstract])field.addEventListener('change',updateLink);
// Keep the destination synchronized even after the browser restores form state.
launch.addEventListener('click',updateLink);
function localizeScenes(){
  const lang=document.documentElement.lang.startsWith('zh')?'zh':'en';
  for(const option of scene.options){
    option.textContent=option.value.toUpperCase()+' · '+option.dataset[lang];
  }
  updateLink();
}
new MutationObserver(localizeScenes).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
const params=new URLSearchParams(location.search);
const tasks=params.getAll('play'),modes=params.getAll('collection');
if(tasks.length===1 && /^rf(?:0[1-9]|1[0-2])-L[1-6]$/.test(tasks[0]) &&
    (!modes.length || (modes.length===1 && ['ordinary','abstract'].includes(modes[0])))){
  [scene.value,level.value]=tasks[0].split('-');
  document.getElementById('demo-game').dispatchEvent(new Event('taskchange'));
}
localizeScenes();
