import {aim} from './demo-game.js';

// Library practice. The public cutaway has all eight chairs in one indexed
// mesh. Keep its texture atlas and split only the two chairs in the aisle.
function splitChairs(T, source, parts) {
  const {index, attributes} = source.geometry;
  const faces = [[], [], []], v = new T.Vector3();
  source.updateMatrix();
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    v.fromBufferAttribute(attributes.position, a).applyMatrix4(source.matrix);
    const part = v.x < -2 ? 0 : v.z < 3.9 ? 1 : 2;
    faces[part].push(a, index.getX(i + 1), index.getX(i + 2));
  }
  parts.forEach((parent, i) => {
    const geometry = new T.BufferGeometry();
    for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute);
    geometry.setIndex(faces[i]);
    const mesh = source.clone();
    mesh.geometry = geometry;
    mesh.position.sub(parent.position);
    parent.add(mesh);
  });
  source.visible = false;
}

export function createLevel({THREE: T, model, root, player, t}) {
  const spawn = {x: -.32, z: 3.35, yaw: -Math.PI / 2};
  const group = (x, z) => {
    const node = new T.Group();
    node.position.set(x, 0, z);
    root.add(node);
    return node;
  };
  const chairs = [group(-1.501, 3.35), group(-1.524, 4.45)];
  splitChairs(T, model.children[56], [root, ...chairs]);
  const cart = group(-2.3, 1.3);
  for (const part of model.children.slice(44, 51)) {
    part.position.sub(cart.position);
    cart.add(part);
  }
  // Only the parking sign has a Chinese instruction. The stacks use numbers.
  if (typeof document !== 'undefined' && t('en', 'zh') === 'en') {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 180;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f3c431';
    ctx.fillRect(0, 0, 600, 180);
    ctx.fillStyle = ctx.strokeStyle = '#292418';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 580, 160);
    ctx.font = 'bold 60px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BOOK CART PARKING', 300, 90, 544);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const sign = model.children[4].clone();
    sign.material = new T.MeshBasicMaterial({map, toneMapped: false});
    model.children[4].visible = false;
    root.add(sign);
  }

  const items = chairs.map((node, i) => ({
    id: 'chair-' + i, node, x: -2.58, z: node.position.z,
    angle: i ? .577 : .363, halfX: .26, halfZ: .275, y: 1.04
  }));
  const trolley = {id: 'cart', node: cart, x: 6.5, z: .1, angle: 0, halfX: .45, halfZ: .30, y: 1.15};
  items.push(trolley);

  // Footprints in metres, excluding the movable furniture. The top of the
  // reading table overhangs the empty chair slots by about 17 cm.
  const readingTable = [-3.89, -2.67, 2.7, 5.1];
  const fixed = [
    [-7.3, -5.91, 2.7, 5.10], readingTable,
    [-.8, .8, 1.9, 2.7], [4.42, 5.18, 3.1, 6.1], [-1.11, 1.11, 5.65, 6.35]
  ];
  for (const x of [-4.4, -2.2, 0, 2.2, 4.4]) fixed.push([x - .31, x + .31, -5.3, -.8]);
  for (const x of [-7.44, 7.46]) for (const z of [-6, 6]) fixed.push([x - .32, x + .32, z - .32, z + .32]);

  let held, arm, placing;
  const done = () => items.every(item => item.parked);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  function clear(x, z, w, d, docking = false) {
    if (Math.abs(x) + w > 7.96 || Math.abs(z) + d > 6.45) return false;
    for (const rect of fixed) {
      if (docking && rect === readingTable && held !== trolley && x >= -2.581 && Math.abs(z - held.z) < .16) continue;
      if (x + w > rect[0] && x - w < rect[1] && z + d > rect[2] && z - d < rect[3]) return false;
    }
    for (const item of items) {
      if (item === held) continue;
      const p = item.node.position;
      const tilted = !item.parked && item !== trolley;
      const a = tilted ? .36 : item.halfX;
      const b = tilted ? .36 : item.halfZ;
      if (Math.abs(x - p.x) < w + a && Math.abs(z - p.z) < d + b) return false;
    }
    return true;
  }

  const offset = (a, r) => ({x: r * Math.sin(a), z: -r * Math.cos(a)});
  function fits(x, z) {
    const angle = held.angle - held.node.rotation.y;
    const c = Math.cos(angle), s = Math.sin(angle);
    return clear(x, z, c * held.halfX + s * held.halfZ + .015, c * held.halfZ + s * held.halfX + .015);
  }
  function canMove(x, z) {
    if (!clear(x, z, .22, .22)) return false;
    if (!held) return true;
    if (placing) {
      // Reserve the short release path, leaving the rest of the aisle free.
      const w = held.halfX + .22, d = held.halfZ + .22;
      return x < Math.min(placing.x, held.x) - w || x > Math.max(placing.x, held.x) + w ||
        z < Math.min(placing.z, held.z) - d || z > Math.max(placing.z, held.z) + d;
    }
    const delta = offset(arm.angle, arm.reach);
    return fits(x + delta.x, z + delta.z);
  }
  const approach = (from, to, step) => from + Math.max(-step, Math.min(step, to - from));
  function releasePoint(start, u) {
    // Line the seat up with the slot before sliding it below the overhang.
    const tx = held === trolley ? u : u * u;
    const tz = held === trolley ? u : Math.min(1, 2 * u);
    return {x: start.x + (held.x - start.x) * tx, z: start.z + (held.z - start.z) * tz};
  }
  function update(dt) {
    if (!held) return;
    const node = held.node, p = node.position;
    if (placing) {
      placing.time = Math.min(1, placing.time + dt / .32);
      const a = placing.time, u = a * a * (3 - 2 * a);
      const {x, z} = releasePoint(placing, u);
      p.set(x, placing.y * (1 - u), z);
      node.rotation.y = approach(node.rotation.y, held.angle, dt * 4);
      if (a === 1) {
        node.rotation.y = held.angle;
        held.parked = true;
        held = arm = placing = null;
      }
      return;
    }

    // Keep the castors on the floor. The chairs lift and straighten in hand.
    // Sweep around the player in small steps so turns cannot cut through a desk.
    const diff = player.yaw - arm.angle;
    const turn = Math.atan2(Math.sin(diff), Math.cos(diff));
    const angle = approach(arm.angle, arm.angle + turn, dt * 4);
    const reach = approach(arm.reach, held === trolley ? .94 : .8, dt * 2);
    const delta = offset(angle, reach);
    if (fits(player.x + delta.x, player.z + delta.z)) {
      arm.angle = angle;
      arm.reach = reach;
    }
    const carry = offset(arm.angle, arm.reach);
    p.set(player.x + carry.x, held === trolley ? 0 : approach(p.y, .1, dt * .55), player.z + carry.z);
    node.rotation.y = approach(node.rotation.y, held.angle, dt * 3);
  }

  function targets() {
    if (placing) return [];
    if (held) return [{
      id: 'place', x: held.x, z: held.z, y: held === trolley ? 1.1 : .96, range: 1.42,
      label: held === trolley ? t('Park the cart', '停好还书车') : t('Tuck in the chair', '放回椅子')
    }];
    return items.filter(i => !i.parked).map(i => ({
      id: i.id, x: i.node.position.x, z: i.node.position.z, y: i.y, range: 1.44,
      label: i === trolley ? t('Take the cart', '扶住还书车') : t('Pick up the chair', '拿起椅子')
    }));
  }

  function interact(target) {
    const selected = aim(player, targets());
    if (!selected?.ready || selected.target.id !== target?.id) return hint();
    const action = selected.target;
    if (!held) {
      held = items.find(i => i.id === action.id);
      arm = {angle: Math.atan2(action.x - player.x, player.z - action.z), reach: distance(player, action)};
      return held === trolley ? t('Push along the aisle to the yellow bay.', '沿书架前的通道推到黄色车位。')
        : t('Carry the chair to its spot at the table.', '把椅子搬到桌边标记处。');
    }

    const p = held.node.position;
    const stepBack = t('Step back to leave room.', '后退一点，留出放置空间。');
    const align = t('Face the marker and move closer.', '面向标记，再靠近一点。');
    if (Math.abs(player.x - held.x) < held.halfX + .22 && Math.abs(player.z - held.z) < held.halfZ + .22) return stepBack;
    if (distance(p, held) > .87) return align;
    for (let i = 1; i <= 12; i++) {
      const {x, z} = releasePoint(p, i / 12);
      if (Math.abs(player.x - x) < held.halfX + .21 && Math.abs(player.z - z) < held.halfZ + .21) return stepBack;
      if (!clear(x, z, held.halfX, held.halfZ, true)) return align;
    }
    placing = {time: 0, x: p.x, y: p.y, z: p.z};
    return held === trolley ? t('Cart parked.', '还书车已归位。') : t('Chair tucked in.', '椅子已归位。');
  }

  function hint() {
    if (done()) return t('Both chairs and the cart are in place.', '两把椅子和还书车都已归位。');
    if (placing) return held === trolley ? t('Parking…', '正在停车…') : t('Setting down the chair…', '正在放下椅子…');
    const {ready, angle, target} = aim(player, targets());
    if (held && ready && distance(held.node.position, held) <= .87) {
      return held === trolley ? t('Press F to park the cart.', '按 F 停好还书车。') : t('Press F to tuck in the chair.', '按 F 放好椅子。');
    }
    if (held && Math.abs(angle) > .8) return angle < 0
      ? t('Turn left (Q) toward the marker.', '按 Q 左转，对准标记。')
      : t('Turn right (E) toward the marker.', '按 E 右转，对准标记。');
    if (held === trolley) return t('Push the cart along the shelves to the yellow bay.', '沿书架前的通道把车推到黄色车位。');
    if (held) return t('Carry the chair to the marker by the table.', '把椅子搬到桌边标记处。');
    if (ready && target.id === 'cart') return t('Press F to take the book cart.', '按 F 扶住还书车。');
    const count = items.filter(i => i !== trolley && i.parked).length;
    if (count === 2) return t('Take the cart by the bookshelves.', '去书架前扶住还书车。');
    if (count === 1 && !ready && target.id !== 'cart') return t('Step back and line up with the other chair.', '后退一点，对准另一把椅子。');
    return t('Chairs ' + count + '/2 · Pick up a chair in the aisle.', '椅子 ' + count + '/2 · 拿起过道里的椅子。');
  }
  return {spawn, goal: t('Tuck in two chairs and park the book cart.', '整理两把椅子，将还书车归位。'),
    hint, done, canMove, targets, interact, update, animating: () => Boolean(placing)};
}
