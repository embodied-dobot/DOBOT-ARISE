const tasks = {
  tower: { title: 'Build Tower', benchmark: 'RoboDojo' },
  t5: { title: 'Letter Ensemble', benchmark: 'RoboFineMani' },
  peg: { title: 'Side Peg Insertion', benchmark: 'ManiSkill' },
};
const gallery = document.getElementById('demo-tasks');
const controls = document.getElementById('demo-controls');
const image = document.getElementById('rollout-frame');
const label = document.getElementById('frame-label');
const play = document.getElementById('play-frame');
const slider = document.getElementById('frame-number');
const maxFrame = Number(slider.max);
let task = 'tower';
let frame = 1;
let timer = null;

function showFrame(next) {
  frame = next;
  const { benchmark, title } = tasks[task];
  image.src = `assets/${task}-${frame}.webp`;
  image.alt = `${benchmark} ${title} rollout, frame ${frame} of ${maxFrame}`;
  label.textContent = `${benchmark} · Frame ${frame} of ${maxFrame}`;
  slider.value = String(frame);
  slider.setAttribute('aria-valuetext', `Frame ${frame} of ${maxFrame}`);
}

function stop() {
  clearInterval(timer);
  timer = null;
  play.textContent = frame === maxFrame ? 'Replay' : 'Play';
}

const buttons = gallery.querySelectorAll('button');
function preload(selected) {
  for (let step = 1; step <= maxFrame; step++) {
    const preview = new Image();
    preview.src = `assets/${selected}-${step}.webp`;
  }
}

for (const button of buttons) {
  button.addEventListener('click', () => {
    task = button.dataset.task;
    for (const sibling of buttons) {
      sibling.setAttribute('aria-pressed', String(sibling === button));
    }
    showFrame(1);
    stop();
    preload(task);
  });
}
slider.addEventListener('input', () => {
  showFrame(Number(slider.value));
  stop();
});
play.addEventListener('click', () => {
  if (timer !== null) {
    stop();
    return;
  }
  if (frame === maxFrame) showFrame(1);
  play.textContent = 'Pause';
  timer = setInterval(() => {
    showFrame(frame + 1);
    if (frame === maxFrame) stop();
  }, 750);
});

preload(task);
gallery.hidden = false;
controls.hidden = false;
