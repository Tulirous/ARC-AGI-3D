// The decorative hero autoplays when visible; the full montage keeps native controls.
const clips=[...document.querySelectorAll('.motion-clip video, #hero-video')];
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

for(const video of clips){
  video.muted=true;
  video.addEventListener('pause',()=>{
    const state=states.get(video);
    if(state.automaticPauses>0)state.automaticPauses--;
    else state.userPaused=true;
  });
  video.addEventListener('play',()=>{states.get(video).userPaused=false;});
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
