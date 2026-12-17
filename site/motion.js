// Keep the background silent and avoid fetching it on offscreen deep links.
const hero = document.getElementById('hero-video');
const button = document.getElementById('hero-play');
const clips = [...document.querySelectorAll('video')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const connection = navigator.connection;
let visible = false;
let preference = 'auto';
let language;

function pageLanguage() {
  return document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
}
function initialLanguage() {
  // Match app.js even when its dependencies are still loading. The static
  // HTML starts in English, so do not use that default ahead of a saved choice.
  const requested = new URLSearchParams(location.search).get('lang');
  if (requested === 'zh' || requested === 'en') return requested;
  try {
    if (localStorage.getItem('arc-language') === 'zh') return 'zh';
  } catch { /* Private browsing may block storage. */ }
  return pageLanguage();
}
function selectLanguage(next) {
  if (language === next) return;
  language = next;
  hero.poster = language === 'zh' ? hero.dataset.posterZh : hero.dataset.posterEn;
  if (hero.hasAttribute('src')) {
    hero.pause();
    hero.removeAttribute('src');
    hero.load(); // Abort the previous transfer and clear its last decoded frame.
  }
  label();
  syncHero();
}

function revealPoster(video) {
  if (!video.dataset.poster) return;
  video.poster = video.dataset.poster;
  delete video.dataset.poster;
}
function label() {
  const zh = language === 'zh';
  button.classList.toggle('playing', !hero.paused);
  button.textContent = hero.paused
    ? (zh ? '播放背景视频' : 'Play background video')
    : (zh ? '暂停背景视频' : 'Pause background video');
}
function playHero() {
  hero.muted = true;
  if (!hero.hasAttribute('src')) hero.src = language === 'zh' ? hero.dataset.srcZh : hero.dataset.srcEn;
  hero.play().catch(label);
}
function replayActive() {
  return clips.some(video => video !== hero && !video.paused);
}
function syncHero() {
  const automatic = !reduced.matches && !connection?.saveData &&
    !['slow-2g','2g'].includes(connection?.effectiveType);
  const allowed = preference === 'play' || (preference === 'auto' && automatic);
  if (!visible || document.hidden || !allowed || replayActive()) {
    if (!hero.paused) hero.pause();
  } else if (hero.paused) {
    playHero();
  }
}
button.hidden = false;
selectLanguage(initialLanguage());
new MutationObserver(() => selectLanguage(pageLanguage()))
  .observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
hero.addEventListener('play', label);
hero.addEventListener('pause', label);
button.addEventListener('click', () => {
  preference = hero.paused ? 'play' : 'pause';
  syncHero();
});
reduced.addEventListener('change',syncHero);
connection?.addEventListener?.('change',syncHero);

// A replay always owns its decoder while visible. Only the background resumes.
for (const video of clips) {
  video.addEventListener('play', () => {
    // A queued event can outlive a language swap or a replay taking over.
    if (video.paused) return;
    if (document.hidden || (video === hero && replayActive())) {
      video.pause();
      return;
    }
    for (const other of clips) if (video !== other && !other.paused) other.pause();
  });
}
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const {target,isIntersecting,intersectionRatio} of entries) {
      if (target === hero) visible = isIntersecting && intersectionRatio >= .25;
      else if (isIntersecting) revealPoster(target);
      else if (!target.paused) target.pause();
    }
    syncHero();
  }, {threshold:[0,.25]});
  clips.forEach(video => observer.observe(video));
} else {
  clips.forEach(revealPoster);
  visible = true;
  syncHero();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clips.forEach(video => video.pause());
  else syncHero();
});
