import {workshop} from './scene-workshop.js';
import {finishScene} from './pbr-finishes.js';
import {lightSurfaces,exposure} from './pbr-lighting.js';
// Lazily imported. This renderer owns a single WebGL context and a single
// static scene, independently of the website, SDK and simulator.
import {THREE as T} from './vendor/scene-three.js';
import {cullCopies, decodeModel, releaseModel, uploadMaps} from './scene-assets.js';
import {ceiling, createEnvironment, daylight, prepareSurfaces, skyDome} from './scene-lighting.js';
import {drawingSize, MotionBudget} from './scene-budget.js';
import {freeAfterUpload, motionGeometry, trackDrag} from './scene-motion.js';
import {createFilm} from './scene-film.js';

// Positions are in the cutaways' local coordinates, not robot camera poses.
const closeups = {
  RF01:[[-2.9,1.85,5.85],[1.9,1.24,-2.2],58],
  RF02:[[1.28,1.45,5.46],[.02,.88,-1.75],54],
  RF03:[[5.3,1.51,-5.36],[7.21,.91,-1.82],59],
  RF04:[[2.18,1.42,1.14],[-.98,.72,-3.05],61],
  RF05:[[3.65,1.55,.36],[-2.3,.75,-1.84],59],
  RF06:[[-1.9,1.48,2.45],[2.35,1,-1.85],56],
  RF07:[[7.72,1.56,-.92],[-.68,1.08,-5.3],58],
  RF08:[[-1.87,1.55,2.01],[.12,1.15,-2.57],59],
  RF09:[[-4.62,1.54,3.67],[1.52,1.12,-.2],58],
  RF10:[[-6.6,2.23,14.8],[.3,.95,-5.4],51],
  RF11:[[10.6,2.12,10.45],[-1.58,1.43,-1.9],53],
  RF12:[[-2.1,1.57,-.74],[.69,1.14,-6.82],58]
};

export function createRenderer(stage, profile, onLost) {
  const renderer = new T.WebGLRenderer({alpha:false, antialias:!profile.film, powerPreference:'low-power'});
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('role','img');
  canvas.style.visibility = 'hidden';
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const camera = new T.PerspectiveCamera(40,1,.02,200);
  const target = new T.Vector3(), delta = new T.Vector3(), spherical = new T.Spherical();
  const sphere = new T.Sphere();
  let scene, model, bounds, span, atlas, sun, environment, id, view, lod, film, sky;
  let width = 0, height = 0, visible = true, ready = false, eyeLevel = false;
  let frame = 0, settle, moving = false, turning = false, simplify = false;
  const motion = new MotionBudget();
  const cameraMoving = {value:false};
  let finish, lightPass, crafted;

  function paint(now) {
    frame = 0;
    if (!ready || !visible || !width || !height) return;
    if (moving && !motion.due(now,profile.fps)) {
      frame = requestAnimationFrame(paint);
      return;
    }
    drag.flush();
    const [w,h] = drawingSize(width,height,devicePixelRatio,profile);
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w,h,false);
    // Keep the depth range tight enough to resolve millimetre-scale markings
    // in a distant top view (especially the RF10 court surface).
    const distance = camera.position.distanceTo(sphere.center);
    camera.near = Math.max(.065, distance - sphere.radius - .1);
    camera.far = distance + sphere.radius + 1;
    camera.updateProjectionMatrix();
    camera.lookAt(target);
    // A turn from a fixed eye can reuse the full-detail scene. Translation,
    // orbit and zoom still need visibility and depth at the new camera.
    const fixedEye = !!film && eyeLevel && (!moving || turning);
    cameraMoving.value = moving && !fixedEye;
    lod?.use(moving && simplify);
    if (sky) {
      // Fade into the plan-view background as the camera climbs. A binary
      // height threshold can make the whole horizon flash while zooming.
      const blend = 1 - T.MathUtils.smoothstep(camera.position.y, 2.5, Math.max(5,bounds.max.y + 1));
      sky.material.uniforms.blend.value = blend;
      sky.visible = blend > 0;
    }
    crafted?.cut(camera.position.y);
    if (film) film.render(renderer,scene,camera,moving,fixedEye);
    else renderer.render(scene,camera);
    if (canvas.style.visibility !== 'visible') canvas.style.visibility = 'visible';
  }

  function scheduleStill() {
    clearTimeout(settle);
    // A pause with the button held is still part of the same gesture.
    // Leave the last frame on screen without rendering until input resumes.
    if (moving && !drag.active) settle = setTimeout(() => draw(), 100);
  }

  function draw(interacting = false, turn = false) {
    if (!ready || !visible) return;
    // Pressing or releasing Shift mid-drag must not switch mesh topology.
    if (interacting && !moving) simplify = !(film && turn);
    if (!interacting) motion.next = 0;
    moving = interacting;
    turning = turn;
    if (!drag.active) scheduleStill();
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function stop() {
    cancelAnimationFrame(frame); frame = 0;
    clearTimeout(settle);
    drag.cancel();
    lod?.stop();
    motion.next = 0;
    moving = false;
  }

  function preset(next) {
    if (!model) return;
    drag.cancel();
    view = next;
    const close = closeups[id];
    eyeLevel = view === 'close' && !!close;
    if (view === 'close' && close) {
      camera.position.fromArray(close[0]);
      target.fromArray(close[1]);
      camera.fov = close[2] + (camera.aspect < 1.25 ? 14 : 0);
    } else {
      bounds.getCenter(target);
      camera.fov = 40;
      const tan = Math.tan(T.MathUtils.degToRad(camera.fov/2));
      const direction = (view === 'top' ? new T.Vector3(0,1,.0001) : new T.Vector3(1,1.05,1.25)).normalize();
      const right = new T.Vector3(0,1,0).cross(direction).normalize();
      const up = direction.clone().cross(right);
      let distance = 0;
      for (const x of [bounds.min.x,bounds.max.x]) for (const y of [bounds.min.y,bounds.max.y]) for (const z of [bounds.min.z,bounds.max.z]) {
        delta.set(x,y,z).sub(target);
        distance = Math.max(distance,delta.dot(direction) + Math.max(
          Math.abs(delta.dot(right))/(tan*camera.aspect), Math.abs(delta.dot(up))/tan
        ));
      }
      camera.position.copy(target).addScaledVector(direction, distance*1.04);
    }
    draw();
  }

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (width === w && height === h) return;
    width = w; height = h;
    if (!width || !height) return;
    camera.aspect = width / height;
    if (ready && view) preset(view);
    else draw();
  }

  function zoom(factor) {
    if (!ready) return;
    drag.flush();
    if (eyeLevel) {
      const fov = T.MathUtils.clamp(camera.fov*factor,23,86);
      if (fov === camera.fov) return;
      camera.fov = fov;
    } else {
      delta.subVectors(camera.position,target);
      const length = delta.length();
      const next = T.MathUtils.clamp(length*factor,span*.025,span*6);
      if (Math.abs(length-next) < 1e-10) return;
      camera.position.copy(target).add(delta.setLength(next));
    }
    view = null;
    draw(true);
  }
  function pan(x,y) {
    const scale = camera.position.distanceTo(target) * 2 * Math.tan(camera.fov * Math.PI / 360) / height;
    delta.set(x*scale,y*scale,0).applyQuaternion(camera.quaternion);
    target.add(delta); camera.position.add(delta);
  }
  function rotate(x,y) {
    // At eye level rotate in place. Orbiting a long way around an indoor
    // target would carry the camera straight through shelves and walls.
    if (eyeLevel) {
      spherical.setFromVector3(delta.subVectors(target,camera.position));
      spherical.theta -= x * camera.fov * Math.PI / (180*height);
      spherical.phi = T.MathUtils.clamp(spherical.phi - y * camera.fov * Math.PI / (180*height),.12,Math.PI-.12);
      target.copy(camera.position).add(delta.setFromSpherical(spherical));
      return;
    }
    spherical.setFromVector3(delta.subVectors(camera.position,target));
    spherical.theta -= x * 4 / height;
    spherical.phi = T.MathUtils.clamp(spherical.phi - y * 4 / height,.001,Math.PI*.495);
    camera.position.copy(target).add(delta.setFromSpherical(spherical));
  }

  // Only track intentional drags inside this canvas. No pointer capture,
  // pointer lock, global mouse events, context-menu or wheel interception.
  function requestMove(translate) {
    view = null;
    draw(true,eyeLevel && !translate);
  }
  const drag = trackDrag(canvas,{
    ready:() => ready && visible,
    request:requestMove,
    apply:(dx,dy,translate) => translate ? pan(-dx,dy) : rotate(dx,dy),
    changed:scheduleStill
  });
  function step(x,y,turn) {
    drag.flush();
    if (turn) rotate(6*x,6*y);
    else pan(22*x,-22*y);
    requestMove(!turn);
  }
  canvas.addEventListener('keydown', event => {
    if (!ready || event.altKey || event.ctrlKey || event.metaKey) return;
    switch (event.key) {
      case '+': case '=': zoom(.82); break;
      case '-': zoom(1.22); break;
      case 'Home': preset('overview'); break;
      case 'ArrowLeft': step(-1,0,event.shiftKey); break;
      case 'ArrowRight': step(1,0,event.shiftKey); break;
      case 'ArrowDown': step(0,1,event.shiftKey); break;
      case 'ArrowUp': step(0,-1,event.shiftKey); break;
      default: return;
    }
    event.preventDefault();
  });
  canvas.addEventListener('webglcontextlost',onLost);
  const observer = new ResizeObserver(resize);
  stage.prepend(canvas);
  observer.observe(stage);
  resize();

  function clear() {
    stop();
    ready = false;
    // Leave just the last composited frame in place until the replacement
    // paints. Release the outgoing model and all its GPU resources now.
    lod?.dispose();
    lod = null;
    film?.reset(false);
    lightPass?.dispose(); finish?.dispose(); crafted?.dispose();crafted=null;delete canvas.dataset.rebuild;
    lightPass = finish = null;
    delete canvas.dataset.arcPbr;
    releaseModel(model);
    atlas?.dispose();
    atlas?.image?.close?.();
    sun?.shadow.dispose();
    renderer.renderLists.dispose();
    model = scene = bounds = sun = atlas = sky = null;
  }

  async function load(entry, buffer, light, signal) {
    id = entry.scene;
    const root = await decodeModel(buffer, profile);
    if (signal.aborted) { releaseModel(root); signal.throwIfAborted(); }
    model = root;
    bounds = new T.Box3().setFromObject(model);
    bounds.getBoundingSphere(sphere);
    const size = bounds.getSize(new T.Vector3());
    span = Math.max(size.x,size.y,size.z);
    if (!Number.isFinite(span) || span <= 0) throw Error('Empty preview');
    if (light && typeof createImageBitmap === 'function') {
      const image = await createImageBitmap(light, {colorSpaceConversion:'none'}).catch(() => null);
      if (signal.aborted) { image?.close(); signal.throwIfAborted(); }
      if (image) {
        atlas = new T.Texture(image);
        atlas.flipY = false;
        atlas.generateMipmaps = false;
        atlas.minFilter = T.LinearFilter;
        atlas.needsUpdate = true;
      }
    }
    scene = new T.Scene();
    scene.background = new T.Color('#e7ebed');
    environment ||= createEnvironment(renderer,profile.environment);
    scene.environment = environment.texture;
    const outside = ['RF01','RF10','RF11','RF12'].includes(id);
    sun = daylight(scene,bounds,outside,profile.shadow,atlas && id);
    renderer.toneMappingExposure = outside ? 1.04 : id === 'RF02' ? .76 : .91;
    renderer.shadowMap.needsUpdate = true;
    prepareSurfaces(model,id,bounds,atlas,Math.min(renderer.capabilities.getMaxAnisotropy(),4),cameraMoving,environment.roughMap);
    renderer.toneMappingExposure *= exposure[id] || 1;
    crafted = workshop(model,id,false);
    canvas.dataset.rebuild = JSON.stringify(crafted.stats);
    finish = finishScene(model,id,T);
    lightPass = lightSurfaces(model,id);
    canvas.dataset.arcPbr = id;
    lod = motionGeometry(model);
    if (!outside || id === 'RF12') model.add(ceiling(id,bounds));
    if (outside) { sky = skyDome(scene.background); model.add(sky); }
    scene.add(model);
    updateFilm();
    // World transforms in the approved exports never change.
    model.updateMatrixWorld(true);
    cullCopies(scene,model);
    freeAfterUpload(model,lod);
    model.traverse(node => { node.matrixAutoUpdate = node.matrixWorldAutoUpdate = false; });
    const parallel = renderer.extensions.has('KHR_parallel_shader_compile');
    if (parallel) {
      if (film) film.compile(renderer,scene,camera);
      else renderer.compile(scene,camera);
    }
    await uploadMaps(model,atlas,renderer,signal);
    signal.throwIfAborted();
    // Three r180's compileAsync keeps polling even after a model is released.
    // Use the same readiness checks, interruptible on scene switch or close.
    if (parallel) {
      const deadline = performance.now() + 4000;
      while (performance.now() < deadline && renderer.info.programs.some(p => p.isReady?.() === false)) {
        await new Promise(resolve => setTimeout(resolve,12));
        signal.throwIfAborted();
      }
    }
    ready = true;
    preset(closeups[id] ? 'close' : 'overview');
    return !!closeups[id];
  }

  function setVisible(value) {
    if (value === visible) return;
    visible = value;
    if (visible) draw();
    else stop();
  }

  function updateFilm() {
    if (profile.film && renderer.extensions.has('EXT_color_buffer_float')) {
      const interior = !sky || id === 'RF12';
      if (film) film.reset(interior);
      else film = createFilm(interior);
    } else {
      film?.dispose();
      film = null;
    }
  }

  function setQuality(next) {
    if (profile === next) return;
    profile = next;
    if (ready) updateFilm();
    if (sun && sun.shadow.mapSize.x !== profile.shadow) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.normalBias *= sun.shadow.mapSize.x / profile.shadow;
      sun.shadow.mapSize.set(profile.shadow,profile.shadow);
      renderer.shadowMap.needsUpdate = true;
    }
    draw();
  }

  function dispose() {
    observer.disconnect();
    canvas.removeEventListener('webglcontextlost', onLost);
    clear();
    film?.dispose();
    film = null;
    environment?.dispose();
    renderer.dispose();
    // Loss can itself trigger disposal. Avoid requesting the extension
    // on an already lost context or in browsers that do not expose it.
    if (!renderer.getContext().isContextLost() && renderer.extensions.has('WEBGL_lose_context')) {
      renderer.forceContextLoss();
    }
    canvas.remove();
  }
  return {canvas, load, clear, preset, zoom, setVisible, setQuality, dispose};
}
