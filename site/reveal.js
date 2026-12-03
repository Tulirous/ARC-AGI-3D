// Reveal once on entry. No scroll interception or animation dependencies.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const selector = '.hero-copy,.hero-figure,.section-heading,.stats,.paper-figure,.paper-highlight,.results-comparison,.finding-panel,.results-detail,.appendix-heading,.appendix-panel,.scene-explorer,.motion-clip,.tracks,.camera-figure,.evaluation-steps,.resource-panel,.paper-section,.demo-card';
const seen = new WeakSet();
let observer;
function reveal(node) {
  node.classList.remove('reveal-pending');
  node.classList.add('reveal-visible');
  observer?.unobserve(node);
}
function register() {
  if (!observer || reduced.matches) return;
  for (const node of document.querySelectorAll(selector)) {
    if (seen.has(node)) continue;
    seen.add(node);
    node.classList.add('reveal-item', 'reveal-pending');
    observer.observe(node);
  }
}
function configure() {
  if (reduced.matches || !('IntersectionObserver' in window)) {
    observer?.disconnect(); observer = undefined;
    document.documentElement.classList.remove('reveal-enabled');
    document.querySelectorAll('.reveal-pending').forEach(reveal);
    return;
  }
  observer ||= new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) reveal(entry.target);
  }, {rootMargin:'0px 0px -8% 0px', threshold:0});
  document.documentElement.classList.add('reveal-enabled');
  register();
}
configure();
reduced.addEventListener('change', configure);
new MutationObserver(register).observe(document.querySelector('main'), {childList:true, subtree:true});
document.addEventListener('focusin', event => {
  for (let node = event.target; node; node = node.parentElement) if (node.classList?.contains('reveal-pending')) reveal(node);
});
