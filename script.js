const INTERVALS = [
  { name: '完全1度',      semi: 0,  ratio: [1,  1],  cons: 1.00, label: '同音'      },
  { name: '短2度',        semi: 1,  ratio: [16, 15], cons: 0.10, label: '強い不協和' },
  { name: '長2度',        semi: 2,  ratio: [9,  8],  cons: 0.20, label: '不協和'     },
  { name: '短3度',        semi: 3,  ratio: [6,  5],  cons: 0.75, label: 'やや協和'   },
  { name: '長3度',        semi: 4,  ratio: [5,  4],  cons: 0.85, label: '協和'       },
  { name: '完全4度',      semi: 5,  ratio: [4,  3],  cons: 0.88, label: '協和'       },
  { name: '増4度/減5度',  semi: 6,  ratio: [45, 32], cons: 0.05, label: 'トライトーン'},
  { name: '完全5度',      semi: 7,  ratio: [3,  2],  cons: 0.95, label: '完全協和'   },
  { name: '短6度',        semi: 8,  ratio: [8,  5],  cons: 0.78, label: 'やや協和'   },
  { name: '長6度',        semi: 9,  ratio: [5,  3],  cons: 0.82, label: '協和'       },
  { name: '短7度',        semi: 10, ratio: [16, 9],  cons: 0.30, label: '不協和'     },
  { name: '長7度',        semi: 11, ratio: [15, 8],  cons: 0.12, label: '強い不協和' },
  { name: '完全8度',      semi: 12, ratio: [2,  1],  cons: 0.98, label: '完全協和'   },
];

const WHITE_KEYS = [0,2,4,5,7,9,11,12,14,16,17,19,21,23,24];
const BLACK_KEYS = [1,3,6,8,10,13,15,18,20,22];
const KEY_W = 16, KEY_H = 60, BK_W = 9, BK_H = 38;
const DEFAULT_FREQ = 261;

// 黒鍵のX座標を白鍵インデックスから正確に計算する
// 黒鍵は左隣の白鍵の右端付近に配置
function blackKeyX(semi) {
  const leftWhite = WHITE_KEYS.filter(w => w < semi).length - 1;
  return (leftWhite + 1) * KEY_W - BK_W / 2;
}

let current = INTERVALS[7];
let audioCtx = null;

// ── Color helpers ──────────────────────────────────────────────
function lerpColor(a, b, t) {
  const ah = parseInt(a.slice(1), 16), bh = parseInt(b.slice(1), 16);
  const ar = (ah >> 16) & 0xff, ag = (ah >> 8) & 0xff, ab = ah & 0xff;
  const br = (bh >> 16) & 0xff, bg = (bh >> 8) & 0xff, bb = bh & 0xff;
  const rr = Math.round(ar + (br - ar) * t);
  const rg = Math.round(ag + (bg - ag) * t);
  const rb = Math.round(ab + (bb - ab) * t);
  return '#' + ((1 << 24) | (rr << 16) | (rg << 8) | rb).toString(16).slice(1);
}

function consColor(v) {
  if (v <= 0.5) return lerpColor('#E24B4A', '#EF9F27', v / 0.5);
  return lerpColor('#EF9F27', '#1D9E75', (v - 0.5) / 0.5);
}

// ── Audio ──────────────────────────────────────────────────────
function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

function pianoNote(ctx, freq, startTime, dur = 1.8) {
  const harmonics = [1, 2, 3, 4, 5, 6, 7, 8];
  const amps      = [1, 0.6, 0.35, 0.2, 0.12, 0.08, 0.05, 0.03];
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, startTime);
  master.gain.linearRampToValueAtTime(0.22, startTime + 0.008);
  master.gain.exponentialRampToValueAtTime(0.12, startTime + 0.05);
  master.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
  master.connect(ctx.destination);

  harmonics.forEach((h, i) => {
    const osc = ctx.createOscillator();
    const g   = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq * h * (1 + h * 0.0002);
    const a = amps[i];
    g.gain.setValueAtTime(0, startTime);
    g.gain.linearRampToValueAtTime(a, startTime + 0.008);
    g.gain.exponentialRampToValueAtTime(a * 0.6, startTime + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.05);
  });
}

function playOnce() {
  const ctx = getAudioCtx();
  if (ctx.state === 'suspended') ctx.resume();
  const [f1, f2] = getFreqs();
  const t = ctx.currentTime + 0.05;
  pianoNote(ctx, f1, t);
  if (current.semi !== 0) pianoNote(ctx, f2, t);
}

// ── Frequencies ────────────────────────────────────────────────
function getFreqs() {
  const base = parseInt(document.getElementById('baseFreq').value);
  return [base, base * current.ratio[0] / current.ratio[1]];
}

// ── UI rendering ───────────────────────────────────────────────
function renderIntervalButtons() {
  const el = document.getElementById('ivbtns');
  el.innerHTML = INTERVALS.map((iv, i) => {
    const active = iv === current;
    const col = consColor(iv.cons);
    return `<button class="ivbtn${active ? ' active' : ''}"
      style="${active ? 'background:' + col + ';' : ''}"
      onclick="selectInterval(${i})">${iv.name}</button>`;
  }).join('');
}

function selectInterval(i) {
  current = INTERVALS[i];
  renderIntervalButtons();
  update();
}

function resetFreq() {
  const slider = document.getElementById('baseFreq');
  slider.value = DEFAULT_FREQ;
  document.getElementById('baseOut').textContent = DEFAULT_FREQ + 'Hz';
  update();
}

function renderPiano() {
  const svg = document.getElementById('piano-svg');
  const s1 = 0;
  const s2 = current.semi;
  const ns = 'http://www.w3.org/2000/svg';
  svg.innerHTML = '';

  // 白鍵を先に描画
  WHITE_KEYS.forEach((semi, wi) => {
    const r = document.createElementNS(ns, 'rect');
    r.setAttribute('x', wi * KEY_W + 1);
    r.setAttribute('y', 2);
    r.setAttribute('width', KEY_W - 1);
    r.setAttribute('height', KEY_H);
    r.setAttribute('rx', '2');
    r.setAttribute('class', 'key-white' + (semi === s1 || semi === s2 ? ' lit' : ''));
    svg.appendChild(r);
  });

  // 黒鍵を白鍵の上に描画（z-order）
  BLACK_KEYS.forEach(semi => {
    const x = blackKeyX(semi);
    const r = document.createElementNS(ns, 'rect');
    r.setAttribute('x', x);
    r.setAttribute('y', 2);
    r.setAttribute('width', BK_W);
    r.setAttribute('height', BK_H);
    r.setAttribute('rx', '2');
    r.setAttribute('class', 'key-black' + (semi === s1 || semi === s2 ? ' lit' : ''));
    svg.appendChild(r);
  });

  // ラベル
  [[s1, '基音'], [s2, '第2音']].forEach(([semi, lbl]) => {
    if (semi === 0 && lbl === '第2音') return;
    const isBlack = BLACK_KEYS.includes(semi);
    let x;
    if (isBlack) {
      x = blackKeyX(semi) + BK_W / 2;
    } else {
      const wi = WHITE_KEYS.indexOf(semi);
      x = wi * KEY_W + KEY_W / 2 + 0.5;
    }
    const t = document.createElementNS(ns, 'text');
    t.setAttribute('x', x);
    t.setAttribute('y', isBlack ? BK_H + 12 : KEY_H + 12);
    t.setAttribute('text-anchor', 'middle');
    t.setAttribute('font-size', '8');
    t.setAttribute('fill', '#3266ad');
    t.textContent = lbl;
    svg.appendChild(t);
  });
}

function drawWave(f1, f2) {
  const canvas = document.getElementById('waveCanvas');
  const cw = canvas.clientWidth || 300;
  canvas.width = cw; canvas.height = 90;
  const c2 = canvas.getContext('2d');
  const isDark = matchMedia('(prefers-color-scheme:dark)').matches;
  c2.fillStyle = isDark ? '#1e1e1c' : '#f5f5f3';
  c2.fillRect(0, 0, cw, 90);
  const T = 1 / Math.min(f1, f2);
  c2.strokeStyle = '#3266ad'; c2.lineWidth = 1.5; c2.beginPath();
  for (let i = 0; i < cw; i++) {
    const t = i / cw * T * 4;
    const y = Math.sin(2 * Math.PI * f1 * t) * 0.45 + Math.sin(2 * Math.PI * f2 * t) * 0.45;
    const py = 45 - y * 35;
    i === 0 ? c2.moveTo(i, py) : c2.lineTo(i, py);
  }
  c2.stroke();
  c2.strokeStyle = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)';
  c2.lineWidth = 0.5; c2.beginPath(); c2.moveTo(0, 45); c2.lineTo(cw, 45); c2.stroke();
}

function drawBeat(f1, f2) {
  const canvas = document.getElementById('beatCanvas');
  const cw = canvas.clientWidth || 300;
  canvas.width = cw; canvas.height = 90;
  const c2 = canvas.getContext('2d');
  const isDark = matchMedia('(prefers-color-scheme:dark)').matches;
  c2.fillStyle = isDark ? '#1e1e1c' : '#f5f5f3';
  c2.fillRect(0, 0, cw, 90);
  const beat = Math.abs(f2 - f1);
  const showTime = beat > 0.1 ? Math.min(3 / beat, 0.05) : 0.04;
  c2.strokeStyle = consColor(current.cons); c2.lineWidth = 1.5; c2.beginPath();
  for (let i = 0; i < cw; i++) {
    const t = i / cw * showTime;
    const env = Math.cos(2 * Math.PI * beat * t / 2);
    const carrier = Math.sin(2 * Math.PI * (f1 + f2) / 2 * t);
    const py = 45 - env * carrier * 35;
    i === 0 ? c2.moveTo(i, py) : c2.lineTo(i, py);
  }
  c2.stroke();
  c2.strokeStyle = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)';
  c2.lineWidth = 0.5; c2.beginPath(); c2.moveTo(0, 45); c2.lineTo(cw, 45); c2.stroke();
  c2.fillStyle = isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.35)';
  c2.font = '10px sans-serif'; c2.textAlign = 'right';
  c2.fillText(beat > 0.1 ? 'うなり ' + beat.toFixed(1) + 'Hz' : 'うなりなし', cw - 6, 78);
}

function drawHarmonics(f1, f2) {
  const canvas = document.getElementById('harmonicCanvas');
  const cw = canvas.clientWidth || 600;
  canvas.width = cw; canvas.height = 80;
  const c2 = canvas.getContext('2d');
  const isDark = matchMedia('(prefers-color-scheme:dark)').matches;
  c2.fillStyle = isDark ? '#1e1e1c' : '#f5f5f3';
  c2.fillRect(0, 0, cw, 80);
  const maxF = f2 * 8;
  const h1 = [1,2,3,4,5,6,7,8].map(h => ({ f: f1 * h, h, src: 1 }));
  const h2 = [1,2,3,4,5,6,7,8].map(h => ({ f: f2 * h, h, src: 2 }));
  const all = [...h1, ...h2];
  const THRESH = 0.02;
  all.forEach(hm => {
    const x = hm.f / maxF * cw;
    if (x < 0 || x > cw) return;
    const barH = (1 / hm.h) * 52;
    const coinc = all.find(o => o.src !== hm.src && Math.abs(o.f - hm.f) / hm.f < THRESH);
    c2.fillStyle = coinc ? '#1D9E75' : (hm.src === 1 ? '#3266ad' : '#D85A30');
    c2.fillRect(x - 1.5, 65 - barH, 3, barH);
  });
  const items = [['#3266ad', '基音の倍音'], ['#D85A30', '第2音の倍音'], ['#1D9E75', '重なり']];
  items.forEach((item, i) => {
    c2.fillStyle = item[0];
    c2.fillRect(6 + i * 110, 70, 8, 8);
    c2.fillStyle = isDark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.45)';
    c2.font = '10px sans-serif'; c2.textAlign = 'left';
    c2.fillText(item[1], 18 + i * 110, 78);
  });
}

// ── Main update ────────────────────────────────────────────────
function update() {
  const [f1, f2] = getFreqs();
  const beat = Math.abs(f2 - f1);
  document.getElementById('s-ratio').textContent = current.ratio[0] + ':' + current.ratio[1];
  document.getElementById('s-beat').textContent  = beat < 0.1 ? '0' : beat.toFixed(1);
  document.getElementById('s-cons').textContent  = current.label;
  const pct = Math.round(current.cons * 100);
  const m = document.getElementById('c-meter');
  m.style.width      = pct + '%';
  m.style.background = consColor(current.cons);
  renderPiano();
  drawWave(f1, f2);
  drawBeat(f1, f2);
  drawHarmonics(f1, f2);
}

// ── Init ───────────────────────────────────────────────────────
renderIntervalButtons();
update();
window.addEventListener('resize', update);
