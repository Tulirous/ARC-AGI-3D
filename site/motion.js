// Nothing starts a download until a visitor explicitly asks to play.
const hero = document.getElementById('hero-video');
const button = document.getElementById('hero-play');
const clips = [...document.querySelectorAll('video')];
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
button.hidden = false;
label();
new MutationObserver(label).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
hero.addEventListener('play', label);
hero.addEventListener('pause', label);
button.addEventListener('click', () => {
  if (!hero.paused) { hero.pause(); return; }
  if (!hero.hasAttribute('src')) hero.src = hero.dataset.src;
  hero.muted = true;
  hero.play().catch(label);
});

// Avoid simultaneous decoders or a hidden replay's animation loop competing
// with the 3D view. Never restart playback without the user's input.
for (const video of clips) {
  video.addEventListener('play', () => {
    for (const other of clips) if (video !== other && !other.paused) other.pause();
  });
}
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) {
      if (isIntersecting) revealPoster(target);
      else if (!target.paused) target.pause();
    }
  });
  clips.forEach(video => observer.observe(video));
} else clips.forEach(revealPoster);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clips.forEach(video => video.pause());
});
