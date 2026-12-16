import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {qualityFor, drawingSize, MotionBudget, texturePlan} from '../site/scene-budget.js';
import {batchSolids, cullCopies, releaseModel, uploadMaps} from '../site/scene-assets.js';
import {freeAfterUpload, motionGeometry, trackDrag} from '../site/scene-motion.js';
import {createFilm} from '../site/scene-film.js';
import {THREE as T} from '../site/vendor/scene-three.js';

const eco = qualityFor('eco',{}), normal = qualityFor('auto',{}), high = qualityFor('detail',{});

test('automatic quality is conservative, explicit choices win', () => {
  for (const hint of [{touch:true},{small:true},{saveData:true},{memory:4},{cores:2}]) {
    assert.equal(qualityFor('auto',hint),eco);
    assert.equal(qualityFor('detail',hint),high);
  }
  assert.equal(qualityFor('auto',{memory:8,cores:8}),normal);
  assert.equal(eco.film,false);
  assert.ok(eco.pixels < normal.pixels && normal.pixels < high.pixels);
});

test('DPR and fullscreen pixel budgets hold in portrait and landscape', () => {
  for (const [width,height] of [[331,380],[390,844],[844,390],[1366,768],[3840,2160]]) {
    for (const mode of [eco,normal,high]) {
      for (const dpr of [1,1.25,2,4]) {
        const [w,h] = drawingSize(width,height,dpr,mode);
        assert.ok(w*h <= mode.pixels);
        assert.ok(w>0 && h>0 && w<=width*mode.dpr && h<=height*mode.dpr);
        assert.ok(Math.abs(w*height-h*width) <= Math.max(width,height));
      }
    }
  }
  assert.deepEqual(drawingSize(1040,554,1,normal),[1300,692]);
  assert.deepEqual(drawingSize(390,400,3,eco),[390,400]);
});

test('frame pacing preserves display cadence and skips missed slots without catch-up bursts', () => {
  for (const refresh of [60,90,120,144,165]) {
    for (const mode of [normal,eco,high]) {
      const budget = new MotionBudget();
      const draws = [];
      for (let i=0;i<refresh*3;i++) {
        if (budget.due(100+i*1000/refresh,mode.fps)) draws.push(i);
      }
      assert.equal(draws.length,3*mode.fps);
      assert.equal(draws[0],0);
      if (refresh===60 && mode===normal) assert.equal(draws.length,180);
      assert.ok(budget.due(5000,mode.fps));
      assert.equal(budget.due(5001,mode.fps),false);
    }
  }
});

test('texture budget reduces auxiliary maps first, retaining aspect and input', () => {
  const images = [{width:512,height:512,color:true},{width:512,height:256,color:false}];
  const plan = texturePlan(images,1.75);
  assert.deepEqual(plan[0],images[0]);
  assert.equal(plan[1].width,384);
  assert.equal(plan[1].height,192);
  assert.equal(images[1].width,512);
  const heavy = Array.from({length:150},(_,i)=>({width:512,height:512,color:i%3===0}));
  for (const profile of [eco,normal,high]) {
    const cost = texturePlan(heavy,profile.textures).reduce((n,{width,height})=>n+width*height*16/3,0);
    assert.ok(cost <= profile.textures*1024**2);
  }
});

test('shared bitmaps close after all sampler variants upload and model resources release once', async () => {
  const sequence = [], bitmap = {close:()=>sequence.push('close')};
  const a = new T.Texture(bitmap), b = a.clone();
  const material = new T.MeshStandardMaterial({map:a,roughnessMap:b});
  const geometry = new T.BoxGeometry();
  const root = new T.Group();
  root.add(new T.Mesh(geometry,material),new T.Mesh(geometry,material));
  const signal = new AbortController().signal;
  await uploadMaps(root,null,{initTexture:t=>sequence.push(t.id)},signal);
  assert.deepEqual(sequence,[a.id,b.id,'close']);
  for (const value of [geometry,material,a,b]) {
    let count = 0;
    value.addEventListener('dispose',()=>{ assert.equal(++count,1); sequence.push(value.uuid); });
  }
  releaseModel(root);
  for (const value of [geometry,material,a,b]) assert.ok(sequence.includes(value.uuid));
});

test('batching solid parts preserves triangles, transforms, colour and surface finish', () => {
  const root = new T.Group();
  const geometry = new T.PlaneGeometry(1,1);
  const solid = new T.MeshStandardMaterial({color:0xa4806a, roughness:.72, metalness:.26});
  for (let i=0;i<200;i++) {
    const mesh = new T.Mesh(geometry,solid);
    mesh.position.set(i,1,-2);
    mesh.rotation.y = Math.PI/2;
    mesh.updateMatrix();
    root.add(mesh);
  }
  const glass = new T.Mesh(geometry,new T.MeshStandardMaterial({transparent:true, opacity:.5}));
  root.add(glass);
  batchSolids(root);
  assert.equal(root.children.length,2);
  assert.equal(root.children[0],glass);
  const merged = root.children[1].geometry;
  assert.equal(merged.index.count,200*geometry.index.count);
  const {position,normal,color,finish} = merged.attributes;
  const i = 199*geometry.attributes.position.count;
  assert.ok(Math.abs(position.getX(i)-199)<1e-5);
  assert.ok(Math.abs(normal.getX(i)-1)<1e-4);
  assert.ok(Math.abs(color.getZ(i)-solid.color.b)<.00002);
  assert.ok(Math.abs(finish.getX(i)-solid.roughness)<.00002);
  assert.ok(Math.abs(finish.getY(i)-solid.metalness)<.00002);
  releaseModel(root);
});

test('offscreen copies are omitted in the camera view and restored for shadow updates', () => {
  const scene = new T.Scene(), model = new T.Group();
  const camera = new T.PerspectiveCamera(60,1,.1,50);
  const copies = new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),8);
  const matrix = new T.Matrix4();
  for (let i=0;i<8;i++) copies.setMatrixAt(i,matrix.makeTranslation(i*10,0,-4));
  model.position.x = -30;
  model.add(copies);
  scene.add(model);
  scene.updateMatrixWorld(true);
  cullCopies(scene,model);
  function draw(shadows = false) {
    camera.updateMatrixWorld();
    scene.onBeforeRender({shadowMap:{needsUpdate:shadows}},scene,camera);
    copies.getMatrixAt(0,matrix);
    return [copies.count,matrix.elements[12]];
  }
  assert.deepEqual(draw(),[1,30]);
  const version = copies.instanceMatrix.version;
  draw();
  assert.equal(copies.instanceMatrix.version,version);
  camera.position.x = 20;
  assert.deepEqual(draw(),[1,50]);
  assert.deepEqual(draw(true),[8,0]);
  assert.deepEqual(draw(),[1,50]);
  releaseModel(model);
});

test('tight culling skips long offscreen geometry and small batches of dense copies', () => {
  const scene = new T.Scene(), model = new T.Group();
  const camera = new T.PerspectiveCamera(60,1,.1,50);
  const geometry = new T.PlaneGeometry(1,20,50,50), material = new T.MeshStandardMaterial();
  const shelf = new T.Mesh(geometry,material);
  shelf.position.set(-6,0,-4);
  const batch = new T.InstancedMesh(geometry,material,3);
  for (let i=0;i<3;i++) batch.setMatrixAt(i,new T.Matrix4().makeTranslation(i*6,0,-4));
  model.add(shelf,batch);
  scene.add(model);
  scene.updateMatrixWorld(true);
  cullCopies(scene,model);
  function draw(shadows = false) {
    camera.updateMatrixWorld();
    scene.onBeforeRender({shadowMap:{needsUpdate:shadows}},scene,camera);
    return [shelf.visible,batch.count];
  }
  assert.deepEqual(draw(),[false,1]);
  camera.position.x = -6;
  assert.deepEqual(draw(),[true,0]);
  assert.deepEqual(draw(true),[true,3]);
  camera.position.x = 6;
  assert.deepEqual(draw(),[false,1]);
  releaseModel(model);
});

test('merged scenery trims only offscreen index ranges and restores the full shadow pass', () => {
  const scene = new T.Scene(), model = new T.Group();
  const camera = new T.PerspectiveCamera(60,1,.1,50);
  const g = new T.BufferGeometry();
  const vertices = new T.InterleavedBuffer(new Int16Array([
    100,-32767,0,0, 100,0,0,0, 100,32767,0,0
  ]),4);
  g.setAttribute('position',new T.InterleavedBufferAttribute(vertices,3,1,true));
  const indices = new Uint16Array(600003);
  indices.fill(1,300000,330000);
  indices.fill(2,330000);
  g.setIndex(new T.BufferAttribute(indices,1));
  const mesh = new T.Mesh(g,new T.MeshStandardMaterial());
  mesh.scale.x = 10;
  mesh.position.z = -5;
  model.add(mesh);
  scene.add(model);
  scene.updateMatrixWorld(true);
  cullCopies(scene,model);
  freeAfterUpload(model,null);
  vertices.onUploadCallback();
  g.index.onUploadCallback();
  function draw(x,shadows = false) {
    camera.position.x = x;
    camera.updateMatrixWorld();
    scene.onBeforeRender({shadowMap:{needsUpdate:shadows}},scene,camera);
    return [g.drawRange.start,g.drawRange.count];
  }
  assert.deepEqual(draw(0),[300000,30000]);
  assert.deepEqual(draw(-10),[0,300000]);
  assert.deepEqual(draw(10),[330000,270003]);
  assert.deepEqual(draw(5),[600003,0]);
  assert.deepEqual(draw(5,true),[0,600003]);
  releaseModel(model);
});

test('immutable geometry keeps bounds and counts when shared CPU arrays are released', () => {
  const buffer = new T.InterleavedBuffer(new Float32Array([
    0,0,0, 0,0,  2,0,0, 1,0,  0,2,0, 0,1
  ]),5);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0));
  geometry.setAttribute('uv',new T.InterleavedBufferAttribute(buffer,2,3));
  geometry.setIndex([0,1,2]);
  const mesh = new T.InstancedMesh(geometry,new T.MeshStandardMaterial(),2);
  freeAfterUpload(mesh,null);
  assert.equal(buffer.array.length,15);
  buffer.onUploadCallback();
  geometry.index.onUploadCallback();
  assert.equal(buffer.array,null);
  assert.equal(geometry.index.array,null);
  assert.equal(geometry.index.count,3);
  assert.equal(geometry.attributes.position.count,3);
  assert.equal(mesh.instanceMatrix.array.length,32);
  assert.deepEqual(geometry.boundingBox.max.toArray(),[2,2,0]);
  assert.ok(geometry.boundingSphere.radius>0);
  releaseModel(mesh);
});

test('large structural surfaces retain original indices, including scaled copies', () => {
  const geometry = new T.PlaneGeometry(1,1,20,20);
  const mesh = new T.InstancedMesh(geometry,new T.MeshStandardMaterial(),1000);
  mesh.setMatrixAt(999,new T.Matrix4().makeScale(10,10,10));
  assert.equal(motionGeometry(mesh),null);
  releaseModel(mesh);
});

test('secondary indices never replace surfaces in the middle of a gesture', t => {
  const workers = [];
  const original = globalThis.Worker;
  t.after(()=>{ if (original) globalThis.Worker=original; else delete globalThis.Worker; });
  globalThis.Worker = class {
    constructor(url) {
      assert.ok(url.pathname.endsWith('/scene-lod-worker.js'));
      workers.push(this);
    }
    postMessage(data) { this.data=data; }
    terminate() { this.closed=true; }
  };
  const geometry = new T.PlaneGeometry(1,1,20,20);
  const plain = new T.Mesh(geometry,new T.MeshStandardMaterial());
  assert.equal(motionGeometry(plain),null);
  const repeated = new T.InstancedMesh(geometry,plain.material,1000);
  repeated.setMatrixAt(999,new T.Matrix4().makeScale(2.5,2.5,2.5));
  const lod = motionGeometry(repeated);
  freeAfterUpload(repeated,lod);
  geometry.index.onUploadCallback();
  geometry.attributes.position.onUploadCallback();
  geometry.attributes.normal.onUploadCallback();
  assert.equal(geometry.attributes.normal.array,null);
  assert.ok(geometry.attributes.position.array && geometry.index.array);
  assert.equal(workers.length,0);
  lod.use(true);
  assert.equal(workers.length,1);
  const worker = workers[0];
  assert.equal(worker.data.error,.008/2.5,'the largest copy sets the shared simplification budget');
  assert.notEqual(worker.data.indices.buffer,geometry.index.array.buffer);
  worker.onmessage({data:new Uint16Array([0,1,2])});
  assert.ok(worker.closed);
  assert.equal(geometry.attributes.position.array,null);
  assert.equal(geometry.index.array,null);
  assert.equal(repeated.geometry,geometry);
  lod.use(false);
  lod.use(true);
  assert.equal(repeated.geometry.index.count,3);
  assert.equal(repeated.geometry.attributes.position,geometry.attributes.position);
  lod.use(false);
  assert.equal(repeated.geometry,geometry);
  assert.equal(geometry.index.count,2400);
  lod.dispose();
  releaseModel(repeated);
});

test('interrupting geometry work preserves pending uploads and releases them on worker failure', t => {
  const workers = [], original = globalThis.Worker;
  t.after(()=>{ if (original) globalThis.Worker=original; else delete globalThis.Worker; });
  globalThis.Worker = class {
    constructor() { workers.push(this); }
    postMessage() {}
    terminate() { this.closed=true; }
  };
  const geometry = new T.PlaneGeometry(1,1,20,20);
  const mesh = new T.InstancedMesh(geometry,new T.MeshStandardMaterial(),1000);
  const lod = motionGeometry(mesh);
  freeAfterUpload(mesh,lod);
  geometry.index.onUploadCallback();
  lod.use(true);
  lod.stop();
  assert.ok(workers[0].closed && !workers[0].onmessage);
  assert.ok(geometry.index.array);
  lod.use(true);
  workers[1].onerror();
  assert.ok(workers[1].closed);
  assert.equal(geometry.index.array,null);
  assert.ok(geometry.attributes.position.array);
  geometry.attributes.position.onUploadCallback();
  assert.equal(geometry.attributes.position.array,null);
  lod.use(false);
  lod.use(true);
  assert.equal(workers.length,2);
  assert.equal(mesh.geometry,geometry);
  lod.dispose();
  releaseModel(mesh);
});

test('drag work is coalesced per frame, with ordered Shift changes and final deltas', () => {
  const canvas = new EventTarget(), applied = [], requests = [], states = [];
  let ready = false;
  const drag = trackDrag(canvas,{
    ready:() => ready,
    request:pan => requests.push(pan),
    apply:(...args) => applied.push(args),
    changed:() => states.push(drag.active)
  });
  function send(type,x=0,y=0,shiftKey=false,pointerId=7,buttons=1) {
    canvas.dispatchEvent(Object.assign(new Event(type),{
      isPrimary:true,button:0,clientX:x,clientY:y,shiftKey,pointerId,buttons
    }));
  }
  send('pointerdown');
  assert.equal(drag.active,false);
  ready = true;
  send('pointerdown');
  for (let i=1;i<=100;i++) send('pointermove',i,-i);
  send('pointermove',400,0,false,8);
  send('pointerleave',0,0,false,8);
  assert.deepEqual(applied,[]);
  assert.deepEqual(requests,[false]);
  drag.flush();
  drag.flush();
  assert.deepEqual(applied,[[100,-100,false]]);
  send('pointermove',105,-95);
  send('pointermove',107,-98,true);
  send('pointermove',110,-98,true);
  send('pointerup');
  assert.deepEqual(applied.slice(1),[[5,5,false],[5,-3,true]]);
  assert.deepEqual(requests,[false,false,true]);
  assert.deepEqual(states,[true,false]);
  for (const type of ['pointerleave','pointercancel','blur','pointermove']) {
    send('pointerdown',1,1);
    send('pointermove',3,2);
    send(type,0,0,false,7,0);
    assert.equal(drag.active,false);
    assert.deepEqual(applied.at(-1),[2,1,false]);
  }
  send('pointerdown');
  send('pointermove',18,18);
  drag.cancel();
  drag.flush();
  assert.equal(applied.length,7);
});

test('renderer has no global pointer capture, wheel blocking or permanent frame loop', () => {
  for (const file of ['scene-viewer.js','scene-renderer.js','scene-motion.js']) {
    const source=readFileSync(new URL('../site/'+file,import.meta.url),'utf8');
    assert.doesNotMatch(source,/requestPointerLock|setPointerCapture|setAnimationLoop|setInterval\s*\(/);
    assert.doesNotMatch(source,/addEventListener\(['"]wheel|(?:document|window)\.addEventListener\(['"](?:pointer|mouse)/);
  }
});

test('motion reprojects through pan, rotation and zoom, invalidating history on settle or resize', () => {
  const film = createFilm(true);
  const camera = new T.PerspectiveCamera(55,2,.08,60), scene = new T.Scene();
  let current, prior, previousClip, movingFrame, calls;
  const renderer = {
    domElement:{width:1200,height:600},
    autoClear:true, target:null,
    setRenderTarget(target) { this.target = target; },
    getRenderTarget() { return this.target; },
    render(drawable) {
      calls++;
      if (drawable === scene) {
        current = this.target;
        camera.updateMatrixWorld();
        const {x,y} = this.target.viewport;
        assert.equal(this.target.width,this.domElement.width+2*x);
        assert.equal(this.target.height,this.domElement.height+2*y);
        assert.ok(x<=80 && x<=.05*this.domElement.width);
        assert.ok(y<=80 && y<=.05*this.domElement.height);
        assert.equal(this.target.texture.format,T.RGBFormat);
        assert.equal(this.target.texture.type,T.UnsignedInt101111Type);
        assert.equal(this.target.viewport.z,expectedWidth);
        assert.equal(this.target.viewport.w,expectedWidth/2);
        return;
      }
      assert.equal(this.target,null,'resolve and tone mapping write directly to the canvas');
      if (movingFrame) {
        const u = drawable.material.uniforms;
        assert.equal(u.hdr.value,current.texture);
        assert.equal(u.depth.value,current.depthTexture);
        assert.deepEqual(u.sourceSize.value.toArray(),[expectedWidth,expectedWidth/2]);
        assert.equal(u.valid.value,shouldReuse);
        if (shouldReuse) {
          assert.notEqual(prior,current);
          assert.notEqual(prior.depthTexture,current.depthTexture);
          assert.equal(u.history.value,prior.texture);
          assert.equal(u.historyDepth.value,prior.depthTexture);
          assert.deepEqual(u.previousClip.value.toArray(),previousClip);
          assert.deepEqual(u.historyRegion.value.toArray(),[expectedWidth/prior.width,expectedWidth/2/prior.height]);
          assert.equal(Math.min(current.width,prior.width),expectedWidth);
          assert.equal(Math.min(current.height,prior.height),expectedWidth/2);
          const reprojected = point.clone().project(camera).applyMatrix4(u.previousFromCurrent.value);
          assert.ok(reprojected.distanceTo(previousPoint)<1e-10);
        }
        temporalFrames++;
      }
    }
  };
  let expectedWidth, shouldReuse, previousPoint, temporalFrames = 0;
  const point = new T.Vector3(.1,.25,-3);
  function draw(width, moving, reuse) {
    calls = 0;
    movingFrame = moving;
    expectedWidth = width;
    shouldReuse = reuse;
    renderer.domElement.width = width;
    renderer.domElement.height = width/2;
    film.render(renderer,scene,camera,moving);
    assert.equal(calls,2,'one geometry pass and one display pass');
    prior = current;
    previousClip = [camera.near,camera.far];
    assert.equal(renderer.target,null);
    assert.equal(renderer.autoClear,true);
    previousPoint = point.clone().project(camera);
  }
  try {
    draw(800,false,false);
    draw(800,true,false);
    camera.position.set(.25,.12,.8);
    camera.lookAt(.7,.35,-4);
    camera.fov = 43;
    camera.near = .25;
    camera.far = 40;
    camera.updateProjectionMatrix();
    draw(800,true,true);
    draw(800,true,true);
    draw(800,false,false);
    draw(800,true,false);
    draw(600,true,false);
    draw(600,true,true);
    film.reset(false);
    draw(600,true,false);
    assert.equal(temporalFrames,7);
  } finally { film.dispose(); }
});

test('fixed-eye turns preserve full resolution and reuse the original HDR only inside the frustum', () => {
  const film = createFilm(true), scene = new T.Scene();
  const camera = new T.PerspectiveCamera(54,2,.08,60);
  camera.position.set(2,1.5,5);
  let captures = 0, temporal = 0, source, projection;
  const renderer = {
    domElement:{width:1200,height:600}, autoClear:true, target:null,
    setRenderTarget(t) { this.target = t; },
    getRenderTarget() { return this.target; },
    render(object,eye) {
      if (object === scene) {
        eye.updateMatrixWorld();
        source = new T.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
        captures++;
        if (eye !== camera) {
          for (const [axis,index] of [['width',0],['height',5]]) {
            const scale = this.target[axis]*eye.projectionMatrix.elements[index];
            assert.ok(Math.abs(scale-this.domElement[axis]*camera.projectionMatrix.elements[index])<1e-9);
          }
        }
      } else if (object.material.fragmentShader.includes('uniform sampler2D history,')) {
        temporal++;
        assert.equal(this.target,null);
        assert.equal(object.material.uniforms.valid.value,false);
      } else projection = object.material.uniforms.previousFromCurrent.value;
    }
  };
  function draw(moving, fixedEye=true) {
    film.render(renderer,scene,camera,moving,fixedEye);
    assert.equal(renderer.getRenderTarget(),null);
    assert.equal(renderer.autoClear,true);
    if (fixedEye) {
      for (const z of [3,-16]) {
        const world = new T.Vector3(2,1.4,z);
        const reprojected = world.clone().project(camera).applyMatrix4(projection);
        const original = world.applyMatrix4(source);
        assert.ok(Math.hypot(original.x-reprojected.x,original.y-reprojected.y)<1e-9);
      }
    }
  }
  try {
    draw(false);
    for (let n=0;n<60;n++) {
      camera.rotation.y = Math.sin(n*.25)*.012;
      draw(true);
    }
    assert.equal(captures,1);
    assert.equal(temporal,0);
    camera.rotation.y = .6;
    draw(true);
    assert.equal(captures,2);
    camera.position.x += .025;
    draw(true);
    assert.equal(captures,3);
    camera.fov = 46;
    camera.updateProjectionMatrix();
    draw(true);
    assert.equal(captures,4);
    renderer.domElement.width = 1000;
    renderer.domElement.height = 500;
    draw(true);
    assert.equal(captures,5);
    draw(true,false);
    assert.equal(temporal,1);
    draw(true);
    assert.equal(captures,7);
    draw(false);
    assert.equal(captures,8);
    film.reset(false);
    draw(true);
    assert.equal(captures,9,'a new scene with the same pose must not display the old scene');
  } finally { film.dispose(); }
});
