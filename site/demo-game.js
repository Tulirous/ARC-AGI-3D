// The inline practice levels use a common floor plane (x,z in metres).
export const scenes = {
  'rf02-L1': {en:'Library', zh:'图书馆', enGoal:'Arrange the chairs and park the book cart.', zhGoal:'整理椅子，把还书车推回车位。', load:()=>import('./demo-rf02.js')},
  'rf01-L1': {en:'Industrial park', zh:'工业园区', enGoal:'Restore power and open the factory entrance.', zhGoal:'恢复供电，打开厂房大门。', load:()=>import('./demo-rf01.js')},
  'rf12-L1': {en:'Parcel station', zh:'快递服务站', enGoal:'Collect two parcels using the pickup codes.', zhGoal:'按取件码取出两件包裹。', load:()=>import('./demo-rf12.js')}
};
export const keys = [
  ['KeyQ','Q','Turn left','左转'], ['KeyW','W','Forward','前进'], ['KeyE','E','Turn right','右转'],
  ['KeyA','A','Left','左移'], ['KeyS','S','Back','后退'], ['KeyD','D','Right','右移'],
  ['KeyC','C','View','视角'], ['ArrowUp','↑','Look up','抬头'], ['ArrowDown','↓','Look down','低头'],
  ['KeyF','F','Interact','交互'], ['KeyR','R','Reset','重置']
];
export const instant = new Set(['KeyC','KeyF','KeyR']);
export const limitPitch = angle => Math.max(-1.05, Math.min(.77,angle));

export function movePlayer(p, level, active, dt) {
  const axis=(positive,negative)=>Number(active.has(positive))-Number(active.has(negative));
  p.yaw += axis('KeyE','KeyQ')*dt*1.65;
  p.pitch=limitPitch(p.pitch + axis('ArrowUp','ArrowDown')*dt*1.08);
  const forward=axis('KeyW','KeyS'), side=axis('KeyD','KeyA');
  const speed=2.25*dt/Math.max(1,Math.hypot(forward,side));
  const dx=(Math.sin(p.yaw)*forward + Math.cos(p.yaw)*side)*speed;
  const dz=(-Math.cos(p.yaw)*forward + Math.sin(p.yaw)*side)*speed;
  const x=p.x, z=p.z;
  if(dx && level.canMove(x+dx,z)) p.x+=dx;
  if(dz && level.canMove(p.x,z+dz)) p.z+=dz;
  const distance=Math.hypot(p.x-x,p.z-z);
  p.walk+=distance;
  p.stride=Math.min(1,Math.max(0,p.stride + (distance>0?1:-1)*dt*9));
  level.update?.(dt);
}

// Prefer the object the player is facing over a nearby one behind them.
export function aim(p, targets) {
  let best=null;
  for(const [index,target] of targets.entries()) {
    const x=target.x-p.x, z=target.z-p.z, distance=Math.hypot(x,z);
    const delta=Math.atan2(x,-z)-p.yaw;
    const angle=Math.atan2(Math.sin(delta),Math.cos(delta));
    const ready=distance<=(target.range??1.8) && (distance<=.8 || Math.abs(angle)<Math.PI*4/9);
    const score=(ready?0:100) + distance + Math.abs(angle)*(ready?1.35:.55);
    if(!best || score<best.score) best={index,target,distance,angle,ready,score};
  }
  return best;
}
