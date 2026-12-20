{
const D = window.Damas;
const $ = id => document.getElementById(id);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOP = RM ? 90 : 250;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const squaresEl = $('squares'), piecesEl = $('pieces'), boardEl = $('board'), fx = $('fx'), cx = fx.getContext('2d');
const COL = { w: ['#ffffff', '#f7efdf', '#e6d3ae', '#ffd36b'], b: ['#5c5e6c', '#2a2b34', '#9aa0b8', '#ff6b3d'] };

let G, pend, els = new Array(64).fill(null), sqEls = new Array(64).fill(null);
let sel = null, busy = false, thinking = false, legal = [], aiToken = 0, hintOn = null;

const defaults = { mode: 'ai', human: 1, level: 1 };
const fresh = s => ({ board: D.initial(), turn: 1, hist: [], settings: { ...s }, quiet: 0, over: null });
const flip = () => G.settings.mode === 'ai' && G.settings.human === -1;
const humanTurn = () => !G.over && (G.settings.mode === 'pvp' || G.turn === G.settings.human);
const sideName = s => (s === 1 ? 'brancas' : 'pretas');
const disp = i => (flip() ? 63 - i : i);

// ---------- som ----------
let AC = null, soundOn = true;
function ac() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume().catch(() => {});
  return AC;
}
addEventListener('pointerdown', ac, true);
function tone(f, d, type = 'sine', vol = 0.12, when = 0, slide = 0) {
  if (!AC || !soundOn) return;
  const t = AC.currentTime + when, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d + 0.03);
}
function hiss(d, vol, when = 0) {
  if (!AC || !soundOn) return;
  const n = Math.floor(AC.sampleRate * d), buf = AC.createBuffer(1, n, AC.sampleRate), ch = buf.getChannelData(0);
  for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  f.type = 'lowpass'; f.frequency.value = 1800; g.gain.value = vol; s.buffer = buf;
  s.connect(f); f.connect(g); g.connect(AC.destination); s.start(AC.currentTime + when);
}
const sfx = {
  sel: () => tone(740, 0.07, 'triangle', 0.06),
  move: () => { tone(260, 0.08, 'triangle', 0.14, 0, 0.55); hiss(0.04, 0.08); },
  cap: () => { hiss(0.25, 0.35); tone(160, 0.25, 'sawtooth', 0.07, 0, 0.35); },
  king: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.35, 'triangle', 0.09, i * 0.07)),
  win: () => [392, 523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, i * 0.11)),
  lose: () => [392, 349, 311, 262].forEach((f, i) => tone(f, 0.45, 'sine', 0.09, i * 0.16)),
  no: () => tone(150, 0.12, 'square', 0.04),
};

// ---------- partículas ----------
let parts = [], rings = [], raf = 0;
function resize() { const d = devicePixelRatio || 1; fx.width = innerWidth * d; fx.height = innerHeight * d; cx.setTransform(d, 0, 0, d, 0, 0); }
addEventListener('resize', resize); resize();
function center(i) {
  const r = boardEl.getBoundingClientRect(), d = disp(i), s = r.width / 8;
  return [r.left + ((d & 7) + 0.5) * s, r.top + ((d >> 3) + 0.5) * s, s];
}
const rnd = (a, b) => a + Math.random() * (b - a);
function emit(x, y, n, colors, o = {}) {
  if (RM) n = Math.ceil(n / 5);
  const { speed = 5, grav = 0.12, life = 55, size = 3, up = 0, shape = 'spark', spread = Math.PI * 2, dir = 0 } = o;
  for (let k = 0; k < n; k++) {
    const a = dir + rnd(-spread / 2, spread / 2), v = rnd(0.25, 1) * speed, l = life * rnd(0.6, 1.2);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, g: grav, life: l, max: l, s: size * rnd(0.5, 1.4), c: colors[k % colors.length], shape, rot: rnd(0, 6.28), vr: rnd(-0.3, 0.3) });
  }
  kick();
}
function ring(x, y, c, max, w = 4, life = 32) { if (!RM) { rings.push({ x, y, c, max, w, life, t: 0 }); kick(); } }
function kick() { if (!raf) raf = requestAnimationFrame(loop); }
function loop() {
  cx.clearRect(0, 0, innerWidth, innerHeight);
  cx.globalCompositeOperation = 'lighter';
  for (const r of rings) {
    r.t++; const k = r.t / r.life;
    cx.strokeStyle = r.c; cx.globalAlpha = (1 - k) * 0.9; cx.lineWidth = r.w * (1 - k) + 0.5;
    cx.beginPath(); cx.arc(r.x, r.y, r.max * (1 - (1 - k) ** 3), 0, 6.283); cx.stroke();
  }
  rings = rings.filter(r => r.t < r.life);
  for (const p of parts) {
    p.life--; p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= 0.985; p.rot += p.vr;
    const k = p.life / p.max;
    if (p.shape === 'confetti') {
      p.vx += Math.sin(p.life * 0.08 + p.rot) * 0.05; p.vy = Math.min(p.vy, 3.2);
      cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = Math.min(1, k * 3);
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.scale(1, Math.cos(p.rot * 3));
      cx.fillStyle = p.c; cx.fillRect(-p.s, -p.s * 0.6, p.s * 2, p.s * 1.2); cx.restore();
      cx.globalCompositeOperation = 'lighter';
    } else if (p.shape === 'shard') {
      cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = k;
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillStyle = p.c;
      cx.beginPath(); cx.moveTo(-p.s, -p.s * 0.6); cx.lineTo(p.s, 0); cx.lineTo(-p.s * 0.5, p.s * 0.8); cx.fill(); cx.restore();
      cx.globalCompositeOperation = 'lighter';
    } else {
      cx.globalAlpha = k; cx.fillStyle = p.c;
      const s = p.s * (0.4 + k * 0.6);
      cx.beginPath(); cx.arc(p.x, p.y, s * 2.4, 0, 6.283); cx.globalAlpha = k * 0.18; cx.fill();
      cx.beginPath(); cx.arc(p.x, p.y, s, 0, 6.283); cx.globalAlpha = k; cx.fill();
    }
  }
  parts = parts.filter(p => p.life > 0 && p.y < innerHeight + 40);
  cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
  raf = parts.length || rings.length ? requestAnimationFrame(loop) : 0;
  if (!raf) cx.clearRect(0, 0, innerWidth, innerHeight);
}
function confetti(n = 160) {
  const cols = ['#ffd36b', '#ff6b3d', '#fff1d6', '#ff4b8b', '#7ee0ff', '#b6ff6b'];
  if (RM) n = 30;
  for (let k = 0; k < n; k++) parts.push({ x: rnd(0, innerWidth), y: rnd(-innerHeight * 0.6, -10), vx: rnd(-1.5, 1.5), vy: rnd(1, 3), g: 0.04, life: 260, max: 260, s: rnd(3, 6), c: cols[k % cols.length], shape: 'confetti', rot: rnd(0, 6.28), vr: rnd(-0.15, 0.15) });
  kick();
}

// ---------- desenho ----------
const CROWN = '<svg class="crown" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 18.5h19l-1.6-10.2-4.9 4.3L12 5 9 12.6 4.1 8.3z"/><rect x="3" y="19.6" width="18" height="2" rx="1"/></svg>';
function place(e, i) { const d = disp(i); e.style.setProperty('--x', d & 7); e.style.setProperty('--y', d >> 3); }
function makePiece(i, p) {
  const e = document.createElement('div');
  e.className = 'pc ' + (p > 0 ? 'w' : 'b') + (Math.abs(p) === 2 ? ' king' : '');
  e.innerHTML = '<div class="disc">' + CROWN + '</div>';
  place(e, i); piecesEl.appendChild(e); return e;
}
function buildSquares() {
  const f = flip(); let html = '';
  for (let d = 0; d < 64; d++) {
    const i = f ? 63 - d : d, r = i >> 3, c = i & 7, dark = (r + c) % 2 === 1;
    let co = '';
    if ((d >> 3) === 7) co += '<span class="co f">' + 'abcdefgh'[c] + '</span>';
    if ((d & 7) === 0) co += '<span class="co r">' + (8 - r) + '</span>';
    html += dark ? '<button class="sq d" data-i="' + i + '" aria-label="Casa ' + D.sqName(i) + '">' + co + '</button>' : '<div class="sq l">' + co + '</div>';
  }
  squaresEl.innerHTML = html;
  sqEls.fill(null);
  for (const e of squaresEl.querySelectorAll('.sq.d')) sqEls[+e.dataset.i] = e;
}
function renderAll() {
  buildSquares();
  piecesEl.classList.add('noanim');
  piecesEl.innerHTML = ''; els.fill(null);
  G.board.forEach((p, i) => { if (p) els[i] = makePiece(i, p); });
  requestAnimationFrame(() => requestAnimationFrame(() => piecesEl.classList.remove('noanim')));
}

function refresh() {
  const last = G.hist.length ? G.hist[G.hist.length - 1].move : null;
  const targets = new Map();
  if (sel) for (const m of sel.cands) targets.set(m.path[sel.step + 1], m.captured.length > 0);
  const mustCap = legal.length && legal[0].captured.length > 0;
  for (let i = 0; i < 64; i++) {
    const e = sqEls[i]; if (!e) continue;
    e.classList.toggle('last', !!last && last.path.includes(i) && !sel);
    e.classList.toggle('src', !!sel && i === sel.cands[0].path[sel.step]);
    e.classList.toggle('t', targets.has(i));
    e.classList.toggle('c', !!targets.get(i));
    e.classList.toggle('hint', !!hintOn && hintOn.includes(i));
  }
  for (let i = 0; i < 64; i++) {
    const e = els[i]; if (!e) continue;
    e.classList.toggle('sel', !!sel && sel.from === i && sel.step === 0);
    e.classList.toggle('must', !sel && !busy && humanTurn() && mustCap && legal.some(m => m.from === i));
  }
  // status
  const t = $('turn');
  $('turnDot').className = 'dot ' + (G.turn === 1 ? 'w' : 'b');
  t.classList.toggle('thinking', thinking);
  t.classList.toggle('alert', !G.over && mustCap && humanTurn());
  let txt;
  if (G.over) txt = G.over.w === 0 ? 'Empate' : (G.over.w === 1 ? 'Brancas' : 'Pretas') + ' venceram';
  else if (thinking) txt = 'Computador pensando…';
  else {
    txt = 'Vez das ' + sideName(G.turn) + (G.settings.mode === 'ai' ? (G.turn === G.settings.human ? ' (você)' : '') : '');
    if (mustCap && humanTurn()) txt += ', captura obrigatória';
    if (sel && sel.step > 0) txt = 'Continue capturando';
  }
  $('turnText').textContent = txt;
  // placar
  const cnt = (s, k) => G.board.filter(p => D.sgn(p) === s && (k ? Math.abs(p) === 2 : true)).length;
  $('cntW').textContent = cnt(1); $('cntB').textContent = cnt(-1);
  const kw = cnt(1, 1), kb = cnt(-1, 1);
  $('kW').textContent = 'brancas' + (kw ? ', ' + kw + (kw > 1 ? ' damas' : ' dama') : '');
  $('kB').textContent = 'pretas' + (kb ? ', ' + kb + (kb > 1 ? ' damas' : ' dama') : '');
  $('sideW').classList.toggle('on', !G.over && G.turn === 1);
  $('sideB').classList.toggle('on', !G.over && G.turn === -1);
  // histórico
  const ms = G.hist.map(h => h.move);
  let html = '';
  for (let k = 0; k < ms.length; k += 2) {
    const a = ms[k], b = ms[k + 1];
    const cell = m => '<span class="' + (m && m.cap ? 'x' : '') + '">' + (m ? m.n : '') + '</span>';
    html += '<li><span>' + (k / 2 + 1) + '.</span>' + cell(a) + cell(b) + '</li>';
  }
  const h = $('hist'); h.innerHTML = html; h.scrollTop = h.scrollHeight;
  $('histEmpty').hidden = ms.length > 0;
  // botões e ajustes
  $('undoBtn').disabled = (busy && !thinking) || (!G.hist.length && !(sel && sel.step > 0));
  $('hintBtn').disabled = busy || !humanTurn();
  for (const seg of document.querySelectorAll('.seg')) {
    const k = seg.dataset.k;
    for (const b of seg.children) b.setAttribute('aria-pressed', String(b.dataset.v) === String(pend[k]));
  }
  const ai = pend.mode === 'ai';
  $('colorBox').hidden = !ai; $('levelBox').hidden = !ai;
  const differs = pend.mode !== G.settings.mode || (ai && pend.human !== G.settings.human);
  $('note').hidden = !differs;
  $('newBtn').classList.toggle('ping', differs);
}

// ---------- fluxo do jogo ----------
function startTurn() {
  legal = D.genMoves(G.board, G.turn);
  sel = null;
  if (!legal.length) return endGame(-G.turn);
  if (G.quiet >= 40) return endGame(0);
  refresh();
  if (!humanTurn()) aiPlay();
}

function aiPlay() {
  busy = true; thinking = true; refresh();
  const tok = ++aiToken;
  setTimeout(() => requestAnimationFrame(() => {
    if (tok !== aiToken) return;
    const m = D.bestMove(G.board, G.turn, G.settings.level);
    if (tok !== aiToken) return;
    thinking = false;
    playMove(m, tok);
  }), RM ? 80 : 380);
}

async function hop(el, a, b, cap) {
  place(el, b); sfx.move();
  const [x1, y1, s] = center(a), [x2, y2] = center(b);
  const steps = 10;
  for (let k = 1; k <= steps; k++) {
    const t = k / steps;
    emit(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 2, ['#ffb26b', '#ffd36b', '#ff6b3d'], { speed: 0.8, grav: -0.02, life: 26, size: s * 0.04 });
  }
  if (cap !== undefined) {
    await sleep(HOP * 0.45);
    const v = els[cap];
    if (v) {
      v.classList.add('doomed');
      const [cxp, cyp] = center(cap);
      emit(cxp, cyp, 14, ['#ff4b3a', '#ffd36b', '#fff'], { speed: 3, life: 24, size: s * 0.04 });
    }
    await sleep(HOP * 0.55);
  } else await sleep(HOP);
}

async function commit(m, el, tok) {
  el.classList.remove('flying', 'sel');
  const [lx, ly, s] = center(m.to);
  ring(lx, ly, 'rgba(255,190,110,.9)', s * 0.75, 3, 22);
  emit(lx, ly + s * 0.3, 10, ['#d9b9ad', '#fff1d6'], { speed: 2.2, grav: 0.05, life: 22, size: s * 0.03, spread: Math.PI, dir: -Math.PI / 2 });
  if (m.captured.length) {
    sfx.cap();
    for (const c of m.captured) {
      const v = els[c]; els[c] = null;
      if (!v) continue;
      const [x, y] = center(c), col = v.classList.contains('w') ? COL.w : COL.b;
      v.classList.remove('doomed'); v.classList.add('boom');
      emit(x, y, 46, col.concat(['#ff6b3d', '#ffd36b']), { speed: s * 0.09, life: 46, size: s * 0.045 });
      emit(x, y, 14, col.slice(0, 3), { speed: s * 0.07, life: 60, size: s * 0.09, shape: 'shard', grav: 0.2 });
      ring(x, y, 'rgba(255,107,61,.95)', s * 1.1, 5);
      setTimeout(() => v.remove(), 320);
      await sleep(RM ? 20 : 90);
    }
  }
  if (tok !== aiToken) return;
  els[m.from] = null; els[m.to] = el;
  if (m.promote) {
    el.classList.add('king', 'promo');
    setTimeout(() => el.classList.remove('promo'), 1300);
    sfx.king();
    ring(lx, ly, 'rgba(255,211,107,1)', s * 2.2, 6, 40);
    ring(lx, ly, 'rgba(255,255,255,.9)', s * 1.3, 3, 28);
    emit(lx, ly, 60, ['#ffd36b', '#fff1d6', '#ffb26b'], { speed: s * 0.06, up: s * 0.05, grav: 0.06, life: 70, size: s * 0.045 });
  }
  G.hist.push({ board: G.board, turn: G.turn, quiet: G.quiet, move: { n: D.notation(m), path: m.path, cap: m.captured.length } });
  G.quiet = m.captured.length || Math.abs(m.piece) === 1 ? 0 : G.quiet + 1;
  G.board = D.apply(G.board, m);
  G.turn = -G.turn;
  await sleep(m.captured.length || m.promote ? (RM ? 60 : 260) : 40);
  if (tok !== aiToken) return;
  busy = false;
  startTurn();
}

async function playMove(m, tok) {
  busy = true; refresh();
  const el = els[m.from];
  el.classList.add('flying');
  await sleep(RM ? 30 : 120);
  for (let k = 1; k < m.path.length; k++) {
    await hop(el, m.path[k - 1], m.path[k], m.captured[k - 1]);
    if (tok !== aiToken) return;
  }
  await commit(m, el, tok);
}

async function advance(i) {
  busy = true;
  const tok = aiToken;
  const el = els[sel.from];
  el.classList.remove('sel'); el.classList.add('flying');
  const cands = sel.cands.filter(m => m.path[sel.step + 1] === i);
  const prev = cands[0].path[sel.step];
  const cap = cands[0].captured.length ? cands[0].captured[sel.step] : undefined;
  const step = sel.step + 1;
  sel = { from: sel.from, step, cands };
  refresh();
  await hop(el, prev, i, cap);
  if (tok !== aiToken) return;
  const done = cands.find(m => m.path.length === step + 1);
  if (done) { sel = null; return commit(done, el, tok); }
  if (cands.length === 1) {
    const m = cands[0];
    for (let k = step + 1; k < m.path.length; k++) { await hop(el, m.path[k - 1], m.path[k], m.captured[k - 1]); if (tok !== aiToken) return; }
    sel = null; return commit(m, el, tok);
  }
  busy = false; refresh();
}

function flashMust() {
  sfx.no();
  for (const m of legal) { const e = els[m.from]; if (e) { e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash'); setTimeout(() => e.classList.remove('flash'), 1100); } }
}

function onSquare(i) {
  if (busy || G.over || !humanTurn()) return;
  hintOn = null;
  if (sel && sel.step > 0) {
    if (sel.cands.some(m => m.path[sel.step + 1] === i)) advance(i); else sfx.no();
    return;
  }
  if (sel && sel.cands.some(m => m.path[1] === i)) { advance(i); return; }
  const own = legal.filter(m => m.from === i);
  if (own.length) {
    if (sel && sel.from === i) { sel = null; refresh(); return; }
    sel = { from: i, step: 0, cands: own }; sfx.sel(); refresh(); return;
  }
  if (D.sgn(G.board[i]) === G.turn && legal.length && legal[0].captured.length) flashMust();
  sel = null; refresh();
}

function endGame(w) {
  G.over = { w }; busy = false; thinking = false; sel = null; refresh();
  const n = Math.ceil(G.hist.length / 2);
  const capBy = s => G.hist.filter(h => h.turn === s).reduce((a, h) => a + h.move.cap, 0);
  let title;
  if (w === 0) title = 'Empate';
  else if (G.settings.mode === 'ai') title = w === G.settings.human ? 'Você venceu!' : 'O computador venceu';
  else title = (w === 1 ? 'Brancas' : 'Pretas') + ' vencem!';
  const why = w === 0 ? '20 lances seguidos só com damas e sem captura. ' : 'As ' + sideName(-w) + ' ficaram sem jogada. ';
  $('overTitle').textContent = title;
  $('overText').textContent = why + 'Foram ' + n + (n === 1 ? ' lance' : ' lances') + ', com ' + capBy(1) + ' capturas das brancas e ' + capBy(-1) + ' das pretas.';
  const good = w !== 0 && (G.settings.mode === 'pvp' || w === G.settings.human);
  setTimeout(() => {
    if (!G.over) return;
    $('over').hidden = false; $('againBtn').focus();
    if (good) { sfx.win(); confetti(); for (let k = 0; k < 64; k++) if (els[k] && D.sgn(G.board[k]) === w) { const [x, y, s] = center(k); emit(x, y, 12, ['#ffd36b', '#fff1d6'], { speed: s * 0.05, up: 2, life: 60, size: s * 0.04 }); } }
    else if (w !== 0) sfx.lose();
  }, RM ? 100 : 700);
}

function newGame() {
  aiToken++; busy = false; thinking = false; sel = null; hintOn = null;
  G = fresh(pend);
  $('over').hidden = true;
  renderAll(); startTurn();
  if (!RM) setTimeout(() => { const r = boardEl.getBoundingClientRect(); ring(r.left + r.width / 2, r.top + r.height / 2, 'rgba(255,211,107,.6)', r.width * 0.7, 5, 40); }, 60);
}

function undo() {
  if (busy && !thinking) return;
  aiToken++; busy = false; thinking = false; hintOn = null;
  if (sel && sel.step > 0) { sel = null; renderAll(); startTurn(); return; }
  if (!G.hist.length) return;
  let h = G.hist.pop();
  if (G.settings.mode === 'ai') while (h.turn !== G.settings.human && G.hist.length) h = G.hist.pop();
  G.board = h.board; G.turn = h.turn; G.quiet = h.quiet; G.over = null;
  $('over').hidden = true;
  renderAll(); startTurn();
}

function hint() {
  if (busy || !humanTurn()) return;
  const m = D.bestMove(G.board, G.turn, 1);
  if (!m) return;
  hintOn = m.path.slice();
  sel = null; refresh();
  setTimeout(() => { if (hintOn) { hintOn = null; refresh(); } }, 2200);
}

// ---------- eventos ----------
squaresEl.addEventListener('click', e => { const b = e.target.closest('.sq.d'); if (b) onSquare(+b.dataset.i); });
for (const seg of document.querySelectorAll('.seg')) seg.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const k = seg.dataset.k, v = k === 'mode' ? b.dataset.v : +b.dataset.v;
  pend[k] = v;
  if (k === 'level') G.settings.level = v;
  else if (!G.hist.length && !busy) { newGame(); return; }
  refresh();
});
$('newBtn').addEventListener('click', newGame);
$('againBtn').addEventListener('click', newGame);
$('undoBtn').addEventListener('click', undo);
$('hintBtn').addEventListener('click', hint);
$('soundBtn').addEventListener('click', e => {
  soundOn = !soundOn; e.currentTarget.setAttribute('aria-pressed', soundOn);
  e.currentTarget.textContent = soundOn ? 'Som ligado' : 'Som desligado';
  if (soundOn) sfx.sel();
});
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('over').hidden) $('over').hidden = true; else if (sel && sel.step > 0) undo(); else if (sel) { sel = null; refresh(); } }
});

// ---------- início (guarda a partida se a página recarregar) ----------
function start(data) {
  const ok = data && data.G && Array.isArray(data.G.board) && data.G.board.length === 64;
  pend = { ...defaults, ...(data && data.pend) };
  G = ok ? data.G : fresh(pend);
  soundOn = data && data.soundOn === false ? false : true;
  $('soundBtn').textContent = soundOn ? 'Som ligado' : 'Som desligado';
  $('soundBtn').setAttribute('aria-pressed', soundOn);
  renderAll();
  if (G.over) { G.over = null; }
  startTurn();
}
window.claude?.hot?.snapshot?.(() => ({ G: { ...G, over: null }, pend, soundOn }));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
