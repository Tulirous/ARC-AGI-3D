import {THREE as T} from './scene-three.js';

const limit = (x, max) => Math.max(0, Math.min(max, x));
const tilt = s => s.devices?.['wind-whiteboard'] ?? s.whiteboardWind?.angle ?? 0;
const canopy = s => limit(s.devices?.['canopy-handle'] ?? (s.visual?.canopyOpened ? 1.2 : 0), 1.45);

// Coordinates arrive in metres, Y up. Quaternions are XYZW.
function apply(node, binding) {
  const {kind, key, lift, rest} = binding;
  const up = lift ? new T.Vector3() : null;
  switch (kind) {
    case 'object':
    case 'movable':
      return s => {
        const p = kind === 'object' ? s.objects?.[key] : s.movablePoses?.[key];
        const xz = kind === 'movable' && s.movables?.[key];
        node.visible = Boolean(p || xz);
        if (!node.visible) return;
        if (p) {
          node.position.fromArray(p);
          node.quaternion.fromArray(p, 3).normalize();
          if (up) node.position.sub(up.set(0, lift, 0).applyQuaternion(node.quaternion));
        } else {
          node.position.set(xz[0], 0, xz[1]);
          node.rotation.set(0, xz[2], 0);
        }
      };
    case 'hinge':
    case 'leaf':
      return s => {
        const offset = s.roomDoor?.hingeOffset;
        const sign = kind === 'hinge' ? 1 : -1;
        if (sign > 0) node.rotation.y = limit(s.roomDoor?.angle ?? s.devices?.['room-door'] ?? 0, Math.PI / 2);
        node.position.fromArray(rest);
        if (offset) {
          node.position.x += sign * offset[0];
          node.position.y += sign * offset[1];
          node.position.z += sign * offset[2];
        }
      };
    case 'handle':
      return s => { node.rotation.z = limit(s.roomDoor?.handleAngle ?? 0, Math.PI / 6); };
    case 'window':
      return s => {
        const rain = s.rf04Rain;
        node.rotation.y = limit(s.devices?.['hotel-window'] ?? rain?.windowAngle ??
          (rain?.windowClosed === false ? 0.4 : 0), 0.4);
      };
    case 'button':
      return s => { node.position.z = rest - limit(s.devices?.[key] ?? 0, 0.0025); };
    case 'lamp': {
      if (node.material) node.material = node.material.clone();
      return s => {
        const fault = s.refrigeratorFault;
        const phase = fault?.fridgeId === key ? fault.phase : '';
        const alarm = phase === 'active' || phase === 'failed';
        const lit = phase === 'failed' || (alarm && (s.t ?? 0) % 1 < 0.5);
        if (node.isLight) node.intensity = lit ? 0.06 : 0;
        else if (node.material) {
          const m = node.material;
          m.color.setHex(lit ? 0xff3020 : alarm ? 0x57100d : 0x66110d);
          m.emissive?.setHex(alarm ? 0xff1808 : 0);
          m.emissiveIntensity = lit ? 2.8 : alarm ? 0.02 : 0;
        }
      };
    }
    case 'dial':
      return s => {
        const value = s.devices?.[key] ?? (key === 'pressure-cooker-knob' ? s.pressureCooker?.knobAngle : null);
        if (Number.isFinite(value)) node.rotation.z = value;
      };
    case 'slide':
      return s => { node.position.z = -(s.devices?.[key] ?? 0); };
    case 'heat':
      return s => { node.visible = (s.pressureCooker?.heatOn ?? true) && !s.pressureCooker?.exploded; };
    case 'stand':
      return s => {
        const angle = tilt(s), c = Math.cos(angle), d = Math.sin(angle);
        node.position.set(rest[0], rest[1] + 0.03*(1-c) + 0.075*d, rest[2] + 0.075*(1-c) - 0.03*d);
        node.rotation.set(angle, 0, 0);
      };
    case 'drawing':
      return s => {
        node.visible = Math.abs(tilt(s)) < 0.04 &&
          !['falling', 'fallen', 'raising'].includes(s.whiteboardWind?.phase);
      };
    case 'canopy':
      return s => { node.scale.z = 0.08 + 0.92*limit(canopy(s)/1.2, 1); };
    case 'canopyLever':
      return s => { node.rotation.set(0, 0, canopy(s)); };
    case 'burner':
    case 'fire':
    case 'rain':
    case 'steam':
      return effect(node, binding);
    default: throw new Error('Unsupported motion channel ' + kind);
  }
}

export function bindMotion(scene) {
  const bound = [];
  scene.traverse(node => { if (node.userData.arc) bound.push(node); });
  const updates = bound.map(node => {
    const update = apply(node, node.userData.arc);
    return sim => {
      update(sim);
      node.updateMatrix();
    };
  });
  return sim => { for (const update of updates) update(sim); };
}

// Time-based, purely visual cues. No interactions or physics are simulated here.
function effect(parent, binding) {
  const {kind, point} = binding;
  const group = new T.Group();
  if (point) group.position.fromArray(point);
  parent.add(group);
  group.visible = false;
  if (kind === 'rain') {
    const n = 180, xyz = new T.BufferAttribute(new Float32Array(n*6),3);
    const geometry = new T.BufferGeometry().setAttribute('position',xyz);
    const rain = new T.LineSegments(geometry, new T.LineBasicMaterial({
      color:0xc0dff0, transparent:true, opacity:0.65, depthWrite:false
    }));
    rain.frustumCulled = false;
    group.add(rain);
    return s => {
      group.visible = s.rf04Rain?.phase === 'active' && s.rf04Rain.windowClosed === false;
      if (!group.visible) return;
      for (let i=0; i<n; i++) {
        const life = ((s.t ?? 0)*(0.95 + (i%9)*0.04) + i*0.618034)%1;
        const u = Math.max(0, (life-0.26)/0.74);
        const x = 2.58 + (0.5 + 0.45*Math.sin(i*2.2)-2.58)*u;
        const y = 1.28 + 0.9*(i*0.429%1);
        const z = life < 0.26 ? -5.35 + life*3 : -4.57 + u*(1.13 + 0.5*Math.cos(i*1.7));
        const h = y + (0.70-y)*u + 0.18*Math.max(0,1-life/0.26);
        xyz.setXYZ(2*i,x,h,z);
        xyz.setXYZ(2*i+1,x-0.058*(u>0),h-0.027,z+0.029);
      }
      xyz.needsUpdate = true;
    };
  }
  if (kind === 'steam') {
    group.position.y = 0.07;
    const vapor = new T.SphereGeometry(1,8,6);
    for (let i=0; i<15; i++) {
      const cloud = new T.Mesh(vapor,new T.MeshBasicMaterial({
        color:0xf6f9ff, transparent:true, opacity:0.18, depthWrite:false
      }));
      group.add(cloud);
    }
    return s => {
      group.visible = s.pressureCooker?.phase === 'active' && Boolean(s.pressureCooker.heatOn);
      if (!group.visible) return;
      group.children.forEach((cloud,i) => {
        const age = ((s.t ?? 0)*0.8+i/15)%1;
        cloud.position.set(0.04*age*Math.sin(i*4.7+(s.t ?? 0)),age*0.25,age*age*0.2);
        cloud.scale.setScalar(0.01 + age*0.055);
        cloud.material.opacity = 0.23*(1-age);
      });
    };
  }
  const blue = kind === 'burner';
  const geometry = new T.ConeGeometry(1,1,8).translate(0,0.5,0);
  const material = new T.MeshBasicMaterial({color:blue ? 0x338aff : 0xff842b,
    transparent:true, opacity:0.8, depthWrite:false, toneMapped:false});
  const count = blue ? 32 : 13;
  const jets = new T.InstancedMesh(geometry,material,count);
  jets.frustumCulled = false;
  group.add(jets);
  const temp = new T.Object3D();
  return s => {
    group.visible = blue
      ? s.devices?.['stove-knob'] > Math.PI/4 && s.devices?.['gas-valve'] < Math.PI/4
      : ['active','failed'].includes(s.fireEmergency?.phase);
    if (!group.visible) return;
    for (let i=0; i<count; i++) {
      const a = 2*Math.PI*i/count;
      const radius = blue ? 0.053 : 0.034 + 0.036*(i%3);
      temp.position.set(radius*Math.cos(a),0,radius*Math.sin(a));
      const width = blue ? 0.0065 : 0.068;
      const height = (blue ? 0.046 : 0.47)*(1 + 0.32*Math.sin((s.t ?? 0)*13 + i*2.39));
      temp.scale.set(width,height,width);
      temp.rotation.z = blue ? -0.27*Math.cos(a) : 0.14*Math.sin((s.t ?? 0)*6 + i);
      temp.updateMatrix();
      jets.setMatrixAt(i,temp.matrix);
    }
    jets.instanceMatrix.needsUpdate = true;
  };
}
