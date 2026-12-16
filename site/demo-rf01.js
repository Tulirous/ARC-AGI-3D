import {aim} from './demo-game.js';

// Use the yard's existing sign geometry and UVs. Keep pictograms visible
// when translating the captions below the four yellow warning triangles.
function panelText(T, parts, root, t) {
  if (typeof document === 'undefined') return () => {};
  function label(index, text, paper = '#eeeade', ink = '#20292a', caption = false) {
    const face = parts[index].clone();
    const size = new T.Box3().setFromObject(face, true).getSize(new T.Vector3());
    if (caption) {
      face.scale.y *= .2;
      face.position.y -= size.y * .4;
      face.translateZ(.0005);
      size.y *= .2;
    } else parts[index].visible = false;
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = Math.round(canvas.width * size.y / Math.max(size.x, size.z));
    const ctx = canvas.getContext('2d');
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    face.material = new T.MeshBasicMaterial({map, toneMapped: false});
    root.add(face);
    function write(value) {
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lines = value.split('\n'), spacing = canvas.height / lines.length;
      ctx.font = 'bold ' + Math.round(spacing * .67) + 'px system-ui, sans-serif';
      lines.forEach((line, i) => ctx.fillText(line, canvas.width / 2, spacing * (i + .5), canvas.width * .91));
      map.needsUpdate = true;
    }
    write(text);
    return write;
  }
  if (t('en', 'zh') === 'en') {
    label(57, 'OUTBOUND', '#243e48', '#fff');
    for (const i of [74, 75]) label(i, 'LIGHT\n≤ 1 kg', '#245889', '#fff');
    for (const i of [92, 93]) label(i, 'HEAVY\n> 1 kg', '#dfb137');
    label(118, 'SCALE · kg', '#245889', '#fff');
    label(153, 'MAINS\nFAULT\nDO NOT\nSWITCH ON', '#a5231e', '#fff');
    for (const [i, text] of [
      [132, 'MAINS SUPPLY'], [144, 'MAINS'], [162, 'TRANSFER SWITCH'],
      [163, 'MAINS'], [164, 'GENERATOR'], [166, 'MAINS'], [168, 'BACKUP'],
      [196, 'DIESEL'], [221, 'BACKUP GENERATOR'], [226, 'START'], [227, 'RUN'],
      [246, 'DOOR'], [262, 'DOOR'], [267, 'LIGHTS']
    ]) label(i, text);
    for (const [i, text] of [[169, 'HIGH VOLTAGE'], [208, 'MOVING PARTS'], [209, 'SHOCK RISK'], [210, 'HOT SURFACE']]) {
      label(i, text, '#eeeade', '#20292a', true);
    }
  }
  const display = label(218, t('STANDBY', '待机') + '\n0 V\n0 Hz', '#0d1f19', '#97ffd2');
  return () => display(t('RUNNING', '运行中') + '\n400 V\n50 Hz');
}

// A two-button practice sequence in the public RF01 yard.
export function createLevel({THREE: T, model, root, player, t, box}) {
  // These are mesh indices in the published rf01.glb visual snapshot.
  const parts = model.children;
  const startButton = parts[230], openButton = parts[240], arrow = parts[241];
  const curtain = parts[340], rail = parts[341];
  const showPower = panelText(T, parts, root, t);
  const spawn = {x: 6.15, z: 1.86, yaw: .91};
  const generator = {
    id: 'generator', x: 7.409, y: 1.16, z: .885, range: 1.72,
    label: t('Start the generator', '启动发电机')
  };
  const door = {
    id: 'door', x: -.68, y: 1.38, z: -1.24, range: 1.65,
    label: t('Press the door button', '按下开门按钮')
  };

  // Keep the original button faces, with a contrasting rim around each.
  function rim(x, y, z, color, angle) {
    const ring = new T.Mesh(new T.TorusGeometry(.034, .006, 8, 28),
      new T.MeshStandardMaterial({color, emissive: color, emissiveIntensity: .35}));
    ring.position.set(x, y, z);
    ring.rotation.y = angle;
    root.add(ring);
    return ring.material;
  }
  const generatorRing = rim(7.409, .955, .885, 0x51eb98, -Math.PI / 2);
  const doorRing = rim(-.68, 1.18, -1.255, 0xffb631, 0);
  // Individual lamps in the static preview share materials.
  const lamps = [142, 172, 175, 225, 244, 260, 311].map(i => {
    const light = parts[i];
    light.material = light.material.clone();
    return light.material;
  });
  const pilot = box(.008, .018, .23, 0x234438, 7.409, 1.294, .95);
  const header = box(.94, .044, .012, 0x234438, 1.675, 2.46, -1.16);
  const reflectors = [-1.8, -.9, 0, .9, 1.8].map(offset =>
    box(.23, .032, .006, 0xffbd31, 1.675 + offset, .023, -1.232));

  // Roll the shutter into its housing by hiding the raised slats at the
  // lintel. The remaining slats keep their spacing and texture scale.
  // A replay can share the source mesh, so keep deformation local.
  curtain.geometry = curtain.geometry.clone();
  const vertices = curtain.geometry.getAttribute('position');
  const initialY = Float32Array.from({length: vertices.count}, (_, i) => vertices.getY(i));
  const top = (2.386 - curtain.position.y) / curtain.scale.y;
  const railY = rail.position.y;
  let lift = 0;
  function raise(height) {
    lift = height;
    const dy = height / curtain.scale.y;
    for (let i = 0; i < vertices.count; i++) {
      vertices.setY(i, Math.min(top, initialY[i] + dy));
    }
    vertices.needsUpdate = true;
    rail.position.y = railY + height;
    for (const strip of reflectors) strip.position.y = .023 + height;
  }

  // Floor footprints in the yard and workshop, in metres (x0, x1, z0, z1).
  const solids = [
    [7.39, 9.41, .48, 1.43], [5.07, 8.12, -2.82, -.17],  // generator, electrical cabinets
    [8.54, 9.8, -1.60, -.20], [5.44, 7.56, 4.09, 5.91],
    [-9.8, -5.4, -2.58, -1.82],
    [-5.07, -.38, -1.6, -1.16], [3.73, 5.07, -1.6, -1.16], // frame and front wall
    [-5.12, -4.75, -7, -1.35], [4.75, 5.12, -7, -1.35],
    [-5.12, 5.12, -7, -6.62],
    [-3.41, 2.42, -5.90, -5.11], [2.99, 4.11, -5.91, -5.25],
    [-2.71, -1.89, -2.81, -2.09], [-1.21, -.39, -2.81, -2.09]
  ];
  function canMove(x, z) {
    if (Math.abs(x) > 9.47 || z < -7.35 || z > 6.28) return false;
    if (lift < 1.96 && x > -.61 && x < 3.96 && z > -1.61 && z < -1.0) return false;
    return !solids.some(([x0, x1, z0, z1]) =>
      x > x0 - .23 && x < x1 + .23 && z > z0 - .23 && z < z1 + .23);
  }

  const startX = startButton.position.x, buttonZ = openButton.position.z, arrowZ = arrow.position.z;
  const bearing = (x, z) => Math.atan2(x - player.x, player.z - z);
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  let stage = 'off', elapsed = 0, focus;
  function active() {
    return stage === 'off' ? generator : stage === 'powered' ? door : null;
  }
  function hint() {
    if (stage === 'starting') return t('Generator starting…', '发电机启动中…');
    if (stage === 'opening') return t('The roller door is rising…', '卷帘门正在升起…');
    if (stage === 'open') return t('Power restored. Door open.', '供电已恢复，厂房大门已打开。');
    const target = active();
    const {angle, ready} = aim(player, [target]);
    if (target === generator && player.x > 7.39) {
      return t('Go around to the generator control panel.', '绕到发电机有绿钮的一侧。');
    }
    if (ready) {
      return target === generator
        ? t('Press F on the green start button.', '按 F 触发绿色启动按钮。')
        : t('Press F on the button left of the door.', '按 F 触发门左侧的按钮。');
    }
    if (Math.abs(angle) > .16) return angle < 0
      ? t('Turn left (Q) to face the marker.', '按 Q 左转，对准标记。')
      : t('Turn right (E) to face the marker.', '按 E 右转，对准标记。');
    return target === generator
      ? t('Walk to the generator (W).', '按 W 走向发电机。')
      : t('Walk to the button left of the door (W).', '按 W 走向门左侧的按钮。');
  }

  function interact(target) {
    const current = active();
    if (!current || current.id !== target.id || !aim(player, [current]).ready) return hint();
    if (current === generator) {
      if (player.x > 7.39) return hint();
      stage = 'starting';
      elapsed = 0;
      return t('Generator started. Find the door button.', '发电机已启动，去找开门按钮。');
    }
    stage = 'opening';
    elapsed = 0;
    // The door is to the right of the switch. Follow the opening only
    // while the player leaves movement and camera controls untouched.
    focus = {
      x: player.x, z: player.z, yaw: player.yaw, pitch: player.pitch, lastYaw: player.yaw,
      turn: wrap(bearing(1.675, -1.31) - player.yaw)
    };
    return t('Door motor engaged.', '卷帘门电机已启动。');
  }

  const smooth = v => v * v * (3 - 2 * v);
  function update(dt) {
    elapsed += dt;
    const press = Math.sin(Math.PI * Math.min(1, elapsed / .32));
    if (stage === 'starting') {
      startButton.position.x = startX + .009 * press;
      const power = smooth(Math.min(1, elapsed / .55));
      generatorRing.emissiveIntensity = .35 + power;
      for (const lamp of lamps) lamp.emissiveIntensity = power * 2;
      for (const lamp of [pilot, header]) {
        lamp.material.emissive.setHex(0x4dff9e);
        lamp.material.emissiveIntensity = power;
      }
      if (elapsed >= .55) {
        showPower();
        doorRing.color.setHex(0x4dff9e);
        doorRing.emissive.copy(doorRing.color);
        doorRing.emissiveIntensity = .85;
        stage = 'powered';
      }
    } else if (stage === 'opening') {
      openButton.position.z = buttonZ - .007 * press;
      arrow.position.z = arrowZ - .007 * press;
      if (focus && (player.x !== focus.x || player.z !== focus.z || player.pitch !== focus.pitch ||
        Math.abs(wrap(player.yaw - focus.lastYaw)) > 1e-6)) focus = null;
      if (focus) {
        player.yaw = focus.lastYaw = focus.yaw + focus.turn * smooth(Math.min(1, elapsed / .85));
        if (elapsed >= .85) focus = null;
      }
      const progress = Math.max(0, Math.min(1, (elapsed - .18) / 2.2));
      raise(2.36 * smooth(progress));
      if (progress === 1) stage = 'open';
    }
  }
  return {
    spawn, goal: t('Restore power and open the roller door.', '恢复供电，打开厂房卷帘门。'),
    canMove, hint, interact, update, done: () => stage === 'open',
    animating: () => stage === 'starting' || stage === 'opening',
    targets: () => active() ? [active()] : []
  };
}
