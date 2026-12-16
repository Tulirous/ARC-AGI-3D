// Offline skylight visibility for the reviewed cutaways. Node 22+, no extra packages.
// Run from the repo root with: node scripts/bake_preview_light.mjs [RF02 ...]
import {readFileSync, mkdirSync, writeFileSync} from 'node:fs';
import {crc32, deflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {THREE as T, GLTFLoader, MeshoptDecoder} from '../site/vendor/scene-three.js';

const root = new URL('../site/assets/', import.meta.url);
const {previews} = JSON.parse(readFileSync(new URL('scenes/scene-manifest.json', root)));
const selected = process.argv.slice(2);
const grid = 96, layers = 16, size = grid * 4, samples = 64;
const path = new URL('light/', root);
mkdirSync(path, {recursive:true});

// A single grayscale atlas. Top: a detailed floor. Bottom: a 4 x 4 stack of
// world-space probes. Linear filtering and interpolation work without UV2.
function png(data) {
  function u32(n) { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; }
  function chunk(key, bytes) {
    const body = Buffer.concat([Buffer.from(key), bytes]);
    return Buffer.concat([u32(bytes.length), body, u32(crc32(body))]);
  }
  const rows = Buffer.alloc((size + 1) * size * 2);
  for (let y = 0; y < size * 2; y++) {
    const start = y * (size + 1);
    rows[start] = 1; // PNG Sub filter
    let previous = 0;
    for (let x = 0; x < size; x++) {
      // 32 levels survive bilinear filtering while keeping the download small.
      const value = Math.round(Math.round(data[y * size + x] * 31 / samples) * 255 / 31);
      rows[start + x + 1] = value - previous;
      previous = value;
    }
  }
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR', Buffer.concat([u32(size), u32(size*2), Buffer.from([8,0,0,0,0])])),
    chunk('IDAT', deflateSync(rows,{level:9})), chunk('IEND', Buffer.alloc(0))]);
}

async function geometry(entry) {
  const b = readFileSync(new URL('scenes/' + entry.file, root));
  if (createHash('sha256').update(b).digest('hex') !== entry.sha256) throw Error(entry.file);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // The bake only needs positions. Skip embedded image decoding in Node.
  loader.register(parser => ({name:'SkyVisibility', beforeRoot() {
    parser.json.materials = parser.json.materials.map(m => ({
      alphaMode:m.alphaMode, pbrMetallicRoughness:{baseColorFactor:m.pbrMetallicRoughness?.baseColorFactor}
    }));
  }}));
  const {scene} = await loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '');
  const box = new T.Box3().setFromObject(scene), extent = box.getSize(new T.Vector3());
  const meshes = [], point = new T.Vector3();
  scene.traverse(mesh => {
    if (!mesh.isMesh || mesh.material.transparent || mesh.material.alphaTest) return;
    const pos = mesh.geometry.attributes.position, xyz = new Float32Array(3 * pos.count);
    for (let i = 0; i < pos.count; i++) {
      point.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      xyz[i*3] = (point.x - box.min.x) / extent.x;
      xyz[i*3+1] = point.y;
      xyz[i*3+2] = (point.z - box.min.z) / extent.z;
    }
    meshes.push({xyz, projected:new Float32Array(pos.count * 3), indices:mesh.geometry.index.array});
  });
  return {meshes, extent, height:box.max.y};
}

// Parallel projection onto the ground along one skylight direction. Store the
// highest surface per texel, so a single depth map serves every probe height.
function rasterize(mesh, depth, width, height, sx, sz, ox, oz) {
  const {xyz, projected:p, indices} = mesh;
  for (let i = 0; i < xyz.length; i += 3) {
    p[i] = xyz[i] * size * 2 - xyz[i+1] * sx + ox;
    p[i+1] = xyz[i+1];
    p[i+2] = xyz[i+2] * size * 2 - xyz[i+1] * sz + oz;
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]*3, b = indices[i+1]*3, c = indices[i+2]*3;
    const ax=p[a], az=p[a+2], bx=p[b], bz=p[b+2], cx=p[c], cz=p[c+2];
    const ux=bx-ax, uz=bz-az, vx=cx-ax, vz=cz-az;
    const determinant=ux*vz-uz*vx;
    if (Math.abs(determinant)<1e-7) continue;
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))), x1=Math.min(width-1,Math.max(ax,bx,cx));
    const z0=Math.max(0,Math.ceil(Math.min(az,bz,cz))), z1=Math.min(height-1,Math.max(az,bz,cz));
    for (let z=z0; z<=z1; z++) for (let x=x0; x<=x1; x++) {
      const u=((x-ax)*vz-(z-az)*vx)/determinant, v=((z-az)*ux-(x-ax)*uz)/determinant;
      if (u<0 || v<0 || u+v>1) continue;
      const y=p[a+1]+u*(p[b+1]-p[a+1])+v*(p[c+1]-p[a+1]);
      const index=z*width+x;
      if (y>depth[index]) depth[index]=y;
    }
  }
}

function bake({meshes, extent, height}) {
  const atlas = new Float32Array(size*size*2);
  for (let i=0; i<samples; i++) {
    // Fibonacci disk, cosine-weighted directions. Cutaways are open at the top.
    const angle=i*2.39996322973, r=(i+.5)/samples*.96;
    const slope=Math.sqrt(r/(1-r))*size*2;
    const sx=Math.cos(angle)*slope/extent.x, sz=Math.sin(angle)*slope/extent.z;
    const ox=Math.ceil(Math.max(0,sx*height))+2, oz=Math.ceil(Math.max(0,sz*height))+2;
    const w=size*2+Math.ceil(Math.abs(sx*height))+4, h=size*2+Math.ceil(Math.abs(sz*height))+4;
    const depth=new Float32Array(w*h);
    for(const mesh of meshes) rasterize(mesh,depth,w,h,sx,sz,ox,oz);
    for (let layer=-1; layer<layers; layer++) {
      const floor=layer<0, n=floor ? size : grid, y=floor ? .012 : (layer+.5)*height/layers;
      const offset=floor?0:size*size + (layer%4)*grid + Math.floor(layer/4)*size*grid;
      for (let z=0; z<n; z++) {
        const row=Math.floor((z+.5)*size*2/n - y*sz + oz)*w;
        for (let x=0; x<n; x++) {
          const col=Math.floor((x+.5)*size*2/n - y*sx + ox);
          if(depth[row+col] <= y+.008) atlas[offset+z*size+x]++;
        }
      }
    }
  }
  // Suppress sampling noise without bleeding across neighbouring slices.
  const result = new Float32Array(atlas.length);
  for (let i=0; i<atlas.length; i++) {
    const n=i<size*size?size:grid;
    const x=(i%size)%n, y=Math.floor(i/size)%n;
    result[i]=(atlas[i]*4+atlas[x?i-1:i]+atlas[x+1<n?i+1:i]+atlas[y?i-size:i]+atlas[y+1<n?i+size:i])/8;
  }
  return png(result);
}

for (const entry of previews) {
  if (selected.length && !selected.includes(entry.scene)) continue;
  const bytes=bake(await geometry(entry));
  const name=entry.scene.toLowerCase()+'.png';
  writeFileSync(new URL(name, path), bytes);
  console.log(entry.scene, bytes.length, 'bytes');
}
