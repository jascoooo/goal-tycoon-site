/* Goal Tycoon site: "Build your stadium", a tiny tap-and-upgrade game on the landing page.
 Plain script, no libraries, no files, no requests. It stores one thing (the best time, localStorage
 "gt-mini-best") and makes no sound unless the visitor turns sound on. With reduced motion it still plays, without
 flying effects. The numbers between ECON-BEGIN and ECON-END are pure (a pacing check can run them on their own). */
(function () {
'use strict';
var root = document.getElementById('mini');
var cv = root && root.querySelector('canvas');
var ctx = cv && cv.getContext && cv.getContext('2d');
if (!ctx) return;

/* ECON-BEGIN */
var EC = {
  GOAL: 3000,                                   // the stadium upgrade: rooms earn this much a second...
  ALL_ROOMS: true,                              // ...with every room open (so the Fan Café is always built)
  GROWTH: 1.18,                                 // room prices, per level
  BOOTS: { cost: 12, add: 1, growth: 1.9, double: true }, // each level adds 1 to a goal's coins
  ROOMS: [
    { cost: 8, inc: 2 }, { cost: 70, inc: 10 }, { cost: 290, inc: 28 }, { cost: 1200, inc: 80 }
  ],
  DOUBLE_AT: [10, 20, 30, 40, 50],             // levels where a room's income (or a goal's coins) doubles
  FORM_TAP: 0.15, FORM_DRAIN: 0.25,            // about 1.7 taps a second holds Form steady
  FIRE_S: 6, FIRE_TAP: 1 / 20,                 // on fire: 20 more taps in 6 s (3.3 a second) climbs to x5
  FIRE_X: [3, 5],                               // a goal's coins on fire, and blazing
  SCREAM_P: 1 / 15, SCREAM_X: 4, SCREAM_AFTER: 6
};
function mult(l) { var m = 1; for (var i = 0; i < EC.DOUBLE_AT.length; i++) if (l >= EC.DOUBLE_AT[i]) m *= 2; return m; }
function nextDouble(l) { for (var i = 0; i < EC.DOUBLE_AT.length; i++) if (l < EC.DOUBLE_AT[i]) return EC.DOUBLE_AT[i]; return 0; }
function prevDouble(l) { var p = 0; for (var i = 0; i < EC.DOUBLE_AT.length; i++) if (l >= EC.DOUBLE_AT[i]) p = EC.DOUBLE_AT[i]; return p; }
function bootsCost(l) { return Math.ceil(EC.BOOTS.cost * Math.pow(EC.BOOTS.growth, l)); }
function kickVal(l) { return (1 + EC.BOOTS.add * l) * (EC.BOOTS.double ? mult(l) : 1); }
function roomCost(i, l) { return Math.ceil(EC.ROOMS[i].cost * Math.pow(EC.GROWTH, l)); }
function roomInc(i, l) { return EC.ROOMS[i].inc * l * mult(l); }
function rateOf(rooms) { var s = 0; for (var i = 0; i < rooms.length; i++) s += roomInc(i, rooms[i]); return s; }
function won(rooms) { return rateOf(rooms) >= EC.GOAL && (!EC.ALL_ROOMS || rooms.every(function (l) { return l > 0; })); }
/* ECON-END */

var ROOMS = [
  { name: 'Ticket Office', short: 'Tickets', sign: 'TICKETS', col: '#47a6ff', dark: '#1f62e0', wall: '#d4e9ff' },
  { name: 'Snack Bar', short: 'Snacks', sign: 'SNACKS', col: '#ffa42e', dark: '#d9590b', wall: '#ffe4bd' },
  { name: 'Club Shop', short: 'Shop', sign: 'CLUB SHOP', col: '#b07cff', dark: '#6c3be0', wall: '#ecdfff' },
  { name: 'Fan Café', short: 'Café', sign: 'FAN CAFÉ', col: '#ff6b7a', dark: '#d61f3c', wall: '#ffdade' }
];
var NAVY = '#173a8f', GOLD = '#ffc53d', W = 340, H = 400;
var TOP = 0;   // how much of the sky is cut off: on phones the stage is shorter (site.css) and loses the top of the sky
var FONT = '"Lilita One", "Arial Black", Impact, sans-serif';
var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
function rm() { return !!(reduced && reduced.matches); }

/* ---------- numbers ---------- */
function fmt(n) {
  n = Math.floor(n);
  if (n < 10000) return n.toLocaleString('en-GB');
  var u = n < 1e6 ? ['K', 1e3] : n < 1e9 ? ['M', 1e6] : ['B', 1e9];
  var v = n / u[1];
  return (v < 100 ? Math.floor(v * 10) / 10 : Math.floor(v)) + u[0];
}
function clock(s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function ease(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
function back(t) { t = clamp(t, 0, 1); var c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
function rnd(a, b) { return a + Math.random() * (b - a); }
function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
function mix(a, b, t) { a = hex(a); b = hex(b); return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(a[i] + (b[i] - a[i]) * t); }).join(',') + ')'; }

/* ---------- state ---------- */
var S, R, balls, parts, pops, banners, bulges, bub, cheer, slow, up, dusk, lights, shown, shownRate, rest, kickT,
  bally, hintT, idleT, cardShown, announced, popSide, cafeTold;
var best = 0;
try { best = +localStorage.getItem('gt-mini-best') || 0; } catch (e) { /* storage off: no best time */ }

function reset() {
  S = { coins: 0, boots: 0, rooms: [0, 0, 0, 0], kicks: 0, form: 0, fire: 0, fireT: 0, t: 0, started: false, done: false, endT: 0 };
  R = ROOMS.map(function (r, i) { return { pop: -1, flash: 0, fans: [], incT: i * 0.3, acc: 0 }; });
  balls = []; parts = []; pops = []; banners = []; bulges = [];
  bub = null; cheer = 0; slow = 0; up = 0; dusk = 0; lights = 0; shown = 0; shownRate = 0; rest = 1; kickT = -1;
  bally = { hop: 0, dance: 0 }; hintT = 1.2; idleT = 0; cardShown = false; announced = ''; popSide = 1; cafeTold = false;
  quietT = 0; fireClass();
  if (root) root.classList.remove('ended');
}
function rate() { return rateOf(S.rooms); }
function fireMult() { return S.fire ? EC.FIRE_X[S.fire - 1] : 1; }

/* ---------- sound: silent unless turned on; tiny synthesised blips ---------- */
var AC = null, master = null, soundOn = false, lastChime = 0;
var sndBtn = root.querySelector('.mini-sound');
function setSound(on) {
  soundOn = on;
  sndBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  sndBtn.title = on ? 'Sound on' : 'Sound off';
  if (on && !AC) {
    var A = window.AudioContext || window.webkitAudioContext;
    if (!A) { soundOn = false; return; }
    AC = new A(); master = AC.createGain(); master.gain.value = 0.22; master.connect(AC.destination);
  }
  if (on && AC.state === 'suspended') AC.resume();
  if (on) tone(660, 990, 0.12, 'triangle', 0.5);
}
sndBtn.addEventListener('click', function () { setSound(!soundOn); });
function tone(f, f2, dur, type, vol, delay) {
  if (!soundOn || !AC) return;
  var t0 = AC.currentTime + (delay || 0), o = AC.createOscillator(), g = AC.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0);
  if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.4, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
var PENTA = [784, 880, 988, 1175, 1319, 1568];
var sfx = {
  kick: function () { tone(190, 70, 0.09, 'sine', 0.7); tone(620, 420, 0.035, 'triangle', 0.25); },
  coin: function () {
    var now = performance.now(); if (now - lastChime < 55) return; lastChime = now;
    var n = PENTA[Math.min(5, Math.floor((S.fire ? 1 : S.form) * 5.99))];
    tone(n, n, 0.09, 'triangle', 0.22); tone(n * 2, n * 2, 0.05, 'sine', 0.08);
  },
  buy: function () { tone(523, 523, 0.07, 'square', 0.1); tone(784, 784, 0.1, 'square', 0.1, 0.06); },
  fire: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, f, 0.12, 'triangle', 0.3, i * 0.06); }); },
  big: function () { [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, f, 0.18, 'triangle', 0.32, i * 0.07); }); },
  scream: function () { tone(400, 1600, 0.3, 'sawtooth', 0.08); [1047, 1319, 1568].forEach(function (f, i) { tone(f, f, 0.2, 'triangle', 0.25, 0.25 + i * 0.07); }); }
};

/* ---------- the DOM around the stage ---------- */
var stage = root.querySelector('.mini-stage');
var tapBtn = root.querySelector('.mini-tap');
var elCoins = root.querySelector('#m-coins'), elRate = root.querySelector('#m-rate');
var elGoal = root.querySelector('#m-goal'), elGoalBar = root.querySelector('.mini-goal-bar i');
var elForm = root.querySelector('.mini-form'), elFormBar = root.querySelector('.mini-form-bar i');
var elFormTime = root.querySelector('.mini-form-bar u'), elFormX = root.querySelector('.mini-form-x'), elFormL = root.querySelector('.mini-form-l');
var elTapVal = tapBtn.querySelector('small');
var live = root.querySelector('#m-live');
var card = root.querySelector('.mini-end');
var txt = {};
function setText(el, key, s) { if (txt[key] !== s) { txt[key] = s; el.textContent = s; } }
function say(msg) { live.textContent = msg; }
var sayT = 0;
function sayLater(msg) { clearTimeout(sayT); sayT = setTimeout(function () { say(msg); }, 700); }

var ICONS = {
  boots: '<path d="M5 4h6v7l7 3.5c1.6.8 2 2 2 3.5H4z"/><path d="M4 17.5h16"/><path d="M8 20.5v-3M12 20.5v-3M16 20.5v-3"/>',
  0: '<path d="M3 8a2 2 0 0 0 0 4v0a2 2 0 0 0 0 4v1h18v-1a2 2 0 0 1 0-4v0a2 2 0 0 1 0-4V7H3z"/><path d="M14 7v10" stroke-dasharray="2 2"/>',
  1: '<path d="M4 11a8 6 0 0 1 16 0z"/><path d="M3 14h18"/><path d="M4 17h16a0 0 0 0 1-2 3H6a0 0 0 0 1-2-3z"/>',
  2: '<path d="M8 3 3 6l2 5 2-1v11h10V10l2 1 2-5-5-3c-1 2-2.4 3-4 3S9 5 8 3z"/>',
  3: '<path d="M4 9h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6z"/><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M8 3c-1 1.5 1 2 0 4M12 3c-1 1.5 1 2 0 4"/>'
};
var KEYS = ['boots', 0, 1, 2, 3];
var ups = root.querySelector('.mini-ups');
var rows = KEYS.map(function (k) {
  var b = document.createElement('button');
  b.type = 'button'; b.className = 'mu' + (k === 'boots' ? ' mu-boots' : '');
  var c = k === 'boots' ? ['#ffe46b', '#ffab1a'] : [ROOMS[k].col, ROOMS[k].dark];
  b.style.setProperty('--i1', c[0]); b.style.setProperty('--i2', c[1]);
  b.innerHTML = '<span class="mu-ic"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[k] + '</svg></span>' +
    '<span class="mu-name"><span class="mu-long"></span><span class="mu-short" aria-hidden="true"></span></span><span class="mu-lv"></span><span class="mu-meta"></span>' +
    '<span class="mu-track"><span class="mu-bar"><i></i></span><span class="mu-x"></span></span><span class="mu-price"><span class="mini-coin sm" aria-hidden="true"></span><span></span></span>';
  ups.appendChild(b);
  var row = { k: k, b: b, lv: b.querySelector('.mu-lv'), meta: b.querySelector('.mu-meta'), x: b.querySelector('.mu-x'),
    bar: b.querySelector('.mu-bar i'), price: b.querySelector('.mu-price span:last-child'), st: {} };
  b.querySelector('.mu-long').textContent = k === 'boots' ? 'Boots' : ROOMS[k].name;
  b.querySelector('.mu-short').textContent = k === 'boots' ? 'Boots' : ROOMS[k].short;
  holdable(row);
  return row;
});

/* Hold a buy button to keep buying; the click its own release makes is swallowed. Keyboard clicks buy once. A finger
   that moves (the start of a scroll) cancels the hold, and on a touch screen the repeat waits a little longer. */
var hold = null;
function holdable(row) {
  var b = row.b;
  b.addEventListener('pointerdown', function (e) {
    if (e.button || !canBuy(row.k)) return;
    stopHold();
    hold = { row: row, d: 330, swallow: false, id: e.pointerId, x: e.clientX, y: e.clientY };
    hold.t = setTimeout(rep, e.pointerType === 'mouse' ? 380 : 520);
  });
  b.addEventListener('pointermove', function (e) {
    if (!hold || hold.row !== row || hold.id !== e.pointerId || !hold.t) return;
    if (Math.abs(e.clientX - hold.x) > 8 || Math.abs(e.clientY - hold.y) > 8) { clearTimeout(hold.t); hold.t = 0; }
  });
  function rep() {
    if (!hold || hold.row !== row) return;
    if (buy(row.k)) { hold.swallow = true; hold.d = Math.max(55, hold.d * 0.8); hold.t = setTimeout(rep, hold.d); }
    else hold.t = 0;
  }
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
    b.addEventListener(ev, function () { if (hold && hold.row === row) { clearTimeout(hold.t); hold.t = 0; if (ev !== 'pointerup') hold.swallow = false; } });
  });
  b.addEventListener('click', function () {
    if (hold && hold.row === row && hold.swallow) { hold = null; return; }
    hold = null;
    if (!buy(row.k)) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); }
  });
  b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
}
function stopHold() { if (hold) { clearTimeout(hold.t); hold = null; } }

function locked(k) { return k !== 'boots' && k > 0 && S.rooms[k - 1] < 1; }
function cost(k) { return k === 'boots' ? bootsCost(S.boots) : roomCost(k, S.rooms[k]); }
function canBuy(k) { return !S.done && !locked(k) && S.coins >= cost(k); }

function buy(k) {
  if (!canBuy(k)) return false;
  var c = cost(k);
  S.started = true;
  S.coins -= c; shown = S.coins;   // the counter drops at once
  quietT = 0;
  var lv, ms;
  if (k === 'boots') {
    lv = ++S.boots; ms = EC.BOOTS.double && EC.DOUBLE_AT.indexOf(lv) >= 0;
    addPop(160, 292, ms ? '×2 KICKS!' : 'Boots Lv ' + lv, '#ffe27a', ms ? 17 : 13, false, 0, false, 'boots');
    sparks(170, 378, 8, GOLD, 1);
    sayLater('Boots level ' + lv + '. Each goal now earns ' + fmt(kickVal(lv)) + '.');
  } else {
    lv = ++S.rooms[k]; ms = EC.DOUBLE_AT.indexOf(lv) >= 0;
    var rm0 = R[k], x = roomX(k) + 36;
    if (lv === 1) {
      rm0.pop = 0;
      sparks(x, 136, 16, ROOMS[k].col, 1.4);
      banner(ROOMS[k].name.toUpperCase() + ' OPEN!', ROOMS[k].col, 22);
      speak(k < 2 ? 'Now the ' + ROOMS[k + 1].name + '!' : k < 3 ? 'Save up for the Fan Café: ' + fmt(roomInc(3, 1)) + '/s!' : 'Lovely coffee!');
      sayLater(ROOMS[k].name + ' built. It earns ' + fmt(roomInc(k, 1)) + ' coins a second.');
    } else {
      addPop(x, 140, 'Lv ' + lv + ' +' + fmt(roomInc(k, lv) - roomInc(k, lv - 1)) + '/s', '#b9ffbf', 12, false, 0, false, 'lv' + k);
      sayLater(ROOMS[k].name + ' level ' + lv + '. Rooms earn ' + fmt(rate()) + ' a second.');
    }
    if (lv <= 14) rm0.fans[lv - 1] = 0;
    rm0.flash = Math.max(rm0.flash, 0.35);
    cheer = Math.max(cheer, 0.5);
  }
  if (ms) {
    var mx = k === 'boots' ? 170 : roomX(k) + 36;
    if (k !== 'boots') { R[k].flash = 1; banner('×2 INCOME!', '#7dff8a', 30); }
    confetti(28, mx);
    bally.dance = 1.4; speak(k === 'boots' ? 'Golden boots!' : 'Double income!');
    sfx.big();
  } else sfx.buy();
  bally.hop = 1;
  if (won(S.rooms)) finish();
  else if (rate() >= EC.GOAL && !cafeTold) { cafeTold = true; speak('Now open every room!'); }
  return true;
}

/* ---------- kicking ---------- */
var BX = 186, BY = 368;
/* A kick happens the moment a finger lands, but the clock only starts once the visitor clearly means to play: a tap
   lifted where it landed, a key, a second kick or a purchase. A finger that lands on the pitch to scroll the page
   scores one goal and starts nothing. */
function kick(sure) {
  if (S.done) return;
  S.kicks++; idleT = 0; quietT = 0;
  if (sure || S.kicks > 1) S.started = true;
  var scr = S.kicks > EC.SCREAM_AFTER && Math.random() < EC.SCREAM_P;
  var v = kickVal(S.boots) * fireMult() * (scr ? EC.SCREAM_X : 1);
  if (!S.fire) { S.form += EC.FORM_TAP; if (S.form >= 1) startFire(1); }
  else if (S.fire === 1) { S.form += EC.FIRE_TAP; if (S.form >= 1) startFire(2); }
  if (balls.length > 7) { var o = balls[0]; if (!o.hit) land(o); balls.shift(); }
  var tx = scr ? (Math.random() < 0.5 ? 122 : 218) : rnd(126, 214), ty = scr ? 231 : rnd(238, 268);
  balls.push({ t: 0, dur: rm() ? 0.01 : scr ? 0.44 : 0.24, x: BX, y: BY, tx: tx, ty: ty, h: scr ? 44 : rnd(12, 26), v: v,
    scr: scr, fire: S.fire, tr: [], hit: false, after: 0, rot: 0, slowed: false });
  rest = 0; kickT = 0;
  if (!rm()) puff(BX, BY + 6);
  sfx.kick();
}
function land(b) {
  b.hit = true;
  S.coins += b.v;
  bulges.push({ x: b.tx, y: b.ty, a: b.scr ? 1.7 : 1, t: 0 }); if (bulges.length > 4) bulges.shift();
  var hot = b.fire === 2 ? '#ff5a3c' : b.fire ? '#ffa42e' : '#ffe27a', lp = pops[pops.length - 1];
  if (lp && lp.coin && !b.scr && !lp.scr && lp.t < 0.15) { lp.v += b.v; lp.text = '+' + fmt(lp.v); lp.c = hot; lp.s = Math.max(lp.s, b.fire ? 18 + b.fire * 2 : 16); }
  else addPop(b.tx + (popSide = -popSide) * rnd(10, 22), b.ty - 8, '+' + fmt(b.v), b.scr ? '#ffd23e' : hot, b.scr ? 22 : b.fire ? 18 + b.fire * 2 : 16, true, b.v, b.scr);
  if (b.scr) {
    sparks(b.tx, b.ty, 22, GOLD, 2.2); banner('SCREAMER!', GOLD, 34); speak('What a screamer!');
    cheer = 1.6; bally.hop = 1; sfx.scream();
  } else {
    sparks(b.tx, b.ty, b.fire ? 6 : 3, b.fire ? hot : '#ffffff', b.fire ? 1.2 : 0.8);
    cheer = Math.max(cheer, 0.35); sfx.coin();
  }
}
function startFire(lv) {
  S.fire = lv; S.fireT = EC.FIRE_S; S.form = 0;
  banner(lv === 2 ? '×5 BLAZING!' : 'ON FIRE ×3!', lv === 2 ? '#ff5a3c' : '#ffa42e', 32);
  speak(lv === 2 ? 'Blazing!' : 'On fire!'); bally.dance = 1; cheer = 1;
  sfx.fire(); fireClass();
}
function fireClass() {
  root.classList.toggle('on-fire', !!(S && S.fire));
  root.classList.toggle('blazing', !!(S && S.fire === 2));
}

/* ---------- effects (at most 60 particles, 8 coin pops, 2 banners) ---------- */
function part(p) { if (rm()) return; if (parts.length >= 60) parts.shift(); parts.push(p); }
function sparks(x, y, n, col, sp) {
  for (var i = 0; i < n; i++) {
    var a = rnd(0, Math.PI * 2), v = rnd(40, 130) * sp;
    part({ k: 's', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, g: 260, l: 0, m: rnd(0.35, 0.7), c: col, r: rnd(1.2, 2.6) });
  }
}
function puff(x, y) { for (var i = 0; i < 3; i++) part({ k: 'p', x: x + rnd(-6, 6), y: y, vx: rnd(-20, 20), vy: rnd(-24, -8), g: 0, l: 0, m: 0.4, c: '#bfe9a8', r: rnd(3, 5) }); }
function confetti(n, cx) {
  var cols = [NAVY, GOLD, '#ffffff', GOLD];
  for (var i = 0; i < n; i++) part({ k: 'c', x: (cx || 170) + rnd(-120, 120), y: rnd(-30, 10), vx: rnd(-20, 20), vy: rnd(30, 80), g: 30, l: 0, m: rnd(2.2, 3.4), c: cols[i % 4], r: rnd(3, 5), a: rnd(0, 6), va: rnd(-8, 8) });
}
function rocket() {
  part({ k: 'r', x: rnd(40, 300), y: 210, vx: rnd(-12, 12), vy: rnd(-260, -210), g: 160, l: 0, m: rnd(0.75, 0.95), c: [GOLD, '#ffffff', '#6fb4ff', '#ff7ab8'][Math.floor(rnd(0, 4))], r: 2 });
}
function addPop(x, y, text, col, size, coin, v, scr, key) {
  // a keyed pop (a room's or the boots' level label) replaces the last one with the same key
  if (key) for (var k = pops.length - 1; k >= 0; k--) if (pops[k].key === key) pops.splice(k, 1);
  if (pops.length >= 8) { var j = 0; while (j < pops.length - 1 && pops[j].coin) j++; pops.splice(j, 1); }
  var hw = text.length * size * 0.3 + (coin ? size * 0.6 : 0) + 6;
  // a pop that would land on a younger one nearby starts a little lower, so the two never print over each other
  for (var i = pops.length - 1; i >= 0; i--) {
    var q = pops[i];
    if (!key && q.t < 0.3 && Math.abs(q.x - x) < hw + 20 && Math.abs(q.y - y) < size + 2) { y = q.y + size + 4; break; }
  }
  pops.push({ x: clamp(x, hw, W - hw), y: y, text: text, c: col, s: size, coin: coin, v: v || 0, scr: scr, t: 0, tilt: rnd(-0.12, 0.12), key: key });
}
function banner(text, col, size) {
  if (banners.length >= 2) banners.shift();
  // the banner already up gives way: it moves down a line and leaves sooner
  if (banners.length) banners[0].t = Math.max(banners[0].t, 0.7);
  banners.push({ text: text, c: col, s: size, t: 0 });
}
var LINES = ['Tap the pitch to shoot!', 'Keep tapping!', 'Your rooms earn while you rest.'];
function speak(text) { bub = { text: text, t: 0 }; hintT = 6; }

/* ---------- the stadium upgrade ---------- */
var elTime = card.querySelector('.mini-end-time b'), elBest = card.querySelector('.mini-end-best');
var elCopied = card.querySelector('.mini-copied'), runTime = 0;
function finish() {
  S.done = true; S.endT = 0; runTime = S.t; stopHold(); S.fire = 0; fireClass();
  root.classList.add('ended');   // the pitch and the buy buttons stop at once (greyed TAP!, dimmed rows)
  var isBest = runTime >= 1 && (!best || runTime < best);
  if (isBest) { best = runTime; try { localStorage.setItem('gt-mini-best', String(Math.round(best * 10) / 10)); } catch (e) { /* fine */ } }
  elTime.textContent = clock(runTime);
  elBest.textContent = isBest ? 'New best time!' : 'Best ' + clock(best);
  banner('STADIUM UPGRADED!', GOLD, 30); confetti(40); bally.dance = 3; speak('What a ground!');
  sfx.big(); setTimeout(sfx.fire, 450);
  clearTimeout(sayT); say('Stadium upgraded in ' + clock(runTime) + '. ' + (isBest ? 'A new best time.' : 'Your best is ' + clock(best) + '.'));
}
/* The card comes up under a thumb that may still be tapping, so it takes no taps until the tapping has stopped for
   0.6 s (and for at least 0.7 s after it appears): a stray tap could leave the page on the badge, or wipe the time on
   Play again. Taps in the meantime fall through to the stopped pitch. */
var cardGuard = 0, cardAt = 0, doneTapAt = 0;
function showCard() {
  cardShown = true; card.hidden = false; elCopied.textContent = '';
  card.classList.add('guard'); clearInterval(cardGuard); cardAt = performance.now();
  cardGuard = setInterval(function () {
    var now = performance.now();
    if (now - cardAt > 700 && now - doneTapAt > 600) { card.classList.remove('guard'); clearInterval(cardGuard); }
  }, 100);
  if (root.contains(document.activeElement)) card.querySelector('.mini-again').focus({ preventScroll: true });
}
card.addEventListener('click', function (e) { if (card.classList.contains('guard')) { e.preventDefault(); e.stopPropagation(); } }, true);
card.querySelector('.mini-again').addEventListener('click', function () {
  card.hidden = true; reset(); stage.focus({ preventScroll: true }); sync();
});
card.querySelector('.mini-share').addEventListener('click', function () {
  var url = location.protocol.indexOf('http') === 0 ? location.origin + location.pathname : 'https://goaltycoon.app/';
  var text = 'I built my stadium in ' + clock(runTime) + ' on Goal Tycoon. Can you beat it?';
  function copied(ok) { elCopied.textContent = ok ? 'Copied! Paste it to a friend.' : text + ' ' + url; }
  if (navigator.share) { navigator.share({ title: 'Goal Tycoon', text: text, url: url }).catch(function () {}); return; }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text + ' ' + url).then(function () { copied(true); }, function () { copied(false); });
  else copied(false);
});

/* ---------- input ---------- */
var downAt = null;
function down(e) { if (e.button) return false; if (S.done) { doneTapAt = performance.now(); return false; } downAt = { id: e.pointerId, x: e.clientX, y: e.clientY }; kick(false); return true; }
function lift(e) {
  if (downAt && downAt.id === e.pointerId && Math.abs(e.clientX - downAt.x) < 10 && Math.abs(e.clientY - downAt.y) < 10 && !S.done) S.started = true;
  downAt = null;
}
stage.addEventListener('pointerdown', down);
tapBtn.addEventListener('pointerdown', function (e) { if (down(e)) hit(); });
[stage, tapBtn].forEach(function (el) {
  el.addEventListener('pointerup', lift);
  el.addEventListener('pointercancel', function () { downAt = null; });
});
// Space or Enter shoots; 1 to 5 buy Boots and the four rooms (the stage's label says so)
stage.addEventListener('keydown', function (e) {
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) kick(true); return; }
  var n = '12345'.indexOf(e.key);
  if (n >= 0 && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    var row = rows[n];
    if (!buy(row.k)) { row.b.classList.remove('no'); void row.b.offsetWidth; row.b.classList.add('no'); }
  }
});
tapBtn.addEventListener('click', function (e) { if (e.detail === 0) { kick(true); hit(); } });   // keyboard only
tapBtn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
function hit() { tapBtn.classList.remove('hit'); void tapBtn.offsetWidth; tapBtn.classList.add('hit'); }

/* ---------- update ---------- */
function update(dt, rdt) {
  if (S.started && !S.done) S.t += rdt;
  var r = rate();
  if (!S.done) S.coins += r * rdt;
  if (S.fire) { S.fireT -= rdt; if (S.fireT <= 0) { S.fire = 0; S.form = 0; fireClass(); } }
  else S.form = Math.max(0, S.form - EC.FORM_DRAIN * rdt);
  idleT += rdt; cheer = Math.max(0, cheer - rdt);
  rest = Math.min(1, rest + dt * 8);
  if (kickT >= 0) { kickT += dt / 0.26; if (kickT > 1) kickT = -1; }
  bally.hop = Math.max(0, bally.hop - dt * 2.6); bally.dance = Math.max(0, bally.dance - dt);
  for (var i = balls.length - 1; i >= 0; i--) {
    var b = balls[i];
    if (!b.hit) {
      b.t += dt / b.dur; b.rot += dt * 20;
      if (b.scr && b.t > 0.6 && !b.slowed && !rm()) { b.slowed = true; slow = 0.42; }
      var t = Math.min(1, b.t);
      b.x = BX + (b.tx - BX) * t; b.y = BY + (b.ty - BY) * t - Math.sin(Math.PI * t) * b.h;
      b.tr.push(b.x, b.y); if (b.tr.length > 16) b.tr.splice(0, 2);
      if (b.t >= 1) land(b);
    } else {
      b.after += dt; b.y = Math.min(264, b.y + b.after * 90 * dt * 10);
      if (b.after > 0.5) balls.splice(i, 1);
    }
  }
  for (i = bulges.length - 1; i >= 0; i--) { bulges[i].t += dt; if (bulges[i].t > 0.8) bulges.splice(i, 1); }
  for (i = parts.length - 1; i >= 0; i--) {
    var p = parts[i]; p.l += dt;
    if (p.l >= p.m) {
      if (p.k === 'r') { for (var j = 0; j < 12; j++) { var a = j / 12 * Math.PI * 2; parts.push({ k: 's', x: p.x, y: p.y, vx: Math.cos(a) * 70, vy: Math.sin(a) * 70, g: 60, l: 0, m: 0.9, c: p.c, r: 1.8 }); } }
      parts.splice(i, 1); continue;
    }
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.k === 'c') { p.a += p.va * dt; p.x += Math.sin(p.l * 4 + p.a) * 0.4; }
  }
  if (parts.length > 60) parts.splice(0, parts.length - 60);
  for (i = pops.length - 1; i >= 0; i--) { pops[i].t += rdt; if (pops[i].t > (rm() ? 0.9 : 1.1)) pops.splice(i, 1); }
  for (i = banners.length - 1; i >= 0; i--) { banners[i].t += rdt; if (banners[i].t > 1.5) banners.splice(i, 1); }
  if (bub) { bub.t += rdt; if (bub.t > 2.8) bub = null; }
  // the rooms earn by themselves: a small pop from each about every 1.2 s
  for (i = 0; i < 4; i++) {
    var rr = R[i];
    if (rr.pop >= 0 && rr.pop < 1) rr.pop = Math.min(1, rr.pop + rdt / 0.45);
    rr.flash = Math.max(0, rr.flash - rdt * 1.6);
    for (j = 0; j < rr.fans.length; j++) if (rr.fans[j] < 1) rr.fans[j] = Math.min(1, rr.fans[j] + rdt * 3);
    if (S.rooms[i] && !S.done) {
      rr.acc += roomInc(i, S.rooms[i]) * rdt; rr.incT += rdt;
      if (rr.incT > 1.25) { rr.incT = 0; addPop(roomX(i) + 36, 158, '+' + fmt(rr.acc), '#fff3b0', 11, false, 0, false, 'in' + i); rr.acc = 0; }
    }
  }
  // Bally's hints
  hintT -= rdt;
  if (hintT <= 0 && !S.done) {
    hintT = 7;
    var next = -1; for (i = 0; i < 4; i++) if (!S.rooms[i] && !locked(i)) { next = i; break; }
    if (!S.started) speak(LINES[0]);
    else if (next >= 0 && canBuy(next)) speak('Buy the ' + ROOMS[next].name + '!');
    else if (next === 3 && S.coins >= cost(3) * 0.35) speak('Save up for the Fan Café: ' + fmt(roomInc(3, 1)) + '/s!');
    else if (r >= EC.GOAL && next >= 0) speak('Now open the ' + ROOMS[next].name + '!');
    else if (r > EC.GOAL * 0.75) speak('Nearly there!');
    else if (r > EC.GOAL * 0.45 && r < EC.GOAL * 0.6) speak('Halfway there!');
    else if (canBuy('boots') && Math.random() < 0.5) speak('New boots? Yes please!');
    else if (idleT > 4) speak(LINES[1 + (Math.random() < 0.5 ? 1 : 0)]);
    else hintT = 2;
  }
  if (S.done) {
    S.endT += rdt;
    var e = S.endT;
    if (rm()) { up = 1; lights = 1; dusk = 1; } else { up = back((e - 0.3) / 1.4); lights = clamp((e - 1.1) / 0.5, 0, 1); dusk = ease((e - 0.4) / 2.2); }
    if (!rm() && e > 0.9 && e < 9 && Math.random() < rdt * (e < 4 ? 2.4 : 0.8)) rocket();
    if (!cardShown && e > (rm() ? 1.4 : 3.2)) showCard();
  }
  var sm = Math.min(1, rdt * 12);
  shown += (S.coins - shown) * sm; if (Math.abs(S.coins - shown) < 0.6) shown = S.coins;
  shownRate += (r - shownRate) * Math.min(1, rdt * 6); if (Math.abs(r - shownRate) < 0.5) shownRate = r;
}

/* ---------- the DOM, written only when something changed ---------- */
var rateUpT = 0, lastRate = 0;
function hud() {
  setText(elCoins, 'c', fmt(shown));
  setText(elRate, 'r', '+' + fmt(shownRate) + ' a second');
  var r = rate();
  if (r > lastRate) { elRate.classList.remove('up'); void elRate.offsetWidth; elRate.classList.add('up'); }
  lastRate = r;
  var open = S.rooms.filter(function (l) { return l > 0; }).length;
  elGoalBar.style.transform = 'scaleX(' + clamp(r / EC.GOAL, 0, 1).toFixed(4) + ')';
  setText(elGoal, 'g', S.done ? 'Done!' : r >= EC.GOAL && open < 4 ? open + ' of 4 rooms' : fmt(r) + ' of ' + fmt(EC.GOAL));
  var f = S.fire ? (S.fire === 2 ? 1 : S.form) : S.form;
  elFormBar.style.transform = 'scaleX(' + clamp(f, 0, 1).toFixed(3) + ')';
  elFormTime.style.transform = 'scaleX(' + (S.fire ? clamp(S.fireT / EC.FIRE_S, 0, 1) : 0).toFixed(3) + ')';
  setText(elFormX, 'fx', S.fire === 2 ? '×5!' : S.fire ? '×3 → ×5' : '→ ×3');
  setText(elFormL, 'fl', S.fire === 2 ? 'Blazing' : S.fire ? 'On fire' : 'Form');
  setText(elTapVal, 'tv', '+' + fmt(kickVal(S.boots) * fireMult()) + ' a goal');
  elForm.classList.toggle('low', !!S.fire && S.fireT < EC.FIRE_S * 0.3);
  rows.forEach(updRow);
}
function updRow(row) {
  var k = row.k, st = row.st, lk = locked(k), lv = k === 'boots' ? S.boots : S.rooms[k], c = cost(k);
  var nm = k === 'boots' ? 'Boots' : ROOMS[k].name, meta;
  if (k === 'boots') meta = 'Goals ' + fmt(kickVal(lv)) + ' → ' + fmt(kickVal(lv + 1));
  else if (lk) meta = 'Needs the ' + ROOMS[k - 1].short;
  else if (!lv) meta = 'Earns ' + fmt(roomInc(k, 1)) + '/s';
  else meta = fmt(roomInc(k, lv)) + '/s → ' + fmt(roomInc(k, lv + 1));
  var can = !lk && S.coins >= c && !S.done;
  // the bar fills towards the next level that doubles the row's coins
  var dbl = k !== 'boots' || EC.BOOTS.double ? nextDouble(lv) : 0, from = prevDouble(lv);
  var sig = [lk, lv, c, can, meta, S.done].join('|');
  if (st.sig !== sig) {
    if (can && st.can === false) { row.b.classList.remove('ready'); void row.b.offsetWidth; row.b.classList.add('ready'); }
    st.sig = sig; st.can = can;
    row.lv.textContent = lk ? '' : lv ? 'Lv ' + lv : (k === 'boots' ? 'Lv 0' : 'New');
    row.meta.textContent = meta;
    row.price.textContent = S.done ? 'Done' : lk ? 'Locked' : fmt(c);
    row.x.textContent = dbl && !lk ? '×2 at Lv ' + dbl : '';
    row.bar.style.transform = 'scaleX(' + (dbl ? Math.max(0.03, (lv - from) / (dbl - from)) : 1).toFixed(3) + ')';
    row.b.classList.toggle('can', can); row.b.classList.toggle('lock', lk);
    row.b.setAttribute('aria-disabled', can ? 'false' : 'true');
    var says = k === 'boots' ? 'Each goal earns ' + fmt(kickVal(lv)) + ', then ' + fmt(kickVal(lv + 1)) :
      lk ? 'Needs the ' + ROOMS[k - 1].name : 'Earns ' + fmt(roomInc(k, lv)) + ' a second, then ' + fmt(roomInc(k, lv + 1));
    row.b.setAttribute('aria-label', lk ? nm + ': ' + says + '.' : S.done ? nm + (lv ? ', level ' + lv : '') + '. The stadium is upgraded.' :
      nm + (lv ? ', level ' + lv : '') + '. ' + says + '. ' + (lv || k === 'boots' ? 'Upgrade' : 'Build') + ' for ' + fmt(c) + ' coins' + (can ? '.' : ', not enough coins yet.') +
      (dbl ? ' Doubles at level ' + dbl + '.' : ''));
  }
  if (!can && !lk && !S.done) row.b.style.setProperty('--fill', clamp(S.coins / c, 0, 1).toFixed(3));
}

/* ---------- drawing ---------- */
function roomX(i) { return 20 + i * 76; }
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function circ(x, y, r, c) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill(); }
function line(x1, y1, x2, y2, c, w) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); }
function text(s, x, y, size, fill, stroke, align) {
  ctx.font = size + 'px ' + FONT; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, size / 5); ctx.strokeStyle = stroke; ctx.strokeText(s, x, y); }
  ctx.fillStyle = fill; ctx.fillText(s, x, y);
}
var SKIN = ['#f1c7a0', '#d9a074', '#a86b44', '#7a4a2c', '#f6d7bd'];
var SHIRT = [NAVY, GOLD, NAVY, '#ffffff', NAVY, GOLD];
function hash(a) { var x = Math.sin(a * 127.1) * 43758.5; return x - Math.floor(x); }
var CLOUDS = [[40, 30, 1], [190, 18, 0.8], [300, 62, 0.7]];
var skyG = null, skyK = -1, fireG = [], glowG = [];

function draw() {
  var now = performance.now() / 1000, still = rm();
  ctx.clearRect(0, 0, W, H);
  // sky
  // the sky's gradient is made again only when the light changes
  var dk = Math.round(dusk * 50);
  if (!skyG || skyK !== dk) {
    skyK = dk; skyG = ctx.createLinearGradient(0, 0, 0, 120);
    skyG.addColorStop(0, mix('#3d9dff', '#141a4f', dusk)); skyG.addColorStop(0.6, mix('#86c8ff', '#5a2f7d', dusk)); skyG.addColorStop(1, mix('#d2f0ff', '#ff9160', dusk));
  }
  ctx.fillStyle = skyG; ctx.fillRect(0, TOP, W, 120 - TOP);
  if (dusk > 0.4) for (var i = 0; i < 18; i++) circ(hash(i) * W, TOP + hash(i + 40) * 70, 0.8 + hash(i + 9), 'rgba(255,255,255,' + ((dusk - 0.4) * (0.6 + 0.4 * Math.sin(now * 2 + i))).toFixed(2) + ')');
  // the sun sinks; a sleepy moon comes up
  var sy = Math.max(44, TOP + 24) + dusk * 70;
  circ(294, sy, 22, 'rgba(255,230,120,.3)');
  circ(294, sy, 17, mix('#ffd84a', '#ff8a3d', dusk));
  if (dusk < 0.6) { ctx.fillStyle = '#7a4a00'; circ(288, sy - 3, 1.8, '#7a4a00'); circ(300, sy - 3, 1.8, '#7a4a00'); ctx.beginPath(); ctx.arc(294, sy + 2, 6, 0.2, Math.PI - 0.2); ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 1.8; ctx.stroke(); }
  if (dusk > 0.3) {
    var my = Math.max(34, TOP + 22);
    ctx.globalAlpha = clamp((dusk - 0.3) * 2, 0, 1);
    circ(246, my, 12, '#fff6cf'); circ(252, my - 5, 11, mix('#3d9dff', '#141a4f', dusk));
    ctx.globalAlpha = 1;
  }
  for (i = 0; i < 3; i++) {
    var cl = CLOUDS[i], cx = ((cl[0] + (still ? 0 : now * 5 * cl[2])) % (W + 80)) - 40, cy = cl[1] + TOP * 0.75;
    ctx.globalAlpha = 0.9 * (1 - dusk * 0.9);
    circ(cx, cy, 10 * cl[2] + 4, '#ffffff'); circ(cx + 12, cy - 5, 12 * cl[2] + 4, '#ffffff'); circ(cx + 26, cy, 9 * cl[2] + 4, '#ffffff');
    ctx.fillRect(cx, cy, 26, 8 * cl[2] + 4);
  }
  ctx.globalAlpha = 1;
  // hills and trees on the horizon
  ctx.fillStyle = mix('#57b866', '#1d3b3a', dusk);
  ctx.beginPath(); ctx.moveTo(0, 120); ctx.quadraticCurveTo(60, 70, 140, 96); ctx.quadraticCurveTo(230, 74, 340, 92); ctx.lineTo(340, 120); ctx.fill();
  for (i = 0; i < 6; i++) { var tx = 12 + i * 62 + hash(i + 3) * 20; circ(tx, 92 - hash(i) * 6, 8, mix('#3f9a52', '#16302f', dusk)); }
  drawPylons(now);
  drawStand(now);
  drawPitch();
  drawGoal();
  if (dusk > 0) { ctx.fillStyle = 'rgba(16,20,70,' + (0.32 * dusk).toFixed(3) + ')'; ctx.fillRect(0, 96, W, H - 96); }
  if (dusk > 0) for (i = 0; i < 4; i++) if (S.rooms[i]) { ctx.fillStyle = 'rgba(255,214,140,' + (0.28 * dusk).toFixed(3) + ')'; ctx.fillRect(roomX(i), 112, 72, 48); }
  if (lights > 0) drawLights();
  for (i = 0; i < balls.length; i++) if (!balls[i].hit) drawFlight(balls[i]);
  drawStriker(now);
  if (!S.done) drawBall(BX, BY, 8 * (still ? 1 : back(rest)), 0);
  drawBally(now);
  drawParts();
  drawPops();
  drawBanners();
  if (bub) drawBubble();
  // the clock, top left; at the end it says full time
  if ((S.started || S.done) && !cardShown) {
    var ct = S.done ? 'FULL TIME  ' + clock(runTime) : clock(S.t);
    ctx.font = '13px ' + FONT; var cw = ctx.measureText(ct).width + 20;
    ctx.fillStyle = S.done ? 'rgba(7,15,36,.85)' : 'rgba(7,15,36,.6)'; rr(32, TOP + 8, cw, 20, 10); ctx.fill();
    text(ct, 32 + cw / 2, TOP + 18.5, 13, S.done ? GOLD : '#ffffff');
  }
  if (S.fire && !still) {
    // the screen's edges glow; the gradient is made once per stage and pulses through its alpha
    var fl = S.fire - 1;
    if (!fireG[fl]) {
      fireG[fl] = ctx.createRadialGradient(170, 250, 120, 170, 250, 290);
      fireG[fl].addColorStop(0, 'rgba(255,120,30,0)'); fireG[fl].addColorStop(1, fl ? 'rgba(255,60,40,1)' : 'rgba(255,150,40,1)');
    }
    ctx.globalAlpha = (fl ? 0.45 : 0.3) + 0.08 * Math.sin(now * 9);
    ctx.fillStyle = fireG[fl]; ctx.fillRect(0, TOP, W, H - TOP);
    ctx.globalAlpha = 1;
  }
}

function pylonY() { return Math.max(44, TOP + 6); }
function drawPylons(now) {
  var py = pylonY();
  [12, 328].forEach(function (x) {
    line(x - 3, 210, x - 2, py + 12, '#5d6a8a', 2); line(x + 3, 210, x + 2, py + 12, '#5d6a8a', 2);
    for (var y = py + 26; y < 206; y += 14) line(x - 3, y, x + 3, y + 14, '#5d6a8a', 1);
    ctx.fillStyle = '#2b3557'; rr(x - 13, py, 26, 15, 3); ctx.fill();
    for (var i = 0; i < 3; i++) for (var j = 0; j < 2; j++) circ(x - 8 + i * 8, py + 4 + j * 7, 2.6, lights > 0.3 ? '#fffbe0' : '#8b95b0');
  });
}
function drawStand(now) {
  var top = 100, k = up;
  if (k > 0) {
    var tt = top - Math.min(46, 84 - TOP) * k;
    ctx.fillStyle = '#152a5e'; ctx.fillRect(18, tt, 304, top - tt);
    for (var r = 0; r < 3; r++) {
      var yy = tt + 8 + r * 13;
      if (yy > top - 4) break;
      for (var i = 0; i < 29; i++) {
        var c = SHIRT[Math.floor(hash(i * 3 + r * 31) * 6)], bob = cheer > 0 && !rm() ? Math.sin(now * 14 + i) * 1.2 : 0;
        ctx.fillStyle = c; ctx.fillRect(24 + i * 10, yy + bob, 6, 6);
        circ(27 + i * 10, yy - 2 + bob, 2.4, SKIN[Math.floor(hash(i + r * 7) * 5)]);
      }
    }
    ctx.fillStyle = GOLD; ctx.fillRect(18, top - 4, 304, 4);
    // the roof, cantilevered over both tiers
    var ry = tt - 14;
    ctx.fillStyle = '#0d1838'; ctx.beginPath(); ctx.moveTo(4, ry + 12); ctx.lineTo(16, ry); ctx.lineTo(324, ry); ctx.lineTo(336, ry + 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = GOLD; ctx.fillRect(6, ry + 10, 328, 3);
    line(20, ry + 12, 20, top, '#0d1838', 3); line(320, ry + 12, 320, top, '#0d1838', 3);
    crest(170, ry + 6, 0.7);
  } else {
    ctx.fillStyle = '#1c3170'; ctx.fillRect(14, top - 4, 312, 4);
    crest(170, top - 12, 1);
  }
  // the stand: rooms, then their seats
  ctx.fillStyle = '#1c3170'; ctx.fillRect(14, top, 312, 108);
  ctx.fillStyle = GOLD; ctx.fillRect(14, top, 312, 3);
  for (i = 0; i < 4; i++) drawRoom(i, now);
  // boards along the front
  for (i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? NAVY : GOLD; ctx.fillRect(i * 42.5, 196, 42.5, 12);
    text(i % 2 ? 'GOAL!' : 'TAP!', i * 42.5 + 21, 202.5, 8, i % 2 ? GOLD : NAVY);
  }
}
function crest(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(-11, -10); ctx.lineTo(11, -10); ctx.lineTo(11, 2); ctx.quadraticCurveTo(11, 10, 0, 14); ctx.quadraticCurveTo(-11, 10, -11, 2); ctx.closePath();
  ctx.fillStyle = NAVY; ctx.fill(); ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
  circ(0, 1, 5, GOLD); circ(0, 1, 2, NAVY);
  ctx.restore();
}
function drawRoom(i, now) {
  var x = roomX(i), y = 112, w = 72, h = 48, lv = S.rooms[i], m = ROOMS[i], st = R[i];
  var avail = !lv && !locked(i);
  // the name board on the slab edge
  ctx.fillStyle = lv ? m.dark : '#3a4566'; rr(x + 6, 103, w - 12, 9, 3); ctx.fill();
  text(lv || avail ? m.sign : '?', x + w / 2, 108, 7.5, lv ? '#ffffff' : '#a9b3cc');
  if (!lv) {
    ctx.fillStyle = '#101c42'; ctx.fillRect(x, y, w, h);
    if (avail) {
      // scaffolding, waiting for the build
      ctx.strokeStyle = '#d9913a'; ctx.lineWidth = 2;
      for (var j = 0; j < 3; j++) line(x + 6 + j * 30, y + 2, x + 6 + j * 30, y + h, '#d9913a', 2);
      line(x + 4, y + 16, x + w - 4, y + 16, '#d9913a', 2); line(x + 4, y + 34, x + w - 4, y + 34, '#d9913a', 2);
      line(x + 6, y + 34, x + 36, y + 16, '#b8742a', 1.5); line(x + 36, y + 34, x + 66, y + 16, '#b8742a', 1.5);
      ctx.fillStyle = GOLD; ctx.fillRect(x + 4, y + h - 6, w - 8, 3);
      if (canBuy(i) && !rm()) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(now * 6); ctx.strokeStyle = GOLD; ctx.lineWidth = 2; rr(x + 1, y + 1, w - 2, h - 2, 4); ctx.stroke(); ctx.globalAlpha = 1; }
    } else {
      ctx.fillStyle = '#0c1634'; for (j = 0; j < 6; j++) ctx.fillRect(x + j * 13, y, 6, h);
      ctx.fillStyle = '#8b95b0'; rr(x + 30, y + 22, 12, 10, 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 36, y + 22, 4, Math.PI, 0); ctx.strokeStyle = '#8b95b0'; ctx.lineWidth = 2; ctx.stroke();
    }
  } else {
    var s = st.pop >= 0 && st.pop < 1 && !rm() ? back(st.pop) : 1;
    ctx.save(); ctx.translate(x + w / 2, y + h); ctx.scale(s, s); ctx.translate(-x - w / 2, -y - h);
    ctx.fillStyle = m.wall; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = m.col; ctx.fillRect(x, y + h - 9, w, 9);
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(x, y, 4, h); ctx.fillRect(x + w - 4, y, 4, h);
    var bob = rm() ? 0 : Math.sin(now * 3 + i) * 1;
    person(x + 22, y + 30 + bob, m.col, i);
    if (lv >= 3) person(x + 52, y + 31 - bob, NAVY, i + 5);
    prop(i, x, y);
    if (lv >= 10) { ctx.fillStyle = GOLD; ctx.fillRect(x, y, w, 2.5); }
    ctx.restore();
    // the level
    ctx.fillStyle = 'rgba(7,15,36,.72)'; rr(x + w - 26, y + 3, 23, 11, 5); ctx.fill();
    text(String(lv), x + w - 14.5, y + 9, 8.5, GOLD);
    if (st.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (st.flash * 0.7).toFixed(2) + ')'; ctx.fillRect(x, y, w, h); }
  }
  // seats in front: one fan for every level, the front row's middle first
  for (var rw = 0; rw < 2; rw++) for (j = 0; j < 7; j++) {
    var sx = x + 2 + j * 10, sy = 168 + rw * 14;
    ctx.fillStyle = j % 3 === 1 ? '#c89a2a' : '#2a4a9a'; rr(sx, sy + 4, 8, 7, 2); ctx.fill();
  }
  for (j = 0; j < Math.min(lv, 14); j++) {
    var slot = SEATS[j], fx = x + 6 + slot[0] * 10, fy = 168 + slot[1] * 14;
    var a = st.fans[j] == null ? 1 : st.fans[j], sc = rm() ? 1 : back(a);
    var jump = (cheer > 0 || S.fire) && !rm() ? Math.max(0, Math.sin(now * 12 + j * 1.7 + i)) * 2.4 : 0;
    ctx.save(); ctx.translate(fx, fy + 8); ctx.scale(sc, sc);
    var sh = SHIRT[Math.floor(hash(i * 20 + j) * 6)];
    ctx.fillStyle = sh; rr(-3.5, -5 - jump, 7, 7, 2); ctx.fill();
    circ(0, -7.5 - jump, 2.8, SKIN[Math.floor(hash(i * 9 + j * 3) * 5)]);
    if (lv - 14 > j) { ctx.fillStyle = j % 2 ? GOLD : '#ffffff'; ctx.fillRect(-6, -13 - jump, 12, 2.5); }
    ctx.restore();
  }
}
var SEATS = [[3, 1], [2, 1], [4, 1], [1, 1], [5, 1], [0, 1], [6, 1], [3, 0], [2, 0], [4, 0], [1, 0], [5, 0], [0, 0], [6, 0]];
function person(x, y, shirt, n) {
  ctx.fillStyle = shirt; rr(x - 5, y - 2, 10, 12, 3); ctx.fill();
  circ(x, y - 6, 4.5, SKIN[n % 5]);
  ctx.fillStyle = ['#3a2416', '#1b1b1b', '#c9772e', '#5a3a22'][n % 4]; ctx.beginPath(); ctx.arc(x, y - 7.5, 4.6, Math.PI, 0); ctx.fill();
}
function prop(i, x, y) {
  if (i === 0) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 8, y + 34, 56, 6); ctx.fillStyle = '#1f62e0'; ctx.fillRect(x + 30, y + 8, 14, 8); text('T', x + 37, y + 12.5, 7, '#ffffff'); }
  if (i === 1) { ctx.fillStyle = '#a5541c'; ctx.fillRect(x + 6, y + 33, 60, 7); circ(x + 36, y + 30, 4, '#ffb347'); ctx.fillStyle = '#6b3a12'; ctx.fillRect(x + 32, y + 29, 8, 2); ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 18, y + 18, 8, 4); }
  if (i === 2) { for (var j = 0; j < 3; j++) { ctx.fillStyle = j === 1 ? GOLD : NAVY; ctx.beginPath(); var sx = x + 28 + j * 10; ctx.moveTo(sx - 4, y + 12); ctx.lineTo(sx + 4, y + 12); ctx.lineTo(sx + 3, y + 24); ctx.lineTo(sx - 3, y + 24); ctx.fill(); } line(x + 22, y + 11, x + 54, y + 11, '#6b6f80', 1.5); }
  if (i === 3) { ctx.fillStyle = '#8a5a3a'; ctx.fillRect(x + 34, y + 30, 16, 3); ctx.fillRect(x + 41, y + 30, 2, 9); circ(x + 38, y + 28, 2.2, '#ffffff'); circ(x + 46, y + 28, 2.2, '#ffffff'); ctx.fillStyle = '#545a6e'; ctx.fillRect(x + 6, y + 10, 10, 16); }
}
function drawPitch() {
  for (var i = 0; i < 9; i++) {
    var y0 = 208 + 192 * Math.pow(i / 9, 1.5), y1 = 208 + 192 * Math.pow((i + 1) / 9, 1.5);
    ctx.fillStyle = i % 2 ? '#3fae4c' : '#49bb56'; ctx.fillRect(0, y0, W, y1 - y0 + 1);
  }
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 276); ctx.lineTo(W, 276);
  ctx.moveTo(92, 276); ctx.lineTo(82, 296); ctx.lineTo(258, 296); ctx.lineTo(248, 276);
  ctx.moveTo(38, 276); ctx.lineTo(10, 336); ctx.lineTo(330, 336); ctx.lineTo(302, 276); ctx.stroke();
}
// the goal: front frame, the net's back panel (it bulges where a ball goes in), sides and roof
function netPt(u, v) {
  var x = 121 + 98 * u, y = 214 + 52 * v;
  for (var i = 0; i < bulges.length; i++) {
    var b = bulges[i], d2 = (x - b.x) * (x - b.x) + (y - b.y) * (y - b.y), f = Math.exp(-d2 / 500) * b.a * Math.exp(-b.t * 6) * Math.cos(b.t * 9);
    x += (x - b.x) * 0.25 * f; y -= 8 * f;
  }
  return [x, y];
}
function drawGoal() {
  ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(121, 214, 98, 52);
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 0.8; ctx.beginPath();
  for (var c = 0; c <= 10; c++) for (var r = 0; r <= 6; r++) {
    var p = netPt(c / 10, r / 6);
    if (c < 10) { var q = netPt((c + 1) / 10, r / 6); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
    if (r < 6) { q = netPt(c / 10, (r + 1) / 6); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
  }
  // side and roof nets
  for (var k = 0; k <= 4; k++) {
    var t = k / 4;
    ctx.moveTo(112 + 9 * t, 222 - 8 * t); ctx.lineTo(112 + 9 * t, 276 - 10 * t);
    ctx.moveTo(228 - 9 * t, 222 - 8 * t); ctx.lineTo(228 - 9 * t, 276 - 10 * t);
  }
  for (k = 0; k <= 10; k++) { ctx.moveTo(112 + 11.6 * k, 222); ctx.lineTo(121 + 9.8 * k, 214); }
  ctx.stroke();
  for (var i = 0; i < balls.length; i++) if (balls[i].hit) { ctx.globalAlpha = clamp(1 - (balls[i].after - 0.3) * 5, 0, 1); drawBall(balls[i].tx, balls[i].y, 4, balls[i].rot); ctx.globalAlpha = 1; }
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(112, 276, 116, 4);
  ctx.lineCap = 'round';
  line(112, 277, 112, 221, '#ffffff', 4.5); line(228, 277, 228, 221, '#ffffff', 4.5); line(112, 221, 228, 221, '#ffffff', 4.5);
  ctx.lineCap = 'butt';
}
function drawLights() {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  var py = pylonY() + 8;
  [12, 328].forEach(function (x) {
    var g = ctx.createRadialGradient(x, py, 2, x, py, 34);
    g.addColorStop(0, 'rgba(255,250,220,' + (0.9 * lights).toFixed(2) + ')'); g.addColorStop(1, 'rgba(255,250,220,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 34, py - 34, 68, 68);
    ctx.fillStyle = 'rgba(255,246,210,' + (0.09 * lights).toFixed(3) + ')';
    ctx.beginPath(); ctx.moveTo(x - 6, py + 4); ctx.lineTo(x + 6, py + 4); ctx.lineTo(x < 170 ? 250 : 210, 330); ctx.lineTo(x < 170 ? 90 : 50, 330); ctx.closePath(); ctx.fill();
  });
  ctx.restore();
}
function drawBall(x, y, r, rot) {
  if (r <= 0) return;
  circ(x, y, r, '#ffffff');
  ctx.strokeStyle = '#1a2340'; ctx.lineWidth = Math.max(0.6, r * 0.12); ctx.stroke();
  if (r < 3) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = '#1a2340';
  ctx.beginPath(); for (var i = 0; i < 5; i++) { var a = i / 5 * Math.PI * 2 - Math.PI / 2; ctx.lineTo(Math.cos(a) * r * 0.38, Math.sin(a) * r * 0.38); } ctx.fill();
  for (i = 0; i < 5; i++) { a = i / 5 * Math.PI * 2 + Math.PI / 2; ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, r * 0.3, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
function drawFlight(b) {
  var t = Math.min(1, b.t), r = 8 - 4 * t, tr = b.tr, n = tr.length / 2;
  if (!rm() && n > 1) {
    var col = b.scr ? '255,210,62' : b.fire === 2 ? '255,70,40' : b.fire ? '255,150,40' : '255,255,255';
    for (var i = 1; i < n; i++) {
      ctx.beginPath(); ctx.moveTo(tr[i * 2 - 2], tr[i * 2 - 1]); ctx.lineTo(tr[i * 2], tr[i * 2 + 1]);
      ctx.strokeStyle = 'rgba(' + col + ',' + (i / n * (b.fire || b.scr ? 0.9 : 0.55)).toFixed(2) + ')';
      ctx.lineWidth = (b.fire || b.scr ? 7 : 4.5) * i / n; ctx.lineCap = 'round'; ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(BX + (b.tx - BX) * t, BY + 6 + (b.ty + 10 - BY - 6) * t, r, r * 0.35, 0, 0, Math.PI * 2); ctx.fill();
  drawBall(b.x, b.y, r, b.rot);
}
function drawStriker(now) {
  var k = kickT, gy = 382, x0 = 164, still = rm();
  if (still) k = -1;
  // kicking foot: back-swing, strike at the ball, follow-through up the pitch
  var fx = 172, fy = gy, lean = 0;
  if (k >= 0) {
    if (k < 0.3) { var t = k / 0.3; fx = 172 + 6 * t; fy = gy + 8 * t; lean = 0.05 * t; }
    else if (k < 0.5) { t = (k - 0.3) / 0.2; fx = 178 + (BX - 4 - 178) * t; fy = gy + 8 - (gy + 8 - BY) * t; lean = 0.05 - 0.12 * t; }
    else { t = ease((k - 0.5) / 0.5); fx = BX - 4 + 4 * Math.sin(t * 3); fy = BY - 26 * Math.sin(t * Math.PI * 0.9); lean = -0.07 * (1 - t); }
  }
  var breathe = still ? 0 : Math.sin(now * 2.2) * 0.8;
  if (S.fire && !still) {
    var fl = S.fire - 1;
    if (!glowG[fl]) { glowG[fl] = ctx.createRadialGradient(x0, 340, 4, x0, 340, 60); glowG[fl].addColorStop(0, fl ? 'rgba(255,80,40,.5)' : 'rgba(255,170,50,.45)'); glowG[fl].addColorStop(1, 'rgba(255,120,40,0)'); }
    ctx.fillStyle = glowG[fl]; ctx.fillRect(x0 - 60, 280, 120, 120);
  }
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(x0 + 2, gy + 3, 22, 5, 0, 0, Math.PI * 2); ctx.fill();
  var boot = S.boots >= 20 ? '#ff5fa8' : S.boots >= 10 ? GOLD : '#1d1d24';
  // standing leg
  leg(x0 - 7, 344, x0 - 9, gy, boot);
  leg(x0 + 7, 344, fx, fy, boot);
  ctx.save(); ctx.translate(x0, 344); ctx.rotate(lean); ctx.translate(-x0, -344 - breathe);
  ctx.fillStyle = '#ffffff'; rr(x0 - 14, 332, 28, 15, 4); ctx.fill();
  // arms swing against the kick
  var sw = k >= 0 ? Math.sin(clamp(k, 0, 1) * Math.PI) : 0;
  limb(x0 - 14, 306, x0 - 22 - 8 * sw, 330 - 10 * sw);
  limb(x0 + 14, 306, x0 + 21 + 2 * sw, 332 + 4 * sw);
  ctx.fillStyle = NAVY; ctx.beginPath(); ctx.moveTo(x0 - 16, 302); ctx.lineTo(x0 + 16, 302); ctx.lineTo(x0 + 13, 336); ctx.lineTo(x0 - 13, 336); ctx.closePath(); ctx.fill();
  ctx.fillStyle = GOLD; ctx.fillRect(x0 - 16, 302, 32, 3);
  text('10', x0, 321, 15, GOLD, '#0d2160');
  circ(x0 - 10, 293, 2.6, '#e8b58f'); circ(x0 + 10, 293, 2.6, '#e8b58f');
  circ(x0, 291, 10, '#e8b58f');
  ctx.fillStyle = '#2a1a10'; ctx.beginPath(); ctx.arc(x0, 290, 10.4, Math.PI * 1.05, Math.PI * 1.95 + Math.PI); ctx.fill();
  ctx.fillStyle = '#3b2617'; ctx.beginPath(); ctx.moveTo(x0 - 6, 282); ctx.quadraticCurveTo(x0, 272, x0 + 7, 281); ctx.fill();
  ctx.restore();
}
function leg(hx, hy, fx, fy, boot) {
  var kx = (hx + fx) / 2 + 3, ky = (hy + fy) / 2 - 2;
  line(hx, hy, kx, ky, '#e8b58f', 7); line(kx, ky, fx, fy - 3, NAVY, 6.5);
  ctx.fillStyle = GOLD; ctx.fillRect(kx - 3.5, ky, 7, 2);
  ctx.fillStyle = boot; ctx.beginPath(); ctx.ellipse(fx + 1, fy - 1, 5.5, 3.6, 0, 0, Math.PI * 2); ctx.fill();
}
function limb(sx, sy, hx, hy) {
  var ex = (sx + hx) / 2, ey = (sy + hy) / 2;
  ctx.lineCap = 'round'; line(sx, sy, ex, ey, NAVY, 6); line(ex, ey, hx, hy, '#e8b58f', 5); ctx.lineCap = 'butt';
}
function drawBally(now) {
  var still = rm(), x = 40, gy = 382;
  var hop = still ? 0 : Math.sin(bally.hop * Math.PI) * 14 + (bally.dance > 0 ? Math.abs(Math.sin(now * 10)) * 6 : 0);
  var tilt = still ? 0 : bally.dance > 0 ? Math.sin(now * 8) * 0.25 : Math.sin(now * 1.6) * 0.06;
  ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x, gy + 2, 13 - hop * 0.3, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(x, gy - hop); ctx.rotate(tilt);
  line(-4, -12, -5, 0, '#ffffff', 4); line(4, -12, 5, 0, '#ffffff', 4);
  circ(-5, 0, 3, '#1d1d24'); circ(5, 0, 3, '#1d1d24');
  ctx.fillStyle = NAVY; rr(-8, -24, 16, 13, 4); ctx.fill();
  var wave = still ? 0 : Math.sin(now * (bally.dance > 0 ? 16 : 5)) * 0.5;
  ctx.lineCap = 'round'; line(7, -21, 14, -30 + wave * 8, NAVY, 4); line(-7, -21, -13, -14, NAVY, 4); ctx.lineCap = 'butt';
  // the football head with a face
  circ(0, -38, 15, '#ffffff'); ctx.strokeStyle = '#1a2340'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#d7dbe6'; ctx.beginPath(); ctx.arc(-9, -30, 4, 0, Math.PI * 2); ctx.arc(10, -31, 3.5, 0, Math.PI * 2); ctx.fill();
  circ(-5, -39, 2.4, '#1a2340'); circ(5, -39, 2.4, '#1a2340'); circ(-4.4, -39.8, 0.8, '#ffffff'); circ(5.6, -39.8, 0.8, '#ffffff');
  circ(-9, -34, 2, 'rgba(255,120,140,.5)'); circ(9, -34, 2, 'rgba(255,120,140,.5)');
  ctx.beginPath(); ctx.arc(0, -35, 4.5, 0.15, Math.PI - 0.15); ctx.strokeStyle = '#1a2340'; ctx.lineWidth = 1.6; ctx.stroke();
  // bobble hat
  ctx.fillStyle = NAVY; ctx.beginPath(); ctx.arc(0, -45, 13, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  ctx.fillStyle = GOLD; ctx.fillRect(-13, -48, 26, 4);
  circ(0, -60, 4.5, GOLD);
  ctx.restore();
}
function drawParts() {
  for (var i = 0; i < parts.length; i++) {
    var p = parts[i], a = 1 - p.l / p.m;
    ctx.globalAlpha = p.k === 'c' ? Math.min(1, a * 3) : a;
    if (p.k === 'c') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore(); }
    else if (p.k === 'p') circ(p.x, p.y, p.r * (1 + p.l * 3), p.c);
    else circ(p.x, p.y, p.r, p.c);
  }
  ctx.globalAlpha = 1;
}
function drawPops() {
  for (var i = 0; i < pops.length; i++) {
    var p = pops[i], t = p.t, still = rm();
    var y = still ? p.y : p.y - 22 * back(t / 0.35) - 10 * t, a = t > 0.75 ? 1 - (t - 0.75) / 0.35 : 1;
    var s = still ? 1 : t < 0.12 ? 0.5 + t / 0.12 * 0.6 : t < 0.22 ? 1.1 - (t - 0.12) : 1;
    ctx.save(); ctx.globalAlpha = clamp(a, 0, 1); ctx.translate(p.x, y); ctx.rotate(still ? 0 : p.tilt); ctx.scale(s, s);
    if (p.coin) {
      ctx.font = p.s + 'px ' + FONT;
      var w = ctx.measureText(p.text).width, cx = -w / 2 - 4;
      circ(cx - 6, 0, p.s * 0.42, '#b86e00'); circ(cx - 6, -1, p.s * 0.38, GOLD); circ(cx - 6, -1, p.s * 0.2, '#ffe9a0');
      text(p.text, cx + 2, 0, p.s, p.c, '#4a2200', 'left');
    } else text(p.text, 0, 0, p.s, p.c, 'rgba(7,15,36,.85)');
    ctx.restore();
  }
}
function drawBanners() {
  for (var i = 0; i < banners.length; i++) {
    var b = banners[i], t = b.t, still = rm();
    var s = still ? 1 : t < 0.18 ? back(t / 0.18) : 1, a = t > 1.15 ? 1 - (t - 1.15) / 0.35 : 1;
    // the newest banner sits on the top line; one that is giving way moves a line up (or down, when the sky is cut short)
    var old = i < banners.length - 1, nb = banners[banners.length - 1];
    var by = Math.max(74, TOP + 34) + (old ? (TOP > 20 ? 1 : -1) * ((nb.s + b.s * 0.72) / 2 + 16) : 0);
    if (old) s *= 0.72;
    ctx.save(); ctx.globalAlpha = clamp(a, 0, 1); ctx.translate(170, by - (still ? 0 : t * 8)); ctx.rotate(-0.05); ctx.scale(s, s);
    text(b.text, 0, 0, b.s, b.c, '#0b1734');
    ctx.restore();
  }
}
function drawBubble() {
  var t = bub.t, a = t < 0.15 ? t / 0.15 : t > 2.5 ? 1 - (t - 2.5) / 0.3 : 1;
  ctx.save(); ctx.globalAlpha = clamp(a, 0, 1);
  ctx.font = '13px ' + FONT;
  var w = Math.min(170, ctx.measureText(bub.text).width + 18), x = 10, y = 284;
  ctx.fillStyle = '#ffffff'; rr(x, y, w, 24, 12); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + 18, y + 23); ctx.lineTo(x + 26, y + 23); ctx.lineTo(x + 20, y + 31); ctx.fill();
  text(bub.text, x + w / 2, y + 12.5, 13, '#0b1734');
  ctx.restore();
}

/* ---------- sizing, and running only while the game is on screen and the tab visible ---------- */
function size() {
  var w = stage.clientWidth || W, h = stage.clientHeight || w * H / W, dpr = Math.min(window.devicePixelRatio || 1, 2);
  // the stage's shape comes from site.css; a shorter stage shows less sky
  TOP = Math.round(clamp(H - W * h / w, 0, 70));
  var pw = Math.round(w * dpr), ph = Math.round(w * (H - TOP) / W * dpr), sc = pw / W;
  if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; skyG = null; fireG = []; glowG = []; }
  ctx.setTransform(sc, 0, 0, sc, 0, -TOP * sc);
  if (!running) { draw(); hud(); }
}
/* It runs only while it is on screen and the tab is visible, and at a third of the frame rate when nobody is playing
   (before the first tap, and 20 s after the last tap or purchase), which keeps a phone cool while the page sits open. */
var running = false, onScreen = false, last = 0, raf = 0, quietT = 0, acc = 0;
function sync() {
  var want = onScreen && !document.hidden;
  if (want && !running) { running = true; last = performance.now(); acc = 0; raf = requestAnimationFrame(frame); }
  else if (!want && running) { running = false; cancelAnimationFrame(raf); stopHold(); }
}
function frame(now) {
  if (!running) return;
  raf = requestAnimationFrame(frame);
  var el = Math.max(0, (now - last) / 1000); last = now;
  quietT += el;
  var calm = (!S.kicks && !S.done) || (quietT > 20 && !S.fire && !balls.length) || (S.done && S.endT > 10);
  acc += el;
  if (calm && acc < 0.048) return;
  var rdt = Math.min(0.05, acc), dt = rdt; acc = 0;
  if (slow > 0) { slow -= rdt; dt = rdt * 0.22; }
  update(dt, rdt); draw(); hud();
}
reset();
size();
if (window.ResizeObserver) new ResizeObserver(size).observe(stage); else window.addEventListener('resize', size);
// Some in-app browsers and reader views never call the observer back: then the game simply runs (still only while
// the tab is visible).
var ioHeard = false;
if (window.IntersectionObserver) {
  new IntersectionObserver(function (es) { ioHeard = true; onScreen = es[es.length - 1].isIntersecting; sync(); }).observe(root);
  setTimeout(function () { if (!ioHeard) { onScreen = true; sync(); } }, 1000);
} else onScreen = true;
document.addEventListener('visibilitychange', sync);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!running) draw(); });
sync();
if (location.search.indexOf('minidebug') >= 0) window.GTMini = { S: function () { return S; }, EC: EC, kick: kick, buy: buy, cost: cost, canBuy: canBuy, locked: locked, rate: rate };
})();
