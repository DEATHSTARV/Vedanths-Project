{
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* nav */
const links = $$('.top nav a');
const navIO = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a.hash === '#' + e.target.id));
}), { rootMargin: '-40% 0px -55% 0px' });
links.forEach(a => navIO.observe($(a.hash)));

/* lightbox */
const lb = $('#lb'), lbImg = $('#lbImg');
let back = null;
const openLB = img => { back = document.activeElement; lbImg.src = img.src; lbImg.alt = img.alt; lb.classList.add('open'); $('#lbClose').focus(); };
const closeLB = () => { lb.classList.remove('open'); back && back.focus(); };
$('#lbClose').addEventListener('click', closeLB);
lb.addEventListener('click', e => { if (e.target === lb) closeLB(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && lb.classList.contains('open')) closeLB(); });
$$('[data-zoom]').forEach(b => b.addEventListener('click', () => openLB(document.getElementById(b.dataset.zoom))));

/* orbit */
const N = 60, frames = [];
for (let i = 0; i < N; i++) { const im = new Image(); im.src = `assets/orbit/${String(i).padStart(3, '0')}.webp`; frames.push(im); }
const orbit = $('#orbit'), oImg = $('#orbitImg'), deg = $('#deg');
let f = 0, auto = !reduce, oVis = true, last = 0, dx0 = null, f0 = 0;
function show(i) {
  f = ((i % N) + N) % N;
  if (frames[f].complete) oImg.src = frames[f].src;
  const d = Math.round(f * 360 / N);
  deg.textContent = d + '°'; orbit.setAttribute('aria-valuenow', d);
}
function spin(t) { if (!auto || !oVis) return; if (t - last > 110) { show(f + 1); last = t; } requestAnimationFrame(spin); }
new IntersectionObserver(([e]) => { oVis = e.isIntersecting; if (oVis && auto) requestAnimationFrame(spin); }).observe(orbit);
orbit.addEventListener('pointerdown', e => { auto = false; dx0 = e.clientX; f0 = f; orbit.classList.add('drag'); orbit.setPointerCapture(e.pointerId); });
orbit.addEventListener('pointermove', e => { if (dx0 !== null) show(f0 - Math.round((e.clientX - dx0) / 7)); });
const endO = () => { dx0 = null; orbit.classList.remove('drag'); };
orbit.addEventListener('pointerup', endO); orbit.addEventListener('pointercancel', endO);
orbit.addEventListener('keydown', e => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); auto = false; show(f + (e.key === 'ArrowRight' ? 1 : -1)); }
});

/* pour */
const box = $('#pourBox'), cv = $('#pour'), ctx = cv.getContext('2d'), hint = $('#pourHint');
let W = 0, H = 0, seed = 863, mode = 'system', agents = [], poured = 0, running = false, sysRaf = 0;
const rnd = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
const A = [158, 188, 232], B = [213, 160, 200];
function colour(r) {
  if (r < 0.12) return 'rgba(242,242,236,.92)';
  if (r < 0.2) return 'rgba(110,116,124,.85)';
  const t = (r - 0.2) / 0.8;
  return `rgba(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')},.9)`;
}
function size() {
  const r = box.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  W = r.width; H = r.height;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  clear();
}
function clear() { ctx.fillStyle = '#0a0a0a'; ctx.fillRect(0, 0, W, H); }
function dot(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); }
// one segment of poured paint: thin when fast, pooled when slow, flung drops at speed
function paint(s, x, y, v, rand) {
  const w = Math.max(0.6, Math.min(7, s.base / (1 + v * 0.9)));
  ctx.strokeStyle = s.c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(s.x, s.y);
  ctx.quadraticCurveTo(s.x, s.y, (s.x + x) / 2, (s.y + y) / 2); ctx.lineTo(x, y); ctx.stroke();
  if (v > 1.1 && rand() < 0.4) {
    const ang = Math.atan2(y - s.y, x - s.x);
    for (let k = 0, n = 1 + (rand() * 3 | 0); k < n; k++) {
      const d = 6 + rand() * 26 * Math.min(v, 4) / 2, sp = (rand() - 0.5) * 1.2;
      dot(x + Math.cos(ang + sp) * d, y + Math.sin(ang + sp) * d, 0.5 + rand() * 1.8, s.c);
    }
  }
  if (v < 0.3 && rand() < 0.1) dot(x, y, w * (0.5 + rand() * 0.5), s.c);
  s.x = x; s.y = y;
}
// your hand
let hand = null;
box.addEventListener('pointerdown', e => {
  if (mode === 'system') setMode('hand', false);
  hint.style.opacity = 0;
  box.setPointerCapture(e.pointerId);
  const r = box.getBoundingClientRect();
  hand = { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now(), c: colour(Math.random()), base: 3 + Math.random() * 4 };
  dot(hand.x, hand.y, hand.base * 0.7, hand.c);
});
box.addEventListener('pointermove', e => {
  if (!hand) return;
  const r = box.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, now = performance.now();
  const v = Math.hypot(x - hand.x, y - hand.y) / Math.max(8, now - hand.t);
  hand.t = now; paint(hand, x, y, v, Math.random);
});
const endH = () => { hand = null; };
box.addEventListener('pointerup', endH); box.addEventListener('pointercancel', endH);
// the system: seeded pours that follow a flow field, with a wrist-like rhythm
function field(x, y) { return Math.sin(x * 0.011 + y * 0.004) * 1.6 + Math.cos(y * 0.013 - x * 0.003) * 1.2; }
function spawn() {
  const edge = rnd(), m = 0.1;
  const x = edge < 0.5 ? W * (m + rnd() * (1 - 2 * m)) : (rnd() < 0.5 ? -10 : W + 10);
  const y = edge < 0.5 ? (rnd() < 0.5 ? -10 : H + 10) : H * (m + rnd() * (1 - 2 * m));
  const toC = Math.atan2(H / 2 - y, W / 2 - x) + (rnd() - 0.5) * 1.3;
  return { x, y, a: toC, spin: (rnd() - 0.5) * 0.09, life: 220 + rnd() * 380, age: 0, c: colour(rnd()), base: 1 + rnd() * rnd() * 9, ph: rnd() * 6.28, sp: 2 + rnd() * 7 };
}
function sysFrame() {
  if (!running) return;
  for (let k = 0; k < 3; k++) {
    for (const s of agents) {
      const v = Math.max(0.1, (Math.sin(s.age * 0.07 + s.ph) * 0.6 + 0.65) * s.sp / 3);
      if (rnd() < 0.03) s.spin = (rnd() - 0.5) * (rnd() < 0.25 ? 0.3 : 0.08); // a flick or a loop
      s.a += s.spin + field(s.x, s.y) * 0.05 + (rnd() - 0.5) * 0.28;
      const x = s.x + Math.cos(s.a) * v * 3, y = s.y + Math.sin(s.a) * v * 3;
      paint(s, x, y, v, rnd); s.age++;
    }
    agents = agents.filter(s => s.age < s.life && s.x > -60 && s.x < W + 60 && s.y > -60 && s.y < H + 60);
    while (agents.length < 4 && poured < 64) { agents.push(spawn()); poured++; }
  }
  if (!agents.length) { running = false; return; }
  sysRaf = requestAnimationFrame(sysFrame);
}
function startSystem() {
  cancelAnimationFrame(sysRaf); clear(); seed = 863; poured = 0; agents = [];
  hint.style.opacity = 0;
  if (reduce) { sysFrameSync(); return; }
  running = true; sysRaf = requestAnimationFrame(sysFrame);
}
function sysFrameSync() { // reduced motion: paint the whole seeded result at once
  let guard = 0;
  while (guard++ < 20000) {
    for (const s of agents) {
      const v = Math.max(0.1, (Math.sin(s.age * 0.07 + s.ph) * 0.6 + 0.65) * s.sp / 3);
      if (rnd() < 0.03) s.spin = (rnd() - 0.5) * (rnd() < 0.25 ? 0.3 : 0.08);
      s.a += s.spin + field(s.x, s.y) * 0.05 + (rnd() - 0.5) * 0.28;
      paint(s, s.x + Math.cos(s.a) * v * 3, s.y + Math.sin(s.a) * v * 3, v, rnd); s.age++;
    }
    agents = agents.filter(s => s.age < s.life && s.x > -60 && s.x < W + 60 && s.y > -60 && s.y < H + 60);
    while (agents.length < 4 && poured < 64) { agents.push(spawn()); poured++; }
    if (!agents.length) break;
  }
  running = false;
}
const TEXT = {
  hand: ['Your hand', 'Drag across the canvas. Move fast and the line thins and throws droplets; slow down and the paint pools.'],
  system: ['The system', 'The system pours on its own. Each line follows a flow field, speeding up and slowing like a wrist, and sometimes loops. Same seed, same painting, every time.']
};
function setMode(m, restart = true) {
  mode = m;
  $$('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
  $('#pourTitle').textContent = TEXT[m][0]; $('#pourText').textContent = TEXT[m][1];
  if (m === 'system' && restart) startSystem();
  if (m === 'hand') { running = false; cancelAnimationFrame(sysRaf); if (restart) { clear(); hint.style.opacity = 1; } }
}
$$('[data-mode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
$('#clear').addEventListener('click', () => { running = false; cancelAnimationFrame(sysRaf); clear(); setMode('hand', false); hint.style.opacity = 1; });
let started = false;
size();
new IntersectionObserver(([e]) => { if (e.isIntersecting && !started) { started = true; setMode('system'); } }, { threshold: 0.4 }).observe(box);
let rt; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { const r = box.getBoundingClientRect(); if (Math.abs(r.width - W) > 2) { size(); if (mode === 'system' && started) startSystem(); } }, 150); }).observe(box);

/* process */
const STEPS = [
  ['Screen', 'Escape', 'Phase 1', 'p1-863', 'Thousands of square marks leave seeded source regions and drift along an invisible flow field. The first cyan formations.'],
  ['Screen', 'Gathering', 'Phase 3', 'p3-863', 'Pixels gather at four scales, from heavy cores to tiny strays that remember the last dense region they crossed.'],
  ['Screen', 'Filaments', 'Phase 4', 'p4-863', 'Leaders pull streams of pixels across the page. They split, settle and rejoin.'],
  ['Screen', 'Current', 'Phase 5', 'p5-863', 'Material flows from shared inlets, so the bodies read as one continuous current.'],
  ['Screen', 'Growth', 'Phase 6', 'p6-863', 'Squares grow beside settled squares into bodies split by dark channels. The flat page has reached its limit.'],
  ['Space', 'Formation', 'Stage 2', 's2-863-tq', 'The organism leaves the screen: folded three-dimensional surfaces, sampled into 62,000 points.'],
  ['Space', 'Flow', 'Stage 3', 'f-front-comb', 'The first trajectories lift off the surface, pass behind it and through its opening.'],
  ['Space', 'Organism', 'Final', 'layer-combined', 'Surface and trajectories together, coloured from blue to pink. Part data, part organism.']
];
// Keep one preloaded image per checkpoint so the process viewer never reuses
// a stale image when users move quickly between steps.
const processImages = new Map();
STEPS.forEach(s => {
  const key = s[3];
  if (processImages.has(key)) return;
  const im = new Image();
  im.src = new URL(`assets/${key}.webp`, document.baseURI).href;
  processImages.set(key, im);
});
const stepsEl = $('#steps');
stepsEl.innerHTML = STEPS.map((s, i) => `<button class="chip" type="button" data-i="${i}" aria-pressed="false"><small>${String(i + 1).padStart(2, '0')}</small>${s[1]}</button>`).join('');
const stepBtns = [...stepsEl.children];
let step = 0;
let processImageRequest = 0;
function swap(img, src, alt) {
  const request = ++processImageRequest;
  img.style.opacity = 0;
  const apply = () => {
    if (request !== processImageRequest) return;
    img.src = src;
    img.alt = alt;
    img.style.opacity = 1;
  };
  const probe = new Image();
  probe.onload = apply;
  probe.onerror = apply;
  probe.src = src;
  if (probe.complete) apply();
}
function setStep(i) {
  step = Math.max(0, Math.min(STEPS.length - 1, i));
  const s = STEPS[step];
  const processImage = processImages.get(s[3]);
  const processSrc = processImage ? processImage.src : new URL(`assets/${s[3]}.webp`, document.baseURI).href;
  swap($('#procImg'), processSrc, `${s[2]}, ${s[1]}`);
  $('#procNo').textContent = `${String(step + 1).padStart(2, '0')} / 0${STEPS.length} · ${s[0]} · ${s[2]}`;
  $('#procTitle').textContent = s[1];
  $('#procText').textContent = s[4];
  $('#procBar').style.width = ((step + 1) / STEPS.length * 100) + '%';
  stepBtns.forEach((b, k) => b.setAttribute('aria-pressed', k === step));
  $('#prev').disabled = step === 0; $('#next').disabled = step === STEPS.length - 1;
}
stepBtns.forEach(b => b.addEventListener('click', () => setStep(+b.dataset.i)));
$('#prev').addEventListener('click', () => setStep(step - 1));
$('#next').addEventListener('click', () => setStep(step + 1));
setStep(0);

/* seed 863: layers and viewpoints */
const LN = { combined: 'Combined', 'stage-2': 'Surface', trajectories: 'Paths', families: 'Path families' };
const VN = { front: 'Front', side: 'Side', 'three-quarter': 'Three-quarter', rear: 'Rear' };
Object.keys(LN).forEach(k => { const im = new Image(); im.src = `assets/layer-${k}.webp`; });
Object.keys(VN).forEach(k => { const im = new Image(); im.src = `assets/view-${k}.webp`; });
$$('[data-layer]').forEach(b => b.addEventListener('click', () => {
  $$('[data-layer]').forEach(x => x.setAttribute('aria-pressed', x === b));
  const k = b.dataset.layer; swap($('#layerImg'), `assets/layer-${k}.webp`, `The artwork, ${LN[k]}`); $('#layerName').textContent = LN[k];
}));
$$('[data-view]').forEach(b => b.addEventListener('click', () => {
  $$('[data-view]').forEach(x => x.setAttribute('aria-pressed', x === b));
  const k = b.dataset.view; swap($('#viewImg'), `assets/view-${k}.webp`, `The artwork, ${VN[k]} view`); $('#viewName').textContent = VN[k];
}));
}
