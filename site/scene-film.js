import {THREE as T} from './vendor/scene-three.js';

// HDR and depth each use four bytes per pixel. The centred viewport
// maps one output pixel to one scene texel even with a border for turns.
const inputs = `
uniform sampler2D hdr, depth;
uniform vec2 clipPlanes, rayScale, sourceSize, region;
varying vec2 screen;

vec2 sourceUV(vec2 uv) {
  vec2 edge = .5/sourceSize;
  return .5 + (clamp(uv,edge,1.-edge)-.5)*region;
}
vec3 viewPoint(vec2 uv) {
  float z = textureLod(depth,sourceUV(uv),0.).r;
  float d = clipPlanes.x * clipPlanes.y / mix(clipPlanes.y,clipPlanes.x,z);
  return vec3((uv*2.-1.) * rayScale, -1.) * d;
}
vec3 radiance(vec2 uv) { return textureLod(hdr,sourceUV(uv),0.).rgb; }
float luma(vec3 c) { return dot(c,vec3(.2126,.7152,.0722)); }
`;

// Static geometry means camera reprojection is sufficient. No motion-vector
// texture or continuous accumulation at rest. Store bounded HDR in RGB8 and
// log view depth in A8, reject hidden surfaces and limit history to the
// current 5-tap neighbourhood to avoid trails along newly exposed edges.
const resolve = inputs + `
uniform mat4 previousFromCurrent;
uniform sampler2D history;
uniform bool valid;

vec3 encode(vec3 v) { return v / (vec3(1.)+v); }
float logDepth(float d) { return log2(1.+max(0.,d)) / 10.; }
void main() {
  vec2 dx = vec2(1./sourceSize.x,0.);
  vec2 dy = vec2(0.,1./sourceSize.y);
  vec3 c = encode(radiance(screen));
  vec3 l = encode(radiance(screen-dx)), r = encode(radiance(screen+dx));
  vec3 t = encode(radiance(screen+dy)), b = encode(radiance(screen-dy));
  vec3 lo = min(c,min(min(l,r),min(t,b)));
  vec3 hi = max(c,max(max(l,r),max(t,b)));
  float edge = smoothstep(.025,.19,luma(hi-lo));
  // Keep fine texture contrast. Only smooth strong edges, then reduce
  // history as their screen-space travel increases to avoid smearing.
  c = clamp(mix(c,(l+r+t+b)*.25,mix(-.08,.15,edge)),lo,hi);
  float z = textureLod(depth,sourceUV(screen),0.).r;
  float d = clipPlanes.x * clipPlanes.y / mix(clipPlanes.y,clipPlanes.x,z);
  if (valid && z < 1.) {
    vec4 old = previousFromCurrent * vec4(screen*2.-1.,z*2.-1.,1.);
    vec2 uv = .5 + .5 * old.xy/max(old.w,.0001);
    if (min(uv.x,uv.y)>0. && max(uv.x,uv.y)<1.) {
      vec4 last = textureLod(history,uv,0.);
      // Input NDC has w=1. Recover the old camera's metric depth.
      float depthMatch = 1. - smoothstep(.003,.012,abs(last.a-logDepth(old.w*d)));
      vec2 travel = (uv-screen)*sourceSize;
      float speed = smoothstep(.25,9.,dot(travel,travel));
      float weight = mix(.28,.70,edge) * mix(1.,.50,speed) * depthMatch;
      c = mix(c,clamp(last.rgb,lo,hi),weight);
    }
  }
  gl_FragColor = vec4(c,logDepth(d));
}
`;

const output = `
  vec2 point = screen-.5;
  color *= 1.04 - .46 * dot(point,point);
  gl_FragColor = vec4(max(vec3(0.),color),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// Keep the moving display program small. A runtime branch in a single large
// shader can still reserve registers for all the still-only lighting code.
const display = `
varying vec2 screen;
uniform sampler2D resolved;
void main() {
  vec3 encoded = textureLod(resolved,screen,0.).rgb;
  vec3 color = encoded / max(vec3(.002),1.-encoded);
` + output;

// With a fixed optical centre, every pixel follows the same ray through
// the scene regardless of depth. Sample the original HDR capture directly,
// never the last displayed frame. This avoids cumulative interpolation.
const turn = `
varying vec2 screen;
uniform mat4 previousFromCurrent;
uniform sampler2D hdr;
void main() {
  vec4 ray = previousFromCurrent * vec4(screen*2.-1.,0.,1.);
  vec2 uv = .5 + .5*ray.xy/ray.w;
  vec2 size = vec2(textureSize(hdr,0));
  vec2 dx = vec2(1./size.x,0.), dy = vec2(0.,1./size.y);
  vec3 color = textureLod(hdr,uv,0.).rgb;
  vec3 average = .25*(textureLod(hdr,uv-dx,0.).rgb + textureLod(hdr,uv+dx,0.).rgb
                   + textureLod(hdr,uv-dy,0.).rgb + textureLod(hdr,uv+dy,0.).rgb);
  // Limit sharpening to fractional samples, where bilinear filtering
  // softens labels. Bound the correction to avoid halos around bright lamps.
  vec2 f = fract(uv*size-.5);
  float softness = dot(f,1.-f);
  color += clamp((color-average)*(.62*softness-.09),-.035,.035);
` + output;

const finish = inputs + `
uniform vec3 up;
uniform bool interior;

// A short, rough reflection ray against the depth already in this frame.
// Limit it to indoor floor pixels. Misses keep the material's environment.
vec3 floorReflection(vec3 color, vec3 p, vec3 normal) {
  if (!interior || abs(cameraPosition.y + dot(p,up)) > .09 || dot(up,normal) < .94) return color;
  vec3 ray = reflect(normalize(p),up);
  float fresnel = .035 + .13 * pow(1.-clamp(dot(ray,up),0.,1.),3.);
  for (int i=1; i<=12; i++) {
    float distance = .024*float(i*i);
    vec3 point = p + ray*distance;
    if (point.z >= -.02) break;
    vec2 uv = .5 - .5*point.xy/(rayScale*point.z);
    vec2 edge = min(uv,1.-uv);
    if (min(edge.x,edge.y)<.01) break;
    float gap = viewPoint(uv).z-point.z;
    if (gap < 0.) continue;
    if (gap > .09 + .055*float(i)) break;
    vec2 blur = (1.5 + distance*3.)/sourceSize;
    vec3 reflection = (radiance(uv+blur)+radiance(uv-blur)
      +radiance(uv+vec2(-blur.x,blur.y))+radiance(uv+vec2(blur.x,-blur.y))) * .25;
    float weight = fresnel * (1.-smoothstep(.3,3.45,distance)) * smoothstep(.01,.14,min(edge.x,edge.y));
    return mix(color,min(reflection,vec3(2.)),weight);
  }
  return color;
}

vec3 finishStill(vec3 color) {
  vec2 dx = vec2(1./sourceSize.x,0.);
  vec2 dy = vec2(0.,1./sourceSize.y);
  vec3 l = radiance(screen-dx), r = radiance(screen+dx);
  vec3 b = radiance(screen-dy), t = radiance(screen+dy);
  // Filter only high-contrast edges. Preserve the grain in flat areas.
  float contrast = max(abs(luma(r-l)),abs(luma(t-b)));
  vec3 average = (l+r+b+t)*.25;
  color = mix(color,average,mix(-.08,.32,smoothstep(.06,.35,contrast)));
  vec3 p = viewPoint(screen);
  if (-p.z > clipPlanes.y*.96) return color;
  // Select the neighbours on the same surface at depth discontinuities.
  vec3 a = p-viewPoint(screen-dx), c = viewPoint(screen+dx)-p;
  vec3 e = p-viewPoint(screen-dy), f = viewPoint(screen+dy)-p;
  vec3 normal = normalize(cross(abs(a.z)<abs(c.z)?a:c,abs(e.z)<abs(f.z)?e:f));
  float radius = clamp(.18 - p.z * .018, .18, .6);
  float pixels = clamp(radius * sourceSize.y / (-2.*p.z*rayScale.y), 4., 58.);
  float occlusion = 0.;
  vec3 glow = vec3(0.);
  vec2 dir = vec2(1.,0.);
  // Deterministic spiral: the same camera always yields the same pixels.
  for (int i=0; i<16; i++) {
    float s = (float(i)+.5)/16.;
    vec2 uv = screen + dir*(1.+s*s*pixels) / sourceSize;
    vec3 v = viewPoint(uv)-p;
    float len = max(.0001,length(v));
    occlusion += max(0.,dot(normal,v)/len-.08) * (1.-smoothstep(.04,radius,len));
    glow += clamp(radiance(uv)-1.25,vec3(0.),vec3(3.));
    dir = mat2(-.737369,.67549,-.67549,-.737369) * dir;
  }
  return floorReflection(color,p,normal) * (1. - min(.62, occlusion*.135)) + glow * .005;
}

void main() {
  vec3 color = finishStill(radiance(screen));
` + output;

export function createFilm(interior) {
  // Scene radiance is non-negative and its alpha is never sampled. Packed
  // RGB keeps highlights while halving colour bandwidth versus RGBA16F.
  const target = new T.WebGLRenderTarget(1,1,{
    format:T.RGBFormat, type:T.UnsignedInt101111Type,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  });
  // Allocate RGBA8 history only for motion with parallax or zoom.
  let read = new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  let write = read.clone(), valid = false, captured = false;
  const previous = new T.Matrix4();
  const wide = new T.PerspectiveCamera(), corner = new T.Vector4();
  const uniforms = {
    hdr:{value:target.texture}, depth:{value:target.depthTexture},
    clipPlanes:{value:new T.Vector2()}, rayScale:{value:new T.Vector2()},
    sourceSize:{value:new T.Vector2()}, region:{value:new T.Vector2()},
    up:{value:new T.Vector3()}, interior:{value:interior},
    previousFromCurrent:{value:new T.Matrix4()}, history:{value:null}, valid:{value:false},
    resolved:{value:null}
  };
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0],3));
  function pass(fragmentShader) {
    const triangle = new T.Mesh(geometry,new T.ShaderMaterial({
      depthWrite:false,depthTest:false,uniforms,fragmentShader,
      vertexShader:`
      varying vec2 screen;
      void main() {
        screen = position.xy*.5+.5;
        gl_Position = vec4(position,1.);
      }
      `
    }));
    triangle.frustumCulled = false;
    return triangle;
  }
  const still = pass(finish), temporal = pass(resolve), movingDisplay = pass(display), turnDisplay = pass(turn);

  function compile(renderer,scene,camera) {
    renderer.setRenderTarget(target);
    try { renderer.compile(scene,camera); renderer.compile(temporal,camera); }
    finally { renderer.setRenderTarget(null); }
    renderer.compile(still,camera);
    renderer.compile(movingDisplay,camera);
    renderer.compile(turnDisplay,camera);
  }

  function coversView(camera) {
    const transform = uniforms.previousFromCurrent.value;
    transform.copy(previous).multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
    // All four rays must be in front of the captured camera and inside
    // its frustum, including the reconstruction filter's footprint.
    for (let i=0;i<4;i++) {
      corner.set(i&1 ? 1 : -1,i&2 ? 1 : -1,0,1).applyMatrix4(transform);
      if (corner.w <= 0 || Math.abs(corner.x) > corner.w*(1-3/target.width)
          || Math.abs(corner.y) > corner.w*(1-3/target.height)) return false;
    }
    return true;
  }

  // On a long sweep, put more of the existing guard in front of the turn.
  // A whole-texel offset keeps the new capture aligned with the display.
  function offset(travel, span, pad) {
    const limit = Math.floor(.7*pad);
    return 2*T.MathUtils.clamp(Math.round(travel*span*.35),-limit,limit)/span;
  }

  function render(renderer,scene,camera,moving,fixedEye = false) {
    const {width,height} = renderer.domElement;
    // The guard occupies at most 5% on each edge, capped at 80 texels.
    // Keep its allocation across gestures, but only shade it for closeups.
    const padX = Math.min(80,Math.floor(.05*width)), padY = Math.min(80,Math.floor(.05*height));
    const w = width+2*padX, h = height+2*padY;
    if (w !== target.width || h !== target.height) {
      captured = valid = false;
      target.setSize(w,h);
      // Don't retain fullscreen history after a resize or quality change.
      read.setSize(1,1);
      write.setSize(1,1);
    }
    uniforms.sourceSize.value.set(width,height);
    uniforms.region.value.set(width/w,height/h);
    uniforms.clipPlanes.value.set(camera.near,camera.far);
    const projection = camera.projectionMatrix.elements;
    uniforms.rayScale.value.set(1/projection[0],1/projection[5]);
    const clear = renderer.autoClear;
    try {
      if (fixedEye) camera.updateMatrixWorld();
      const sameEye = moving && fixedEye && captured && wide.position.equals(camera.position)
        && wide.fov === camera.fov;
      if (!sameEye || !coversView(camera)) {
        captured = false;
        if (fixedEye) {
          const transform = uniforms.previousFromCurrent.value.elements;
          const last = wide.projectionMatrix.elements;
          const forward = sameEye && transform[15] > .1;
          const x = forward ? offset(transform[12]/transform[15]+last[8],w,padX) : 0;
          const y = forward ? offset(transform[13]/transform[15]+last[9],h,padY) : 0;
          wide.copy(camera,false);
          wide.projectionMatrix.elements[0] *= width/w;
          wide.projectionMatrix.elements[5] *= height/h;
          wide.projectionMatrix.elements[8] = x;
          wide.projectionMatrix.elements[9] = y;
          wide.projectionMatrixInverse.copy(wide.projectionMatrix).invert();
          uniforms.previousFromCurrent.value.makeScale(width/w,height/h,1).setPosition(-x,-y,0);
          target.viewport.set(0,0,w,h);
        } else target.viewport.set(padX,padY,width,height);
        target.scissor.copy(target.viewport);
        target.scissorTest = !fixedEye;
        renderer.setRenderTarget(target);
        renderer.render(scene,fixedEye ? wide : camera);
        if (fixedEye) {
          previous.multiplyMatrices(wide.projectionMatrix,wide.matrixWorldInverse);
          captured = true;
        }
      }
      // The following passes overwrite every pixel with depth testing off.
      renderer.autoClear = false;
      if (moving && !fixedEye) {
        if (read.width !== width || read.height !== height) valid = false;
        write.setSize(width,height);
        uniforms.valid.value = valid;
        uniforms.history.value = valid ? read.texture : target.texture;
        uniforms.previousFromCurrent.value.copy(previous)
          .multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
        previous.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
        renderer.setRenderTarget(write);
        renderer.render(temporal,camera);
        uniforms.resolved.value = write.texture;
        [read,write] = [write,read];
      }
      valid = moving && !fixedEye;
      renderer.setRenderTarget(null);
      const basis = camera.matrixWorld.elements;
      uniforms.up.value.set(basis[1],basis[5],basis[9]);
      renderer.render(!moving ? still : fixedEye ? turnDisplay : movingDisplay,camera);
    } finally {
      renderer.autoClear = clear;
      if (renderer.getRenderTarget()) renderer.setRenderTarget(null);
    }
  }
  function dispose() {
    target.dispose();
    read.dispose();
    write.dispose();
    for (const pass of [still,temporal,movingDisplay,turnDisplay]) pass.material.dispose();
    geometry.dispose();
  }
  return {render,compile,dispose};
}
