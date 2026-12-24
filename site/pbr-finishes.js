// Extra microstructure in metres. All original task albedos, metal/roughness
// maps, transparency, render order and geometry remain under host control.
const profiles = {
  // repeat X/Y, roughness, slope, diffuse variation, metalness, response mix
  aggregate: [1.21,1.21,.79,.24,.145,0,.36],
  oak:       [.49,5.5,.38,.105,.116,0,.66],
  wood:      [.93,7.7,.41,.092,.085,0,.48],
  carpet:    [3.7,4.4,.94,.23,.134,0,.64],
  dry:       [2.3,2.3,.85,.12,.066,0,.50],
  matteOak:  [.66,5.9,.735,.105,.136,0,.54],
  limestone: [1.6,1.6,.625,.093,.081,0,.48],
  sports:    [3.2,3.2,.93,.20,.11,0,.21],
  resin:     [1.9,1.9,.43,.091,.065,0,.54],
  ceramic:   [1.6,1.6,.34,.071,.056,0,.64],
  vinyl:     [2.1,2.1,.43,.085,.057,0,.55],
  acrylic:   [1.78,1.78,.72,.22,.152,0,.52],
  plaster:   [2.2,2.2,.82,.16,.096,0,.63],
  paper:     [3.2,6.1,.84,.13,.096,0,.64],
  linen:     [7.4,7.4,.91,.20,.104,0,.57],
  steel:     [1.7,23,.275,.072,.037,.88,.49],
  alloy:     [2.9,12,.365,.068,.031,.65,.49],
  tyre:      [5.7,6.1,.88,.144,.051,0,.75],
  enamel:    [4.8,4.8,.29,.047,.023,.04,.76],
  optic:     [1,1,.12,.003,.0,.065,.76],
  plastic:   [4.3,4.3,.425,.073,.04,.02,.45],
  people:    [6.8,6.8,.78,.097,.06,0,.22],
  glazed:    [1,1,.105,.006,.0,.03,.39],
  textured:  [2.4,2.4,.51,.076,.052,0,.105],
  mixed:     [3.1,3.1,.54,.072,.032,0,.087]
};
const deck = {RF01:'aggregate',RF02:'oak',RF03:'ceramic',RF04:'oak',RF05:'dry',RF06:'resin',
  RF07:'carpet',RF08:'ceramic',RF09:'vinyl',RF10:'acrylic',RF11:'aggregate',RF12:'ceramic'};

// Tileable multi-scale noise. RG stores signed surface slopes, B is
// large-scale roughness variation, A the fine grain. All are linear data.
function makeGrain(T) {
  const n=256, bytes=new Uint8ClampedArray(n*n*4);
  let state=31687;
  const random=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/2147483648-1;
  const field=(s)=>{
    const samples=Float32Array.from({length:s*s},random);
    return (x,y)=>{
      x*=s/n;y*=s/n;
      const i=x|0,j=y|0,k=(i+1)%s,l=(j+1)%s;
      let a=x-i,b=y-j;a*=a*(3-2*a);b*=b*(3-2*b);
      return (samples[i+j*s]*(1-a)+samples[k+j*s]*a)*(1-b)+(samples[i+l*s]*(1-a)+samples[k+l*s]*a)*b;
    };
  };
  const broad=field(4),patch=field(13),pore=field(53),tiny=field(113);
  const heights=new Float32Array(n*n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x, a=broad(x,y),b=patch(x,y),c=pore(x,y),d=tiny(x,y),e=random();
    heights[i]=.88*b+.66*c+.51*d+.19*e;
    bytes[4*i+2]=127.5+83*a+60*b+36*c+23*d;
    bytes[4*i+3]=127.5+41*a+53*b+63*c+46*d+30*e;
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x;
    bytes[4*i]=127.5+113*(heights[y*n+(x+1)%n]-heights[y*n+(x+n-1)%n]);
    bytes[4*i+1]=127.5+113*(heights[x+n*((y+1)%n)]-heights[x+n*((y+n-1)%n)]);
  }
  const t=new T.DataTexture(new Uint8Array(bytes.buffer),n,n);
  t.name='ARC surface grain';t.wrapS=t.wrapT=T.RepeatWrapping;
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
  t.generateMipmaps=true;t.anisotropy=2;t.needsUpdate=true;
  return t;
}

function classify(obj,m,id) {
  const name=((m.name||'')+' '+(obj.name||'')+' '+(obj.parent?.name||'')).toLowerCase();
  if (/decal|overlay|placard|sticker|water|spill|liquid|steam|puddle|smoke|fire-|rain|sprite|led[-_ ]|emergency|glow|hazard|poster|screen|display|label|marking|parking|tape|sign[-_ ]/.test(name))return;
  if (m.userData?.rf12Printed || m.emissiveMap || m.emissive?.getHex() || m.alphaTest>0 || m.alphaMap)return;
  if (m.transparent||m.transmission)return m.roughness<.24&&m.opacity>.05&&!m.map?'glazed':null;
  if (obj.isSkinnedMesh || /hri[-_]|human|person|pedestrian/.test(name))return 'people';
  if (/g1_|_link\b|_link__|robot[-_]|robotics|pelvis|dex3|quanta|aloha/.test(name)){
    if(/sensor|lens|visor|camera/.test(name))return 'optic';
    if(/sole|tyre|tread|pad[-_]|rubber/.test(name))return 'tyre';
    return m.color.r>.38?'enamel':'alloy';
  }
  if (id==='RF05'&&/floor|underlay|limestone|grout|natural oak/.test(name)){
    if(/rug/.test(name))return 'carpet';
    if(/oak/.test(name))return 'matteOak';
    if(/limestone/.test(name))return 'limestone';
    return 'dry';
  }
  if (id==='RF03'&&/stone-tile|bath-tile/.test(name))return 'ceramic';
  if (id==='RF03'&&/oak-floor/.test(name))return 'oak';
  if (id==='RF08'&&/base_|upper_|backboard/.test(name)&& !/handle|_top/.test(name)&&m.map)return 'wood';
  if (/lobby-floor/.test(name))return 'limestone';
  if (/acrylic/.test(name))return 'acrylic';
  if (/lawn/.test(name))return 'sports';
  if (/towel|fabric|linen|cloth|duvet|mattress|cushion|pillow|blanket|curtain|drape|upholstery/.test(name))return 'linen';
  if (/corrugat|cardboard|carton|parcel[-_ ]|paper[-_ ]/.test(name))return 'paper';
  if (/tyre|rubber|tread/.test(name))return 'tyre';
  if (/steel|alumin|chrome|stainless/.test(name))return 'steel';
  if (/carpet|rugfactory/.test(name))return 'carpet';
  if (/bathroom-floor|bathfloor|floor-tile|porcelain/.test(name))return 'ceramic';
  if (/asphalt|pavement|concrete|sidewalk|runoff/.test(name))return 'aggregate';
  if (/oak|walnut|wood|veneer|timber/.test(name))return 'wood';
  if (/[-_ ]floor\b|^floor\b|floor_|court.acrylic/.test(name)&& !/lamp|basket|tray|crate/.test(name))return deck[id];
  if (/wall[-_ ]|plaster|wallpaper/.test(name)&&!m.metalnessMap&&m.metalness<.1&&m.roughness>.6)return id==='RF08'?'ceramic':'plaster';

  // Public static exports have anonymous, merged primitives. Classify broad
  // slabs by metric extent and height, never by child order or material ID.
  const g=obj.geometry,b=g.boundingBox;
  if (b && !obj.isInstancedMesh && !g.attributes?.finish){
    const w=Math.abs((b.max.x-b.min.x)*obj.scale.x),h=Math.abs((b.max.y-b.min.y)*obj.scale.y),d=Math.abs((b.max.z-b.min.z)*obj.scale.z);
    const y=obj.position.y+(b.max.y+b.min.y)*obj.scale.y*.5;
    if(w>1.75&&d>1.75&&h<.26&&Math.abs(y)<.14&&m.metalness<.12&&m.roughness>.25){
      if(id==='RF02'&&!m.map)return 'mixed'; // skirting and floor markings
      if(id==='RF03'){
        if(!m.map)return 'carpet';
        return m.roughness>.54?'oak':'ceramic';
      }
      if(id==='RF04'){
        if(!m.map)return 'mixed';
        return m.roughness>.91?'carpet':w<3.5?'ceramic':'oak';
      }
      if(id==='RF05'){
        if(m.roughness>.91)return 'carpet';
        if(m.map)return m.roughness>.685?'matteOak':'limestone';
        return 'dry';
      }
      if(id==='RF07'&&!m.map)return obj.position.z>9?'limestone':'mixed';
      if(id==='RF12')return !m.map?'mixed':obj.position.z>0?'aggregate':'ceramic';
      if(id==='RF10'&&w>22)return w>25?'sports':'aggregate';
      return deck[id];
    }
    if(!['RF01','RF10','RF11'].includes(id)&&h>2.15&&Math.max(w,d)>4.1&&m.roughness>.67&&m.metalness<.05&&!m.metalnessMap)
      return id==='RF08'?'ceramic':'plaster';
  }
  if(m.metalnessMap||m.roughnessMap)return 'textured';
  if(m.metalness>.65)return 'steel';
  if(m.metalness>.39)return 'alloy';
  if(g.attributes?.finish)return 'mixed';
  if(m.roughness>.84&&m.map&&(id==='RF03'||id==='RF04'))return 'linen';
  if(m.roughness>.66&&m.color.r>m.color.b*1.45&&['RF02','RF03','RF04','RF07','RF08'].includes(id))return 'wood';
  return m.map?'textured':m.roughness<.62?'plastic':'mixed';
}

// In these two exports the source tile image contains exactly two or
// three cells per repeat. Derive a recessed joint from that same UV instead
// of overlaying another grid. Filter it down to zero when subpixel.
const joints=`
  #if defined(USE_MAP)
    vec2 arcTile=vMapUv*arcCells;
    vec2 arcLine=abs(fract(arcTile+.5)-.5);
    vec2 arcFoot=max(fwidth(arcTile),vec2(.0001));
    vec2 arcMask=(1.-smoothstep(vec2(.0),vec2(.021)+arcFoot,arcLine))*
        clamp(vec2(.019)/arcFoot,0.,1.);
    float arcSeam=max(arcMask.x,arcMask.y);
    vec3 arcSlopeTile=vec3(dFdx(arcSeam),dFdy(arcSeam),0.);
    normal=normalize(normal+.285*(arcSlopeTile-normal*dot(normal,arcSlopeTile)));
    roughnessFactor=mix(roughnessFactor,.86,arcSeam);
  #endif
`;
const declarations=`
  varying vec3 vArcFinish;
  uniform sampler2D arcGrain;
  uniform vec4 arcResponse;
  uniform float arcCells;
  uniform vec4 arcScale;
`;
const sample=`
  // A local projection keeps grain attached when a chair or tool moves.
  // Cross derivatives choose a plane even without UVs or tangent vectors.
  vec3 arcX=dFdx(vArcFinish), arcY=dFdy(vArcFinish);
  vec3 arcFace=abs(cross(arcX,arcY));
  vec2 arcUV=arcFace.y>=max(arcFace.x,arcFace.z)?vArcFinish.xz:
    (arcFace.x>arcFace.z?vArcFinish.zy:vArcFinish.xy);
  arcUV*=arcScale.xy;
  vec4 arcFine=texture2D(arcGrain,arcUV)-.5;
  vec4 arcBroad=texture2D(arcGrain,arcUV*.291+vec2(.618,.38))-.5;
  vec2 arcDx=dFdx(arcUV), arcDy=dFdy(arcUV);
  vec2 arcSlope=arcFine.rg+arcBroad.rg*.37;
  vec3 arcGrad=vec3(dot(arcSlope,arcDx)/max(length(arcDx),1.e-5),
                    dot(arcSlope,arcDy)/max(length(arcDy),1.e-5),0.);
  normal=normalize(normal+arcResponse.y*(arcGrad-normal*dot(arcGrad,normal)));
  float arcMix=arcScale.w;
  roughnessFactor=clamp(mix(roughnessFactor,arcResponse.x,arcMix)+
    (arcFine.b+.55*arcBroad.b)*arcScale.z,.052,1.);
  metalnessFactor=mix(metalnessFactor,arcResponse.w,arcMix);
  diffuseColor.rgb*=1.+(arcFine.a+1.15*arcBroad.a)*arcResponse.z;
`;

export function finishScene(scene,id,THREE){
  const counts={},live=new Map();
  let closed=false,grain;
  function apply(obj,m){
    if(!m?.isMeshStandardMaterial || live.has(m) || !obj.geometry?.attributes?.position)return;
    const kind=classify(obj,m,id);
    if(!kind)return;
    grain ||= makeGrain(THREE);
    const [x,y,r,slope,tone,metal,strength]=profiles[kind];
    const mapped=!!(m.metalnessMap||m.roughnessMap||obj.geometry.attributes.finish);
    const low=kind==='glazed'||kind==='optic';
    const cells=(kind==='ceramic'&&m.map)?(id==='RF03'?2:id==='RF12'?3:0):0;
    const response=new Float32Array([r,slope*(m.normalMap ? .74 : 1.28),tone*1.47,metal]);
    const scale=new Float32Array([x,y,low ? .016 : mapped ? .112 : .182,mapped ? 0 : strength]);
    const previous=m.onBeforeCompile,cache=m.customProgramCacheKey,base=cache.call(m);
    function finish(shader,renderer){
      previous.call(this,shader,renderer);
      if(!shader.vertexShader.includes('#include <begin_vertex>')||!shader.fragmentShader.includes('#include <normal_fragment_maps>'))return;
      shader.uniforms.arcGrain={value:grain};
      shader.uniforms.arcResponse={value:response};
      shader.uniforms.arcScale={value:scale};
      shader.uniforms.arcCells={value:cells};
      shader.vertexShader='varying vec3 vArcFinish;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vArcFinish=position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
      `);
      shader.fragmentShader=declarations+shader.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+sample+(cells?joints:''));
    }
    function key(){return base+'|arc-finish2'+(cells?'-tile':'')}
    function undo(){
      if(m.onBeforeCompile===finish)m.onBeforeCompile=previous;
      if(m.customProgramCacheKey===key)m.customProgramCacheKey=cache;
      m.removeEventListener('dispose',gone);m.needsUpdate=true;
    }
    function gone(){undo();live.delete(m)}
    live.set(m,undo);
    m.addEventListener('dispose',gone);
    m.onBeforeCompile=finish;m.customProgramCacheKey=key;m.needsUpdate=true;
    counts[kind]=(counts[kind]||0)+1;
  }
  function refresh(){
    if(closed)return;
    scene.traverse(o=>{
      if(!o.isMesh)return;
      if(Array.isArray(o.material)){for(const m of o.material)apply(o,m)}
      else apply(o,o.material);
    });
  }
  function dispose(){
    if(closed)return;closed=true;
    live.forEach(undo=>undo());live.clear();
    grain?.dispose();
  }
  try{refresh()}catch(e){dispose();throw e}
  return {refresh,dispose,counts};
}
