import {THREE as T} from './scene-three.js';

function binary(text, ArrayType) {
  const decoded = atob(text);
  const bytes = new Uint8Array(decoded.length);
  for (let i = 0; i < decoded.length; i++) bytes[i] = decoded.charCodeAt(i);
  return new ArrayType(bytes.buffer);
}

function meshGeometry(data) {
  const words = binary(data.vertices, Uint16Array);
  const xyz = new Float32Array(words.length);
  for (let i = 0; i < words.length; i++) {
    const axis = i % 3;
    xyz[i] = data.origin[axis] + data.step[axis] * words[i];
  }
  const index = binary(data.indices, data.wide ? Uint32Array : Uint16Array);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(xyz, 3));
  geometry.setIndex(new T.BufferAttribute(index, 1));
  geometry.computeVertexNormals();
  return geometry;
}

function shape(item, meshes) {
  const [x, y, z] = item.size;
  switch (item.shape) {
    case 'mesh': return meshes.get(item.mid);
    case 'box': return new T.BoxGeometry(2 * x, 2 * y, 2 * z);
    case 'sphere': return new T.SphereGeometry(x, 20, 14);
    case 'ellipsoid': return new T.SphereGeometry(1, 20, 14).scale(x, y, z);
    case 'capsule': return new T.CapsuleGeometry(x, 2 * y, 6, 16).rotateX(Math.PI / 2);
    case 'cylinder': return new T.CylinderGeometry(x, x, 2 * y, 24).rotateX(Math.PI / 2);
    default: throw new Error('Unsupported robot geometry');
  }
}

export function createRobot(scene, model) {
  const meshes = new Map(Object.entries(model.meshes).map(([k,v]) => [Number(k),meshGeometry(v)]));
  const group = new T.Group();
  group.name = 'Robot';
  const entries = model.geoms.map(item => {
    const [r, g, b, opacity] = item.rgba;
    const material = new T.MeshStandardMaterial({
      color: new T.Color().setRGB(r, g, b, T.SRGBColorSpace),
      roughness: 0.64, metalness: 0.12, opacity, transparent: opacity < 1,
      side: T.DoubleSide
    });
    const node = new T.Mesh(shape(item, meshes), material);
    node.name = item.name || item.link;
    node.castShadow = node.receiveShadow = true;
    node.visible = false;
    group.add(node);
    return {item, node};
  });
  scene.add(group);
  return function update(poses, hidden = []) {
    const skip = new Set(hidden);
    for (const {item, node} of entries) {
      const pose = poses[item.gid];
      node.visible = !!pose && !skip.has(item.link) && !skip.has(item.name) && !skip.has(item.mesh);
      if (!node.visible) continue;
      node.position.fromArray(pose);
      node.quaternion.fromArray(pose, 3);
    }
  };
}
