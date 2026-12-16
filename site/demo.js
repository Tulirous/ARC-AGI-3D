import {scenes,aim,limitPitch,movePlayer} from './demo-game.js';
import {bindControls} from './demo-input.js';

const get=name=>document.getElementById('demo-'+name);
const host=get('game'),stage=get('stage'),select=get('scene'),poster=get('poster');
const launch=get('launch'),stop=get('stop'),pad=get('pad');
const language=()=>document.documentElement.lang.startsWith('zh')?'zh':'en';
let locale=language();
const t=(en,zh)=>locale==='zh'?zh:en;
let view,level,player,request,cached,notice,frame,last=0,awakeUntil=0,visible=true;
const mode=()=>host.dataset.mode;
function text(node,value) {
  if(node.textContent!==value)node.textContent=value;
}
function updateStatus(id,value='') {
  const node=get(id);
  text(node,value);
  node.hidden=!value;
}
function flash(message,duration=1600) {
  clearTimeout(notice);
  updateStatus('feedback',message);
  if(duration)notice=setTimeout(()=>updateStatus('feedback'),duration);
}
function setMode(state) {
  host.dataset.mode=state;
  const inGame=state==='playing'||state==='complete';
  stage.setAttribute('aria-busy',String(state==='loading'));
  stage.tabIndex=inGame?0:-1;
  launch.hidden=state==='loading'||state==='playing';
  stop.hidden=state==='idle';
  text(launch,state==='complete'?t('Play again','再玩一次'):state==='error'?t('Retry','重试'):t('Start playing','开始试玩'));
  poster.hidden=inGame;
  if(!inGame) {
    updateStatus('prompt');
    updateStatus('view');
    text(get('hint'),'');
  }
  pad.setAttribute('aria-label',t('Game controls','试玩操作'));
  input.refresh(t);
}
function localize() {
  for(const option of select.options) {
    const id=option.value;
    text(option,id.slice(0,4).toUpperCase()+' · '+scenes[id][locale]);
  }
  poster.src='assets/paper/'+select.value.slice(0,4)+'-cutaway.png';
  poster.alt=t(scenes[select.value].en+' scene preview',scenes[select.value].zh+'场景预览');
  text(get('goal'),scenes[select.value][locale+'Goal']);
}
function guide(focus) {
  if(!focus)return '';
  const {index,target,distance,angle,ready}=focus;
  if(ready)return 'F · '+target.label;
  const arrow=Math.abs(angle)<.3?'↑':angle<0?'←':'→';
  return arrow+'  '+(index+1)+' · '+target.label+' · '+distance.toFixed(1)+' m';
}
function draw() {
  const targets=level.targets(),focus=aim(player,targets);
  view.draw(player,level,targets,focus);
  updateStatus('view',player.third?t('Follow camera','第三视角'):t('First person','第一视角'));
  text(get('hint'),level.hint());
  get('prompt').dataset.ready=String(Boolean(focus?.ready));
  if(level.done()) {
    if(mode()!=='complete'){
      input.clear();
      setMode('complete');
      flash('',0);
    }
    updateStatus('prompt',t('Task complete · R to play again','任务完成 · 按 R 再玩一次'));
  } else updateStatus('prompt',guide(focus));
}
function tick(now) {
  frame=0;
  if(!level||document.hidden||!visible)return;
  const dt=last?Math.min(.15,(now-last)/1000):1/60;
  last=now;
  const held=input.sample(now);
  if(held.size)awakeUntil=now+400;
  // Substep for wall and furniture collisions even on slow graphics hardware.
  const steps=Math.max(1,Math.ceil(dt*30));
  for(let i=0;i<steps;i++)movePlayer(player,level,held,dt/steps);
  draw();
  if(now<awakeUntil || level.animating?.())frame=requestAnimationFrame(tick);
  else last=0;
}
function wake(ms=500) {
  if(!level||document.hidden||!visible)return;
  awakeUntil=Math.max(awakeUntil,performance.now()+ms);
  if(!frame)frame=requestAnimationFrame(tick);
}
function pause() {
  cancelAnimationFrame(frame);
  frame=last=0;
  input.clear();
}
function command(code) {
  if(code==='KeyR'){start();return;}
  if(code==='KeyC'){
    player.third=!player.third;
    player.pitch=-.28;
    return;
  }
  if(code==='KeyF'){
    const focus=aim(player,level.targets());
    if(focus?.ready) flash(level.interact(focus.target));
    else if(focus) flash(Math.abs(focus.angle)>1.35?t('Turn toward the marker.','请转向目标标记。'):t('Move closer to the marker.','请靠近目标标记。'));
    wake(3200);
  }
}
const input=bindControls({
  host,stage,pad,wake,command,
  enabled:code=>mode()==='playing'||(mode()==='complete'&&['KeyC','KeyR'].includes(code)),
  turn:(yaw,pitch)=>{player.yaw+=yaw;player.pitch=limitPitch(player.pitch+pitch);}
});

function reset() {
  request?.abort();request=null;
  pause();
  flash('',0);
  level=player=null;
  view?.clearLevel();
  localize();
}
function closeDemo() {
  reset();
  view?.dispose();view=null;cached=null;
  setMode('idle');
}
function failure() {
  closeDemo();
  setMode('error');
  flash(t('Could not open this 3D scene. Check your connection and WebGL 2, then retry.',
    '三维场景加载失败，请检查网络和 WebGL 2 支持后重试。'),0);
}
async function sceneBytes(id,signal) {
  if(cached?.id===id)return cached.bytes;
  cached=null;
  const response=await fetch('assets/scenes/'+id.slice(0,4)+'.glb',{signal});
  if(!response.ok)throw Error('Scene unavailable');
  const size=Number(response.headers.get('Content-Length'));
  let bytes;
  if(response.body && size>0 && size<=16*1024*1024 && !response.headers.get('Content-Encoding')){
    const reader=response.body.getReader();
    const buffer=new Uint8Array(size);
    let offset=0;
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      if(signal.aborted)return;
      buffer.set(value,offset);
      offset+=value.length;
      flash(t('Loading scene','正在加载场景')+' · '+Math.floor(offset/size*100)+'%',0);
    }
    if(offset!==size)throw Error('Incomplete scene');
    bytes=buffer.buffer;
  }else bytes=await response.arrayBuffer();
  if(!signal.aborted)cached={id,bytes};
  return bytes;
}
async function start(scroll=false) {
  reset();
  setMode('loading');
  if(scroll) {
    // Keep the scene and its controls together below the sticky navigation.
    stage.focus({preventScroll:true});
    requestAnimationFrame(()=>{
      if(document.activeElement===stage)host.scrollIntoView({block:'start',behavior:'instant'});
    });
  }
  flash(t('Loading scene…','正在加载场景…'),0);
  const id=select.value;
  const controller=request=new AbortController();
  const {signal}=controller;
  try {
    const [api,module,bytes]=await Promise.all([import('./demo-view.js'),scenes[id].load(),sceneBytes(id,signal)]);
    if(signal.aborted)return;
    view ||= api.createView(stage,get('pins'),event=>{event.preventDefault();failure();});
    flash(t('Preparing the scene…','正在准备场景…'),0);
    const model=await api.loadModel(bytes);
    if(signal.aborted){api.release(model);return;}
    player={pitch:-.28,third:false,walk:0,stride:0};
    level=view.start(model,module.createLevel,player,t);
    Object.assign(player,level.spawn);
    text(get('goal'),level.goal);
    flash('',0);
    setMode('playing');
    draw();
    if(document.activeElement===document.body || host.contains(document.activeElement)) stage.focus({preventScroll:true});
    wake();
  } catch(error) {
    if(signal.aborted)return;
    console.error('Inline demo',error);
    failure();
  }
}
function change(scroll=false) {
  if(mode()==='idle'||mode()==='error')closeDemo();
  else start(scroll);
}
launch.addEventListener('click',()=>start(true));
stop.addEventListener('click',()=>{closeDemo();launch.focus({preventScroll:true});});
select.addEventListener('change',()=>change(true));
let visibleBeforeTranslation;
document.getElementById('language').addEventListener('click',()=>{
  // Capture before app.js reflows the page, even during an anchor scroll.
  const rect=stage.getBoundingClientRect();
  visibleBeforeTranslation=rect.bottom>0 && rect.top<window.innerHeight;
},{capture:true});
new MutationObserver(()=>{
  const next=language();
  if(next!==locale){
    locale=next;
    // The rest of the translated page may have changed height above us.
    // Only return to the game if it was on screen before the switch.
    change(visibleBeforeTranslation ?? visible);
  }
  visibleBeforeTranslation=undefined;
}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
new ResizeObserver(()=>wake()).observe(stage);
new IntersectionObserver(entries=>{
  visible=entries.at(-1).isIntersecting;
  if(!visible)pause();
  else wake(3200);
}).observe(stage);
document.addEventListener('visibilitychange',()=>document.hidden?pause():wake(3200));
window.addEventListener('pagehide',e=>{if(!e.persisted)closeDemo();});
localize();
setMode('idle');
