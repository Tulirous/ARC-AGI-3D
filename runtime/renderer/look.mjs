// Live camera version of juyi404's browser rendering pass, d65075c.
// No game camera, simulation state or geometry is replaced.
import {WebGLRenderTarget, DepthTexture, Texture, Vector2, Vector3, Vector4, Matrix3, BufferGeometry,
  Float32BufferAttribute, Mesh, ShaderMaterial, Color, RGBFormat, UnsignedInt101111Type,
  UnsignedIntType, LinearFilter, PCFSoftShadowMap} from 'three-core';
import fragmentShader from './shader.mjs';

// Bounds of the approved visual exports used to compute each sky atlas (Three world coordinates).
const fields={
  RF01:[-10.05,-8.00043,10.05,4.59998,8.00043], RF02:[-8.02023,-6.50006,8.02435,3.60991,6.52001],
  RF03:[-9.65299,-7.42027,9.49999,2.57916,7.30506], RF04:[-4.35,-5.55,4.35,2.86006,9.04998],
  RF05:[-5.405,-4.08506,5.405,2.78518,4.00623], RF06:[-5.20874,-3.50005,5.2,3,3.50005],
  RF07:[-13.3,-9.30001,13.3,3.39989,12.60004], RF08:[-4.205,-3.40004,4.205,2.8,6.98],
  RF09:[-7.095,-5.09501,7.15,2.79992,5.09501], RF10:[-17.12108,-24.50911,17.22702,8.23696,24.61294],
  RF11:[-22,-18.99988,22.46281,4.8011,20.99988], RF12:[-10,-11.15,10,5.67311,8.38124]
};
export async function atlas(id,signal) {
  if(!Object.hasOwn(fields,id))throw Error('Unknown scene');
  const res=await fetch(new URL(id.toLowerCase()+'.png',import.meta.url),{signal});
  if(!res.ok)throw Error('Missing light atlas');
  const img=await createImageBitmap(await res.blob(),{colorSpaceConversion:'none'});
  if(signal.aborted){img.close();signal.throwIfAborted()}
  const t=new Texture(img);
  t.flipY=false;t.generateMipmaps=false;t.minFilter=LinearFilter;t.needsUpdate=true;
  return t;
}
export function mount(renderer,scene,id,light,active,failed){
  if(!renderer.extensions.has('EXT_color_buffer_float'))throw Error('HDR unavailable');
  const outside=['RF01','RF10','RF11','RF12'].includes(id);
  const [x,z,xx,y,zz]=fields[id];
  const value=v=>({value:v});
  const u={
    hdr:value(null),depth:value(null),skyAtlas:value(light),fieldOrigin:value(new Vector3(x,0,z)),
    fieldScale:value(new Vector3(1/(xx-x),1/y,1/(zz-z))),sourceSize:value(new Vector2()),
    region:value(new Vector2(1,1)),clipPlanes:value(new Vector2()),rayScale:value(new Vector2()),
    up:value(new Vector3()),cameraBasis:value(new Matrix3()),outside:value(outside),
    interior:value(!outside||id==='RF12')
  };
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const screen=new Mesh(geometry,new ShaderMaterial({
    depthWrite:false,depthTest:false,uniforms:u,fragmentShader,
    vertexShader:'varying vec2 screen; void main(){screen=.5+.5*position.xy;gl_Position=vec4(position,1.);}'
  }));
  screen.frustumCulled=false;
  const sizes=new Map(),viewport=new Vector4(),scissor=new Vector4();
  const gl=renderer.getContext();
  const samplesFor=format=>Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)||[]);
  const depthCounts=samplesFor(gl.DEPTH_COMPONENT24);
  const samples=gl.getContextAttributes()?.antialias ?
    samplesFor(gl.R11F_G11F_B10F).filter(n=>n>=2&&n<=4&&depthCounts.includes(n)).sort()[0]||0 : 0;
  let pixels=0;
  function targetFor(w,h){
    // Identically sized panels share a transient target. No previous camera or frame is sampled.
    const key=w+'x'+h;
    if(sizes.has(key)){
      const recent=sizes.get(key);sizes.delete(key);sizes.set(key,recent);return recent;
    }
    while(sizes.size && (sizes.size>=6 || pixels+w*h>4800000)){
      const [name,old]=sizes.entries().next().value;
      pixels-=old.width*old.height;old.dispose();sizes.delete(name);
    }
    const target=new WebGLRenderTarget(w,h,{format:RGBFormat,type:UnsignedInt101111Type,samples:w*h<1500000?samples:0,
      depthTexture:new DepthTexture(w,h,UnsignedIntType)});
    pixels+=w*h;sizes.set(key,target);
    return target;
  }
  const draw=renderer.render;
  let busy=false,disposed=false,reported=false,first=true;
  const sky=new Color(0xd5e9ff),ground=new Color(0xe2c6a6),sun=new Color(outside?0xffe7bf:0xffead0);
  const lamps=[];
  // Adapt the source daylight palette to installed lamps. Preserve on/off states, animated
  // intensities, existing shadow frusta and all emergency lights.
  scene.traverse(node=>{
    if(node.isHemisphereLight||node.isDirectionalLight&&node.castShadow)
      lamps.push({node,color:node.color.clone(),base:node.groundColor?.clone()});
  });
  function pass(camera){
    renderer.getViewport(viewport);renderer.getScissor(scissor);
    const ratio=renderer.getPixelRatio();
    const w=Math.round(viewport.z*ratio),h=Math.round(viewport.w*ratio);
    if(!w||!h)return;
    const scale=Math.min(1,Math.sqrt(2500000/(w*h)));
    const target=targetFor(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)));
    const exposure=renderer.toneMappingExposure,clear=renderer.autoClear;
    const shadows=renderer.shadowMap.type,env=scene.environmentIntensity;
    const debug=renderer.debug,oldError=debug?.onShaderError;
    let shaderFailed=false;
    if(first&&debug)debug.onShaderError=(...args)=>{shaderFailed=true;oldError?.(...args)};
    try{
      for(const {node,color,base} of lamps){
        color.copy(node.color);node.color.lerp(base?sky:sun,.68);
        if(base){base.copy(node.groundColor);node.groundColor.lerp(ground,.55)}
      }
      scene.environmentIntensity=env*.87;
      renderer.shadowMap.type=PCFSoftShadowMap;
      renderer.setRenderTarget(target);
      if(first){
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete HDR target');
      }
      renderer.autoClear=true;
      draw.call(renderer,scene,camera);
      renderer.setRenderTarget(null);
      renderer.setViewport(viewport);renderer.setScissor(scissor);
      renderer.autoClear=false;
      renderer.toneMappingExposure=exposure*(outside ? .86 : id==='RF02' ? .78 : .90);
      const basis=camera.matrixWorld.elements,p=camera.projectionMatrix.elements;
      u.hdr.value=target.texture;u.depth.value=target.depthTexture;
      u.sourceSize.value.set(target.width,target.height);u.clipPlanes.value.set(camera.near,camera.far);
      u.rayScale.value.set(1/p[0],1/p[5]);u.up.value.set(basis[1],basis[5],basis[9]);
      u.cameraBasis.value.setFromMatrix4(camera.matrixWorld);
      // A shared material can see successive cameras with identical matrices.
      screen.material.uniformsNeedUpdate=true;
      draw.call(renderer,screen,camera);
      if(shaderFailed)throw Error('Live shader failed to compile');
      first=false;
    }finally{
      if(renderer.getRenderTarget()){
        renderer.setRenderTarget(null);
        renderer.setViewport(viewport);renderer.setScissor(scissor);
      }
      if(debug)debug.onShaderError=oldError;
      renderer.autoClear=clear;renderer.shadowMap.type=shadows;
      renderer.toneMappingExposure=exposure;scene.environmentIntensity=env;
      for(const {node,color,base} of lamps){node.color.copy(color);if(base)node.groundColor.copy(base)}
    }
  }
  function wrapped(model,camera){
    if(busy||disposed||model!==scene||!camera?.isPerspectiveCamera||renderer.getRenderTarget()||
       renderer.xr?.isPresenting||renderer.getContext().isContextLost())return draw.apply(this,arguments);
    busy=true;
    try{
      pass(camera);
      if(!reported&&!first){reported=true;active()}
    }catch(error){
      dispose();failed(error);
      return draw.apply(this,arguments);
    }finally{busy=false}
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    if(renderer.render===wrapped)renderer.render=draw;
    for(const t of sizes.values())t.dispose();
    sizes.clear();geometry.dispose();screen.material.dispose();
    renderer.domElement.removeEventListener('webglcontextlost',lost);
    renderer.shadowMap.needsUpdate=true;
  }
  function lost(){dispose();failed(Error('WebGL context lost'))}
  renderer.domElement.addEventListener('webglcontextlost',lost);
  renderer.render=wrapped;
  renderer.shadowMap.needsUpdate=true;
  return dispose;
}
