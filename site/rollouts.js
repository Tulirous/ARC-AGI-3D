// The menu contains only published movies. URL parameters never become file paths.
const levels = ['L1', 'L2', 'L3', 'L4'];
export function resolveRollout(scenes, id) {
  if (/^RF\d{2}-L[1-4]$/.test(id)) {
    const [scene, level] = id.split('-');
    if (scenes[scene]?.tasks[level]) return {scene, level};
  }
  return {scene:'RF02', level:null};
}

export function durationLabel(frames, fps) {
  const seconds = Math.round(frames / fps);
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2,'0')).join(':');
}

export async function initRollouts() {
  const get = id => document.getElementById('rollout-' + id);
  const video = get('video'), play = get('play'), file = get('file'), speed = get('rate');
  const picker = get('scene'), preview = get('preview'), book = document.getElementById('book-rollout');
  const lang = () => document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
  const dir = 'assets/rollouts/';
  let data;
  try {
    const res = await fetch(dir + 'manifest.json');
    if (!res.ok) throw Error();
    data = await res.json();
    if (data.schema !== 'arc-rollouts-v1' || !data.scenes?.RF02?.tasks?.L2) throw Error();
  } catch {
    // Keep the direct MP4 link usable if the catalog is unavailable.
    get('current').textContent = preview.firstElementChild.textContent;
    return;
  }

  const {scenes, fps} = data;
  const requested = () => new URL(location.href).searchParams.get('rollout');
  let selected = resolveRollout(scenes, requested());
  const buttons = levels.map(level => {
    const button = document.createElement('button');
    button.type = 'button';
    button.append(document.createElement('b'), document.createElement('span'), document.createElement('small'));
    button.firstElementChild.textContent = level;
    button.addEventListener('click', () => choose(picker.value, level, true));
    get('levels').append(button);
    return button;
  });

  function render() {
    const {scene, level} = selected, group = scenes[scene], language = lang();
    const clip = level ? group.tasks[level] : data.preview;
    const id = level ? scene + '-' + level : 'preview';
    book.href = '?lang=' + language + '&rollout=RF02-L2#rollouts';
    picker.replaceChildren(...Object.entries(scenes).map(([key, row]) =>
      new Option(key + ' · ' + row[language], key)));
    picker.value = scene;
    preview.setAttribute('aria-pressed', String(!level));
    buttons.forEach((b, i) => {
      const task = group.tasks[levels[i]];
      b.setAttribute('aria-pressed', String(level === levels[i]));
      b.children[1].textContent = task[language];
      b.lastElementChild.textContent = durationLabel(task.frames, fps);
    });
    get('current').textContent = level ? group[language] + ' · ' + clip[language] : preview.firstElementChild.textContent;
    get('details').textContent = (level ? id + ' · ' : '') + durationLabel(clip.frames, fps);
    file.href = play.href = dir + id + '.mp4';
    const poster = dir + id + '.jpg';
    if (video.dataset.poster) video.dataset.poster = poster;
    else if (video.getAttribute('poster') !== poster) video.poster = poster;
  }

  function choose(scene, level, start, updateURL = true) {
    if (selected.level !== level || (level && selected.scene !== scene)) {
      video.pause();
      video.removeAttribute('src');
      video.load();
      video.controls = false;
      play.hidden = false;
      get('error').hidden = true;
    }
    selected = {scene,level};
    render();
    if (updateURL) {
      const url = new URL(location.href);
      if (level) url.searchParams.set('rollout', scene + '-' + level);
      else url.searchParams.delete('rollout');
      url.hash = 'rollouts';
      history.replaceState(null, '', url);
    }
    if (start) playMovie();
  }

  function applyRate() {
    const rate = Number(speed.value);
    try {
      video.defaultPlaybackRate = video.playbackRate = rate;
      if (Math.abs(video.playbackRate - rate) < 0.001) return;
    } catch { /* Some browsers reject 0.2×. Keep the actual rate visible. */ }
    speed.selectedOptions[0].disabled = true;
    speed.value = '1';
    video.defaultPlaybackRate = video.playbackRate = 1;
  }

  function showError() {
    play.hidden = false;
    video.controls = false;
    get('error').hidden = false;
  }
  function playMovie() {
    get('error').hidden = true;
    play.hidden = true;
    video.controls = true;
    if (!video.hasAttribute('src') || video.error) video.src = file.href;
    applyRate();
    video.play().catch(error => {
      if (error.name === 'AbortError' || !video.hasAttribute('src')) return;
      if (error.name !== 'NotAllowedError') showError();
    });
  }
  play.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    playMovie();
    video.focus();
  });
  video.addEventListener('error', () => { if (video.hasAttribute('src')) showError(); });
  speed.addEventListener('change', applyRate);
  picker.addEventListener('change', () => choose(picker.value, selected.level || 'L1', false));
  preview.addEventListener('click', () => choose(selected.scene, null, true));
  book.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    choose('RF02','L2',true);
    document.getElementById('rollouts').scrollIntoView();
  });
  window.addEventListener('popstate', () => {
    const {scene, level} = resolveRollout(scenes, requested());
    choose(scene,level,false,false);
  });
  new MutationObserver(render).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  render();
  document.querySelector('.rollout-picker').hidden = false;
}
