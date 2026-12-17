// Caps apply to the drawing buffer, not the CSS layout. A high-DPI screen
// must not silently multiply fullscreen allocations by 4–9.
const profiles = {
  eco:      {pixels:420000,  dpr:1.0, fps:30, shadow:768,  environment:64,  textures:22, film:false},
  balanced: {pixels:1450000, dpr:1.5, fps:60, shadow:1024, environment:128, textures:56, film:true},
  detail:   {pixels:2500000, dpr:2.0, fps:60, shadow:2048, environment:128, textures:96, film:true}
};

export function qualityFor(choice, {touch, small, memory, cores, saveData}) {
  const limited = touch || small || saveData || (memory > 0 && memory <= 4) || (cores > 0 && cores <= 4);
  return profiles[choice] ?? (limited ? profiles.eco : profiles.balanced);
}

// Use the same sampling grid for all camera poses, including the first drag
// frame. A change in projection must never change texture mip selection by
// also changing the pixel density.
export function drawingSize(width, height, dpr, profile) {
  const density = profile.film ? Math.max(dpr, profile.dpr === 2 ? 2 : 1.25) : dpr;
  const ratio = Math.min(density, profile.dpr, Math.sqrt(profile.pixels / (width * height)));
  return [Math.max(1, Math.floor(width * ratio)), Math.max(1, Math.floor(height * ratio))];
}

// Carry fractional refresh intervals forward on high-refresh displays.
// Drop missed slots instead of queuing catch-up frames after a stall.
export class MotionBudget {
  next = 0;

  due(time, fps) {
    if (time + .5 < this.next) return false;
    const step = 1000 / fps;
    this.next = (this.next && time - this.next < step ? this.next : time) + step;
    return true;
  }
}

// Cost includes RGBA8 mipmaps. Keep labels and albedo sharp for as long
// as possible. Downsample auxiliary maps first, before GPU upload.
export function texturePlan(images, limitMiB) {
  const limit = limitMiB * 1024 * 1024;
  const plan = images.map(({width,height,color}) => ({width,height,color}));
  const bytes = item => item.width * item.height * 4 * 4 / 3;
  let cost = plan.reduce((total,item) => total + bytes(item), 0);
  for (const cap of [384,256,192,128]) {
    for (const color of [false,true]) {
      if (cost <= limit) return plan;
      for (const item of plan) {
        const side = Math.max(item.width, item.height);
        if (item.color !== color || side <= cap) continue;
        cost -= bytes(item);
        item.width = Math.max(1,Math.round(item.width * cap / side));
        item.height = Math.max(1,Math.round(item.height * cap / side));
        cost += bytes(item);
      }
    }
  }
  return plan;
}
