// Keep the background silent and avoid fetching it on offscreen deep links.
const hero = document.getElementById('hero-video');
const button = document.getElementById('hero-play');
const clips = [...document.querySelectorAll('video')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const connection = navigator.connection;
let visible = false;
let preference = 'auto';

function revealPoster(video) {
  if (!video.dataset.poster) return;
  video.poster = video.dataset.poster;
  delete video.dataset.poster;
}
function label() {
  const zh = document.documentElement.lang.startsWith('zh');
  button.classList.toggle('playing', !hero.paused);
  button.textContent = hero.paused
    ? (zh ? '播放背景视频' : 'Play background video')
    : (zh ? '暂停背景视频' : 'Pause background video');
}
function playHero() {
  if (!hero.hasAttribute('src')) hero.src = hero.dataset.src;
  hero.muted = true;
  hero.play().catch(label);
}
function syncHero() {
  const automatic = !reduced.matches && !connection?.saveData &&
    !['slow-2g','2g'].includes(connection?.effectiveType);
  const allowed = preference === 'play' || (preference === 'auto' && automatic);
  if (!visible || document.hidden || !allowed) {
    if (!hero.paused) hero.pause();
  } else if (hero.paused && !clips.some(v => v !== hero && !v.paused)) {
    playHero();
  }
}
button.hidden = false;
label();
new MutationObserver(label).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
hero.addEventListener('play', label);
hero.addEventListener('pause', label);
button.addEventListener('click', () => {
  preference = hero.paused ? 'play' : 'pause';
  if (hero.paused) playHero();
  else hero.pause();
});
reduced.addEventListener('change',syncHero);
connection?.addEventListener('change',syncHero);

// A replay always owns its decoder while visible. Only the background resumes.
for (const video of clips) {
  video.addEventListener('play', () => {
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
