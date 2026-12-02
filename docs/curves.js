(() => {
  const canvas = document.querySelector("#curve-canvas");
  const modes = document.querySelector("#curve-mode");
  const replay = document.querySelector("#curve-replay");
  const note = document.querySelector("#curve-note");
  const readout = document.querySelector("#curve-readout");
  const slider = document.querySelector("#curve-point");
  const table = document.querySelector("#curve-table tbody, tbody#curve-table");
  const area = canvas?.closest(".plot-area");
  if (!canvas || !area || !modes || !replay || !note || !readout || !slider) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const dataUrl = new URL("data/t5-learning-curves.json", document.baseURI);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const number = new Intl.NumberFormat("en-US");
  const percent = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
  const methods = [
    { key: "arise", color: "#1656bd", dash: [], width: 2.8 },
    { key: "baseline", color: "#975825", dash: [6, 4], width: 2.15 },
  ];
  const colors = { ink: "#344353", muted: "#67717b", grid: "#dce4ed", axis: "#9ba9b9" };
  const font = (size, weight = 500) => `${weight} ${size}px "DM Sans", system-ui, sans-serif`;
  let data;
  let mode = "test";
  let index = 0;
  let reveal = 0;
  let animation = 0;
  let entered = false;
  let bounds;
  const seenModes = new Set();

  function plotGeometry() {
    const { width, height } = area.getBoundingClientRect();
    if (width < 1 || height < 1) return null;
    const left = width < 380 ? 48 : 57;
    const right = width - 19;
    const top = 39;
    const bottom = height - 41;
    const lastEpisode = data.test[data.test.length - 1].episodes;
    return {
      width, height, left, right, top, bottom,
      x: (episodes) => left + (episodes / lastEpisode) * (right - left),
      y: (success) => bottom - ((success - 20) / 80) * (bottom - top),
    };
  }

  function line(points, color, width = 1, dash = []) {
    ctx.beginPath();
    ctx.setLineDash(dash);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function label(text, x, y, { color = colors.ink, align = "center", size = 12, weight = 500 } = {}) {
    ctx.font = font(size, weight);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, y);
  }

  function dot(x, y, color, radius = 3.5) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
  }

  function draw() {
    bounds = plotGeometry();
    if (!bounds) return;
    const { width, height, left, right, top, bottom, x, y } = bounds;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const pixels = [Math.round(width * ratio), Math.round(height * ratio)];
    if (canvas.width !== pixels[0] || canvas.height !== pixels[1]) {
      canvas.width = pixels[0];
      canvas.height = pixels[1];
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    label(mode === "test" ? "Test success (%)" : "Training success (%)",
          left, 17, { align: "left", weight: 650 });

    [20, 40, 60, 80, 100].forEach((value) => {
      line([[left, y(value)], [right, y(value)]], colors.grid);
      label(`${value}%`, left - 9, y(value), { align: "right", color: colors.muted, size: 11 });
    });
    line([[left, top], [left, bottom], [right, bottom]], colors.axis, 0.95);
    const ticks = width < 320 ? [0, 800, 1600] : [0, 400, 800, 1200, 1600];
    ticks.forEach((value) => {
      line([[x(value), bottom], [x(value), bottom + 4]], colors.axis);
      label(number.format(value), x(value), bottom + 15, { color: colors.muted, size: 11 });
    });
    label("Online episodes", (left + right) / 2, height - 9, { size: 12 });

    if (mode === "test") {
      const vlaY = y(data.frozenVlaTest);
      line([[left, vlaY], [right, vlaY]], colors.muted, 1.05, [2, 4]);
      label(`${data.labels.vla} ${data.frozenVlaTest}%`, right - 6, vlaY - 11,
            { color: colors.muted, align: "right", size: 10.5 });
    }
    if (reveal === 0) return;

    // Reveal along x without changing the underlying point values or straight segments.
    ctx.save();
    ctx.beginPath();
    ctx.rect(left - 5, top - 6, (right - left) * reveal + 10, bottom - top + 12);
    ctx.clip();
    const points = data[mode];
    methods.forEach(({ key, color, width: weight, dash }) => {
      line(points.map((point) => [x(point.episodes), y(point[key])]), color, weight, dash);
    });
    ctx.restore();

    if (reveal < 1) return;
    if (mode === "test") {
      const targetY = y(data.testThreshold);
      const first = data.firstAtThreshold;
      line([[x(first.arise), targetY], [x(first.baseline), targetY]], "#7f8b99", 1, [3, 3]);
      methods.forEach(({ key, color }) => dot(x(first[key]), targetY, color));
    }
    const selected = points[index];
    const targetX = x(selected.episodes);
    line([[targetX, top], [targetX, bottom]], "#b2becb", 0.9, [3, 4]);
    methods.forEach(({ key, color }) => dot(targetX, y(selected[key]), color, 4.5));
  }

  function updateReadout() {
    const point = data[mode][index];
    const roundWindow = data.trainingWindowRounds;
    const round = mode === "training" ? `Rounds ${point.round - roundWindow + 1}–${point.round}`
                                     : `Round ${point.round}`;
    const text = `${number.format(point.episodes)} online episodes · ${round} · ` +
      `${data.labels.arise} ${percent.format(point.arise)}% · ` +
      `${data.labels.baseline} ${percent.format(point.baseline)}%`;
    slider.value = index;
    slider.setAttribute("aria-valuetext", text);
    if (readout.textContent !== text) readout.textContent = text;
  }

  function completeReveal() {
    cancelAnimationFrame(animation);
    reveal = 1;
    entered = true;
    seenModes.add(mode);
  }

  function select(next) {
    index = Math.max(0, Math.min(data[mode].length - 1, next));
    completeReveal();
    updateReadout();
    draw();
  }

  function nearest(episodes) {
    return data[mode].reduce((best, point, i, points) =>
      Math.abs(point.episodes - episodes) < Math.abs(points[best].episodes - episodes) ? i : best, 0);
  }

  function setMode(value) {
    if (value === mode || (value !== "test" && value !== "training")) return;
    const episodes = data[mode][index].episodes;
    mode = value;
    index = nearest(episodes);
    if (seenModes.has(mode)) {
      completeReveal();
      draw();
    } else {
      play();
    }
    updateModeControls();
  }

  function updateModeControls() {
    modes.querySelectorAll("[data-mode]").forEach((button) => {
      const active = button.dataset.mode === mode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    slider.min = 0;
    slider.max = data[mode].length - 1;
    slider.step = 1;
    note.textContent = mode === "test"
      ? `Noise-off success on ${data.testRolloutsPerCheckpoint} fixed starts at each checkpoint. Round 0 follows warm-up.`
      : `Each point averages ${data.trainingWindowRounds} rounds of online rollouts, ending at the marked episode count.`;
    updateReadout();
    if (table) {
      const fragment = document.createDocumentFragment();
      data[mode].forEach((point) => {
        const row = document.createElement("tr");
        const roundWindow = data.trainingWindowRounds;
        const values = [number.format(point.episodes),
          mode === "training" ? `${point.round - roundWindow + 1}–${point.round}` : point.round,
          `${percent.format(point.arise)}%`, `${percent.format(point.baseline)}%`];
        values.forEach((value) => {
          const cell = document.createElement("td");
          cell.textContent = value;
          row.append(cell);
        });
        fragment.append(row);
      });
      table.replaceChildren(fragment);
    }
  }

  function play() {
    cancelAnimationFrame(animation);
    entered = true;
    seenModes.add(mode);
    if (motion.matches) {
      reveal = 1;
      draw();
      return;
    }
    reveal = 0;
    const start = performance.now();
    const frame = (stamp) => {
      const progress = Math.min(1, Math.max(0, (stamp - start) / 1400));
      reveal = 1 - Math.pow(1 - progress, 1.65);
      draw();
      if (progress < 1) animation = requestAnimationFrame(frame);
    };
    draw();
    animation = requestAnimationFrame(frame);
  }

  function pointer(event) {
    if (!bounds) return;
    const pos = canvas.getBoundingClientRect();
    const x = event.clientX - pos.left;
    const y = event.clientY - pos.top;
    const { left, right, top, bottom } = bounds;
    if (x < left - 12 || x > right + 12 || y < top - 5 || y > bottom + 10) return;
    const lastEpisode = data.test[data.test.length - 1].episodes;
    const next = nearest((x - left) / (right - left) * lastEpisode);
    if (next !== index || reveal < 1) select(next);
  }

  function start(result) {
    data = result;
    index = nearest(data.firstAtThreshold.arise);
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "T5 learning curves. Use the arrow keys to inspect a point.");
    updateModeControls();
    modes.addEventListener("click", (event) => {
      const button = event.target.closest("[data-mode]");
      if (button) setMode(button.dataset.mode);
    });
    replay.addEventListener("click", play);
    slider.addEventListener("input", () => select(Number(slider.value)));
    canvas.addEventListener("pointerdown", pointer);
    canvas.addEventListener("pointermove", pointer);
    canvas.addEventListener("keydown", (event) => {
      const next = { ArrowLeft: index - 1, ArrowDown: index - 1, ArrowRight: index + 1,
                     ArrowUp: index + 1, Home: 0, End: data[mode].length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select(next);
    });
    motion.addEventListener("change", () => {
      if (motion.matches) {
        completeReveal();
        draw();
      }
    });
    if ("ResizeObserver" in window) new ResizeObserver(draw).observe(area);
    else window.addEventListener("resize", draw, { passive: true });
    if (document.fonts) document.fonts.ready.then(draw);
    if ("IntersectionObserver" in window && !motion.matches) {
      const observer = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        if (!entered) play();
      }, { threshold: 0.25 });
      observer.observe(area);
      draw();
    } else {
      play();
    }
  }

  fetch(dataUrl)
    .then((response) => {
      if (!response.ok) throw new Error(`Chart data request returned ${response.status}`);
      return response.json();
    })
    .then(start)
    .catch(() => {
      note.textContent = "The chart could not load. The measurements are available as a JSON download.";
    });
})();
