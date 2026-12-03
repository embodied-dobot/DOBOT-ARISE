(() => {
  const frame = document.getElementById('curve-pair');
  const replay = document.getElementById('curve-replay');
  const slider = document.getElementById('curve-point');
  const readout = document.getElementById('curve-readout');
  const note = document.getElementById('curve-note');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const revealDurationMs = 3200;
  const format = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format;
  let svg, panels, layers, markers, firstObservations, training, test, lastEpisode, selected;
  let animation = 0, progress = 1;

  async function fetchAsset(path) {
    const response = await fetch(new URL(path, document.baseURI));
    if (!response.ok) throw new Error(`Could not load ${path}`);
    return response;
  }

  function reveal(fraction) {
    progress = fraction;
    firstObservations.setAttribute('display', fraction < 1 ? 'inline' : 'none');
    for (const panel of panels) {
      panel.setAttribute('width', Number(panel.dataset.extent) * fraction);
    }
    for (const layer of layers) {
      if (fraction === 1) layer.removeAttribute('clip-path');
      else layer.setAttribute('clip-path', `url(#web-reveal-${layer.dataset.reveal})`);
    }
    const episode = fraction * lastEpisode;
    for (const marker of markers) {
      if (episode >= Number(marker.dataset.atEpisode)) marker.removeAttribute('visibility');
      else marker.setAttribute('visibility', 'hidden');
    }
  }

  function play() {
    cancelAnimationFrame(animation);
    if (motion.matches) {
      reveal(1);
      updateReadout(test.length - 1);
      return;
    }
    const started = performance.now();
    let index = 0;
    function animate(now) {
      reveal(Math.min(1, (now - started) / revealDurationMs));
      while (index + 1 < test.length && test[index + 1].episodes <= progress * lastEpisode) index++;
      if (selected !== index) updateReadout(index);
      if (progress < 1) animation = requestAnimationFrame(animate);
    }
    animate(started);
  }

  function updateReadout(index) {
    selected = Math.max(0, Math.min(test.length - 1, index));
    const checkpoint = test[selected];
    const train = training.get(checkpoint.round);
    const values = point => `${format(point.arise)}% / ${format(point.baseline)}%`;
    const label = `Round ${checkpoint.round} · ${format(checkpoint.episodes)} episodes · `
      + `Training ${train ? values(train) : '—'} · Test ${values(checkpoint)} (ARISE / RLInf-RLT + LN)`;
    slider.value = selected;
    slider.setAttribute('aria-valuetext', label);
    readout.textContent = label;
  }

  function select(index) {
    cancelAnimationFrame(animation);
    reveal(1);
    updateReadout(index);
  }

  function pointAt(event) {
    if (progress < 1) return;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const {x, y} = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    for (const panel of panels) {
      const {x: left, y: top, width, height} = panel.getBBox();
      if (x < left || x > left + width || y < top || y > top + height) continue;
      const episode = (x - left) / width * lastEpisode;
      const index = test.reduce((best, point, idx) =>
        Math.abs(point.episodes - episode) < Math.abs(test[best].episodes - episode) ? idx : best, 0);
      if (index !== selected) updateReadout(index);
    }
  }

  async function start() {
    const [figure, data] = await Promise.all([
      fetchAsset(frame.dataset.figure).then(response => response.text()),
      fetchAsset('data/letter-ensemble-learning-curves.json').then(response => response.json()),
    ]);
    svg = new DOMParser().parseFromString(figure, 'image/svg+xml').documentElement;
    if (svg.localName !== 'svg') throw new Error('Figure 1 SVG is missing');
    panels = [...svg.querySelectorAll('[data-figure-panel]')];
    layers = [...svg.querySelectorAll('[data-reveal]')];
    markers = [...svg.querySelectorAll('[data-at-episode]')];
    firstObservations = svg.querySelector('#curve-first-observations');
    if (panels.length !== 2 || layers.length !== 5 || !markers.length || !firstObservations) {
      throw new Error('Figure 1 animation layers are missing');
    }
    training = new Map(data.training.map(point => [point.round, point]));
    test = data.test;
    lastEpisode = test[test.length - 1].episodes;
    slider.max = test.length - 1;
    reveal(motion.matches ? 1 : 0);
    updateReadout(motion.matches ? test.length - 1 : 0);
    frame.replaceChildren(svg);
    slider.disabled = false;
    replay.hidden = false;
    replay.addEventListener('click', play);
    slider.addEventListener('input', () => select(Number(slider.value)));
    frame.addEventListener('pointerdown', pointAt);
    frame.addEventListener('pointermove', pointAt);
    frame.addEventListener('keydown', event => {
      const index = {ArrowLeft: selected - 1, ArrowRight: selected + 1, Home: 0, End: test.length - 1}[event.key];
      if (index === undefined) return;
      event.preventDefault();
      select(index);
    });
    motion.addEventListener('change', () => { if (motion.matches) play(); });
    if (motion.matches) return;
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        if (progress === 0) play();
      }, {threshold: .15});
      observer.observe(frame);
    } else {
      play();
    }
  }

  if (frame) start().catch(() => {
    const image = frame.querySelector('img');
    if (image) image.src = frame.dataset.figure;
    const measurements = document.createElement('a');
    measurements.href = 'data/letter-ensemble-learning-curves.json';
    measurements.textContent = 'Read the training and test measurements';
    note.replaceChildren(measurements);
  });
})();
