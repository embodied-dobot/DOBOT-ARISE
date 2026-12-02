(() => {
  const frame = document.getElementById('method-frame');
  if (!frame) return;

  const figure = frame.querySelector('img');
  const overlay = frame.querySelector('.method-reveal');
  const tools = document.getElementById('method-tools');
  const replay = document.getElementById('method-replay');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const panels = [...overlay.querySelectorAll('rect')].map(rect => ({
    rect, width: Number(rect.getAttribute('width')),
  }));
  const panelDurationMs = 1050;
  const revealDurationMs = 850;
  let animation = 0;
  let observer;

  function finish() {
    cancelAnimationFrame(animation);
    overlay.setAttribute('hidden', '');
    delete frame.dataset.animating;
  }

  function play() {
    observer?.disconnect();
    finish();
    if (motion.matches || !figure.naturalWidth) return;

    const start = performance.now();
    function animate(now) {
      const elapsed = now - start;
      if (elapsed >= panels.length * panelDurationMs) {
        finish();
        return;
      }
      panels.forEach(({rect, width}, index) => {
        const fraction = Math.max(0, Math.min(1, (elapsed - index * panelDurationMs) / revealDurationMs));
        rect.setAttribute('width', width * fraction);
      });
      animation = requestAnimationFrame(animate);
    }
    animate(start);
    frame.dataset.animating = '';
    overlay.removeAttribute('hidden');
  }

  replay.addEventListener('click', play);
  function updateMotion() {
    observer?.disconnect();
    finish();
    tools.hidden = motion.matches;
  }
  motion.addEventListener('change', updateMotion);
  updateMotion();

  if (motion.matches || !('IntersectionObserver' in window)) return;
  observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    if (figure.complete) play();
    else figure.addEventListener('load', play, {once: true});
  }, {threshold: .25});
  observer.observe(frame);
})();
