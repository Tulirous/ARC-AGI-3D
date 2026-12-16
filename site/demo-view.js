import {THREE as T, GLTFLoader, MeshoptDecoder, RoomEnvironment} from './vendor/scene-three.js';

// Lightweight articulated figure for the follow camera. The head looks down -Z.
function makeAvatar() {
  const robot=new T.Group();
  const shell=new T.MeshStandardMaterial({color:0xf3f6fa,metalness:.27,roughness:.34});
  const joint=new T.MeshStandardMaterial({color:0x26303b,roughness:.49});
  const visor=new T.MeshStandardMaterial({color:0x101722,roughness:.16,metalness:.4});
  const trim=new T.MeshStandardMaterial({color:0x0578d5,emissive:0x006699});
  function part(parent,geometry,material,x,y,z) {
    const mesh=new T.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }
  function pivot(parent,x,y,z) {
    const node=new T.Group();
    node.position.set(x,y,z);
    parent.add(node);
    return node;
  }
  const hip=pivot(robot,0,.77,0);
  part(hip,new T.CapsuleGeometry(.13,.12,5,16),joint,0,.015,0).rotation.z=Math.PI/2;
  const torso=pivot(hip,0,.06,0);
  part(torso,new T.CylinderGeometry(.145,.12,.23,20),joint,0,.08,0);
  part(torso,new T.CapsuleGeometry(.177,.21,8,18),shell,0,.315,0).scale.set(1.18,1,.78);
  part(torso,new T.BoxGeometry(.18,.13,.05),joint,0,.33,.121);
  part(torso,new T.BoxGeometry(.115,.018,.016),trim,0,.35,.146);
  part(torso,new T.CylinderGeometry(.072,.085,.145,16),joint,0,.60,0);
  part(torso,new T.CapsuleGeometry(.123,.08,8,20),shell,0,.735,0).scale.set(1,.95,1.06);
  part(torso,new T.SphereGeometry(.129,20,16),visor,0,.733,-.057).scale.set(.91,.94,.86);
  const sides=[-1,1].map(side=>{
    const shoulder=pivot(torso,.242*side,.442,0);
    part(shoulder,new T.SphereGeometry(.079,16,12),joint,0,0,0);
    part(shoulder,new T.CapsuleGeometry(.069,.16,5,14),shell,0,-.157,0);
    const elbow=pivot(shoulder,0,-.30,0);
    part(elbow,new T.SphereGeometry(.061,14,12),joint,0,0,0);
    part(elbow,new T.CapsuleGeometry(.055,.16,5,12),shell,0,-.143,0);
    part(elbow,new T.CapsuleGeometry(.05,.06,4,12),joint,0,-.30,0);
    const thigh=pivot(hip,.112*side,0,0);
    part(thigh,new T.CapsuleGeometry(.086,.185,6,14),shell,0,-.175,0);
    const knee=pivot(thigh,0,-.346,0);
    part(knee,new T.SphereGeometry(.074,14,12),joint,0,0,0);
    part(knee,new T.CapsuleGeometry(.071,.215,5,14),shell,0,-.185,0);
    part(knee,new T.BoxGeometry(.132,.086,.25),joint,0,-.38,-.05);
    return {side,shoulder,elbow,thigh,knee};
  });
  const shade=part(robot,new T.CircleGeometry(.28,32),new T.MeshBasicMaterial({
    color:0x0b1624,transparent:true,opacity:.18,depthWrite:false}),0,.018,0);
  shade.rotation.x=-Math.PI/2;
  return {robot,pose(p,carrying){
    robot.position.set(p.x,0,p.z);
    robot.rotation.y=-p.yaw;
    const phase=p.walk*5.35;
    hip.position.y=.768-.022*p.stride*Math.abs(Math.sin(phase));
    for(const {side,shoulder,elbow,thigh,knee} of sides) {
      const swing=side*Math.sin(phase)*p.stride;
      const lift=Math.max(0,side*Math.cos(phase))*p.stride;
      thigh.rotation.x=.42*swing+.24*lift;
      knee.rotation.x=-.56*lift;
      shoulder.rotation.x=carrying?1.02:-.33*swing;
      elbow.rotation.x=carrying ? .65 : .29;
    }
  }};
}

function release(object) {
  const resources=new Set();
  object.traverse(node=>{
    if(node.geometry)resources.add(node.geometry);
    for(const material of [].concat(node.material||[])) {
      resources.add(material);
      for(const item of Object.values(material))if(item?.isTexture)resources.add(item);
    }
  });
  for(const item of resources){item.dispose();item.source?.data?.close?.();}
}

export async function loadModel(bytes) {
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf=await loader.parseAsync(bytes,'');
  gltf.scene.updateMatrixWorld(true);
  return gltf.scene;
}

export function createView(stage,pins,onLost) {
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.03;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  const canvas=renderer.domElement;
  canvas.addEventListener('webglcontextlost',onLost);
  stage.prepend(canvas);
  const scene=new T.Scene();
  scene.background=new T.Color(0xb7daef);
  const hemi=new T.HemisphereLight(0xfffaf2,0xc6d1e4,1.46);
  const sun=new T.DirectionalLight(0xfff4df,1.48);
  sun.position.set(6,12,8);
  const fill=new T.DirectionalLight(0xc5dcff,.48);
  fill.position.set(-8,6,-4);
  const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer);
  const environment=pmrem.fromScene(room,.04);
  scene.environment=environment.texture;
  scene.environmentIntensity=.58;
  room.dispose();pmrem.dispose();
  const avatar=makeAvatar();
  scene.add(avatar.robot,hemi,sun,fill);
  const camera=new T.PerspectiveCamera(68,1,.035,115);
  const pos=new T.Vector3();
  const root=new T.Group();
  scene.add(root);
  function box(w,h,d,color,x,y,z,parent=root){
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}));
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }
  let width=0,height=0;
  function draw(p,level,targets,focus) {
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h)return;
    if(w!==width||h!==height){
      width=w;height=h;
      renderer.setSize(width,height,false);
      camera.aspect=width/height;
      camera.fov=width<height?78:68;
      camera.updateProjectionMatrix();
    }
    const sx=Math.sin(p.yaw),cz=Math.cos(p.yaw);
    let back=0;
    if(p.third) {
      for(let i=1;i<=21;i++) {
        if(!level.canMove(p.x-i*.1*sx,p.z+i*.1*cz))break;
        back=i*.1;
      }
    }
    avatar.robot.visible=back>.44;
    if(avatar.robot.visible)avatar.pose(p,targets.some(v=>v.id==='place'||v.id==='counter'));
    const rise=p.third?Math.min(1.18,back*.51+.28):0;
    camera.position.set(p.x-sx*back,1.55+rise,p.z+cz*back);
    camera.rotation.set(p.pitch-(p.third ? .16 : 0),-p.yaw,0,'YXZ');
    camera.updateMatrixWorld(true);
    renderer.render(scene,camera);
    while(pins.children.length>targets.length)pins.lastChild.remove();
    targets.forEach((target,i)=>{
      let pin=pins.children[i];
      if(!pin) {
        pin=document.createElement('span');
        pin.textContent=String(i+1);
        pins.append(pin);
      }
      pos.set(target.x,target.y,target.z).project(camera);
      pin.hidden=pos.z< -1||pos.z>1||Math.abs(pos.x)>.965||Math.abs(pos.y)>.935;
      if(pin.hidden)return;
      pin.classList.toggle('current',i===focus?.index);
      pin.style.left=(pos.x+1)*50+'%';
      pin.style.top=(1-pos.y)*50+'%';
    });
  }
  function start(model,createLevel,player,t){
    root.add(model);
    return createLevel({THREE:T,model,root,player,t,box});
  }
  function clearLevel(){release(root);root.clear();pins.replaceChildren();}
  function dispose() {
    canvas.removeEventListener('webglcontextlost',onLost);
    clearLevel();
    release(avatar.robot);
    environment.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }
  return {start,draw,clearLevel,dispose};
}
export {release};
