// Static presentation meshes only. No simulator, task state or agent observations.
const host = document.querySelector('#scene-explorer');
const stage = document.querySelector('#scene-stage');
const choice = document.querySelector('#scene-choice');
const start = document.querySelector('#scene-start');
const message = document.querySelector('#scene-status');
const top = document.querySelector('#scene-top');
const reset = document.querySelector('#scene-reset');
const fullscreen = document.querySelector('#scene-fullscreen');
const placeholder = stage.querySelector('.scene-placeholder');
const startPanel = stage.querySelector('.scene-start');
const touch = matchMedia('(pointer: coarse)').matches;
let catalog = [], manifest, api, renderer, scene, camera, controls, model, initializer;
let center, modelBounds, span = 1, frame = 0, request = 0, pending, active = false, busy = false, error = false;
let expanded = false, nativeFullscreen = false, previousOverflow = '';
const text = (en, zh) => document.documentElement.lang.startsWith('zh') ? zh : en;

function language() {
  const selected = choice.value;
  if (catalog.length) {
    choice.replaceChildren(...catalog.map(item => {
      const option = document.createElement('option');
      option.value = item.id;
      option.textContent = `${item.id} · ${text(item.en, item.zh)}`;
      return option;
    }));
    choice.value = selected;
  }
  choice.setAttribute('aria-label', text('Choose a scene', '选择场景'));
  document.querySelector('#scene-help').textContent = touch
    ? text('One finger to rotate · Two fingers to pan and zoom', '单指旋转 · 双指平移、缩放')
    : text('Drag to rotate · Right-drag to pan · Scroll to zoom', '拖动旋转 · 右键平移 · 滚轮缩放');
  document.querySelector('#scene-zoom-in').ariaLabel = text('Zoom in', '放大');
  document.querySelector('#scene-zoom-out').ariaLabel = text('Zoom out', '缩小');
  fullscreen.textContent = expanded || document.fullscreenElement
    ? text('Exit full screen', '退出全屏') : text('Full screen', '全屏');
  if (renderer) renderer.domElement.ariaLabel = `${choice.selectedOptions[0]?.textContent}. ${text('3D scene. Drag to orbit. Arrow keys pan; plus and minus zoom; Home resets.', '三维场景。拖动旋转，方向键平移，加减键缩放，Home 重置。')}`;
  if (busy) message.textContent = text('Loading scene…', '正在加载场景…');
  else if (error) message.textContent = text('3D preview unavailable. Try again or watch the video below.', '三维预览暂不可用，可重试或观看下方视频。');
}
new MutationObserver(language).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
language();
let dataRequest;
function loadData() { return dataRequest ||= Promise.all([
  fetch('catalog.json').then(response => { if (!response.ok) throw Error('Catalog unavailable'); return response.json(); }),
  fetch('assets/scenes/scene-manifest.json').then(response => { if (!response.ok) throw Error('Scene manifest unavailable'); return response.json(); })
]).then(([items, previews]) => { catalog = items; manifest = previews; language(); })
  .catch(reason => { dataRequest = null; throw reason; }); }
// Keep the initial static preview usable if data cannot be fetched.
loadData().catch(() => {});

function draw() {
  if (!renderer || frame || document.hidden) return;
  frame = requestAnimationFrame(() => { frame = 0; renderer.render(scene, camera); });
}
function resize() {
  if (!renderer) return;
  const {width, height} = stage.getBoundingClientRect();
  if (!width || !height) return;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  draw();
}
function dispose(root) {
  if (!root) return;
  const geometries = new Set(), materials = new Set(), textures = new Set();
  root.traverse(node => {
    if (node.geometry) geometries.add(node.geometry);
    for (const material of [].concat(node.material || [])) {
      materials.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    }
  });
  geometries.forEach(item => item.dispose());
  materials.forEach(item => item.dispose());
  textures.forEach(item => { item.dispose(); item.source?.data?.close?.(); });
}
function preset(overhead = false) {
  if (!model) return;
  const {THREE} = api;
  const vertical = THREE.MathUtils.degToRad(camera.fov / 2);
  const direction = overhead ? new THREE.Vector3(0, 1, .0001) : new THREE.Vector3(1, 1.05, 1.25).normalize();
  direction.normalize();
  const right = new THREE.Vector3(0, 1, 0).cross(direction).normalize();
  const up = direction.clone().cross(right).normalize();
  let distance = 0;
  for (const x of [modelBounds.min.x, modelBounds.max.x]) for (const y of [modelBounds.min.y, modelBounds.max.y]) for (const z of [modelBounds.min.z, modelBounds.max.z]) {
    const offset = new THREE.Vector3(x, y, z).sub(center);
    distance = Math.max(distance, offset.dot(direction) + Math.max(Math.abs(offset.dot(right)) / (Math.tan(vertical) * camera.aspect), Math.abs(offset.dot(up)) / Math.tan(vertical)));
  }
  distance *= 1.12;
  controls.target.copy(center);
  camera.position.copy(center).addScaledVector(direction, distance);
  camera.near = Math.max(.01, span / 2000);
  camera.far = span * 40;
  camera.updateProjectionMatrix();
  controls.minDistance = span * .08;
  controls.maxDistance = span * 5;
  controls.update();
  draw();
}
function zoom(factor) {
  if (!model) return;
  const offset = camera.position.clone().sub(controls.target);
  offset.setLength(Math.max(controls.minDistance, Math.min(controls.maxDistance, offset.length() * factor)));
  camera.position.copy(controls.target).add(offset);
  controls.update();
  draw();
}
function initialize() {
  return initializer ||= createRenderer().catch(reason => { initializer = null; throw reason; });
}
async function createRenderer() {
  if (renderer) return;
  api = await import('./vendor/scene-three.js');
  const {THREE, OrbitControls, RoomEnvironment} = api;
  renderer = new THREE.WebGLRenderer({antialias:true, alpha:false});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  scene = new THREE.Scene();
  scene.background = new THREE.Color('#f0f2f4');
  scene.add(new THREE.HemisphereLight(0xfffcf5, 0xc5cfdb, 1.25));
  const sun = new THREE.DirectionalLight(0xfff3df, 1.55); sun.position.set(6, 12, 8); scene.add(sun);
  const fill = new THREE.DirectionalLight(0xc5dcff, .35); fill.position.set(-8, 6, -4); scene.add(fill);
  const environment = new RoomEnvironment(), pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(environment, .04).texture;
  scene.environmentIntensity = .55;
  environment.dispose(); pmrem.dispose();
  camera = new THREE.PerspectiveCamera(40, 1, .01, 1000);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.maxPolarAngle = Math.PI * .495;
  controls.enableDamping = false;
  controls.screenSpacePanning = true;
  controls.zoomSpeed = .7;
  controls.rotateSpeed = .7;
  controls.addEventListener('change', draw);
  renderer.domElement.tabIndex = 0;
  renderer.domElement.style.visibility = 'hidden';
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.addEventListener('pointerdown', () => renderer.domElement.focus({preventScroll:true}));
  // Scrolling the page continues until the user deliberately enters the viewer.
  controls.enableZoom = touch;
  renderer.domElement.addEventListener('focus', () => { controls.enableZoom = true; });
  renderer.domElement.addEventListener('blur', () => { controls.enableZoom = touch; });
  renderer.domElement.addEventListener('keydown', event => {
    if (event.key === '+' || event.key === '=') { event.preventDefault(); zoom(.82); }
    else if (event.key === '-') { event.preventDefault(); zoom(1.22); }
    else if (event.key === 'Home') { event.preventDefault(); preset(); }
    else if (event.key.startsWith('Arrow') && model) {
      event.preventDefault();
      const delta = new THREE.Vector3();
      const axis = new THREE.Vector3().setFromMatrixColumn(camera.matrix, event.key === 'ArrowLeft' || event.key === 'ArrowRight' ? 0 : 1);
      delta.copy(axis).multiplyScalar(span * .04 * (event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 : 1));
      controls.target.add(delta); camera.position.add(delta); controls.update(); draw();
    }
  });
  renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault(); error = true; busy = false; language();
    top.disabled = reset.disabled = true;
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => { error = false; message.textContent = ''; top.disabled = reset.disabled = !model; draw(); });
  stage.prepend(renderer.domElement);
  new ResizeObserver(resize).observe(stage);
  resize();
}
async function loadScene() {
  const ticket = ++request;
  const sceneId = choice.value;
  pending?.abort(); const controller = pending = new AbortController();
  busy = true; error = false; stage.setAttribute('aria-busy', 'true');
  if (renderer) { renderer.domElement.style.visibility = 'hidden'; controls.enabled = false; }
  placeholder.hidden = false; stage.querySelector('.scene-zoom').hidden = true;
  top.disabled = reset.disabled = true; startPanel.hidden = true; language();
  try {
    await loadData();
    if (ticket !== request) return;
    await initialize();
    if (ticket !== request) return;
    const entry = manifest.previews.find(item => item.scene === sceneId);
    if (!entry || !/^rf(?:0[1-9]|1[0-2])\.glb$/.test(entry.file)) throw Error('Unknown visual preview');
    const response = await fetch(`assets/scenes/${entry.file}`, {signal:controller.signal});
    if (!response.ok) throw Error('Scene unavailable');
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength !== entry.bytes) throw Error('Incomplete scene');
    if (ticket !== request) return;
    const gltf = await new api.GLTFLoader().setMeshoptDecoder(api.MeshoptDecoder).parseAsync(buffer, '');
    if (ticket !== request) { dispose(gltf.scene); return; }
    if (model) { scene.remove(model); dispose(model); }
    model = gltf.scene;
    scene.add(model);
    const bounds = new api.THREE.Box3().setFromObject(model);
    modelBounds = bounds;
    center = bounds.getCenter(new api.THREE.Vector3());
    const size = bounds.getSize(new api.THREE.Vector3());
    span = Math.max(size.x, size.y, size.z);
    if (!Number.isFinite(span) || span <= 0) throw Error('Empty scene');
    preset();
    renderer.domElement.style.visibility = 'visible'; controls.enabled = true;
    placeholder.hidden = true;
    stage.querySelector('.scene-zoom').hidden = false;
    top.disabled = reset.disabled = false;
    message.textContent = '';
  } catch (reason) {
    if (ticket !== request || reason.name === 'AbortError') return;
    error = true; startPanel.hidden = false;
    console.warn('Scene preview unavailable:', reason.message);
  } finally {
    if (ticket === request) { busy = false; stage.setAttribute('aria-busy', 'false'); language(); }
  }
}
start.addEventListener('click', () => { active = true; loadScene(); });
// Desktop previews appear as the section enters view. Touch users opt in so
// swiping past the section never unexpectedly captures page scrolling.
if (!touch && 'IntersectionObserver' in window) {
  const visible = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    visible.disconnect();
    if (!active) { active = true; loadScene(); }
  }, {rootMargin:'100px'});
  visible.observe(host);
}
choice.addEventListener('change', () => {
  placeholder.src = `assets/paper/${choice.value.toLowerCase()}-cutaway.png`;
  if (active) loadScene();
});
top.addEventListener('click', () => preset(true));
reset.addEventListener('click', () => preset());
document.querySelector('#scene-zoom-in').addEventListener('click', () => zoom(.82));
document.querySelector('#scene-zoom-out').addEventListener('click', () => zoom(1.22));
function setExpanded(value) {
  if (expanded === value) return;
  expanded = value;
  host.classList.toggle('is-expanded', value);
  if (value) { previousOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; }
  else document.body.style.overflow = previousOverflow;
  language(); resize();
}
fullscreen.addEventListener('click', async () => {
  if (expanded || document.fullscreenElement) {
    setExpanded(false);
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    fullscreen.focus();
    return;
  }
  // Embedded browsers may deny native full screen; retain a viewport-filling view.
  setExpanded(true);
  if (document.fullscreenEnabled) await host.requestFullscreen().catch(() => {});
  if (!expanded && document.fullscreenElement === host) await document.exitFullscreen().catch(() => {});
});
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement === host) nativeFullscreen = true;
  else if (nativeFullscreen) { nativeFullscreen = false; setExpanded(false); }
  language(); resize();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && expanded && !document.fullscreenElement) { setExpanded(false); fullscreen.focus(); }
  if (event.key === 'Tab' && expanded) {
    const focusable = [...host.querySelectorAll('button, select, [tabindex="0"]')]
      .filter(element => !element.disabled && element.offsetParent !== null);
    const first = focusable[0], last = focusable.at(-1);
    if (first && (!host.contains(document.activeElement) || (event.shiftKey ? document.activeElement === first : document.activeElement === last))) {
      event.preventDefault(); (event.shiftKey ? last : first).focus();
    }
  }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) draw(); });
