// Only animate visible clips. Native controls remain available for manual play.
const clips=[...document.querySelectorAll('.motion-clip video, #hero-video')];
const hero=document.querySelector('#hero-video');
const toggle=document.querySelector('#hero-motion-toggle');
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
const states=new Map(clips.map(video=>[video,{visible:false,userPaused:false,automaticPauses:0}]));

function pauseAutomatically(video){
  if(video.paused)return;
  states.get(video).automaticPauses++;
  video.pause();
}

function updatePlayback(video){
  const state=states.get(video);
  if(!state.visible||document.hidden){
    pauseAutomatically(video);
    return;
  }
  if(!reducedMotion.matches&&!state.userPaused&&video.paused){
    video.play().catch(()=>{/* Autoplay may be blocked; the poster and controls remain. */});
  }
}

function updateToggle(){
  if(!hero||!toggle)return;
  const zh=document.documentElement.lang.startsWith('zh');
  toggle.textContent=hero.paused?(zh?'播放背景':'Play background'):(zh?'暂停背景':'Pause background');
}
if(hero&&toggle){
  toggle.hidden=false;
  toggle.addEventListener('click',()=>{
    const state=states.get(hero);
    if(hero.paused){
      state.userPaused=false;
      hero.play().catch(updateToggle);
    }else{
      state.userPaused=true;
      hero.pause();
    }
  });
  new MutationObserver(updateToggle).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  updateToggle();
}

for(const video of clips){
  video.muted=true;
  video.addEventListener('pause',()=>{
    const state=states.get(video);
    if(state.automaticPauses>0)state.automaticPauses--;
    else state.userPaused=true;
    updateToggle();
  });
  video.addEventListener('play',()=>{states.get(video).userPaused=false;updateToggle();});
}

if('IntersectionObserver' in window){
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      states.get(entry.target).visible=entry.isIntersecting&&entry.intersectionRatio>=0.25;
      updatePlayback(entry.target);
    }
  },{threshold:[0,0.25]});
  clips.forEach(video=>observer.observe(video));
}

document.addEventListener('visibilitychange',()=>clips.forEach(updatePlayback));
reducedMotion.addEventListener('change',()=>{
  for(const video of clips){
    if(reducedMotion.matches)pauseAutomatically(video);
    else updatePlayback(video);
  }
});
