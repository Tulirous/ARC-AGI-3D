import {THREE as T, RoomEnvironment} from './vendor/scene-three.js';

// Occlusion is baked into one grayscale atlas per scene. The top half resolves
// contacts on the floor. The lower half is a 4x4 stack of sky visibility slices.
// Sampling in world space works on the original merged and instanced meshes.
const visibility = `
uniform sampler2D skyAtlas;
uniform vec3 fieldOrigin;
uniform vec3 fieldScale;
float skySlice(vec2 uv, float layer) {
  vec2 tile = vec2(mod(layer, 4.), floor(layer * .25));
  return texture2D(skyAtlas, vec2(0., .5) + (tile + uv) * vec2(.25,.125)).r;
}
float skyVisibility(vec3 p, vec3 n) {
  vec3 coord = (p - fieldOrigin) * fieldScale;
  vec3 probe = coord + n * vec3(.007, .043, .007);
  vec2 uv = clamp(probe.xz, .5 / 96., 1. - .5 / 96.);
  float h = clamp(probe.y * 16. - .5, 0., 15.);
  float v = mix(skySlice(uv, floor(h)), skySlice(uv, min(15., floor(h)+1.)), fract(h));
  float contact = (1. - smoothstep(.025, .16, abs(p.y))) * max(0., n.y);
  vec2 floorUV = clamp(coord.xz, .5 / 384., 1. - .5 / 384.);
  return mix(v, texture2D(skyAtlas, floorUV * vec2(1., .5)).r, contact);
}
`;

const shade = `
#include <aomap_fragment>
vec3 pointWS = cameraPosition - vViewPosition * mat3(viewMatrix);
vec3 normalWS = inverseTransformDirection(normal, viewMatrix);
float sky = skyVisibility(pointWS, normalWS);
vec3 bounce = mix(vec3(.17,.13,.11), vec3(1.07), pow(sky, .64));
reflectedLight.indirectDiffuse *= bounce;
reflectedLight.indirectSpecular *= .4 + .6 * sky;
reflectedLight.directDiffuse *= .74 + .26 * sky;
`;

// The shadow texture is static. During motion sample the four surrounding
// texels, interpolating comparisons to keep the edge anchored in world space.
// Keep Three's wider PCF kernel for the settled frame in the same program.
const motionShadow = `
#include <shadowmap_pars_fragment>
#if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF_SOFT)
uniform bool cameraMoving;
float previewShadow(sampler2D map, vec2 size, float intensity, float bias, float radius, vec4 clip) {
  float shadow = 1.;
  if (cameraMoving) {
    vec3 p = clip.xyz / clip.w;
    float z = p.z + bias;
    if (min(p.x,p.y)>=0. && max(p.x,p.y)<=1. && z<=1.) {
      vec2 f = fract(p.xy*size-.5);
      vec2 stepUV = 1./size, uv = p.xy - f*stepUV;
      float a = mix(texture2DCompare(map,uv,z),texture2DCompare(map,uv+vec2(stepUV.x,0.),z),f.x);
      float b = mix(texture2DCompare(map,uv+vec2(0.,stepUV.y),z),texture2DCompare(map,uv+stepUV,z),f.x);
      shadow = mix(1.,mix(a,b,f.y),intensity);
    }
  } else {
    shadow = getShadow(map,size,intensity,bias,radius,clip);
  }
  return shadow;
}
#define getShadow previewShadow
#endif
`;

// The RF02 export draws the windows on solid walls. Intersect a sun ray with
// the two side openings measured on mesh 1. Existing furniture casts real
// directional shadows on the resulting pools of light, even on table tops.
const throughWindows = `
float wallDistance = max(0., pointWS.x + 8.);
vec2 opening = pointWS.zy + wallDistance * vec2(.27,.275);
vec2 toFrame = abs(vec2(abs(opening.x-3.3)-1.3, opening.y-1.75));
float penumbra = .015 + wallDistance * .012;
vec2 aperture = 1. - smoothstep(vec2(1.1,.8) - penumbra, vec2(1.1,.8) + penumbra, toFrame);
float daylight = aperture.x * aperture.y;
reflectedLight.directDiffuse *= daylight;
reflectedLight.directSpecular *= daylight;
// Cool daylight from the high windows behind the stacks, warm bounce from
// the low side windows. These two spatial falloffs cost no extra light passes.
float back = max(0., 1. - (pointWS.z + 6.5) * .21);
float side = max(0., 1. - wallDistance * .095) * smoothstep(-2.,2.,pointWS.z);
reflectedLight.indirectDiffuse *= 1. + vec3(.46,.64,.88) * back + vec3(.76,.58,.37) * side;
`;

// RF10's markings are only 5 cm wide. Preserve their footprint even when a
// fragment spans both edges. Dimensions are from the reviewed RF10 line mesh.
const courtPaint = `
#include <color_fragment>
vec2 court = abs((cameraPosition - vViewPosition * mat3(viewMatrix)).xz);
vec2 footprint = max(fwidth(court),vec2(.001));
vec2 outer = vec2(5.485,11.885) - court;
float boundary = min(outer.x / max(.025,.95*footprint.x), outer.y / max(.04,.95*footprint.y));
float paint = 1. - smoothstep(.58,1.42,boundary);
vec2 service = court - vec2(4.115,6.4);
vec2 aa = max(footprint,vec2(.001));
vec2 stripe = 1. - smoothstep(vec2(.025)-.4*aa,vec2(.025)+.7*aa,abs(service));
float centre = 1. - smoothstep(.025-.4*aa.x,.025+.7*aa.x,court.x);
paint = max(paint, stripe.x);
if (service.x<0.) paint = max(paint, stripe.y);
if (service.y<0. || court.y>11.745) paint = max(paint,centre);
diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.858,.856,.813),paint);
`;

// The seven roughest PMREM levels are 16px per cube face. Repack them
// once into a 64 × 64 × 7 octahedral volume so hardware trilinear filtering
// can interpolate direction and roughness together. Sharp reflections
// continue to sample the original, higher-resolution cube faces.
const roughLookup = `
#include <cube_uv_reflection_fragment>
#ifdef ENVMAP_TYPE_CUBE_UV
uniform highp sampler3D roughMap;
vec4 sampleRoom(sampler2D env, vec3 ray, float roughness) {
  vec4 color = vec4(0.);
  if (roughness < cubeUV_r6) {
    color = textureCubeUV(env,ray,roughness);
  } else {
    vec2 uv = ray.xy / dot(abs(ray),vec3(1.));
    if (ray.z < 0.) uv = (1.-abs(uv.yx))*mix(vec2(-1.),vec2(1.),step(vec2(0.),uv));
    vec3 lookup = vec3(uv*.5+.5,(roughnessToMip(roughness)+2.5)/7.);
    color = textureLod(roughMap,lookup,0.);
  }
  return color;
}
#define textureCubeUV sampleRoom
#endif
`;

function filterRoom(renderer, source) {
  const volume = new T.WebGL3DRenderTarget(64,64,7,{
    type:T.HalfFloatType,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter
  });
  const previous = renderer.getRenderTarget();
  const eye = new T.Camera();
  const quad = new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthWrite:false,depthTest:false,
    uniforms:{source:{value:source},level:{value:0}},
    defines:{
      ENVMAP_TYPE_CUBE_UV:1, CUBEUV_MAX_MIP:Math.log2(source.image.height/4).toFixed(1),
      CUBEUV_TEXEL_WIDTH:1/source.image.width, CUBEUV_TEXEL_HEIGHT:1/source.image.height
    },
    vertexShader:`
      varying vec2 coord;
      void main() {
        coord = position.xy;
        gl_Position = vec4(position.xy,0.,1.);
      }
    `,
    fragmentShader:`
      #include <cube_uv_reflection_fragment>
      varying vec2 coord;
      uniform sampler2D source;
      uniform float level;
      void main() {
        vec3 v = vec3(coord,1.-abs(coord.x)-abs(coord.y));
        if (v.z < 0.) v.xy = (1.-abs(v.yx))*sign(v.xy);
        gl_FragColor = vec4(bilinearCubeUV(source,v,level),1.);
      }
    `
  }));
  quad.frustumCulled = false;
  try {
    for (let i=0;i<volume.depth;i++) {
      quad.material.uniforms.level.value = i-2;
      renderer.setRenderTarget(volume,i);
      renderer.render(quad,eye);
    }
    return volume;
  } catch (error) {
    volume.dispose();
    throw error;
  } finally {
    renderer.setRenderTarget(previous);
    quad.geometry.dispose();
    quad.material.dispose();
  }
}

export function createEnvironment(renderer, size) {
  const studio = new RoomEnvironment(), pmrem = new T.PMREMGenerator(renderer);
  let room;
  try { room = pmrem.fromScene(studio, .04, .1, 100, {size}); }
  finally { studio.dispose(); pmrem.dispose(); }
  if (size < 128 || !renderer.extensions.has('EXT_color_buffer_float')) return room;
  try {
    const rough = filterRoom(renderer,room.texture);
    return {
      texture:room.texture, roughMap:rough.texture,
      dispose() { rough.dispose(); room.dispose(); }
    };
  } catch {
    return room;
  }
}

// The public cutaways end at the edge of the site. Add distant layers only
// in the background pass, without extending any of the model's surfaces.
// World-space directions keep the horizon fixed when the camera rotates.
export function skyDome(background) {
  const material = new T.ShaderMaterial({
    depthWrite:false, side:T.BackSide,
    uniforms:{backdrop:{value:background}, blend:{value:1}},
    vertexShader:`
      varying vec3 ray;
      void main() {
        ray = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader:`
      varying vec3 ray;
      uniform vec3 backdrop;
      uniform float blend;

      float ridge(vec2 p) {
        // Smooth variation with no longitude seam or time-dependent noise.
        return sin(dot(p,vec2(1.3,.8))) + .56*sin(dot(p,vec2(-1.1,2.3)))
               + .21*sin(dot(p,vec2(5.3,3.5)));
      }

      float skyRandom(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float skyCloud(vec2 p){
        vec2 a=floor(p),t=fract(p);
        t=t*t*(3.-2.*t);
        return mix(mix(skyRandom(a),skyRandom(a+vec2(1.,0.)),t.x),
                   mix(skyRandom(a+vec2(0.,1.)),skyRandom(a+vec2(1.)),t.x),t.y);
      }
      void main() {
        vec3 v = normalize(ray);
        float aa = max(.0015,fwidth(v.y));
        vec3 horizon = vec3(1.28,1.55,1.8);
        vec3 sky = mix(horizon,vec3(.115,.325,.68),1.-exp(-5.*max(0.,v.y)));
        float sun = max(0.,dot(v,normalize(vec3(-.75,1.,.48))));
        sky += vec3(1.,.87,.61)*(.52*pow(sun,12.)+15.*pow(sun,1280.));
        // Hazy, broken high cloud sheet locked to the sky, not the screen.
        vec2 cloudUV = v.xz/max(.09,v.y+.06);
        vec2 q=cloudUV*.92+vec2(8.,-17.);
        float layers=skyCloud(q)+.5*skyCloud(q*2.12)+.27*skyCloud(q*4.3)+.12*skyCloud(q*8.9)+.06*skyCloud(q*17.6);
        float cloud=smoothstep(.91,1.47,layers)*smoothstep(.036,.223,v.y);
        sky=mix(sky,vec3(1.65,1.70,1.79)*(.91+.085*layers),.77*cloud);
        if (v.y < .13) {
          float height = max(.2,cameraPosition.y);
          vec2 azimuth = v.xz / max(.001,length(v.xz));
          float distant = .066 + .021*ridge(azimuth*7.) - height/800.;
          float middle = .042 + .016*ridge(azimuth*15.) - height/270.;
          sky = mix(sky,vec3(.62,.81,.96),smoothstep(-.005,.005,distant-v.y));
          sky = mix(sky,vec3(.32,.49,.55),smoothstep(-.003,.003,middle-v.y));
          // A soft tree line, fading to a ground plane under atmospheric haze.
          vec2 belt = azimuth*80. + cameraPosition.xz;
          float crown = ridge(belt);
          float edge = .053 + .013*ridge(belt*.31) + .008*crown - height/80.;
          vec2 canopy = belt + v.y*vec2(9.,-56.);
          float foliage = ridge(canopy*1.32);
          edge += .003*foliage;
          vec3 trees = mix(vec3(.068,.126,.102),vec3(.18,.27,.17),
            clamp(.8 + .19*crown + .16*foliage - 9.*(edge-v.y),0.,1.));
          sky = mix(sky,trees,smoothstep(-aa,aa,edge-v.y));
          float distance = min(80.,height / max(.001,-v.y));
          vec2 groundXZ = cameraPosition.xz + distance*v.xz;
          vec3 ground = mix(vec3(.108,.115,.057),vec3(.28,.325,.21),
            1.-exp(-distance*.03));
          ground *= 1. + .081*ridge(.35*groundXZ) - .35*smoothstep(61.+6.*crown,80.,distance);
          sky = mix(ground,sky,smoothstep(-aa,aa,v.y+height/80.));
        }
        gl_FragColor = vec4(sky,1.);
        #include <tonemapping_fragment>
        gl_FragColor.rgb = mix(backdrop,gl_FragColor.rgb,blend);
        #include <colorspace_fragment>
      }
    `
  });
  const mesh = new T.Mesh(new T.BoxGeometry(),material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}

// A single fixed sun for these static exports. Cache its shadow map across all
// camera moves, including pan/zoom and fullscreen. Rebuild only on scene change.
export function daylight(scene, bounds, outside, resolution, id) {
  const span = bounds.getSize(new T.Vector3());
  const target = bounds.getCenter(new T.Vector3());
  const radius = span.length() / 2;
  const sun = new T.DirectionalLight(outside ? 0xffe7bf : 0xffead0, outside ? 2.95 : 1.6);
  const direction = outside ? new T.Vector3(-.75,1,.48) : new T.Vector3(-.82,1,-.4);
  if (id === 'RF02') {
    direction.set(-1,.275,.27);
    sun.intensity = 12;
  }
  sun.target.position.copy(target);
  sun.position.copy(target).addScaledVector(direction.normalize(), radius * 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(resolution,resolution);
  sun.shadow.normalBias = .8 * radius / resolution;
  sun.shadow.bias = -.00016;
  Object.assign(sun.shadow.camera, {left:-radius, right:radius, bottom:-radius, top:radius, near:radius*.8, far:radius*3.2});
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, sun.target);
  scene.add(new T.HemisphereLight(0xd5e9ff, 0xe2c6a6, outside ? 1.12 : 1.04));
  scene.environmentIntensity = outside ? .36 : .39;
  return sun;
}

// Material overrides are tied to the checked static RF02 export. Keep the
// original UVs, normal maps, metallic/roughness maps and task colour bands.
const library = new Map([
  [[0],                 [0xd4c3ab, .39]],
  [[30,31,41,51],       [0xb69877, .43,.035]],
  [[42,53,44,29],       [0x586666, .38,.52]],
  [[63],                [0xcbd3cf, .91]],
  [[10,12,14,16,18,20], [0xe6ceae, .62]],
  [[7,9],               [0x62645e, .51]]
].flatMap(([indices, values]) => indices.map(i=>[i,values])));

// Three reuses a depth material across renders. Opaque casters need no
// albedo sample. Keeping this shader map-free also prevents a stale sampler
// from re-uploading a disposed bitmap when the next scene uses instancing.
function opaqueShadow(renderer, scene, camera, shadowCamera, geometry, depth) {
  depth.map = null;
}

export function prepareSurfaces(model, id, bounds, atlas, anisotropy, cameraMoving, roughMap) {
  const extent = bounds.getSize(new T.Vector3());
  const uniforms = {
    skyAtlas:{value:atlas},
    fieldOrigin:{value:new T.Vector3(bounds.min.x, 0, bounds.min.z)},
    fieldScale:{value:new T.Vector3(1/extent.x, 1/bounds.max.y, 1/extent.z)}
  };
  const court = id === 'RF10' ? model.children[2] : null;
  const materials = new Set();
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    const mat = mesh.material;
    const index = id === 'RF02' ? model.children.indexOf(mesh) : -1;
    mesh.receiveShadow = true;
    mesh.castShadow = !mat.transparent && !mat.transmission && !mat.isMeshBasicMaterial;
    if (index === 1 || index === 63) mesh.castShadow = false;
    if (mesh.castShadow && !mat.alphaTest) mesh.onBeforeShadow = opaqueShadow;
    if (materials.has(mat)) return;
    materials.add(mat);
    if (mat.map) mat.map.anisotropy = anisotropy;
    // The unlit window photograph represents daylight above indoor white.
    if (index === 1 && mat.isMeshBasicMaterial) mat.color.setRGB(2.9,3.6,4.35);
    if (!mat.isMeshStandardMaterial) return;
    // A thin glass panel should not require a second full-scene refraction pass.
    if (mat.transmission) {
      mat.opacity = Math.max(.12, 1 - mat.transmission);
      mat.transmission = 0;
      mat.transparent = true;
      mat.depthWrite = false;
    }
    if (mat.transparent) mat.forceSinglePass = true;
    const finish = library.get(index);
    if (finish) {
      const [color, roughness, metallic] = finish;
      mat.color.set(color);
      mat.roughness = roughness;
      if (metallic !== undefined) mat.metalness = metallic;
    }
    const lines = mesh === court;
    const batched = !!mesh.geometry.attributes.finish;
    if (atlas || lines || cameraMoving || batched || roughMap) {
      mat.onBeforeCompile = shader => {
        if (roughMap) {
          shader.uniforms.roughMap = {value:roughMap};
          shader.fragmentShader = shader.fragmentShader.replace('#include <cube_uv_reflection_fragment>',roughLookup);
        }
        if (batched) {
          shader.vertexShader = 'attribute vec2 finish; varying vec2 vFinish;\n' +
            shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;');
          shader.fragmentShader = 'varying vec2 vFinish;\n' + shader.fragmentShader
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;')
            .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;');
        }
        if (cameraMoving) {
          shader.uniforms.cameraMoving = cameraMoving;
          shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',motionShadow);
        }
        if (lines) shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',courtPaint);
        if (atlas) {
          Object.assign(shader.uniforms, uniforms);
          const light = id === 'RF02' ? shade + throughWindows : shade;
          shader.fragmentShader = visibility + shader.fragmentShader.replace('#include <aomap_fragment>', light);
        }
      };
      mat.customProgramCacheKey = () => ['arc-sky',!!atlas,lines,id === 'RF02',!!cameraMoving,batched,!!roughMap].join('-');
    }
  });
}

// A downward-facing visual finish for the open cutaways. Above the walls the
// original floor plan stays completely visible. No extra image, light, shadow
// or render target is needed for the fixtures.
export function ceiling(id, bounds) {
  // RF12 also contains the street and trees. Cover just the enclosed shop.
  if (id === 'RF12') bounds = new T.Box3(new T.Vector3(-4,0,-11),new T.Vector3(5,3,0));
  const size = bounds.getSize(new T.Vector3());
  const panels = ['RF02','RF06','RF07','RF09','RF12'].includes(id);
  const material = new T.ShaderMaterial({
    uniforms:{
      extent:{value:new T.Vector2(size.x,size.z)},
      panel:{value:panels}
    },
    vertexShader:`
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec2 coord;
      uniform vec2 extent;
      uniform bool panel;
      void main() {
        vec2 p = (coord - .5) * extent;
        vec2 edge = extent * .5 - abs(p);
        float ao = smoothstep(0.,.68,min(edge.x,edge.y));
        vec2 cell = abs(fract(p/2.6) - .5) * 2.6;
        float d = panel ? max(cell.x - .56, cell.y - .11) : length(cell) - .075;
        float aa = max(.002, fwidth(d));
        float body = 1. - smoothstep(-aa, aa, d);
        float trim = 1. - smoothstep(.038-aa,.038+aa,d);
        vec2 grid = min(abs(fract(p/.65)-.5),.5) / max(fwidth(p/.65),vec2(.001));
        float seam = panel ? (1.-smoothstep(.0,.75,min(grid.x,grid.y))) : 0.;
        vec2 edgeCell=abs(fract(p/2.6)-.5);
        float lampFalloff=exp(-dot(edgeCell,edgeCell)*8.);
        vec3 paint = vec3(.335,.337,.335) * (.28+.72*ao) * (1.-.24*seam)*(.85+.35*lampFalloff);
        vec3 light = vec3(1.,.98,.93);
        paint += light * (.39 * exp(-4.2*max(0.,d)) + 3.85 * body);
        gl_FragColor = vec4(mix(paint,vec3(.15),max(0.,trim-body)*.85), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(size.x,size.z), material);
  mesh.rotation.x = Math.PI/2;
  bounds.getCenter(mesh.position);
  mesh.position.y = bounds.max.y;
  return mesh;
}
