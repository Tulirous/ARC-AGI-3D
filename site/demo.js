// A deliberate top-level navigation works from HTTPS without embedding HTTP.
const scenes = {
  'rf01-L1': {en:'Industrial park', zh:'工业园区', image:'rf01-cutaway.png'},
  'rf02-L1': {en:'Library', zh:'图书馆', image:'rf02-cutaway.png'},
  'rf12-L1': {en:'Parcel station', zh:'快递服务站', image:'rf12-cutaway.png'}
};
const choice = document.querySelector('#demo-scene');
const launch = document.querySelector('#demo-launch');
const poster = document.querySelector('#demo-poster');
function update() {
  const language = document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
  const selected = scenes[choice.value] ? choice.value : 'rf02-L1';
  choice.replaceChildren(...['rf02-L1','rf01-L1','rf12-L1'].map(id => {
    const option = document.createElement('option'); option.value = id;
    option.textContent = `${id.slice(0,4).toUpperCase()} · ${scenes[id][language]}`;
    return option;
  }));
  choice.value = selected;
  const url = new URL(language === 'zh' ? 'http://82.157.251.121:4215/' : 'http://82.157.251.121:4217/');
  url.searchParams.set('play', selected);
  url.searchParams.set('seed', '42');
  launch.href = url.href;
  poster.src = `assets/paper/${scenes[selected].image}`;
  poster.alt = language === 'zh' ? `${scenes[selected].zh}场景预览` : `${scenes[selected].en} scene preview`;
}
choice.addEventListener('change', update);
new MutationObserver(update).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
update();
