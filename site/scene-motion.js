import {THREE as T} from './vendor/scene-three.js';

// Input may arrive much faster than the display refreshes. Accumulate deltas
// until the next actual draw, but preserve the order of pan/turn changes.
export function trackDrag(canvas, {ready, request, apply, changed}) {
  let drag;
  function flush() {
    if (!drag || (!drag.dx && !drag.dy)) return;
    apply(drag.dx,drag.dy,drag.pan);
    drag.dx = drag.dy = 0;
  }
  function finish(event) {
    if (!drag || (event.pointerId != null && event.pointerId !== drag.id)) return;
    flush();
    drag = null;
    changed();
  }
  canvas.addEventListener('pointerdown', event => {
    if (drag || !ready() || !event.isPrimary || event.button !== 0) return;
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY, dx:0, dy:0, pan:event.shiftKey};
    changed();
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    if (!(event.buttons & 1)) { finish(event); return; }
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!dx && !dy) return;
    if (event.shiftKey !== drag.pan) flush();
    const first = !drag.dx && !drag.dy;
    drag.pan = event.shiftKey;
    drag.x = event.clientX; drag.y = event.clientY;
    drag.dx += dx; drag.dy += dy;
    if (first) request(drag.pan);
  });
  for (const type of ['pointerup','pointerleave','pointercancel','blur']) {
    canvas.addEventListener(type, finish);
  }
  return {get active() { return !!drag; }, flush, cancel() { drag = null; }};
}

// The exports are immutable. After GPU upload only bounds, counts and
// attribute formats are needed for drawing. A lost context reloads the GLB.
// Keep the CPU data for a queued worker until both consumers are finished.
function storage(attribute) { return attribute.data ?? attribute; }
function discard() { this.array = null; }

export function freeAfterUpload(root, motion) {
  root.traverse(node => {
    if (!node.isMesh) return;
    const g = node.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    if (!g.boundingSphere) g.computeBoundingSphere();
    function register(attribute) {
      const buffer = storage(attribute);
      if (!motion?.retains(buffer)) buffer.onUpload(discard);
    }
    if (g.index) register(g.index);
    for (const attribute of Object.values(g.attributes)) register(attribute);
  });
}

// A relative mesh error tolerable on a single prop can displace a wall
// by several centimetres. The reviewed exports use metres. Measure each
// copy separately, since the bounds of an instanced mesh span the site.
function partError({geometry,meshes}) {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const large = geometry.attributes.position.count > 240000;
  const matrix = new T.Matrix4(), box = new T.Box3(), size = new T.Vector3();
  let side = 0;
  function measure(transform) {
    box.copy(geometry.boundingBox).applyMatrix4(transform).getSize(size);
    side = Math.max(side,size.x,size.y,size.z);
  }
  for (const mesh of meshes) {
    if (!mesh.isInstancedMesh) measure(mesh.matrixWorld);
    else for (let i=0;i<mesh.count;i++) {
      mesh.getMatrixAt(i,matrix);
      measure(matrix.premultiply(mesh.matrixWorld));
    }
  }
  if (side > (large ? 1 : 4)) return 0;
  // Keep the nominal error budget near 8 mm even for differently sized
  // copies. Use the tighter limit for the memory-bounded simplifier.
  return large ? .002 : Math.min(.004,.008/side);
}

// Only large scenes benefit. Build alternative indices lazily, on one worker,
// once a real interaction has begun. The original attributes and bounds are
// shared. No replacement GLB or extra texture set is downloaded.
export function motionGeometry(root) {
  const groups = new Map();
  let triangles = 0;
  root.traverse(mesh => {
    const geometry = mesh.geometry;
    if (!mesh.isMesh || !geometry.index || geometry.groups.length || mesh.material.transparent) return;
    if (!groups.has(geometry)) groups.set(geometry, {geometry, meshes:[], weight:0});
    const group = groups.get(geometry);
    const count = geometry.index.count / 3 * (mesh.isInstancedMesh ? mesh.count : 1);
    group.meshes.push(mesh);
    group.weight += count;
    triangles += count;
  });
  if (triangles < 650000) return null;
  const queue = [];
  for (const group of groups.values()) {
    if (group.weight < 65000) continue;
    group.error = partError(group);
    if (group.error) queue.push(group);
  }
  queue.sort((a,b) => b.weight - a.weight);
  if (!queue.length) return null;
  const done = [];
  const pending = new Map(), uploaded = new WeakSet();
  function rememberUpload() { uploaded.add(this); }
  for (const group of queue) {
    group.inputs = [storage(group.geometry.attributes.position),group.geometry.index];
    for (const buffer of group.inputs) {
      pending.set(buffer,(pending.get(buffer) || 0)+1);
      buffer.onUpload(rememberUpload);
    }
  }
  function releaseInputs(group) {
    for (const buffer of group.inputs) {
      const users = pending.get(buffer)-1;
      if (users) pending.set(buffer,users);
      else {
        pending.delete(buffer);
        buffer.onUpload(discard);
        if (uploaded.has(buffer)) buffer.array = null;
      }
    }
  }
  let worker, active = false;

  function stop() {
    if (worker) worker.onmessage = worker.onerror = null;
    worker?.terminate();
    worker = null;
  }

  function cancel() {
    stop();
    for (const group of queue) releaseInputs(group);
    queue.length = 0;
  }

  function next() {
    if (!queue.length) { stop(); return; }
    const group = queue[0], geometry = group.geometry;
    const p = geometry.attributes.position;
    const positions = p.array.slice(), indices = geometry.index.array.slice();
    worker.postMessage({
      count:p.count, stride:p.data?.stride ?? p.itemSize, offset:p.offset ?? 0,
      positions, indices, error:group.error
    }, [positions.buffer, indices.buffer]);
  }

  function start() {
    try {
      worker = new Worker(new URL('./scene-lod-worker.js', import.meta.url), {type:'module'});
      worker.onerror = cancel;
      worker.onmessage = ({data}) => {
        const group = queue.shift(), source = group.geometry;
        releaseInputs(group);
        if (data?.length && data.length < source.index.count * .85) {
          const low = group.low = new T.BufferGeometry();
          for (const [name,attr] of Object.entries(source.attributes)) low.setAttribute(name,attr);
          low.setIndex(new T.BufferAttribute(data,1).onUpload(discard));
          low.boundingBox = source.boundingBox;
          low.boundingSphere = source.boundingSphere;
          done.push(group);
          // Introduce the new indices only at the next gesture boundary.
          // Swapping topology mid-drag makes small silhouettes pop.
        }
        next();
      };
      next();
    } catch {
      // Module workers can be unavailable with a restrictive CSP.
      cancel();
    }
  }

  function use(moving) {
    if (moving && queue.length && !worker) start();
    if (moving === active) return;
    active = moving;
    for (const group of done) {
      for (const mesh of group.meshes) mesh.geometry = active ? group.low : group.geometry;
    }
  }

  function dispose() {
    cancel();
    use(false);
    for (const group of done) group.low.dispose();
  }
  return {use, stop, dispose, retains:buffer => pending.has(buffer)};
}
