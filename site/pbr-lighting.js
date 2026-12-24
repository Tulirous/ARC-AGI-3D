// Indirect light and rectangular source reflections for the RF01–12
// visual exports. Apertures are measured in the unmodified GLBs (metres).
// No extra scene geometry, no alteration of direct light state or switches.
const rooms={
 // bounds centre X,Z, half width, half depth, luminaire height, colour, fill
 RF02:[0,0,8,6.5,3.57,[1.00,.955,.87],.83],
 RF03:[-.075,-.05,9.55,7.32,2.57,[1.02,.98,.94],.82],
 RF04:[0,1.75,4.35,7.3,2.85,[1.08,.94,.80],.72],
 RF05:[0,0,5.4,4.04,2.77,[1.03,.96,.87],.78],
 RF06:[0,0,5.2,3.5,2.97,[.90,.99,1.10],.89],
 RF07:[0,1.65,13.3,10.95,3.38,[1.,.975,.92],.78],
 RF08:[0,1.79,4.20,5.19,2.79,[1.03,.975,.91],.80],
 RF09:[0,0,7.1,5.09,2.77,[.94,1.,1.04],.88],
 RF12:[.5,-5.5,4.5,5.5,2.99,[1.,.98,.94],.83]
};
// Interior side of each pane, screen right and vertical half-sizes.
// Light is strongest beside the opening and on surfaces facing it.
const panes={
 RF02:[[-8,1.75,3.3,2.42,.8], [0,2.65,-6.5,7.5,.5]],
 RF03:[[9.39,1.57,-4.04,.74,.52],[6.60,1.57,-7.31,2.12,.52]],
 RF04:[[2.30,1.57,-5.23,1.21,.98]],
 RF05:[[-2.65,1.51,-3.94,1.59,.70],[-3.2,1.85,3.94,.96,.62]],
 RF07:[[-13.03,1.82,0,8.85,.845],[13.03,1.82,0,8.85,.845]],
 RF08:[[-.75,1.77,-3.32,.635,.587],[4.12,1.47,.4,.58,.53]],
 RF09:[[0,1.11,5,1.11,1.02]],
 RF12:[[-.46,1.3,-.03,1.62,1.24]]
};
export const exposure={RF01:1.07,RF02:1.06,RF03:1.03,RF04:1.11,RF05:1.04,RF06:1.0,
  RF07:1.08,RF08:1.04,RF09:1.0,RF10:1.06,RF11:.97,RF12:.98};
const num=n=>n.toFixed(4);
const tuple=a=>'vec'+a.length+'('+a.map(num).join(',')+')';
function roomShader(id){
 const room=rooms[id];
 const field=`
 vec3 rfP=cameraPosition-vViewPosition*mat3(viewMatrix);
 vec3 rfN=normal*mat3(viewMatrix);
 vec3 rfV=normalize(rfP-cameraPosition);
 vec3 rfR=reflect(rfV,rfN);
 vec3 rfD=reflectedLight.directDiffuse;
 vec3 rfI=reflectedLight.indirectDiffuse;
 `;
 const exterior=`
 // Light scattered back from paving and foliage, and open sky in shade.
 float rfShade=1.-smoothstep(.01,.42,dot(rfD,vec3(.25,.54,.21)));
 float rfGround=1.-smoothstep(.03,1.1,rfP.y);
 reflectedLight.indirectDiffuse*=mix(vec3(.86,.94,1.12),vec3(1.07,.968,.82),max(0.,-rfN.y)*.77);
 reflectedLight.indirectDiffuse*=1.-.10*rfShade-.10*rfGround*(1.-max(0.,rfN.y));
 reflectedLight.directDiffuse*=vec3(1.055,1.018,.966);
 reflectedLight.indirectSpecular+=vec3(.09,.14,.20)*smoothstep(.04,.86,rfR.y)*(1.-roughnessFactor);
 `;
 if(!room)return field+exterior;
 const [x,z,w,d,y,tint,fill]=room;
 const openings=(panes[id]||[]).map(([wx,wy,wz,u,v],index)=>{
   const side=(id==='RF02'||id==='RF03')?index===0:id==='RF07'||(id==='RF08'&&index===1);
   const facing=side?(x>wx?1:-1):(z>wz?1:-1);
   const light=id==='RF02'||id==='RF09'||id==='RF12'?0:id==='RF07'?.36:id==='RF04'?2.2:1.62;
   return `{
    vec3 q=(rfP-${tuple([wx,wy,wz])}).${side?'zyx':'xyz'};
    vec3 n=rfN.${side?'zyx':'xyz'};
    q.z*=${num(facing)};n.z*=${num(facing)};
    vec2 area=${tuple([u,v])};
    vec3 a=vec3(q.xy-clamp(q.xy,-area,area),q.z);
    float facingPane=max(0.,-dot(n,normalize(a+vec3(.0,.0,.0001))));
    float falloff=1./(1.+dot(a,a)*.19);
    rfWindow+=falloff*(.22+facingPane*.90);
    vec2 at=q.xy+q.z*vec2(.29,.465);
    float blur=.035+.072*max(.0,q.z);
    vec2 cut=1.-smoothstep(area-blur,area+blur,abs(at));
    float shadowBar=mix(.28,1.,smoothstep(.0,blur+.025,abs(at.x)));
    float facingSun=max(.0,dot(n,normalize(vec3(.29,.465,-1.))));
    rfBeam+=cut.x*cut.y*facingSun*shadowBar*(1.-smoothstep(2.,5.7,q.z))*${num(light)};
    vec3 ray=rfR.${side?'zyx':'xyz'};ray.z*=${num(facing)};
    float t=q.z/max(.02,-ray.z);
    vec2 gloss=area+vec2(.12+roughnessFactor*t*.8);
    vec2 windowHit=1.-smoothstep(area*.62,gloss,abs(q.xy+t*ray.xy));
    rfReflection+=windowHit.x*windowHit.y*smoothstep(.02,.2,-ray.z)*falloff;
   }`;
 }).join('\n');
 const centre=tuple([x,z]),size=tuple([w,d]);
 const light=`
 vec2 rfLocal=rfP.xz-${centre};
 vec2 rfWall=${size}-abs(rfLocal);
 float rfH=max(.01,${num(y)}-rfP.y);
 vec3 rfWarm=${tuple(tint)};
 float rfWindow=.0,rfBeam=.0,rfReflection=.0;
 ${openings}
 // Soft penumbrae around walls, along the skirting and on the ceiling.
 float rfMargin=min(rfWall.x,rfWall.y);
 float rfEdge=.62+.38*smoothstep(.01,1.16,rfMargin);
 float rfSkirt=1.-.27*(1.-smoothstep(.01,.37,rfP.y))*(1.-max(.0,rfN.y));
 float rfUpper=1.-.21*(1.-smoothstep(.025,.41,rfH));
 vec2 rfGrid=fract(rfLocal/2.6)-.5;
 float rfPool=exp(-dot(rfGrid,rfGrid)*5.2);
 float rfBounce=rfEdge*rfSkirt*rfUpper;
 float rfLamp=(.12+.15*rfPool)*(.52+.48*max(0.,rfN.y));
 vec3 rfCool=vec3(.77,.94,1.23);
 vec3 rfDay=rfWindow*rfCool*.90 + rfBeam*vec3(1.55,1.36,1.10);
 reflectedLight.indirectDiffuse=rfI*(rfWarm*(${num(fill)}+rfLamp)+rfDay)*rfBounce;
 reflectedLight.directDiffuse=rfD*(rfWarm*.73+rfDay*.65)*mix(1.,rfBounce,.46);
 // Reflections of overhead panels based on hit location, world-space
 // normal and surface roughness. Fade smoothly toward grazing directions.
 float rfT=rfH/max(.07,rfR.y);
 vec2 rfHit=abs(fract((rfLocal+rfT*rfR.xz)/2.6)-.5)*2.6;
 float rfWidth=.02+roughnessFactor*roughnessFactor*min(rfT,5.);
 vec2 rfArea=${['RF03','RF04','RF05','RF08'].includes(id)?'vec2(.12)':'vec2(.56,.115)'};
 vec2 rfRect=1.-smoothstep(rfArea*.68,rfArea+rfWidth,rfHit);
 float rfStrip=rfRect.x*rfRect.y*smoothstep(.11,.32,rfR.y)/(1.+4.*rfWidth);
 vec3 rfReflectColour=mix(vec3(.04),diffuseColor.rgb,metalnessFactor);
 vec3 rfLit=rfWarm*rfStrip*5.9+rfCool*rfReflection*1.48;
 float rfEnergy=smoothstep(.002,.115,length(rfD+rfI+reflectedLight.indirectSpecular));
 reflectedLight.indirectSpecular+=rfLit*rfReflectColour*pow(1.-roughnessFactor,1.45)*rfEnergy;
 `;
 return field+(id==='RF12'?'if(rfP.z>.02 || rfP.x< -4. || rfP.x>5.){'+exterior+'}else{'+light+'}':light);
}

// Distant facade and tree line seen in the original window surfaces only.
// Project a view ray onto two planes outside the room for gentle parallax.
const sky=`
float rfHash(float x){return fract(sin(x*53.91)*1254.352);}
vec3 rfVista(vec3 ray,vec3 p){
 vec3 sky=mix(vec3(1.24,1.51,1.79),vec3(.41,.75,1.24),smoothstep(-.09,.63,ray.y));
 vec2 q=p.xy+ray.xy*26./max(.24,abs(ray.z));
 q.y+=1.4;
 float block=floor(q.x/5.);
 float h=1.6+6.8*rfHash(block+40.);
 float x=fract(q.x/5.);
 float front=(1.-smoothstep(h-.19,h+.19,q.y))*smoothstep(.035,.065,x);
 vec2 cells=fract(q/vec2(1.25,1.65));
 vec2 window=1.-smoothstep(vec2(.264,.215),vec2(.4,.36),abs(cells-.5));
 vec3 mass=mix(vec3(.46,.52,.58),vec3(.83,.867,.89),rfHash(block-103.));
 mass*=1.-.27*window.x*window.y-.10*step(.84,x);
 sky=mix(sky,mass,front*.87);
 float line=1.2+.75*sin(q.x*.64)+.27*sin(q.x*2.)+.16*sin(q.x*5.);
 vec3 trees=mix(vec3(.20,.29,.22),vec3(.47,.55,.35),.5+.5*sin(q.x*2.7+q.y));
 return mix(sky,trees,.82*(1.-smoothstep(line-.22,line+.22,q.y)));
}
`;
const paneTests={
 RF02:'p.z< -6.44 || p.x< -7.95',
 RF03:'(p.x>9.36||p.x< -9.58||abs(p.z)>7.1)&&p.y>1.02&&p.y<2.13',
 RF04:'p.z< -5.19&&p.x>1.02&&p.x<3.56',
 RF05:'abs(p.z)>3.90&&p.x< -1.',
 RF07:'abs(p.x)>12.90&&p.y>.91&&p.y<2.73',
 RF08:'p.z< -3.29&&p.x< -.1&&p.x> -1.40&&p.y>1.14&&p.y<2.4'
};
function glass(m,id){
 if(!paneTests[id])return false;
 if(id==='RF02'||id==='RF04')return m.isMeshBasicMaterial&&!!m.map&&!m.transparent;
 return m.isMeshStandardMaterial&&m.transparent&&m.roughness<.18&&m.opacity>.015&&!m.map;
}

export function lightSurfaces(scene,id){
 const code=roomShader(id);
 const live=new Map();
 function patch(m){
   if(!m||live.has(m))return;
   const win=glass(m,id);
   if(!win&&(!m.isMeshStandardMaterial||m.transparent||m.emissiveMap||m.alphaTest>0))return;
   const original=m.onBeforeCompile,key=m.customProgramCacheKey,base=key.call(m);
   function light(shader,renderer){
     original.call(this,shader,renderer);
     const standard=shader.fragmentShader.includes('#include <aomap_fragment>');
     if(standard&&!win)shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>','#include <aomap_fragment>\n{'+code+'}\n');
     if(!win||!shader.vertexShader.includes('#include <project_vertex>'))return;
     shader.vertexShader='varying vec3 arcPane;\n'+shader.vertexShader.replace('#include <project_vertex>','\n#include <project_vertex>\narcPane=cameraPosition+(mvPosition.xyz*mat3(viewMatrix));');
     shader.fragmentShader='varying vec3 arcPane;\n'+sky+shader.fragmentShader.replace('#include <opaque_fragment>',`
     {
      vec3 p=arcPane;
      if((${paneTests[id]}) && cameraPosition.y<${num(rooms[id][4]+.06)}){
       vec3 ray=normalize(p-cameraPosition);
       bool side=${id==='RF07'?'true':id==='RF03'?'abs(p.x)>9.35':id==='RF02'?'p.x< -7.95':'false'};
       vec3 vista=side?rfVista(ray.zyx,p.zyx):rfVista(ray,p);
       outgoingLight=mix(outgoingLight,vista*1.27,${m.isMeshBasicMaterial?(id==='RF02'?'.78':'.60'):'.86'});
       diffuseColor.a=max(diffuseColor.a,.85);
      }
     }
     #include <opaque_fragment>`);
   }
   function cache(){return base+'-arc-light4-'+id+(win?'w':'s')}
   function restore(){
     if(m.onBeforeCompile===light)m.onBeforeCompile=original;
     if(m.customProgramCacheKey===cache)m.customProgramCacheKey=key;
     m.removeEventListener('dispose',gone);m.needsUpdate=true;
   }
   function gone(){restore();live.delete(m)}
   live.set(m,restore);m.addEventListener('dispose',gone);
   m.onBeforeCompile=light;m.customProgramCacheKey=cache;m.needsUpdate=true;
 }
 function refresh(){
   scene.traverse(o=>{
     if(!o.isMesh)return;
     if(Array.isArray(o.material))o.material.forEach(patch);else patch(o.material);
   });
 }
 function dispose(){live.forEach(f=>f());live.clear()}
 try{refresh()}catch(err){dispose();throw err}
 return {refresh,dispose};
}
