// Browser practice in the published parcel station. These short codes are fictional.
export function createLevel({THREE:T, model, root, player, t, box}) {
  const spawn = {x:1.7, z:-4.65, yaw:0};

  function print(text, aspect, background, ink='#fff') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = Math.round(512/aspect);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = background;
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = text.split('\n');
    const spacing = canvas.height / lines.length;
    ctx.font = 'bold ' + Math.round(spacing*.66) + 'px system-ui, sans-serif';
    lines.forEach((line,i) => ctx.fillText(line,256,(i+.5)*spacing,470));
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    return new T.MeshBasicMaterial({map,toneMapped:false});
  }

  // The station GLB has Chinese text baked into separate sign meshes.
  // Reuse their exact placement and UVs without editing any shared material.
  if (typeof document !== 'undefined' && t('en','zh') === 'en') {
    const signs = [
      [3,'OPEN 9:00–21:00',4.6], [31,'PICKUP',5.6], [42,'PARCEL STATION\n9:00–21:00\nCollect within 3 days',1.3],
      [47,'NOV\n13\nFRI',.9,'#b62a31'], [67,'PARCEL STATION',5.2,'#176843'], [68,'CCTV',1.5,'#273144'],
      [70,'RETURNS',3.5,'#ba510e'], [72,'PICKUP',3], [73,'PICKUP      PICKUP      PICKUP',22],
      [79,'NOV 11',4], [84,'NOV 13',4], [87,'NOV 12',4],
      [138,'PICKUP',3.55], [139,'RETURNS',2.5,'#ba510e']
    ];
    for (const [index,text,aspect,color] of signs) {
      const face = model.children[index];
      if (!face?.isMesh) continue;
      const translated = face.clone();
      translated.material = print(text,aspect,color || '#1a518b');
      face.visible = false;
      root.add(translated);
    }
  }

  function parcel(code,x,y,slot) {
    const group = new T.Group();
    // The middle carton already exists in the model and only needs its sticker.
    const movable = slot!=null;
    group.position.set(x,y,movable ? -5.79 : -5.83);
    root.add(group);
    if (movable) {
      box(.37,.24,.30,0xc9925a,0,.12,0,group);
      box(.075,.243,.303,0x187168,0,.12,0,group);
      box(.51,.008,.42,0x38b7a9,slot,.784,-3.32);
    }
    if (typeof document !== 'undefined') {
      const label = print(code,3,'#fffdf6','#153042');
      const sticker = new T.PlaneGeometry(.325,.11);
      for (const side of [-1,1]) {
        const face = new T.Mesh(sticker,label);
        face.position.set(0,.12,.153*side);
        face.rotation.y = side === 1 ? 0 : Math.PI;
        group.add(face);
      }
      const top = new T.Mesh(sticker,label);
      top.position.y = movable ? .243 : .228;
      top.rotation.x = -Math.PI/2;
      group.add(top);
    }
    return {code,group,slot,x,y,delivered:false};
  }

  // Two open bays on the first rack, plus one other parcel to check against the list.
  const parcels = [parcel('A4-72',1.725,1.252,1.3),parcel('A1-36',-1.725,.782,.08),parcel('A2-54',-.5,1.25,null)];
  let held = null, motion = null;
  const missing = () => parcels.filter(p=>p.slot!=null && !p.delivered);
  const done = () => !held && missing().length === 0;
  const goal = t('Bring A4-72 and A1-36 to the pickup counter.','把 A4-72 和 A1-36 两件包裹送到取件台。');

  function hint() {
    const remaining = missing();
    if (!remaining.length) return t('2/2 · Both parcels delivered.','2/2 · 两件包裹均已送达。');
    const progress = (2-remaining.length) + '/2 · ';
    if (held) return progress + t('Place '+held.code+' on the marked counter mat.', '将 '+held.code+' 放在取件台标记处。');
    const list = remaining.map(p=>p.code).join(t(' or ',' 或 '));
    return progress + t('Find '+list+' on rack A.', '在 A 架找 '+list+'。');
  }

  function canMove(x,z) {
    if (!(x>-3.73 && x<4.73 && z>-10.73 && z<-.33)) return false;
    if (x< -3.25 && z> -3.45 && z< -1.75) return false;
    if (x>4.15 && z> -8.85 && z< -6.15) return false;
    if (x> -1.05 && x<2.05 && z> -3.85 && z< -2.75) return false;
    return Math.abs(x)>2.25 || [-5.8,-8.2,-10.6].every(row=>Math.abs(z-row)>.45);
  }

  function targets() {
    if (done() || motion) return [];
    if (held) return [{id:'counter',x:held.slot,y:1.15,z:-3.32,range:1.42,
      label:t('Place '+held.code,'放下 '+held.code)}];
    return parcels.filter(p=>!p.delivered).map(p=>({
      id:p.code,x:p.x,y:p.y+.333,z:-5.57,range:1.25,
      label:t('Pick up '+p.code,'拿取 '+p.code)
    }));
  }

  function update(dt) {
    if (!held) return;
    const node = held.group;
    let progress = 1;
    if (motion) {
      motion.time = Math.min(1,motion.time + dt/.32);
      const a = motion.time, u = a*a*(3-2*a);
      if (motion.placing) {
        // Carry the parcel over the rim and lower it only once it is over its mat.
        const across = Math.min(1,u*1.5);
        node.position.set(
          motion.x+(held.slot-motion.x)*across,
          1.01+.12*Math.sin(Math.PI*u)-.222*Math.max(0,u*3-2),
          motion.z+(-3.32-motion.z)*across
        );
        node.rotation.y = motion.angle + motion.turn*u;
        if (a===1) {
          held.delivered = true;
          held = motion = null;
        }
        return;
      }
      // Pull straight out of the bay before lifting and turning.
      if (u<.5) {
        node.position.z = -5.79 + .86*u;
        return;
      }
      progress = 2*u-1;
      if (a===1) motion = null;
    }
    const dx = Math.sin(player.yaw), dz = -Math.cos(player.yaw);
    // Draw the parcel closer when the player faces a rack or a wall.
    let reach = .55;
    while (reach>.01 && !canMove(player.x+reach*dx,player.z+reach*dz)) reach-=.05;
    node.position.set(player.x+reach*dx,1.01,player.z+reach*dz);
    node.rotation.y = Math.atan2(-dx,-dz);
    if (motion) {
      node.position.lerp(motion.edge,1-progress);
      node.rotation.y *= progress;
    }
  }

  function interact(target) {
    const active = targets().find(item=>item.id===target?.id);
    if (!active || Math.hypot(player.x-active.x,player.z-active.z)>active.range) return t('Move closer.','请再靠近一点。');
    if (held) {
      const {x,z} = held.group.position;
      const angle = held.group.rotation.y;
      motion = {time:0,placing:true,x,z,angle,turn:Math.round(angle/Math.PI)*Math.PI-angle};
      return t('Placing '+held.code+' on the counter.', '正在放下 '+held.code+'。');
    }
    if (player.z< -5.6) return t('Go to the front of rack A.','请绕到 A 架正面。');
    const item = parcels.find(p=>p.code===active.id);
    if (item.slot==null) return t('Wrong code. Check the pickup list.','取件码不符，请核对清单。');
    held = item;
    motion = {time:0,edge:new T.Vector3(item.x,item.y,-5.36)};
    return t('Picked up '+item.code+'. Turn toward the counter.','已拿起 '+item.code+'，请转向取件台。');
  }

  return {spawn,goal,hint,done,canMove,targets,interact,update,animating:()=>Boolean(motion)};
}
