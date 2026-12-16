import {THREE as T} from './vendor/scene-three.js';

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
  const queue = [...groups.values()].filter(group => group.weight >= 90000)
    .sort((a,b) => b.weight - a.weight);
  if (!queue.length) return null;
  const done = [];
  let worker, active = false;

  function stop() {
    worker?.terminate();
    worker = null;
  }

  function next() {
    if (!queue.length) { stop(); return; }
    const group = queue[0], geometry = group.geometry;
    const p = geometry.attributes.position;
    const positions = p.array.slice(), indices = geometry.index.array.slice();
    worker.postMessage({
      count:p.count, stride:p.data?.stride ?? p.itemSize, offset:p.offset ?? 0,
      positions, indices
    }, [positions.buffer, indices.buffer]);
  }

  function start() {
    try {
      worker = new Worker(new URL('./scene-lod-worker.js', import.meta.url), {type:'module'});
      worker.onerror = () => { queue.length = 0; stop(); };
      worker.onmessage = ({data}) => {
        const group = queue.shift(), source = group.geometry;
        if (data?.length && data.length < source.index.count * .85) {
          const low = group.low = new T.BufferGeometry();
          for (const [name,attr] of Object.entries(source.attributes)) low.setAttribute(name,attr);
          low.setIndex(new T.BufferAttribute(data,1));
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
      queue.length = 0;
      stop();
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
    stop();
    use(false);
    for (const group of done) group.low.dispose();
  }
  return {use, stop, dispose};
}
