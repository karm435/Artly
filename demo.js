// The draw-along lesson on the home page: the pencil draws one step at a time on the left,
// and the visitor draws on the pad on the right, over a faint guide.
(() => {
  const STEPS = [
    { say: 'Draw a big round head', strokes: ['M200 110c62 0 104 44 104 104s-42 104-104 104S96 274 96 214s42-104 104-104z'] },
    { say: 'Add two pointy ears', strokes: ['M116 152L106 56l76 58', 'M284 152l10-96-76 58'] },
    { say: 'Draw two oval eyes', strokes: [
      'M164 186c9 0 12 10 12 18s-3 18-12 18-12-10-12-18 3-18 12-18z',
      'M236 186c9 0 12 10 12 18s-3 18-12 18-12-10-12-18 3-18 12-18z'] },
    { say: 'Add a nose and a smile', thin: true, strokes: ['M190 240h20l-10 12z', 'M200 252c0 16-22 20-28 6', 'M200 252c0 16 22 20 28 6'] },
    { say: 'Give it long whiskers', thin: true, strokes: ['M150 244l-78-14', 'M150 256l-82 4', 'M150 268l-76 24', 'M250 244l78-14', 'M250 256l82 4', 'M250 268l76 24'] },
  ];
  const VIEW = { w: 400, h: 380 };
  const SPEED = 260; // drawing units a second: slow enough to follow
  const NS = 'http://www.w3.org/2000/svg';
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const done = document.getElementById('done');
  const live = document.getElementById('live');
  const pencil = document.getElementById('pencil');
  const badge = document.getElementById('step-number');
  const count = document.getElementById('step-count');
  const say = document.getElementById('step-say');
  const back = document.getElementById('back');
  const again = document.getElementById('again');
  const next = document.getElementById('next');
  const pad = document.getElementById('pad');
  const clear = document.getElementById('clear');
  if (!done || !pad) return;

  let step = 0;
  let run = 0; // bumped to cancel a running animation

  function inkPath(d, thin) {
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('class', thin ? 'ink thin' : 'ink');
    return path;
  }

  function showFinished(upTo) {
    done.replaceChildren();
    for (let i = 0; i < upTo; i++) {
      STEPS[i].strokes.forEach(d => done.appendChild(inkPath(d, STEPS[i].thin)));
    }
  }

  function animateStroke(d, thin, id) {
    return new Promise(resolve => {
      live.setAttribute('d', d);
      live.setAttribute('class', thin ? 'live thin' : 'live');
      const length = live.getTotalLength();
      live.style.strokeDasharray = length;
      live.style.strokeDashoffset = length;
      pencil.style.display = '';
      const duration = Math.max(350, (length / SPEED) * 1000);
      let start;
      const frame = now => {
        if (id !== run) return resolve(false);
        start ??= now;
        const t = Math.min(1, (now - start) / duration);
        const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        live.style.strokeDashoffset = length * (1 - eased);
        const point = live.getPointAtLength(length * eased);
        pencil.setAttribute('transform', `translate(${point.x} ${point.y}) rotate(32)`);
        if (t < 1) return requestAnimationFrame(frame);
        done.appendChild(inkPath(d, thin));
        resolve(true);
      };
      requestAnimationFrame(frame);
    });
  }

  async function play() {
    const id = ++run;
    const current = STEPS[step];
    badge.textContent = step + 1;
    count.textContent = `Step ${step + 1} of ${STEPS.length}`;
    say.textContent = current.say;
    back.disabled = step === 0;
    next.disabled = step === STEPS.length - 1;
    showFinished(step);
    drawPad();

    if (reduceMotion) {
      current.strokes.forEach(d => done.appendChild(inkPath(d, current.thin)));
      live.removeAttribute('d');
      pencil.style.display = 'none';
      return;
    }
    for (const d of current.strokes) {
      if (!(await animateStroke(d, current.thin, id))) return;
    }
    live.removeAttribute('d');
    pencil.style.display = 'none';
  }

  back.addEventListener('click', () => { if (step > 0) { step--; play(); } });
  next.addEventListener('click', () => { if (step < STEPS.length - 1) { step++; play(); } });
  again.addEventListener('click', play);

  // The visitor's pad. Strokes are kept in drawing units so they survive a resize.
  const ctx = pad.getContext('2d');
  const mine = [];
  let color = '#23233a';
  let drawing = null;

  function sizePad() {
    const ratio = window.devicePixelRatio || 1;
    const box = pad.getBoundingClientRect();
    pad.width = Math.round(box.width * ratio);
    pad.height = Math.round(box.height * ratio);
    drawPad();
  }

  function drawPad() {
    if (!pad.width) return;
    const scale = pad.width / VIEW.w;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, VIEW.w, VIEW.h);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // The guide: earlier steps in grey, this step in light orange, as in the app's trace mode.
    STEPS.slice(0, step + 1).forEach((s, i) => {
      ctx.strokeStyle = i === step ? '#ffcf9f' : '#e3e3ea';
      ctx.lineWidth = s.thin ? 4 : 8;
      s.strokes.forEach(d => ctx.stroke(new Path2D(d)));
    });
    mine.forEach(stroke => {
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = 6;
      ctx.beginPath();
      stroke.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      if (stroke.points.length === 1) ctx.lineTo(stroke.points[0][0] + 0.1, stroke.points[0][1]);
      ctx.stroke();
    });
  }

  function at(event) {
    const box = pad.getBoundingClientRect();
    return [((event.clientX - box.left) / box.width) * VIEW.w, ((event.clientY - box.top) / box.height) * VIEW.h];
  }

  pad.addEventListener('pointerdown', event => {
    pad.setPointerCapture(event.pointerId);
    drawing = { color, points: [at(event)] };
    mine.push(drawing);
    drawPad();
  });
  pad.addEventListener('pointermove', event => {
    if (!drawing) return;
    drawing.points.push(at(event));
    drawPad();
  });
  const stop = () => { drawing = null; };
  pad.addEventListener('pointerup', stop);
  pad.addEventListener('pointercancel', stop);

  clear.addEventListener('click', () => { mine.length = 0; drawPad(); });
  document.querySelectorAll('.swatch').forEach(button => {
    button.addEventListener('click', () => {
      color = button.dataset.color;
      document.querySelectorAll('.swatch').forEach(b => b.setAttribute('aria-pressed', b === button));
    });
  });

  new ResizeObserver(sizePad).observe(pad);
  play();
})();
