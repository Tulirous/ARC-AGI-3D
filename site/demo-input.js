import {keys,instant} from './demo-game.js';

// A pointer and a keyboard key may be holding the same control independently.
export function bindControls({host, stage, pad, enabled, command, turn, wake}) {
  const buttons=new Map(), held=new Map(), taps=new Map(), active=new Set();
  let look=null;
  for(const [code,letter] of keys) {
    const button=document.createElement('button');
    button.type='button';
    button.dataset.code=code;
    button.style.gridArea=code.replace(/^(Key|Arrow)/,'').toLowerCase();
    const key=document.createElement('kbd');
    key.textContent=letter;
    button.append(key,document.createElement('span'));
    pad.append(button);
    buttons.set(code,button);
    button.addEventListener('pointerdown',event=>{
      if(event.button!==0 || !enabled(code))return;
      event.preventDefault();
      stage.focus({preventScroll:true});
      button.setPointerCapture(event.pointerId);
      press(event.pointerId,code);
    });
    button.addEventListener('pointerup',event=>release(event.pointerId,true));
    for(const event of ['pointercancel','lostpointercapture']){
      button.addEventListener(event,e=>release(e.pointerId,false));
    }
    // Keyboard activation of a focused button, or an assistive technology click.
    button.addEventListener('click',event=>{
      if(event.detail!==0 || !enabled(code))return;
      press('click',code);
      release('click',true);
    });
  }
  function refresh(t) {
    for(const [code,letter,en,zh] of keys) {
      const button=buttons.get(code);
      button.lastElementChild.textContent=t(en,zh);
      button.title=letter+' · '+t(en,zh);
      button.disabled=!enabled(code);
    }
  }
  function press(source,code) {
    if(held.has(source))return;
    held.set(source,{code,start:performance.now()});
    buttons.get(code).classList.add('pressed');
    if(instant.has(code)) command(code);
    wake();
  }
  function release(source,allowTap) {
    const item=held.get(source);
    if(!item)return;
    held.delete(source);
    if([...held.values()].some(k=>k.code===item.code))return;
    buttons.get(item.code).classList.remove('pressed');
    // A short click should still move one visible step on a slow device.
    if(allowTap && !instant.has(item.code) && performance.now()-item.start<110) {
      taps.set(item.code,item.sampled ? item.start+130 : null);
    } else taps.delete(item.code);
  }
  function clear() {
    for(const button of buttons.values())button.classList.remove('pressed');
    held.clear();taps.clear();active.clear();look=null;
  }
  function sample(now) {
    active.clear();
    for(const item of held.values()) {
      item.sampled=true;
      if(!instant.has(item.code))active.add(item.code);
    }
    for(const [code,until] of taps) {
      // A quick click may finish before even one animation frame arrived.
      if(until===null)taps.set(code,now+110);
      if(until===null || now<until)active.add(code);
      else taps.delete(code);
    }
    return active;
  }
  host.addEventListener('keydown',event=>{
    if(!buttons.has(event.code) || event.altKey || event.ctrlKey || event.metaKey || event.isComposing ||
       event.target.closest('select,textarea,input,[contenteditable]') || !enabled(event.code))return;
    event.preventDefault();
    if(!event.repeat)press(event.code,event.code);
  });
  window.addEventListener('keyup',event=>release(event.code,true));
  host.addEventListener('focusout',event=>{if(!host.contains(event.relatedTarget))clear();});
  for(const name of ['blur','pagehide'])window.addEventListener(name,clear);
  document.addEventListener('visibilitychange',clear);
  stage.addEventListener('pointerdown',e=>{
    if(!enabled('KeyC') || e.button!==0 || look)return;
    stage.focus({preventScroll:true});
    stage.setPointerCapture(e.pointerId);
    look={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  stage.addEventListener('pointermove',e=>{
    if(look?.id!==e.pointerId)return;
    turn((e.clientX-look.x)*.006,(look.y-e.clientY)*.005);
    look.x=e.clientX;look.y=e.clientY;
    wake();
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture']){
    stage.addEventListener(event,e=>{if(e.pointerId===look?.id)look=null;});
  }
  return {sample,refresh,clear};
}
