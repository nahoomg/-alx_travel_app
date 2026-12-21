// Hush: a 13.8 s launch film for an invented app. Worked example for the x-motion skill.
// Idea: 147 pings bury the frame; one switch turns them into a single digest.
// Carried object: the switch's knob → the digest's icon → the check → the last dot → the logo.
import * as M from 'x-motion';
import { Stage } from 'x-motion/3d';
const { S, clamp, lerp, prog, spring, kick, keys, hash, signed, noise, ease } = M;

const C = { hot: '#ff4a1c', bone: '#f4efe6', ink: '#1b1613', blue: '#2b55ff', white: '#ffffff' };
const EV = { bury: 1.75, toggle: 2.5, click: 3.5, word: 4.1, morph: 4.8, dive: 5.4, phone: 6, rows: [7, 7.25, 7.5], flood: 8.5, fall: 9.1, one: 10, logo: 10.75 };
const HX = () => M.W / 2, HY = () => M.H / 2, U = () => Math.min(M.W, M.H) / 1080;

// ── content (every string is invented for this example)
const PINGS = [['Mail', 'Re: Re: Re: quick question', '#3b82f6'], ['Team chat', 'Someone mentioned you', '#7c3aed'], ['Calendar', 'Standup starts in 5 min', '#ef4444'], ['Builds', 'Deploy #418 failed', '#111827'], ['Sales', 'New lead is waiting', '#059669'], ['Docs', 'Priya left 6 comments', '#f59e0b'], ['News', 'You won’t believe this', '#db2777'], ['Bank', 'Your statement is ready', '#0e7490']];
const N = 46;
const slots = () => Array.from({ length: N }, (_, i) => {   // outer ring first, then the middle gets buried
  const bury = i >= 24, a = i * 2.39996, wide = M.W > M.H, r = bury ? .1 + .34 * hash(i, 3) : 1;
  let x = Math.cos(a) * M.W * (bury ? r : .46), y = Math.sin(a) * M.H * (bury ? r : .44);
  if (!bury) { const ex = M.W * (wide ? .33 : .5), ey = M.H * (wide ? .36 : .27); if (Math.abs(x) < ex && Math.abs(y) < ey) y = Math.sign(y || 1) * (ey + 60 * hash(i, 9)); }
  const at = i < 7 ? -1 + i * .05 : bury ? EV.bury + (i - 24) * .034 : .05 + 1.6 * ((i - 6) / 18) ** .8;
  return { x, y, at, r: signed(i, 4) * .16, s: (bury ? 1.15 : .92 + .3 * hash(i, 5)) * U(), ping: PINGS[i % PINGS.length], ago: i % 5 };
});
let cards;
function ping({ ping: [app, msg, col], ago }) {
  M.card(-215, -58, 430, 116, 30, '#fffdfa', { y: 14, blur: 36, a: .2, c: '#5a1200' });
  M.rr(-193, -35, 70, 70, 19, col); M.text(app[0], -158, 14, { size: 40, wt: 700, c: '#fff', ui: true, quiet: true });
  M.text(app, -104, -9, { size: 25, wt: 680, c: C.ink, align: 'left', quiet: true }); M.text(ago ? ago + 'm' : 'now', 190, -9, { size: 20, wt: 500, c: '#a59a92', align: 'right', quiet: true });
  M.text(msg, -104, 26, { size: 25, wt: 460, c: '#5d534c', align: 'left', quiet: true, track: -.02 });
}
// the digest card, drawn in an 820-wide space so 2D and the phone screen share one drawing
const DW = 820, DH = 236;
function digest(content = 1) {
  M.alpha(content, () => { M.text('Hush', -198, -26, { size: 36, wt: 640, c: '#8c8178', align: 'left', ui: true }); M.text('5:00 PM', 368, -26, { size: 32, wt: 500, c: '#a89d94', align: 'right', ui: true }); });
  M.alpha(content, () => M.text('3 things need you', -198, 44, { size: 62, wt: 680, c: C.ink, align: 'left', ui: true }));
}
const icon = (x, y, r) => { M.disc(x, y, r, C.blue); M.disc(x, y, r * .42, C.white); };

// ── 0-6  the flood, the switch, the click
function pile(t) {
  const { click } = EV, tog = spring(t, EV.toggle, 2, .55), zoom = keys(t, [[0, 1], [2.5, 1.1, 'in'], [3.5, 1.16, 'sine'], [4.1, 1, 'inOut']]);
  M.camera({ zoom, shake: t < click ? 5 + 26 * prog(t, 1.2, 2.5, 'sine') * (1 - .6 * prog(t, 2.5, 3.2)) + 30 * kick(t, EV.toggle, 8) : 0, t }, () => {
    cards.forEach((c, i) => {
      if (t < c.at) return; const k = spring(t, c.at, 3.1, .5), pull = prog(t, click + .1 + hash(i, 7) * .22, click + .5 + hash(i, 7) * .22, 'in'); if (pull >= 1) return;
      const d = Math.hypot(c.x, c.y) || 1, push = tog * Math.max(0, 1 - d / (620 * U())) * 330 * U(), bx = c.x + c.x / d * push, by = c.y + c.y / d * push * .8, buzz = t < click ? noise(t * 34, i) * 3 : 0;
      const [x, y] = M.arcPath([M.W / 2 + bx + buzz, M.H / 2 + by], [M.W / 2 + 120 * U(), M.H / 2], pull, 130 * signed(i, 2));
      M.at(x, y, { s: c.s * (1.7 - .7 * k) * (1 - .92 * pull), r: c.r * k + pull * signed(i, 8) * 1.6 + buzz * .002, a: clamp((t - c.at) * 14) }, () => ping(c));
    });
  });
}
const TH = () => 330 * U();
const boxes = () => ({ sw: [HX(), HY(), TH() * 1.72, TH(), TH() / 2], card: [HX(), HY(), DW * U() * 1.02, DH * U() * 1.02, 52 * U()] });
const DIVE = () => (M.W > M.H ? 1.72 : 1.0) * M.W / DW * .88 / (M.W > M.H ? 1.72 : 1);   // card scale at the 2D→3D match cut
function flood(t) {
  const { click } = EV; M.fill(C.hot);
  const out = prog(t, EV.bury, EV.bury + .5, 'in');
  M.camera({ zoom: 1 + .07 * prog(t, 0, 2.4, 'in'), shake: 7 * prog(t, .6, 2), t }, () => {
    if (t < 2.45) M.alpha(1 - out * .5, () => { M.odometer(147 * (1 - (1 - clamp((t + .42) / 1.75)) ** 2.4), HX(), HY() + 90 * U(), { size: 430 * U(), wt: 800, font: 'display', c: C.white, track: -.05 }); M.text('pings before lunch', HX(), HY() + 196 * U(), { size: 88 * U(), wt: 700, font: 'display', c: C.ink }); });
  });
  const kx = HX() + TH() * .36;
  if (t > click) M.irisBands(kx, HY(), t, click + .06, .5, [C.blue], () => M.fill(C.bone), .07);
  pile(t);
}
function theSwitch(t) {
  if (t < EV.toggle) return; const { click } = EV, u = U(), b = boxes(), k = spring(t, EV.toggle, 2.2, .52), p = prog(t, click, click + .24, 'inOut'), m = prog(t, EV.morph, EV.morph + .55, 'inOut');
  const z = lerp(1, DIVE() / (u * 1.02), prog(t, EV.dive, EV.phone, 'sine')), [x, y, w, h, r] = M.morphBox(b.sw, b.card, m), s = k * z * (1 - .07 * M.inout(t, click - .1, click, click + .03, click + .3)) * (1 + .1 * Math.sin(Math.PI * clamp((t - click) / .3)));
  M.at(x, y, { s }, () => {
    if (m > 0) M.shadowed(() => M.rr(-w / 2, -h / 2, w, h, r, M.mixc(C.blue, '#ffffff', m)), { y: 26 * u, blur: 70 * u, a: .15 * m, c: '#3a2a18' }); else M.shadowed(() => M.rr(-w / 2, -h / 2, w, h, r, M.mixc(C.ink, C.blue, p)), { y: 40 * u, blur: 90 * u, a: .34 * (1 - p), c: '#4a0f00' });
    const st = Math.sin(Math.PI * p) * TH() * .2, kr = lerp(TH() * .405, 54 * u * 1.02, m), kx = lerp(lerp(-TH() * .36, TH() * .36, p), -304 * u * 1.02, m);
    M.rr(kx - kr - st / 2, -kr, kr * 2 + st, kr * 2, kr, M.mixc('#ffffff', C.blue, m)); M.disc(kx, 0, kr * .42 * prog(t, EV.morph + .2, EV.morph + .6, 'back'), C.white);
    M.group(() => { ctx().scale(u * 1.02, u * 1.02); digest(prog(t, EV.morph + .36, EV.morph + .62)); });
  });
  M.ripple(t, click, HX(), HY(), 760 * u, '#ffffff', 10, 2);
  M.kinetic('Hush.', HX(), HY() - 250 * u, t, { in: EV.word, out: 5.25, size: 230 * u, wt: 800, font: 'display', c: C.ink, step: .045, dur: .7 });
  M.cursor(t, [[2.7, M.W * .84, M.H * .93], [3.36, HX() + 70 * u, HY() + 40 * u], [3.85, HX() + 70 * u, HY() + 40 * u], [4.5, M.W * .8, M.H * 1.1]], [click], { s: 2.7 * u, out: 4.3, arc: 90 });
}
const ctx = () => M.ctx;

// ── 6-9  pull back: the card was on a phone
let st, phone;
const TW = 900, CARD = .86 * TW / DW;
const ROWS = [['Sam', 'Contract is signed'], ['Builds', 'Version 2 is live'], ['Priya', 'Needs a yes by Friday']];
function screen(t, w, h) {
  M.fill(C.bone); const a = prog(t, EV.phone + .12, EV.phone + .6);
  M.alpha(a, () => { M.text('5:00', w / 2, h * .235, { size: 236, wt: 640, c: C.ink, ui: true }); M.text('Tuesday 14 May', w / 2, h * .112 + (1 - a) * 20, { size: 42, wt: 560, c: '#7d7168', ui: true }); });
  const up = 250 * prog(t, EV.phone + .1, EV.phone + 1.15, 'inOut'); M.ctx.translate(0, -up);
  M.at(w / 2, h / 2, { s: CARD }, () => { M.card(-DW / 2, -DH / 2, DW, DH, 52, '#ffffff', { y: 26, blur: 70, a: .15, c: '#3a2a18' }); icon(-304, 0, 54); digest(); });
  ROWS.forEach(([who, what], i) => { const e = EV.rows[i], p = spring(t, e - .5, 2.4, .62); if (t < e - .5) return; const y = h / 2 + 238 + i * 172;
    M.at(w / 2, y + (1 - p) * 130, { a: clamp((t - e + .5) * 7), s: .9 + .1 * p }, () => { M.card(-387, -76, 774, 152, 42, '#ffffff', { y: 14, blur: 40, a: .1, c: '#3a2a18' }); M.text(who, -346, -10, { size: 32, wt: 560, c: '#94887e', align: 'left', ui: true }); M.text(what, -346, 40, { size: 44, wt: 640, c: C.ink, align: 'left', ui: true });
      const c = spring(t, e, 2.8, .5); M.disc(316, 0, 36, '#ece5da'); M.disc(316, 0, 36 * c, C.blue); M.check(316, 0, 42, prog(t, e + .06, e + .3), '#fff', .15); }); });
}
function phoneShot(t) {
  const wide = M.W > M.H, u = U(), t0 = EV.phone; M.fill(C.bone);
  const p = prog(t, t0, t0 + 1.15, 'inOut'), drift = t - t0, ppu0 = DIVE() * DW / (phone.screenW * .86), ppu1 = M.pick({ wide: 455, feed: 640, square: 460, vertical: 780 }) * u;
  // interpolate in log scale: a pull-back at constant perceived speed
  const ppu = Math.exp(lerp(Math.log(ppu0), Math.log(ppu1), p)) * (1 + .035 * drift * p / 2), end = prog(t, EV.flood - .1, EV.flood + .45, 'in');
  phone.paint((w, h) => screen(t, w, h));
  phone.pose({ x: 0, y: 0, rx: -.1 * p + .02 * Math.sin(drift * 1.3) * p, ry: p * keys(t, [[t0, -.2], [t0 + 1.2, -.52], [EV.flood + .4, -.16, 'sine']]), rz: p * keys(t, [[t0, 0], [t0 + 1.2, .085], [EV.flood + .5, .02, 'sine']]) });
  const ox = wide ? .27 * M.W * p : 0, oy = wide ? 0 : (380 * u + ppu1 - M.H / 2) * p, dist = st.distFor(ppu, 24, phone.screenZ);
  st.draw({ dist, ox, oy, shadow: { a: .3 * p, y: 80 * u, blur: 120 * u, c: '#4a3520' } });
  const o = { size: (wide ? 148 : 142) * u, wt: 780, font: 'display', c: C.ink, align: wide ? 'left' : 'center', out: EV.flood - .1, by: 'word', step: .09 };
  M.kinetic('One digest.', wide ? M.W * .085 : HX(), wide ? HY() - 10 * u : 176 * u, t, { ...o, in: t0 + .72 }); M.kinetic('At five.', wide ? M.W * .085 : HX(), wide ? HY() + 140 * u : 314 * u, t, { ...o, in: t0 + .98, c: C.blue });
  // the last check floods the frame
  if (t > EV.flood) { const r = phone.screenW / TW, [x, y] = st.project(316 * r, (250 - 238 - 2 * 172) * r, phone.screenZ, phone.group); M.disc(x, y, 36 * r * ppu + Math.hypot(M.W, M.H) * prog(t, EV.flood, EV.flood + .5, 'inOut'), C.blue); }
}

// ── 9-13.8  147 → 1, and the one becomes the logo
const dots = () => { const cols = M.W > M.H ? 21 : 13, g = M.W / (cols + 1), rows = Math.ceil(147 / cols); return Array.from({ length: 147 }, (_, i) => ({ x: g * (i % cols + 1), y: M.H / 2 + (Math.floor(i / cols) - (rows - 1) / 2) * Math.min(g, M.H / (rows + .4)), o: hash(i, 11) })); };
let grid;
function count(t) {
  const u = U(), wide = M.W > M.H; M.fill(C.blue); const f = prog(t, EV.fall, EV.one, 'inOut'), v = lerp(147, 1, f), gone = prog(t, EV.logo, EV.logo + .4, 'in');
  grid.forEach((d, i) => { const e = EV.fall + .1 + d.o * .85, x = t - e, inn = prog(t, EV.flood + .3 + Math.hypot(d.x - HX(), d.y - HY()) / 3200, EV.flood + .75 + Math.hypot(d.x - HX(), d.y - HY()) / 3200, 'back'); if (i === 146 || inn <= 0) return; const y = d.y + (x > 0 ? -170 * x + 2900 * x * x : 0) * u; if (y < M.H + 30) M.disc(d.x + (x > 0 ? signed(i, 6) * 190 * x : 0), y, 15 * u * inn, M.mixc(C.blue, '#ffffff', .24)); });
  const hit = kick(t, EV.one, 7);
  M.camera({ zoom: 1 + .05 * hit, shake: 16 * hit, t }, () => M.at(HX(), HY(), { a: (1 - gone) * clamp((t - EV.flood - .3) * 9), s: (1 - .25 * gone) * (.55 + .45 * spring(t, EV.flood + .3, 2.4, .6)) }, () => {
    const one = prog(t, EV.one, EV.one + .3); M.odometer(v, 0, 175 * u, { size: (560 + 130 * f) * u, wt: 800, font: 'display', c: C.white, track: -.04 });
    M.kinetic('interruptions', 0, 312 * u, t, { in: EV.flood + .34, out: EV.fall + .3, size: 104 * u, wt: 700, font: 'display', c: C.white, step: .012 }); M.kinetic('interruption', 0, 312 * u, t, { in: EV.one - .12, size: 104 * u, wt: 700, font: 'display', c: C.white, step: .012, dur: .4 });
  }));
  // last dot → knob → logo; a slow push keeps the end card alive
  M.ctx.translate(HX(), HY()); const live = 1 + .035 * prog(t, EV.logo + .5, 13.8, 'linear'); M.ctx.scale(live, live); M.ctx.translate(-HX(), -HY());
  const lh = (wide ? 214 : 176) * u, ws = (wide ? 330 : 272) * u, lw = lh * 1.72, gap = 48 * u, ww = M.measure('Hush', { size: ws, wt: 800, font: 'display' }), x0 = HX() - (lw + gap + ww) / 2, cy = HY() - 50 * u, k = prog(t, EV.logo + .05, EV.logo + .5, 'inOut'), on = prog(t, EV.logo + .62, EV.logo + .84, 'inOut');
  const track = spring(t, EV.logo + .3, 2.4, .6), cx = x0 + lw / 2, from = [HX(), HY() + 400 * u], to = [cx - lh * .36, cy], [px, py] = M.arcPath(from, to, k, -160 * u), kx = px + lh * .72 * on, st2 = Math.sin(Math.PI * on) * lh * .2;
  if (t > EV.logo + .3) M.at(cx, cy, { s: track }, () => M.rr(-lw / 2, -lh / 2, lw, lh, lh / 2, M.mixc('#1c3bbd', C.hot, on)));
  const r = lerp(22 * u * prog(t, EV.flood + .5, EV.flood + .9, 'back') * (1 + .5 * hit), lh * .405, k); M.rr(kx - r - st2 / 2, py - r, 2 * r + st2, 2 * r, r, C.white);
  M.kinetic('Hush', x0 + lw + gap, cy + ws * .345, t, { in: EV.logo + .5, size: ws, wt: 800, font: 'display', c: C.white, align: 'left', step: .05, dur: .7 });
  M.kinetic('Hear it once. At five.', HX(), cy + 235 * u, t, { in: EV.logo + .95, size: 74 * u, wt: 560, c: '#dfe6ff', by: 'word', step: .06, track: -.03 });
}

const cues = [
  ...Array.from({ length: 17 }, (_, i) => [.05 + 1.6 * ((i + 1) / 18) ** .8, i % 3 ? 'pop' : 'buzz', { gain: .5, pan: signed(i) * .7, pitch: i % 5 * 2 }]),
  ...Array.from({ length: 11 }, (_, i) => [EV.bury + i * .068, 'tap', { gain: .8, pan: signed(i, 2) * .6, pitch: i }]), [2.5, 'riser', { gain: .8 }], [EV.toggle, 'hit', { gain: .9 }],
  [3.05, 'swipe', { gain: .4 }], [EV.click, 'switch', { gain: 1.6 }], [4.05, 'suck', { gain: 1 }], [4.12, 'boom', { gain: .55 }], [EV.word + .1, 'ding', { gain: .7 }], [5.08, 'swipe', { gain: .5 }], [5.3, 'ping', { gain: .5 }], [6.55, 'bigwhoosh', { gain: .9 }],
  ...EV.rows.map((t, i) => [t, 'ding', { gain: .75, pitch: [0, 4, 7][i] }]), [EV.flood + .28, 'bigwhoosh', { gain: .9 }], ...Array.from({ length: 20 }, (_, i) => [EV.fall + .16 + i * .04, 'tick', { gain: .9, pitch: 12 - i }]), [EV.one, 'hit', { gain: 1.1 }], [EV.logo + .3, 'whoosh', { gain: .6 }], [EV.logo + .72, 'switch', { gain: 1.4 }], [EV.logo + .84, 'success', { gain: .8 }],
];

export default {
  name: 'Hush', format: 'feed', duration: 13.8, palette: { bg: C.hot }, grain: .05,
  sound: { bpm: 120, root: 45, mode: 'major', style: 'house', seed: 11, cues, sections: [{ at: 0, drums: 1, bass: 1, chords: .5, lead: .7 }, { at: 3, drums: .5, bass: .6, chords: .5, lead: .6, muffle: .7 }, { at: 3.5, drums: 0, bass: 0, chords: 0, lead: 0 }, { at: 5, drums: 0, bass: 0, chords: .8, lead: .4 }, { at: 7, drums: .8, bass: .8, chords: .9, lead: .4 }, { at: 9, drums: 1, bass: 1, chords: 1, lead: .8 }, { at: 11, drums: .9, bass: .9, chords: 1, lead: .6 }, { at: 13, drums: 0, bass: 0, chords: 0, lead: 0 }] },
  init() { cards = slots(); grid = dots(); st = new Stage({ tint: '#e8d9c4' }); phone = st.phone(TW); },
  shots: [
    { name: 'flood', at: [0, EV.phone], draw: flood }, { name: 'switch', at: [EV.toggle, EV.phone], draw: theSwitch },
    { name: 'phone', at: [EV.phone, EV.flood + .46], samples: 4, draw: phoneShot }, { name: 'count', at: [EV.flood + .42, 13.8], draw: count },
  ],
};
