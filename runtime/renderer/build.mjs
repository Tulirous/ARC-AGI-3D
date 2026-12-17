// Rebuild the camera pass from the same shaders as the project site.
// Use an isolated directory for the generated Three.js helpers and GLSL.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { readFileSync as read, writeFileSync as write, copyFileSync as copy } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const here=fileURLToPath(new URL('.',import.meta.url));
const site=resolve(here,'../../site');
const modules=resolve(process.argv[2] || 'node_modules');
const out=resolve(process.argv[3] || 'look.js');
const temp=mkdtempSync(resolve(tmpdir(),'arc-camera-'));
try {
  copy(resolve(here,'look.mjs'),resolve(temp,'look.mjs'));
  const {build}=await import(pathToFileURL(modules+'/esbuild/lib/main.js'));
  const src=modules+'/three/src';
  const classes=['renderers/WebGLRenderTarget','textures/DepthTexture','textures/Texture','math/Vector2','math/Vector3','math/Vector4','math/Matrix3','math/Color',
    'core/BufferGeometry','core/BufferAttribute','objects/Mesh','materials/ShaderMaterial','constants'];
  write(resolve(temp,'helpers.mjs'),classes.map(file=>'export * from '+JSON.stringify(src+'/'+file+'.js')+';').join('\n'));
  const core=resolve(temp,'helpers.mjs');
  if(JSON.parse(read(modules+'/three/package.json','utf8')).version!=='0.180.0') throw Error('Review Three version');
  const shaders=read(resolve(site,'scene-film.js'),'utf8');
  const lighting=read(resolve(site,'scene-lighting.js'),'utf8');
  function between(s,a,b){
    const i=s.indexOf(a), j=s.indexOf(b,i+a.length);
    if(i<0||j<0)throw Error('Shader marker missing '+a);
    return s.slice(i+a.length,j);
  }
  const literal=(s,key)=>between(s,'const '+key+' = `','`;');
  const visibility=literal(lighting,'visibility');
  const sky=between(lighting,'float ridge(vec2 p) {','gl_FragColor = vec4(sky,1.);');
  const horizon='float ridge(vec2 p) {'+sky.replace('void main() {','vec3 horizonLight(vec3 ray) {')+'return sky; }';
  const still=between(shaders,'const finish = inputs + `','` + output;');
const worldLight=`
uniform mat3 cameraBasis;
uniform bool outside;
vec3 sceneLighting(vec3 color,vec3 point,vec3 normal) {
  vec3 p=cameraPosition+cameraBasis*point;
  vec3 n=cameraBasis*normal;
  vec3 uvw=(p-fieldOrigin)*fieldScale;
  if(any(lessThan(uvw,vec3(-.01))) || any(greaterThan(uvw,vec3(1.01)))) return color;
  // Only sample the broad visibility field. The contact map contains the positions
  // of movable furniture at export time. Use real-time depth for contacts instead.
  p.y=max(.18,p.y);
  float sky=skyVisibility(p,n);
  vec3 bounce=mix(vec3(.17,.13,.11),vec3(1.07),pow(sky,.64));
  return color*mix(vec3(1.),bounce,outside ? .27 : .39);
}
`;
if(!still.includes('return floorReflection(color,p,normal)'))throw Error('Review finish pass');
const fragment=literal(shaders,'inputs')+visibility+worldLight+horizon+still
  .replace('return floorReflection(color,p,normal)','return floorReflection(sceneLighting(color,p,normal),p,normal)')
  .replace('vec3 color = finishStill(radiance(screen));',`
    vec3 color=finishStill(radiance(screen));
    if(outside && textureLod(depth,sourceUV(screen),0.).r>=1.) {
      color=horizonLight(cameraBasis*vec3((screen*2.-1.)*rayScale,-1.));
    }`)+literal(shaders,'output');
  write(resolve(temp,'shader.mjs'),'export default '+JSON.stringify(fragment)+';\n');
  const license=read(modules+'/three/LICENSE','utf8');
  const ids=new Set();
  await build({entryPoints:[resolve(temp,'look.mjs')],outfile:out,bundle:true,format:'esm',target:'es2020',
    minify:true,legalComments:'inline',banner:{js:'/*! Three.js r180 core helpers\n'+license+'*/'},
    plugins:[{name:'shared-renderer',setup(b){
      b.onResolve({filter:/^three-core$/},()=>({path:core}));
      // Some legacy bundles do not expose the Three namespace. Build only the
      // data classes needed by the pass and keep IDs disjoint in the host cache.
      b.onLoad({filter:/\/(BufferAttribute|BufferGeometry|Object3D|Material|Source|Texture)\.js$/},({path})=>{
        const s=read(path,'utf8');
        const out=s.replace(/let (_\w*[iI]d) = 0;/,'let $1 = 1000000000;');
        if(s===out) throw Error('Review ID allocation in '+path);
        ids.add(path);
        return {contents:out,loader:'js'};
      });
    }}]});
  if(ids.size!==6)throw Error('Inconsistent Three helpers');
} finally {
  rmSync(temp,{recursive:true,force:true});
}
