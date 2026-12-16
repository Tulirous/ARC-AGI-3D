// GitHub Pages uses HTTPS. Open the HTTP simulator only on explicit navigation.
const scene=document.getElementById('demo-scene');
const level=document.getElementById('demo-level');
const ordinary=document.getElementById('demo-ordinary');
const abstract=document.getElementById('demo-abstract');
const poster=document.getElementById('demo-poster');
const launch=document.getElementById('demo-launch');

function updateLink(){
  const lang=document.documentElement.lang.startsWith('zh')?'zh':'en';
  for(const option of scene.options){
    option.textContent=option.value.toUpperCase()+' · '+option.dataset[lang];
  }
  poster.src='assets/paper/'+scene.value+'-cutaway.png';
  poster.alt=scene.selectedOptions[0].textContent;
  const url=new URL('http://82.157.251.121:4219/');
  url.searchParams.set('lang',lang);
  url.searchParams.set('collection',abstract.checked?'abstract':'ordinary');
  url.searchParams.set('play',scene.value+'-'+level.value);
  url.hash='demo';
  launch.href=url.href;
}
for(const field of [scene,level,ordinary,abstract])field.addEventListener('change',updateLink);
new MutationObserver(updateLink).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
updateLink();
