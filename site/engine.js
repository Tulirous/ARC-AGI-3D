// The capture contains 10 samples per simulated second encoded at 20 fps.
export function sampleState(recording,index){
  if(!Number.isInteger(index)||index<1||index>recording.minVertexHeightMm.length)throw RangeError('Unknown frame');
  const ms=index*recording.sampleMs;
  return {seconds:ms/1000,commands:ms/recording.controlMs,physics:ms/recording.substepMs,
    height:recording.minVertexHeightMm[index-1]};
}

export async function initReplay(){
  const get=id=>document.getElementById('engine-'+id);
  const video=get('video'), start=get('start'), play=get('play'), time=get('time'), rate=get('rate');
  const buttons=[...document.querySelectorAll('.engine-chapters button')];
  const t=(en,zh)=>document.documentElement.lang.startsWith('zh')?zh:en;
  const url=get('caption').querySelector('a').href;
  let recording, loading, animation, index=1;
  function fallback(){
    start.hidden=get('controls').hidden=true;
    video.controls=true;
    video.src=url;
  }
  try{
    recording=await (await fetch('assets/engine/rf03.json')).json();
    if(recording.minVertexHeightMm.length!==Number(time.max))throw Error();
  }catch{return fallback();}
  // Load only on interaction. Blob seeking also works on simple HTTP preview
  // servers without byte-range support.
  async function load(){
    const response=await fetch(url);
    if(!response.ok)throw Error();
    const blob=URL.createObjectURL(await response.blob());
    video.src=blob;
    await new Promise((resolve,reject)=>{
      video.addEventListener('loadedmetadata',resolve,{once:true});
      video.addEventListener('error',reject,{once:true});
    });
    URL.revokeObjectURL(blob);
    video.playbackRate=Number(rate.value);
  }
  function show(i){
    index=i;
    const state=sampleState(recording,i);
    time.value=i;
    time.setAttribute('aria-valuetext',state.seconds+t(' seconds',' 秒'));
    get('clock').textContent=state.seconds.toFixed(1)+' / 44 s';
    get('commands').textContent=state.commands.toLocaleString('en-US');
    get('physics').textContent=state.physics.toLocaleString('en-US');
    get('height').textContent=state.height+' mm';
    for(const button of buttons)button.setAttribute('aria-pressed',String(i===Number(button.value)));
  }
  function labels(){
    play.setAttribute('aria-label',video.paused?t('Play','播放'):t('Pause','暂停'));
    play.classList.toggle('playing',!video.paused);
    start.setAttribute('aria-label',t('Play simulation replay','播放仿真回放'));
    time.setAttribute('aria-label',t('Simulation time','仿真时间'));
    rate.setAttribute('aria-label',t('Playback speed','播放速度'));
    show(index);
  }
  function sync(){
    const i=Math.min(Number(time.max),Math.floor(video.currentTime*recording.videoFps)+1);
    if(i!==index)show(i);
    if(!video.paused)animation=requestAnimationFrame(sync);
  }
  async function toggle(){
    if(!video.paused){video.pause();return;}
    try{
      await (loading??=load());
      if(index===Number(time.max))video.currentTime=0;
      await video.play();
    }catch{fallback();}
  }
  async function seek(i){
    video.pause();
    start.hidden=true;
    show(i);
    try{
      await (loading??=load());
      video.currentTime=(index-1)/recording.videoFps;
    }catch{fallback();}
  }
  start.hidden=get('controls').hidden=false;
  start.addEventListener('click',()=>{play.focus({preventScroll:true});toggle();});
  play.addEventListener('click',toggle);
  video.addEventListener('click',()=>{if(!video.controls)toggle();});
  video.addEventListener('play',()=>{start.hidden=true;labels();sync();});
  video.addEventListener('pause',()=>{cancelAnimationFrame(animation);labels();});
  video.addEventListener('ended',()=>{show(Number(time.max));start.hidden=false;});
  rate.addEventListener('change',()=>{video.playbackRate=Number(rate.value);});
  time.addEventListener('input',()=>seek(Number(time.value)));
  for(const b of buttons)b.addEventListener('click',()=>seek(Number(b.value)));
  new MutationObserver(labels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  labels();
}
