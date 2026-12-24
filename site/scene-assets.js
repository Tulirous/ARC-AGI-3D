import {GLTFLoader, MeshoptDecoder, THREE as T} from './vendor/scene-three.js';
import {texturePlan} from './scene-budget.js';

// The preview manifest permits embedded WebP. Read just the dimensions so
// createImageBitmap can downsize at decode time, before allocating GPU storage.
function webp(view, offset) {
  const tag = view.getUint32(offset + 12);
  const p = offset + 20;
  if (tag === 0x56503858) { // VP8X
    const u24 = i => view.getUint16(i, true) + view.getUint8(i+2)*65536;
    return {width:u24(p+4)+1, height:u24(p+7)+1};
  }
  if (tag === 0x56503820) { // VP8
    return {width:view.getUint16(p+6,true)&16383, height:view.getUint16(p+8,true)&16383};
  }
  if (tag === 0x5650384c) { // VP8L
    const word = view.getUint32(p+1,true);
    return {width:(word&16383)+1, height:((word>>>14)&16383)+1};
  }
  return null;
}

// Preserve GLTFLoader's sampler, texture-transform, color space and source
// sharing logic. Only the ImageBitmap options differ for a budgeted map.
function imagePlugin(buffer, budget) {
  const view = new DataView(buffer);
  const bin = 28 + view.getUint32(12, true);
  const name = 'EXT_texture_webp';
  return parser => {
    const {images, textures, materials, bufferViews} = parser.json;
    const source = index => textures[index]?.extensions?.[name]?.source;
    const color = new Set(materials.map(m => source(m.pbrMetallicRoughness?.baseColorTexture?.index)));
    const sizes = images.map(({bufferView}, index) => ({
      ...webp(view, bin + (bufferViews[bufferView].byteOffset || 0)), color:color.has(index)
    }));
    const plan = texturePlan(sizes, budget);
    return {name, loadTexture(index) {
      const i = source(index);
      if (i === undefined) return null;
      const {width,height} = plan[i];
      let loader = parser.textureLoader;
      if (loader.isImageBitmapLoader && width && height && (width !== sizes[i].width || height !== sizes[i].height)) {
        loader = new T.ImageBitmapLoader(parser.options.manager).setOptions({
          premultiplyAlpha:'none', resizeWidth:width, resizeHeight:height, resizeQuality:'high'
        });
      }
      return parser.loadTextureImage(index, i, loader);
    }};
  };
}

// A few hundred small solid-colour parts dominate draw calls in RF01.
// Batch compatible parts once in model coordinates. Store their original
// linear colours and PBR factors per vertex, preserving every triangle.
export function batchSolids(root) {
  if (root.children.length < 200) return;
  const parts = root.children.filter(mesh => {
    const mat = mesh.material, g = mesh.geometry;
    return mesh.isMesh && !mesh.isInstancedMesh && !mesh.children.length &&
      g.index && g.attributes.normal && !g.attributes.color && !g.groups.length &&
      mesh.matrix.determinant() > 0 && mat.isMeshStandardMaterial && !mat.isMeshPhysicalMaterial &&
      mat.side === T.FrontSide && !mat.transparent && !mat.alphaTest && !mat.flatShading &&
      mat.emissive.getHex() === 0 && !Object.values(mat).some(v => v?.isTexture);
  });
  if (parts.length < 64) return;
  const count = parts.reduce((n,m) => n + m.geometry.attributes.position.count,0);
  const indices = parts.reduce((n,m) => n + m.geometry.index.count,0);
  const positions = new Float32Array(count*3), normals = new Int16Array(count*3);
  const colors = new Uint16Array(count*3), finish = new Uint16Array(count*2);
  const index = count > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
  const p = new T.Vector3(), n = new T.Vector3(), basis = new T.Matrix3();
  let vertex = 0, cursor = 0;
  for (const {geometry,material,matrix} of parts) {
    const {position,normal} = geometry.attributes;
    const {color,roughness,metalness} = material;
    basis.getNormalMatrix(matrix);
    for (const i of geometry.index.array) index[cursor++] = vertex+i;
    for (let i=0; i<position.count; i++,vertex++) {
      p.fromBufferAttribute(position,i).applyMatrix4(matrix).toArray(positions,vertex*3);
      n.fromBufferAttribute(normal,i).applyNormalMatrix(basis).multiplyScalar(32767).round().toArray(normals,vertex*3);
      colors[vertex*3] = Math.round(color.r*65535);
      colors[vertex*3+1] = Math.round(color.g*65535);
      colors[vertex*3+2] = Math.round(color.b*65535);
      finish[vertex*2] = Math.round(roughness*65535);
      finish[vertex*2+1] = Math.round(metalness*65535);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(positions,3));
  geometry.setAttribute('normal',new T.BufferAttribute(normals,3,true));
  geometry.setAttribute('color',new T.BufferAttribute(colors,3,true));
  geometry.setAttribute('finish',new T.BufferAttribute(finish,2,true));
  geometry.setIndex(new T.BufferAttribute(index,1));
  root.remove(...parts);
  root.add(new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true})));
}

// The industrial park reuses the same opaque mesh as many as 26 times.
// Batch only exact geometry/material matches with unmirrored transforms.
function batchCopies(root) {
  const groups = new Map();
  for (const mesh of root.children) {
    if (!mesh.isMesh || mesh.children.length || mesh.material.transparent || mesh.matrix.determinant() <= 0) continue;
    const key = mesh.geometry.uuid + mesh.material.uuid;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(mesh);
  }
  for (const group of groups.values()) {
    if (group.length < 3) continue;
    const {geometry, material} = group[0];
    const batch = new T.InstancedMesh(geometry, material, group.length);
    group.forEach((mesh, index) => batch.setMatrixAt(index, mesh.matrix));
    root.remove(...group);
    root.add(batch);
  }
}

// Wide merged meshes such as the RF10 perimeter already have good index
// locality. Bound consecutive blocks once. Trimming just the two ends
// preserves every visible triangle and still submits a single draw.
const blockIndices = 3 * 10000;
function blockBounds(mesh) {
  const {attributes:{position},index} = mesh.geometry;
  const {array,normalized} = position;
  const stride = position.data?.stride ?? position.itemSize, offset = position.offset ?? 0;
  const coord = normalized ? v => T.MathUtils.denormalize(v,array) : v => v;
  const blocks = [];
  for (let start=0;start<index.count;start+=blockIndices) {
    const end = Math.min(start+blockIndices,index.count);
    let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
    for (let i=start;i<end;i++) {
      const j = offset + index.array[i]*stride;
      minX = Math.min(minX,array[j]);   maxX = Math.max(maxX,array[j]);
      minY = Math.min(minY,array[j+1]); maxY = Math.max(maxY,array[j+1]);
      minZ = Math.min(minZ,array[j+2]); maxZ = Math.max(maxZ,array[j+2]);
    }
    const box = new T.Box3();
    box.min.set(coord(minX),coord(minY),coord(minZ));
    box.max.set(coord(maxX),coord(maxY),coord(maxZ));
    blocks.push(box.applyMatrix4(mesh.matrixWorld));
  }
  return blocks;
}

// The aggregate sphere of a row of copies or a long shelf can surround
// the camera. Check tighter bounds against the actual view (including any
// HDR guard). Keep all shadow casters for the initial light pass.
export function cullCopies(scene, model) {
  const batches = [], solids = [];
  const matrix = new T.Matrix4(), frustum = new T.Frustum();
  const uses = new Map();
  model.traverse(node => {
    if (node.isMesh) uses.set(node.geometry,(uses.get(node.geometry) || 0)+1);
  });
  for (const mesh of model.children) {
    if (mesh.userData?.crafted || !mesh.isMesh || !mesh.visible || mesh.children.length || !mesh.frustumCulled) continue;
    const heavy = mesh.geometry.index?.count >= 12000;
    if (!mesh.isInstancedMesh) {
      if (!heavy) continue;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
      const g = mesh.geometry;
      const split = g.index.count >= 600000 && !g.groups.length && uses.get(g) === 1 &&
        g.drawRange.start === 0 && g.drawRange.count === Infinity &&
        Math.max(box.max.x-box.min.x,box.max.z-box.min.z) > 8;
      solids.push({mesh,box,blocks:split ? blockBounds(mesh) : null});
      continue;
    }
    if (mesh.count > 32 || (!heavy && mesh.count < 8)) continue;
    mesh.computeBoundingSphere();
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const boxes = Array.from({length:mesh.count},(_,i) => {
      mesh.getMatrixAt(i,matrix);
      return mesh.geometry.boundingBox.clone().applyMatrix4(matrix.premultiply(mesh.matrixWorld));
    });
    batches.push({mesh,boxes,matrices:mesh.instanceMatrix.array.slice(),mask:(2**mesh.count-1)|0});
  }
  if (!batches.length && !solids.length) return;
  scene.onBeforeRender = (renderer,scene,camera) => {
    const shadows = renderer.shadowMap.needsUpdate;
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for (const {mesh,box,blocks} of solids) {
      mesh.visible = shadows || frustum.intersectsBox(box);
      if (!blocks || !mesh.visible) continue;
      let start = 0, end = blocks.length;
      if (!shadows) {
        while (start < end && !frustum.intersectsBox(blocks[start])) start++;
        while (start < end && !frustum.intersectsBox(blocks[end-1])) end--;
      }
      const count = mesh.geometry.index.count;
      const first = Math.min(count,start*blockIndices);
      mesh.geometry.setDrawRange(first,Math.min(count,end*blockIndices)-first);
    }
    for (const batch of batches) {
      const {mesh,boxes,matrices} = batch;
      let mask = 0;
      for (let i=0;i<boxes.length;i++) {
        if (shadows || frustum.intersectsBox(boxes[i])) mask |= 1<<i;
      }
      if (mask === batch.mask) continue;
      batch.mask = mask;
      mesh.count = 0;
      for (let i=0;i<boxes.length;i++) {
        if (mask & (1<<i)) mesh.instanceMatrix.array.set(matrices.subarray(16*i,16*i+16),16*mesh.count++);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

// Decode one model at a time. WebAssembly buffers belonging to this worker
// are released when parsing finishes, also on error or a superseded request.
export async function decodeModel(buffer, profile) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(imagePlugin(buffer, profile.textures));
  let worker = false;
  try {
    try { MeshoptDecoder.useWorkers(1); worker = true; } catch { /* CSP may disallow blob workers. */ }
    const gltf = await loader.parseAsync(buffer, '');
    batchSolids(gltf.scene);
    batchCopies(gltf.scene);
    return gltf.scene;
  } finally {
    if (worker) MeshoptDecoder.useWorkers(0);
  }
}

// A source may appear on several materials with different sampling options.
// Upload *all* variants before closing any bitmap. Context loss recreates the
// preview from the content-addressed GLB rather than relying on CPU copies.
export async function uploadMaps(root, atlas, renderer, signal) {
  const textures = new Set(), images = new Set();
  if (atlas) textures.add(atlas);
  root.traverse(node => {
    if (!node.isMesh) return;
    for (const value of Object.values(node.material)) if (value?.isTexture) textures.add(value);
  });
  let start = performance.now();
  for (const texture of textures) {
    renderer.initTexture(texture);
    if (texture.image?.close) images.add(texture.image);
    if (performance.now() - start > 7) {
      await new Promise(resolve => setTimeout(resolve,0));
      signal.throwIfAborted();
      start = performance.now();
    }
  }
  for (const image of images) image.close();
}

export function releaseModel(root) {
  if (!root) return;
  const geometries = new Set(), materials = new Set(), textures = new Set(), images = new Set();
  root.traverse(node => {
    if (node.isInstancedMesh) node.dispose();
    if (node.geometry) geometries.add(node.geometry);
    for (const material of [].concat(node.material || [])) materials.add(material);
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) {
    for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    material.dispose();
  }
  for (const texture of textures) { images.add(texture.image); texture.dispose(); }
  for (const image of images) image?.close?.();
}
