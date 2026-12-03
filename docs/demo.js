const video = document.getElementById('rollout-video');
const gallery = document.getElementById('demo-tasks');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function playPreview() {
  if (reducedMotion.matches || document.hidden) return;
  // Native controls stay available when the browser or the visitor pauses playback.
  video.play().catch(() => {});
}

if (video && gallery) {
  const buttons = [...gallery.querySelectorAll('button[data-src]')];
  const source = video.querySelector('source');
  const results = [...document.querySelectorAll('#rollout-results .rollout-result')];
  const download = video.querySelector('a');
  function selectResult(task) {
    for (const result of results) {
      const selected = result.id === 'result-' + task;
      result.toggleAttribute('data-selected', selected);
      result.hidden = !selected;
    }
  }
  selectResult(gallery.querySelector('[aria-pressed="true"]').dataset.task);
  gallery.hidden = false;
  video.loop = !reducedMotion.matches;

  for (const button of buttons) {
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-pressed') === 'true') return;
      video.pause();
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
      source.src = button.dataset.src;
      video.poster = button.dataset.poster;
      video.setAttribute('aria-label', button.dataset.title + ' simulation rollout');
      selectResult(button.dataset.task);
      download.href = button.dataset.src;
      download.textContent = 'Download the ' + button.dataset.title + ' video';
      video.load();
      playPreview();
    });
  }

  reducedMotion.addEventListener('change', () => {
    video.loop = !reducedMotion.matches;
    if (reducedMotion.matches) video.pause();
  });
  if ('IntersectionObserver' in window) {
    let firstView = true;
    const visibility = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) video.pause();
      else if (firstView) {
        firstView = false;
        playPreview();
      }
    });
    visibility.observe(video);
  }
}

const copy = document.getElementById('copy');
if (navigator.clipboard && window.isSecureContext && copy) {
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(document.getElementById('bibtex').textContent);
      copy.textContent = 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(document.getElementById('bibtex'));
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copy.textContent = 'Citation selected';
    }
  });
}
