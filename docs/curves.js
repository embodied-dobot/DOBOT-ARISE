(() => {
  const pair = document.getElementById('curve-pair');
  const replay = document.getElementById('curve-replay');
  const slider = document.getElementById('curve-point');
  const readout = document.getElementById('curve-readout');
  const note = document.getElementById('curve-note');
  if (!pair || !slider || !replay) return;

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const methods = [
    { key: 'arise', color: '#1656bd', dash: [] },
    { key: 'baseline', color: '#975825', dash: [6, 4] },
  ];
  const plots = [...pair.querySelectorAll('canvas')].map(canvas => ({
    canvas,
    mode: canvas.dataset.curve,
    context: canvas.getContext('2d'),
  }));
  let data, pointsByRound, lastEpisode, selected;
  let progress = 0, animation = 0;
  let entered = false;

  function draw(plot) {
    const { canvas, mode, context: ctx } = plot;
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height || !ctx) return;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * scale), pixelHeight = Math.round(height * scale);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const compact = width < 265;
    const left = compact ? 31 : 42, right = width - (compact ? 12 : 20);
    const top = 15, bottom = height - 43;
    const x = e => left + e / lastEpisode * (right - left);
    const y = rate => bottom - (rate - 20) / 80 * (bottom - top);
    plot.xBounds = { left, right, top, bottom };

    function line(points, color, weight = 1, dash = []) {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = weight;
      ctx.setLineDash(dash);
      points.forEach(([px,py], i) => i ? ctx.lineTo(px,py) : ctx.moveTo(px,py));
      ctx.stroke();
    }
    function label(text, px, py, align = 'center', size = 12) {
      ctx.fillStyle = '#53616c';
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.font = '500 ' + size + 'px "DM Sans", system-ui, sans-serif';
      ctx.fillText(text, px, py);
    }
    function dot(px, py, color) {
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(px, py, compact ? 3 : 4, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = 'white';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    for (const rate of [20, 40, 60, 80, 100]) {
      line([[left, y(rate)], [right, y(rate)]], '#dde5ea');
      label(rate + '%', left - 4, y(rate), 'right', compact ? 10 : 11);
    }
    line([[left,top], [left,bottom], [right,bottom]], '#9ba9b9');
    const ticks = compact ? [0,800,1600] : [0,400,800,1200,1600];
    for (const ep of ticks) {
      const text = compact && ep === 1600 ? '1.6k' : fmt.format(ep);
      label(text, x(ep), bottom + 14, 'center', compact ? 10 : 11);
    }
    label('Online episodes', (left + right)/2, height - 8, 'center', compact ? 10 : 12);

    if (mode === 'test') {
      const floor = y(data.frozenVlaTest);
      line([[left,floor], [right,floor]], '#77848b', 1, [2,4]);
      label('VLA 28%', right - 1, floor - 8, 'right', compact ? 9 : 11);
    }
    // Both panels use the same episode cutoff. Training has no measurement at R0.
    if (progress <= 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left - 2, top - 4, x(progress * lastEpisode) - left + 2, bottom - top + 8);
    ctx.clip();
    ctx.lineJoin = 'round';
    for (const { key, color, dash } of methods) {
      line(data[mode].map(p => [x(p.episodes), y(p[key])]), color, key === 'arise' ? 2.8 : 2.1, dash);
    }
    ctx.restore();
    if (progress < 1) return;
    if (mode === 'test') {
      const first = data.firstAtThreshold;
      line([[x(first.arise), y(data.testThreshold)], [x(first.baseline), y(data.testThreshold)]], '#7f8b99', 1, [3,3]);
      for (const { key, color } of methods) dot(x(first[key]), y(data.testThreshold), color);
    }
    const { episodes, round } = data.test[selected];
    const point = pointsByRound[mode].get(round);
    line([[x(episodes),top], [x(episodes),bottom]], '#90a3ad', 1, [3,4]);
    if (point) for (const { key, color } of methods) dot(x(episodes), y(point[key]), color);
  }

  function drawBoth() { plots.forEach(draw); }
  function inspect() {
    const test = data.test[selected];
    const train = pointsByRound.training.get(test.round);
    const values = p => fmt.format(p.arise) + '% / ' + fmt.format(p.baseline) + '%';
    const training = train ? 'Training ' + values(train) : 'Training —';
    const description = 'Round ' + test.round + ' · ' + fmt.format(test.episodes) + ' episodes · ' +
      training + ' · Test ' + values(test) + ' (ARISE / RLInf-RLT + LN)';
    slider.value = selected;
    slider.setAttribute('aria-valuetext', description);
    readout.textContent = description;
  }
  function select(index) {
    cancelAnimationFrame(animation);
    entered = true;
    progress = 1;
    selected = Math.max(0, Math.min(data.test.length - 1, index));
    inspect();
    drawBoth();
  }
  function play() {
    cancelAnimationFrame(animation);
    entered = true;
    const start = performance.now();
    function frame(now) {
      progress = motion.matches ? 1 : Math.max(0, Math.min(1, (now - start) / 2100));
      drawBoth();
      if (progress < 1) animation = requestAnimationFrame(frame);
    }
    frame(start);
  }

  function start(result) {
    data = result;
    for (const plot of plots) {
      if (!plot.context) throw new Error('Canvas unavailable');
    }
    pointsByRound = Object.fromEntries(plots.map(({mode}) =>
      [mode, new Map(data[mode].map(p => [p.round,p]))]));
    lastEpisode = data.test[data.test.length - 1].episodes;
    selected = data.test.findIndex(p => p.episodes === data.firstAtThreshold.arise);
    slider.max = data.test.length - 1;
    inspect();
    const rows = document.createDocumentFragment();
    for (const point of data.test) {
      const row = document.createElement('tr');
      const train = pointsByRound.training.get(point.round);
      for (const value of [fmt.format(point.episodes), train ? fmt.format(train.arise) : '—',
        train ? fmt.format(train.baseline) : '—', fmt.format(point.arise), fmt.format(point.baseline)]) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      }
      rows.append(row);
    }
    document.querySelector('#curve-table tbody').replaceChildren(rows);
    slider.addEventListener('input', () => select(Number(slider.value)));
    replay.addEventListener('click', play);
    for (const plot of plots) {
      const {canvas} = plot;
      function pointAt(e) {
        if (!plot.xBounds) return;
        const {left,right,top,bottom} = plot.xBounds;
        const rect = canvas.getBoundingClientRect();
        const px = e.clientX - rect.left, py = e.clientY - rect.top;
        if (px < left - 6 || px > right + 6 || py < top || py > bottom) return;
        const ep = (px - left)/(right - left) * lastEpisode;
        const next = data.test.reduce((best, p, i) =>
          Math.abs(p.episodes - ep) < Math.abs(data.test[best].episodes - ep) ? i : best, 0);
        if (next !== selected || progress < 1) select(next);
      }
      canvas.addEventListener('pointerdown', pointAt);
      canvas.addEventListener('pointermove', e => { if (progress === 1) pointAt(e); });
      canvas.addEventListener('keydown', e => {
        const next = {ArrowLeft:selected-1, ArrowRight:selected+1, Home:0, End:data.test.length-1}[e.key];
        if (next !== undefined) { e.preventDefault(); select(next); }
      });
    }
    if ('ResizeObserver' in window) new ResizeObserver(drawBoth).observe(pair);
    else window.addEventListener('resize', drawBoth);
    document.fonts?.ready.then(drawBoth);
    motion.addEventListener('change', () => { if (motion.matches) select(selected); });
    if ('IntersectionObserver' in window && !motion.matches) {
      drawBoth();
      const observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) {
          observer.disconnect();
          if (!entered) play();
        }
      }, {threshold: 0.15});
      observer.observe(pair);
    } else play();
  }
  fetch(new URL('data/t5-learning-curves.json', document.baseURI))
    .then(response => {
      if (!response.ok) throw new Error('Could not load curve data');
      return response.json();
    })
    .then(start)
    .catch(() => { note.textContent = 'Curve data is available from the download link below.'; });
})();
