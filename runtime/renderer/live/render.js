// Offline per-observation rendering. Only camera pixels go back to the SDK.
import {THREE as T,RoomEnvironment} from './scene-three.js';
import {atlas,mount} from './look.js';
import {createRobot} from './robot.js';
import {bindMotion} from './sync.js';

function binary(s){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s);
  return Uint8Array.from(atob(s),c=>c.charCodeAt(0));
}
function attribute([kind,dim,norm,data],inst=false){
  const ArrayType={Uint32Array,Uint16Array,Uint8Array,Int8Array,Int16Array,Int32Array,Float32Array}[kind];
  return new (inst?T.InstancedBufferAttribute:T.BufferAttribute)(new ArrayType(binary(data).buffer),dim,norm);
}
async function loadWorld(scene,id,level){
  const db=await (await fetch(id+'.view.gz')).json();
  const v=db.views[level];
  if(v.id!==id||v.level!==level)throw Error('Visual level mismatch');
  const imgs=await Promise.all(v.images.map(x=>createImageBitmap(new Blob([binary(db.images[x])],{type:'image/webp'}),{colorSpaceConversion:'none',premultiplyAlpha:'none'})));
  const textures=v.tex.map(item=>{
    const {image,offset,repeat,center,...props}=item;
    // Texture.flipY applies to canvas upload, while ImageBitmap ignores it.
    let img=imgs[image];
    if(props.flipY){
      const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
      c.getContext('2d').drawImage(img,0,0);img=c;
    }
    const t=new T.Texture(img);
    Object.assign(t,props);
    t.offset.fromArray(offset);t.repeat.fromArray(repeat);t.center.fromArray(center);
    t.anisotropy=4;t.needsUpdate=true;
    return t;
  });
  const materials=v.materials.map(({type,maps,...props})=>{
    const m=new T[type]();
    for(const [k,value] of Object.entries(props)){
      if(Array.isArray(value))m[k].fromArray(value);
      else m[k]=value;
    }
    for(const [k,i] of Object.entries(maps))m[k]=textures[i];
    return m;
  });
  const geometries=v.geom.map(key=>{
    const {attrs,indices,groups,draw}=db.geom[key],g=new T.BufferGeometry();
    for(const [name,value] of Object.entries(attrs))g.setAttribute(name,attribute(value));
    if(indices)g.setIndex(attribute(indices));
    for(const {start,count,materialIndex} of groups)g.addGroup(start,count,materialIndex);
    if(draw)g.setDrawRange(draw.start,draw.count);
    return g;
  });
  function build(r){
    let n;
    if(r.l){
      n=new T[r.l]();n.color.fromArray(r.c);n.intensity=r.i;
      if(r.ground)n.groundColor.fromArray(r.ground);
      if(r.distance!=null){n.distance=r.distance;n.decay=r.decay}
      if(r.target){n.target.position.fromArray(r.target);n.target.updateMatrixWorld()}
      if(r.shadow){
        const {bias,normalBias,radius,...planes}=r.shadow;
        Object.assign(n.shadow.camera,planes);n.shadow.camera.updateProjectionMatrix();
        Object.assign(n.shadow,{bias,normalBias,radius});n.shadow.mapSize.set(768,768);
      }
    }else if(r.g!=null){
      const g=geometries[r.g],m=Array.isArray(r.m)?r.m.map(i=>materials[i]):materials[r.m];
      if(r.inst!=null){
        n=new T.InstancedMesh(g,m,r.inst);n.instanceMatrix=attribute(r.matrix,true);
        if(r.color)n.instanceColor=attribute(r.color,true);
      }else n=r.line?new T.LineSegments(g,m):new T.Mesh(g,m);
    }else n=new T.Group();
    n.matrix.fromArray(r.tr);n.matrix.decompose(n.position,n.quaternion,n.scale);
    n.matrixAutoUpdate=!!r.arc;
    n.visible=!r.hide;n.castShadow=!!r.cast;n.receiveShadow=!!r.receive;n.renderOrder=r.order||0;
    if(r.arc)n.userData.arc=r.arc;
    for(const kid of r.kids||[])n.add(build(kid));
    return n
  }
  scene.add(build(v.root));scene.background=new T.Color().fromArray(v.background);
  scene.environmentIntensity=({RF02:.55,RF04:.45,RF06:.45,RF08:.45,RF10:.5,RF12:.32})[id];
  if(v.fog){
    const [color,near,far,density]=v.fog,c=new T.Color().fromArray(color);
    scene.fog=density?new T.FogExp2(c,density):new T.Fog(c,near,far);
  }
  return bindMotion(scene)
}
async function main(){
  const {task,model}=await (await fetch('init')).json(),[id,level]=task.split('-');
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  const gl=renderer.getContext();
  if(T.REVISION!=='180'||!renderer.extensions.has('EXT_color_buffer_float'))throw Error('WebGL2 HDR unavailable');
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.3;
  renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera();
  const [sync,light]=await Promise.all([loadWorld(scene,id,level),atlas(id,new AbortController().signal)]);
  const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer);
  scene.environment=pmrem.fromScene(room,.04,.1,100,{size:64}).texture;
  pmrem.dispose();room.dispose();
  const robot=createRobot(scene,model);
  let rendered=false,problem;
  mount(renderer,scene,id,light,()=>{rendered=true},e=>{problem=e});
  while(true){
    const request=await fetch('next',{cache:'no-store'});
    if(request.status===204)continue;
    if(!request.ok)return;
    const {seq,sim,poses,cameras}=await request.json();
    sync(sim);
    const chunks=[];
    let shadows;
    for(const {width,height,projection,pose,hidden} of cameras){
      robot(poses,hidden);
      if(shadows!==JSON.stringify(hidden))renderer.shadowMap.needsUpdate=true;
      shadows=JSON.stringify(hidden);
      camera.position.fromArray(pose);camera.quaternion.fromArray(pose,3).normalize();
      camera.fov=projection.verticalFovDeg;camera.aspect=projection.aspect;
      camera.near=projection.near;camera.far=projection.far;camera.updateProjectionMatrix();
      if(renderer.domElement.width!==width||renderer.domElement.height!==height)renderer.setSize(width,height,false);
      renderer.render(scene,camera);
      if(!rendered||problem||gl.isContextLost())throw problem||Error('Live pass inactive');
      const pixels=new Uint8Array(width*height*4);
      gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      if(gl.getError()!==gl.NO_ERROR)throw Error('Invalid WebGL frame');
      chunks.push(pixels);
    }
    const response=await fetch('frame/'+seq,{method:'POST',body:new Blob(chunks)});
    if(!response.ok)return;
  }
}
main().catch(e=>fetch('error',{method:'POST',body:String(e)+' '+String(e.stack).slice(0,750)}));
