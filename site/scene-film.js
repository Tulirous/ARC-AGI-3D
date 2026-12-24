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

const output = `
  vec2 point = screen-.5;
  // Small, reproducible RGB response. Keep emissive highlights and
  // readability of task colours. Metering is bounded across bright/dark areas.
  float weight = .0;
  for(int j=0;j<4;j++){
    vec2 probe=vec2(.29+.42*mod(float(j),2.),.29+.42*floor(float(j)/2.));
    weight+=min(.88,luma(radiance(probe)));
  }
  color*=clamp(1.+(.31-weight*.25)*.17,.954,1.048);
  color*=interior ? vec3(1.012,1.,.995):vec3(1.009,1.,.985);
  color*=1.-.255*pow(dot(point,point),2.);

  color *= 1.04 - .46 * dot(point,point);
  gl_FragColor = vec4(max(vec3(0.),color),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec3 grain=fract(vec3(gl_FragCoord.xyx)*vec3(.1031,.11369,.13787));
  grain+=dot(grain,grain.yzx+19.19);
  float shot=fract((grain.x+grain.y)*grain.z)-.5;
  float mu=clamp(luma(gl_FragColor.rgb),.0,1.);
  gl_FragColor.rgb=clamp(gl_FragColor.rgb+shot*(.0078+.006*sqrt(mu*(1.-mu))),0.,1.);
}
`;

// Opposing depth slopes cancel on a flat surface and add up in a crease.
// Keep contact shading during motion without running the full still kernel.
const contact = `
uniform bool interior;
float contactShade(ivec2 center, float z, ivec2 first, ivec2 last) {
  const int radius = 9;
  // Keep the offsets symmetric even at the viewport edge. An asymmetric
  // pair would darken one edge of a perfectly flat, tilted surface.
  ivec2 span = min(ivec2(radius),min(center-first,last-center));
  ivec2 lo = center-span, hi = center+span;
  vec4 taps = vec4(texelFetch(depth,ivec2(lo.x,center.y),0).r,
                   texelFetch(depth,ivec2(hi.x,center.y),0).r,
                   texelFetch(depth,ivec2(center.x,lo.y),0).r,
                   texelFetch(depth,ivec2(center.x,hi.y),0).r);
  float inv = 1./mix(clipPlanes.y,clipPlanes.x,z);
  float distance = clipPlanes.x*clipPlanes.y*inv;
  vec4 delta = (z-taps)*((clipPlanes.y-clipPlanes.x)*inv);
  vec4 slope = delta*(sourceSize.y/(2.*float(radius)*rayScale.y));
  vec4 facing = slope*inversesqrt(1.+slope*slope);
  vec2 gap = max(abs(delta.xz),abs(delta.yw))*distance;
  vec2 crease = max(vec2(0.),facing.xz+facing.yw-.035);
  vec2 confidence = 1.-smoothstep(vec2(.04),vec2(.20),gap);
  return 1.-min(.50,.30*dot(crease,confidence));
}
`;

// Reproject only the previous *unfiltered* HDR image. Never feed a blended
// edge back into the next frame. Both images have their own full-size depth,
// so a newly visible surface can reject unrelated colour before sampling it.
const resolve = inputs + contact + `
uniform mat4 previousFromCurrent;
uniform sampler2D history, historyDepth;
uniform vec2 previousClip, historyRegion;
uniform bool valid;

float viewDepth(float z, vec2 planes) {
  return planes.x * planes.y / mix(planes.y,planes.x,z);
}
void main() {
  ivec2 pad = (textureSize(hdr,0)-ivec2(sourceSize))/2;
  ivec2 p = ivec2(gl_FragCoord.xy)+pad;
  ivec2 a = max(p-1,pad), b = min(p+1,pad+ivec2(sourceSize)-1);
  vec3 c = texelFetch(hdr,p,0).rgb;
  vec3 l = texelFetch(hdr,ivec2(a.x,p.y),0).rgb;
  vec3 r = texelFetch(hdr,ivec2(b.x,p.y),0).rgb;
  vec3 t = texelFetch(hdr,ivec2(p.x,b.y),0).rgb;
  vec3 d = texelFetch(hdr,ivec2(p.x,a.y),0).rgb;
  float contrast = max(abs(luma(r-l)),abs(luma(t-d)));
  float edge = smoothstep(.06,.35,contrast);
  vec3 color = mix(c,(l+r+t+d)*.25,mix(-.10,.21,edge));
  float z = texelFetch(depth,p,0).r;
  if (valid && z < 1.) {
    vec4 old = previousFromCurrent * vec4(screen*2.-1.,z*2.-1.,1.);
    vec2 uv = .5 + .5*old.xy/max(old.w,.0001);
    vec2 border = min(uv,1.-uv)*sourceSize;
    if (old.w > 0. && min(border.x,border.y) >= .5) {
      vec2 prior = .5 + (uv-.5)*historyRegion;
      float expected = old.w*viewDepth(z,clipPlanes);
      float last = viewDepth(textureLod(historyDepth,prior,0.).r,previousClip);
      float match = 1.-smoothstep(.001,.008,abs(last-expected)/max(.1,expected));
      vec3 lo = min(c,min(min(l,r),min(t,d)));
      vec3 hi = max(c,max(max(l,r),max(t,d)));
      vec3 sampleRGB = clamp(textureLod(history,prior,0.).rgb,lo,hi);
      vec2 travel = (uv-screen)*sourceSize;
      float speed = smoothstep(.25,6.25,dot(travel,travel));
      float weight = mix(.13,.40,edge) * mix(1.,.32,speed) * match;
      color += clamp(sampleRGB-color,-.25*(hi-lo),.25*(hi-lo))*weight;
    }
  }
  if (interior) color *= contactShade(p,z,pad,pad+ivec2(sourceSize)-1);
` + output;

// Reconstruct a rotated view directly from the guarded, full-detail HDR
// capture. Collapse the middle pair of cubic taps into a bilinear lookup
// per axis. Five colour samples suffice, plus the depth taps for contacts.
const turn = inputs + contact + `
uniform mat4 previousFromCurrent;
void main() {
  vec4 ray = previousFromCurrent * vec4(screen*2.-1.,0.,1.);
  vec2 size = vec2(textureSize(hdr,0));
  vec2 texel = (.5 + .5*ray.xy/ray.w)*size - .5;
  vec2 origin = floor(texel)+.5, f = fract(texel);
  vec2 s = .65*f*(1.-f);
  vec2 lo = s*(1.-f), hi = s*f;
  vec2 mid = 1.+s;
  vec2 shift = (f*f*(3.-2.*f)+s*(1.-f)) / mid;
  vec2 uv = (origin+shift)/size;
  vec2 left = (origin-1.)/size, right = (origin+2.)/size;
  vec3 c = textureLod(hdr,uv,0.).rgb;
  vec3 detail = (c-textureLod(hdr,vec2(left.x,uv.y),0.).rgb)*lo.x*mid.y
              + (c-textureLod(hdr,vec2(right.x,uv.y),0.).rgb)*hi.x*mid.y
              + (c-textureLod(hdr,vec2(uv.x,left.y),0.).rgb)*lo.y*mid.x
              + (c-textureLod(hdr,vec2(uv.x,right.y),0.).rgb)*hi.y*mid.x;
  vec3 limit = min(vec3(.13),.015+.24*c);
  vec3 color = c + clamp(detail,-limit,limit);
  ivec2 p = ivec2(texel+.5);
  if (interior) color *= contactShade(p,texelFetch(depth,p,0).r,ivec2(0),ivec2(size)-1);
` + output;

const finish = inputs + `
uniform vec3 up;
uniform bool interior;

// A short, rough reflection ray against the depth already in this frame.
// Limit it to indoor floor pixels. Misses keep the material's environment.
vec3 floorReflection(vec3 color, vec3 p, vec3 normal) {
  if (!interior || abs(cameraPosition.y + dot(p,up)) > .09 || dot(up,normal) < .94) return color;
  vec3 ray = reflect(normalize(p),up);
  float fresnel = .048 + .145 * pow(1.-clamp(dot(ray,up),0.,1.),3.);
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
  vec3 normal = cross(abs(a.z)<abs(c.z)?a:c,abs(e.z)<abs(f.z)?e:f);
  normal *= inversesqrt(max(1.e-21,dot(normal,normal)));
  float radius = clamp(.18 - p.z * .018, .18, .6);
  float pixels = clamp(radius * sourceSize.y / (-2.*p.z*rayScale.y), 4., 58.);
  float occlusion = 0.;
  vec3 glow = vec3(0.);
  float closeShade=0.;
  vec2 dir = vec2(1.,0.);
  // Deterministic spiral: the same camera always yields the same pixels.
  for (int i=0; i<16; i++) {
    float s = (float(i)+.5)/16.;
    vec2 uv = screen + dir*(1.+s*s*pixels) / sourceSize;
    vec3 v = viewPoint(uv)-p;
    float len = max(.0001,length(v));
    closeShade+=max(0.,dot(normal,v)/len-.065)*(1.-smoothstep(.022,.135,len));
    occlusion += max(0.,dot(normal,v)/len-.08) * (1.-smoothstep(.04,radius,len));
    glow += clamp(radiance(uv)-1.25,vec3(0.),vec3(3.));
    dir = mat2(-.737369,.67549,-.67549,-.737369) * dir;
  }
  return floorReflection(color,p,normal) * (1. - min(.685, occlusion*.145+closeShade*.044)) + glow * .005;
}

void main() {
  vec3 color = finishStill(radiance(screen));
` + output;

export function createFilm(interior) {
  // Scene radiance is non-negative and its alpha is never sampled. Packed
  // RGB keeps highlights while halving colour bandwidth versus RGBA16F.
  const makeTarget = () => new T.WebGLRenderTarget(1,1,{
    format:T.RGBFormat, type:T.UnsignedInt101111Type,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  });
  // One visible-size HDR+depth pair costs the same as two RGBA8 images.
  // Alternate it with the original target. Only the latter needs a guard.
  const target = makeTarget(), alternate = makeTarget();
  let last = null, captured = false;
  const previous = new T.Matrix4();
  const wide = new T.PerspectiveCamera(), corner = new T.Vector4();
  const uniforms = {
    hdr:{value:target.texture}, depth:{value:target.depthTexture},
    clipPlanes:{value:new T.Vector2()}, rayScale:{value:new T.Vector2()},
    sourceSize:{value:new T.Vector2()}, region:{value:new T.Vector2()},
    up:{value:new T.Vector3()}, interior:{value:interior},
    previousFromCurrent:{value:new T.Matrix4()}, history:{value:null}, valid:{value:false},
    historyDepth:{value:null}, previousClip:{value:new T.Vector2()}, historyRegion:{value:new T.Vector2()}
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
  const still = pass(finish), temporal = pass(resolve), turnDisplay = pass(turn);

  function compile(renderer,scene,camera) {
    renderer.setRenderTarget(target);
    try { renderer.compile(scene,camera); }
    finally { renderer.setRenderTarget(null); }
    renderer.compile(still,camera);
    renderer.compile(temporal,camera);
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
      captured = false;
      last = null;
      target.setSize(w,h);
      alternate.setSize(1,1);
    }
    const parallax = moving && !fixedEye;
    const current = parallax && last === target ? alternate : target;
    if (current === alternate) alternate.setSize(width,height);
    uniforms.hdr.value = current.texture;
    uniforms.depth.value = current.depthTexture;
    uniforms.sourceSize.value.set(width,height);
    uniforms.region.value.set(width/current.width,height/current.height);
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
        } else current.viewport.set((current.width-width)/2,(current.height-height)/2,width,height);
        current.scissor.copy(current.viewport);
        current.scissorTest = current !== alternate && !fixedEye;
        renderer.setRenderTarget(current);
        renderer.render(scene,fixedEye ? wide : camera);
        if (fixedEye) {
          previous.multiplyMatrices(wide.projectionMatrix,wide.matrixWorldInverse);
          captured = true;
        }
      }
      // Resolve, tone map and display in one pass. Both inputs are original
      // geometry renders, never a copy of the previously displayed canvas.
      renderer.autoClear = false;
      renderer.setRenderTarget(null);
      uniforms.valid.value = parallax && !!last;
      if (parallax) {
        const prior = last || current;
        uniforms.history.value = prior.texture;
        uniforms.historyDepth.value = prior.depthTexture;
        uniforms.historyRegion.value.set(width/prior.width,height/prior.height);
        uniforms.previousFromCurrent.value.copy(previous)
          .multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
        previous.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      }
      const basis = camera.matrixWorld.elements;
      uniforms.up.value.set(basis[1],basis[5],basis[9]);
      renderer.render(!moving ? still : fixedEye ? turnDisplay : temporal,camera);
      if (parallax) uniforms.previousClip.value.copy(uniforms.clipPlanes.value);
      last = parallax ? current : null;
    } finally {
      renderer.autoClear = clear;
      if (renderer.getRenderTarget()) renderer.setRenderTarget(null);
    }
  }
  // Reuse the post-processing programs across models. The previous
  // scene's textures must not contribute, even at an identical camera pose.
  function reset(inside) {
    last = null;
    captured = false;
    uniforms.valid.value = false;
    uniforms.interior.value = inside;
    uniforms.history.value = uniforms.historyDepth.value = null;
    alternate.setSize(1,1);
  }
  function dispose() {
    target.dispose();
    alternate.dispose();
    for (const pass of [still,temporal,turnDisplay]) pass.material.dispose();
    geometry.dispose();
  }
  return {render,compile,reset,dispose};
}
