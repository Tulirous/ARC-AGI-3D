// Static presentation only. No policy observations or simulator connections.
import {qualityFor} from './scene-budget.js';

const get = id => document.getElementById('scene-' + id);
const host = get('explorer'), stage = get('stage'), choice = get('choice'), quality = get('quality');
const start = get('start'), message = get('status'), fullscreen = get('fullscreen');
const placeholder = stage.querySelector('.scene-placeholder'), panel = stage.querySelector('.scene-start');
const touch = matchMedia('(pointer: coarse)').matches;
const connection = navigator.connection;
const device = {touch, small:matchMedia('(max-width: 620px)').matches,
  memory:navigator.deviceMemory, cores:navigator.hardwareConcurrency,
  saveData:connection?.saveData || ['slow-2g','2g'].includes(connection?.effectiveType)};
let selectedScene = choice.value, qualityMode = 'auto';
const options = get('options');
const profile = () => qualityFor(qualityMode,device);
const text = (en,zh) => document.documentElement.lang.startsWith('zh') ? zh : en;
let catalog = [], entries = [], metadata, viewer, controller, releaseTimer, switchTimer, optionsLang, progress;
let busy = false, error = false, ready = false, inView = true, serial = Promise.resolve();
let expanded = false, nativeFullscreen = false, previousOverflow = '';
const entryFor = id => entries.find(item => item.scene === id);

function language() {
  if (catalog.length && optionsLang !== document.documentElement.lang) {
    optionsLang = document.documentElement.lang;
    choice.replaceChildren(...catalog.map(item => new Option(item.id+' · '+text(item.en,item.zh),item.id)),quality,options);
    choice.value = selectedScene;
  }
  const mode = quality.querySelector('option[value="'+qualityMode+'"]');
  quality.label = text('Quality','画质') + ' · ' + mode.textContent;
  options.label = text('Preview','预览');
  choice.setAttribute('aria-label',text('Choose a scene','选择场景'));
  get('zoom-in').ariaLabel = text('Zoom in','放大');
  get('zoom-out').ariaLabel = text('Zoom out','缩小');
  fullscreen.textContent = expanded || document.fullscreenElement
    ? text('Exit full screen','退出全屏') : text('Full screen','全屏');
  const entry = entryFor(choice.value);
  const size = entry ? (entry.bytes / 1e6).toFixed(1) : '';
  get('help').textContent = ready
    ? touch || device.small ? text('Drag to turn · + / − to zoom','左右拖动旋转 · ＋ / − 缩放')
            : text('Drag to rotate · Shift + drag to pan · + / − to zoom','拖动旋转 · Shift + 拖动平移 · ＋ / − 缩放')
    : text('Load the selected scene only','仅加载当前场景') + (size ? ' · ' + size + ' MB' : '');
  if (viewer) viewer.canvas.ariaLabel = choice.selectedOptions[0]?.textContent + text(
    ' · 3D scene. Arrow keys pan, Shift with arrows turns, plus and minus zoom, Home shows overview.',
    ' · 三维场景。方向键平移，Shift 加方向键旋转，加减键缩放，Home 查看全景。');
  message.textContent = busy ? loadingLabel() : error
    ? text('Unable to display 3D. Check WebGL and retry.','三维预览加载失败，请检查网络和 WebGL 后重试。') : '';
}

function loadingLabel() {
  if (progress === 100) return text('Preparing materials…','正在处理材质…');
  if (progress > 0) return text('Loading model · ','正在下载模型 · ') + progress + '%';
  return text('Loading scene…','正在加载场景…');
}

function updateUI() {
  stage.setAttribute('aria-busy',String(busy));
  panel.hidden = busy || ready;
  placeholder.hidden = ready || busy;
  if (!placeholder.hidden && choice.value) {
    const file = 'assets/scene-stills/' + choice.value.toLowerCase() + '.webp';
    if (placeholder.getAttribute('src') !== file) placeholder.src = file;
  }
  stage.querySelector('.scene-zoom').hidden = !ready;
  get('top').disabled = get('reset').disabled = !ready;
  get('closeup').disabled = !ready || !viewer?.hasCloseup;
  options.hidden = !busy && !ready;
  options.disabled = options.hidden;
  quality.disabled = busy;
  language();
}
new MutationObserver(language).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
updateUI();

async function json(url) {
  const response = await fetch(url);
  if (!response.ok) throw Error('Preview catalog unavailable');
  return response.json();
}

// Use the known exact length instead of accumulating chunks and copying the
// whole model again. Throttle status changes on fast connections.
async function readModel(response, bytes, signal) {
  if (!response.ok || !Number.isSafeInteger(bytes) || bytes < 28 || bytes > 16*1024*1024) {
    throw Error('Invalid scene response');
  }
  if (!response.body?.getReader) return response.arrayBuffer();
  const buffer = new Uint8Array(bytes), reader = response.body.getReader();
  let offset = 0, next = 0;
  try {
    while (true) {
      const {done,value} = await reader.read();
      signal.throwIfAborted();
      if (done) break;
      if (offset + value.length > bytes) throw Error('Invalid scene length');
      buffer.set(value,offset);
      offset += value.length;
      if (performance.now() >= next || offset === bytes) {
        progress = Math.floor(offset * 100 / bytes);
        message.textContent = loadingLabel();
        next = performance.now() + 250;
      }
    }
  } finally { reader.releaseLock(); }
  if (offset !== bytes) throw Error('Incomplete scene');
  return buffer.buffer;
}

function loadData() {
  return metadata ||= Promise.all([json('catalog.json'), json('assets/scenes/scene-manifest.json')])
    .then(([items, manifest]) => {
      catalog = items;
      entries = manifest.previews;
      language();
    }).catch(reason => { metadata = null; throw reason; });
}

function close(failed = false) {
  clearTimeout(switchTimer);
  clearTimeout(releaseTimer);
  controller?.abort();
  controller = undefined;
  viewer?.dispose();
  viewer = null;
  ready = busy = false;
  error = failed;
  updateUI();
}

function visibility() {
  const show = inView && !document.hidden;
  viewer?.setVisible(show);
  clearTimeout(releaseTimer);
  if (!show && (busy || ready)) releaseTimer = setTimeout(() => close(), 60000);
}

// A geometry change (e.g. restoring a background tab or leaving fullscreen)
// can precede the IntersectionObserver notification. Sample at explicit starts
// too, so a new preview never stays blank waiting for a second intersection.
function syncVisibility() {
  const box = stage.getBoundingClientRect();
  inView = box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth;
  visibility();
}

async function openScene(id, signal) {
  const [,api] = await Promise.all([loadData(), import('./scene-renderer.js')]);
  signal.throwIfAborted();
  const entry = entryFor(id);
  if (!entry || !/^rf(?:0[1-9]|1[0-2])\.glb$/.test(entry.file) || entry.file !== id.toLowerCase()+'.glb') {
    throw Error('Unknown preview');
  }
  if (!viewer) viewer = api.createRenderer(stage,profile(),() => close(true));
  viewer.clear();
  syncVisibility();
  // Content-addressed cache keys also work on simple static hosts.
  const key = entry.sha256.slice(0,16);
  const options = {signal, cache:'force-cache'};
  const [buffer, light] = await Promise.all([
    fetch('assets/scenes/'+entry.file+'?v='+key, options)
      .then(response => readModel(response,entry.bytes,signal)),
    fetch('assets/light/'+entry.file.replace('.glb','.png')+'?v=2-'+key, options)
      .then(r => r.ok ? r.blob() : null).catch(() => null)
  ]);
  signal.throwIfAborted();
  if (buffer.byteLength !== entry.bytes) throw Error('Incomplete scene');
  viewer.hasCloseup = await viewer.load(entry,buffer,light,signal);
  signal.throwIfAborted();
  busy = false;
  ready = true;
  syncVisibility();
  updateUI();
}

function startScene() {
  clearTimeout(switchTimer);
  controller?.abort();
  controller = new AbortController();
  const {signal} = controller, id = choice.value;
  progress = 0;
  busy = true;
  ready = error = false;
  updateUI();
  // Abort fetch immediately and serialize the uninterruptible GLB decode.
  // Rapid selector changes can never hold multiple decoded models at once.
  serial = serial.then(() => {
    if (!signal.aborted) return openScene(id,signal);
  }).catch(reason => {
    if (signal.aborted) return;
    console.warn('Scene preview unavailable:',reason.message);
    close(true);
  });
}

function selectScene() {
  const active = ready || busy;
  clearTimeout(switchTimer);
  controller?.abort();
  viewer?.clear();
  progress = 0;
  ready = error = false;
  syncVisibility();
  busy = active && !device.saveData && !document.hidden && inView;
  updateUI();
  if (busy) switchTimer = setTimeout(startScene, 260);
  else if (active) close();
}

start.addEventListener('click',startScene);
choice.addEventListener('change',() => {
  const value = choice.value;
  if (entryFor(value)) {
    selectedScene = value;
    selectScene();
    return;
  }
  // Menu actions leave the selected model and any in-progress request intact.
  choice.value = selectedScene;
  if (value === 'release') {
    close();
    start.focus({preventScroll:true});
  } else if (value === 'closeup') {
    viewer?.preset('close');
  } else if (['auto','eco','detail'].includes(value)) {
    qualityMode = value;
    viewer?.setQuality(profile());
    language();
  }
});
get('top').addEventListener('click',() => viewer?.preset('top'));
get('reset').addEventListener('click',() => viewer?.preset('overview'));
get('zoom-in').addEventListener('click',() => viewer?.zoom(.82));
get('zoom-out').addEventListener('click',() => viewer?.zoom(1.22));

// Reading a page (even on desktop) should not fetch WebGL code or models.
if ('IntersectionObserver' in window) {
  inView = false;
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) loadData().catch(() => {});
    visibility();
  }).observe(stage);
} else loadData().catch(() => {});
document.addEventListener('visibilitychange',syncVisibility);
window.addEventListener('pagehide',() => close());

function setExpanded(value) {
  if (expanded === value) return;
  expanded = value;
  host.classList.toggle('is-expanded', value);
  if (value) { previousOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; }
  else {
    document.body.style.overflow = previousOverflow;
    // Rotating a phone can reflow several screens of charts above this view.
    // Restore the viewer only when its toolbar would otherwise be offscreen.
    requestAnimationFrame(() => {
      if (expanded) return;
      const top = host.getBoundingClientRect().top;
      const header = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
      if (top < header || top > innerHeight - 120) {
        window.scrollBy({top:top - header - 10, behavior:'instant'});
      }
    });
  }
  language();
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
  // On small/touch screens keep the visual viewport in charge of rotation
  // and browser chrome. Some embedded browsers expose a mismatched native
  // fullscreen surface when the device scale changes.
  if (!touch && innerWidth > 734 && document.fullscreenEnabled) {
    await host.requestFullscreen().catch(() => {});
  }
  if (!expanded && document.fullscreenElement === host) await document.exitFullscreen().catch(() => {});
});
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement === host) nativeFullscreen = true;
  else if (nativeFullscreen) { nativeFullscreen = false; setExpanded(false); }
  language();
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

// A private review link explicitly opens one model. Ordinary homepage visits
// keep the original click-to-load behaviour.
const requestedScene=new URLSearchParams(location.search).get('previewScene');
if(location.hash==='#explore'&&/^RF(0[1-9]|1[0-2])$/.test(requestedScene)){
 loadData().then(()=>{
  if(!entryFor(requestedScene)||ready||busy)return;
  selectedScene=choice.value=requestedScene;
  host.scrollIntoView({behavior:'instant',block:'center'});
  startScene();
 }).catch(()=>close(true));
}
