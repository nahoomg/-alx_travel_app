// Nudge: a 13 s character film for an invented invoicing app. Worked example of the toon kit.
// Idea: he waits for a payment so long that he grows a beard. The app asks for him; the beard falls off.
// Carried object: the coin. It rains, one lands, and it becomes the dot of the logo.
import * as M from 'x-motion';
import { ToonStage, Toon, coin, sheet, handset, ball, THREE } from 'x-motion/toons';
const { prog, spring, lerp, keys, kick, hash, signed, clamp, inout } = M;

const C = { sky: '#ffcf8f', night: '#27316b', ink: '#1d1730', green: '#12b76a', gold: '#ffb91f', white: '#ffffff', cream: '#fff6e8' };
const EV = { send: 1.25, wait: 2, days: [2.5, 5.2], buzz: 5.5, dive: 6.1, chat: 6.6, msg: [6.75, 7.25, 7.75], paid: 8.5, rain: 9, land: 9.55, logo: 10.6 };
const SCRIPT = M.parseCaptions(`
-1 *Sent* the invoice.
1.5 -
2 So he waited.
3.2 And waited.
4.2 And *waited.*
5.45 -
9.15 *Paid.*
10.5 -`);
const DIVE = M.bez(.5, 0, .85, .55), CS = () => Math.min(M.W / 600, M.H / 745);   // CS: chat scale, shared by both sides of the match cut
let st, leo, paper, phone, coins, floorBeard;

function street(t) {
  const days = prog(t, ...EV.days, 'sine') * 3, turn = days * Math.PI * 2, night = t < EV.days[0] ? 0 : clamp(.5 - .75 * Math.cos(turn)) * (t < EV.days[1] ? 1 : 0);
  st.light({ night, sun: -.7 + turn, power: 1 });
  const wait = prog(t, ...EV.days, 'linear'), up = inout(t, .15, .5, EV.send + .05, EV.send + .4, 'back', 'move'), throwing = prog(t, EV.send - .1, EV.send + .12, 'in');
  const d = prog(t, EV.dive, EV.chat, DIVE), grab = prog(t, EV.buzz + .05, EV.buzz + .4, 'back'), jolt = kick(t, EV.buzz, 6) * (t > EV.buzz ? 1 : 0), sag = prog(t, 2.6, 4.8, 'inOut') * (1 - grab);
  leo.beard(prog(t, 2.6, 5.1, 'sine')); leo.beardGroupVisible(true);
  leo.pose({ t, z: 0, yaw: .12 * (1 - wait) - .28 * prog(t, 2.1, 2.6, 'inOut') * (1 - grab), squash: 1 - .1 * sag + .1 * jolt - .1 * inout(t, EV.send - .3, EV.send - .1, EV.send - .1, EV.send + .1), lean: .1 * sag, tilt: .03 * signed(Math.floor(wait * 9)) * sag,
    mood: t < 2 ? ['happy', 'thrilled', up] : t < 3.4 ? ['happy', 'worried', prog(t, 2.3, 3, 'move')] : t < EV.buzz ? ['worried', 'tired', prog(t, 3.6, 4.4, 'move')] : ['tired', 'shocked', prog(t, EV.buzz, EV.buzz + .15)],
    look: t < 2 ? [lerp(.2, .9, prog(t, EV.send, EV.send + .3)), .5 * up] : t < EV.buzz ? [keys(t, [[2.2, .9], [3, -.9, 'inOut'], [3.8, .9, 'inOut'], [4.5, 0, 'inOut']]), -.2 - .5 * sag] : [.5, -.3 * grab],
    r: t < 2.2 ? ['rest', 'up', up * (1 - .3 * throwing)] : ['rest', [.86, .06, .62], grab], l: t < 3 ? 'rest' : ['rest', 'hips', prog(t, 3, 3.5) * (1 - grab)] });
  // the invoice leaves on an arc
  const fly = prog(t, EV.send, EV.send + .75, 'in'); paper.group.visible = t < EV.send + .75;
  if (t < EV.send) leo.hold(paper.group, 1, [.04, .42, .02], [-.05, -.15, .06 * Math.sin(t * 9)]);
  else { if (paper.group.parent !== st.scene) st.scene.add(paper.group); paper.group.position.set(1 + 4.6 * fly, 2.75 + .9 * Math.sin(fly * 2.4), .1 - 2 * fly); paper.group.rotation.set(-.2 - fly * 2, fly * 5, .3 - fly * 2); }
  phone.group.visible = t > EV.buzz - .1; const sh = t > EV.buzz && t < EV.dive ? Math.sin(t * 130) * .035 * (1 - grab * .6) : 0; leo.hold(phone.group, 1, [-.02, .3, .17], [-.12 * (1 - d), -.3 * grab * (1 - d), (sh + .06) * (1 - d)]); phone.paint((w, h) => chat(t, w, h, 0));
  coins.forEach(c => c.visible = false); floorBeard.visible = false;
  // one slow push while he waits, then a dive into the phone
  const wide = M.W > M.H, D = wide ? .8 : M.H / M.W > 1.5 ? 1.32 : 1; st.scene.updateMatrixWorld(true); const p = phone.group.getWorldPosition(new THREE.Vector3()), n = phone.group.getWorldDirection(new THREE.Vector3());
  const dist = M.H / (600 * CS() / phone.w) / 2 / Math.tan(16 * Math.PI / 180) + phone.z, end = [p.x + n.x * dist, p.y + n.y * dist, p.z + n.z * dist], z = keys(t, [[0, 5.4], [.6, 6.6, 'out'], [2.2, 6.9, 'sine'], [5.3, 5.2, 'sine'], [EV.dive, 5, 'sine']]) * D, a = [lerp(-.9, .5, prog(t, 0, 5.4, 'sine')), 1.55 - .1 * wait, z], b = [.08, keys(t, [[0, 1.2], [2, 1.2], [3, 1.0, 'sine'], [5.3, .82, 'sine'], [5.9, .95, 'move']]), 0], mixv = (u, v) => u.map((x, i) => lerp(x, v[i], d));
  st.shot(mixv(a, end), mixv(b, [p.x, p.y, p.z]), 32, .02 * signed(Math.floor(t * 30)) * jolt); st.draw();
  M.captions(SCRIPT, t, { y: M.H * .92, size: 128 * M.S, accent: C.gold, ink: C.ink });
}

// one drawing for the phone in his hand and for the full frame, in a 600-wide space
const MSG = ['Hi! Invoice #204 is ready.', 'Quick nudge on #204.', 'Still here. Still polite.'];
function chat(t, w, h, full) {
  const k = w / 600; M.fill(C.cream); M.group(() => { M.ctx.scale(k, k); const H = h / k, top = H / 2 - 305;
    M.text('Nudge', 300, top, { size: 58, wt: 760, font: 'display', c: C.ink, ui: true }); M.text('is asking for you', 300, top + 46, { size: 31, wt: 500, c: '#8d8398', ui: true });
    MSG.forEach((s, i) => { const p = spring(t, EV.msg[i] - .05, 3, .58), y = top + 128 + i * 132; if (p > 0) M.at(560, y + 50, { s: Math.max(0, p) }, () => { M.rr(-490, -50, 490, 104, 36, C.ink); M.text(s, -245, 14, { size: 37, wt: 560, c: C.white, ui: true }); }); });
    const q = spring(t, EV.paid - .04, 3, .5); if (q > 0) M.at(40, top + 584, { s: q }, () => { M.rr(0, -62, 330, 124, 44, C.green); M.text('Paid!', 116, 22, { size: 62, wt: 760, c: C.white, ui: true }); M.disc(268, 0, 34, C.white); M.check(268, 0, 42, prog(t, EV.paid + .05, EV.paid + .28), C.green, .17); });
  });
}
function chatFull(t) {
  const out = prog(t, EV.rain - .22, EV.rain + .16, 'inOut'), s = CS(), z = 1 + .008 * (t - EV.chat) + .025 * kick(t, EV.paid, 8);
  M.group(() => { M.ctx.translate(0, -out * M.H * 1.1); M.ctx.beginPath(); M.ctx.rect(0, 0, M.W, M.H * 1.1); M.ctx.clip(); M.ctx.fillStyle = C.cream; M.ctx.fillRect(0, 0, M.W, M.H); M.camera({ zoom: z }, () => { M.ctx.translate(M.W / 2 - 300 * s, 0); chat(t, 600 * s, M.H, 1); }); M.ctx.fillStyle = C.green; M.ctx.fillRect(-10, M.H, M.W + 20, M.H * .1); });
}

function party(t) {
  st.light({ night: 0, sun: -.7 }); const j = t - EV.rain, hop = j < 0 ? 0 : Math.abs(Math.sin(j * Math.PI / .5)) * .75 * Math.exp(-Math.max(0, j - 1) * 1.6), land = Math.exp(-((((j + .06) % .5) / .07) ** 2)), drop = prog(t, EV.rain + .12, EV.rain + .5, 'in');
  leo.beard(1); leo.beardGroupVisible(drop <= 0); floorBeard.visible = drop > 0; floorBeard.position.set(.0 + .1 * drop, lerp(1.42, .03, drop), lerp(.62, 1.05, drop)); floorBeard.rotation.x = -1.35 * drop;
  leo.pose({ t, yaw: .5 * Math.sin(j * 3.4) * clamp(1.6 - j), jump: hop, squash: 1 + .12 * hop - .16 * land * (j < 1.4 ? 1 : 0), mood: ['shocked', 'thrilled', prog(t, EV.rain + .1, EV.rain + .3)], look: [0, .35], l: ['rest', 'up', prog(t, EV.rain, EV.rain + .25)], r: ['rest', 'up', prog(t, EV.rain, EV.rain + .25)] });
  paper.group.visible = phone.group.visible = false;
  coins.forEach((c, i) => { const hero = i === 0, a = i * 2.4, r = (1 + 2.1 * hash(i, 2)) * (Math.sin(a) > 0 && Math.abs(Math.cos(a)) < .62 ? -1 : 1), e = hero ? EV.land : EV.rain + .1 + hash(i, 1) * 1.1, x = t - e, y0 = .07 + .02 * (i % 3), fall = x < 0 ? 9 * x * x : Math.abs(Math.sin(x * 7)) * .5 * Math.exp(-x * 5), flat = clamp(x * 3 + .3); c.visible = x > -.62; const lie = hero ? 0 : prog(t, e, e + .3); c.position.set(hero ? 1.15 : Math.cos(a) * r, (hero ? .42 : lerp(.28, y0, lie)) + fall, hero ? 1 : Math.sin(a) * r * .8 - .4); c.rotation.set(hero ? 0 : -Math.PI / 2 * lie + (x < 0 ? x * 7 : 0), hero ? x * 5 : a + (x < 0 ? x * 5 : 0), 0); c.scale.setScalar(hero ? 1.35 : 1); });
  const wide = M.W > M.H; st.shot([.5 - .5 * prog(t, EV.rain, EV.logo, 'sine'), 1.2 + .3 * prog(t, EV.rain, EV.rain + .8), (wide ? 6 : M.H / M.W > 1.5 ? 9.6 : 7.6) + .5 * prog(t, EV.rain, EV.logo + .4, 'out')], [0, wide ? 1.15 : 1.18, 0], 32); st.draw();
  M.captions(SCRIPT, t, { y: M.H * (wide ? .93 : .925), size: 200 * M.S, accent: C.white, ink: C.green });
}
function end(t) {
  const u = M.S, [cx0, cy0] = st.project([0, 0, 0], coins[0]), open = prog(t, EV.logo - .25, EV.logo + .3, 'inOut'), size = M.pick({ wide: 330, feed: 262 }) * u, w = M.measure('Nudge', { size, wt: 800, font: 'display' }), r = size * .115, x0 = M.W / 2 - (w + r * 3) / 2, y = M.H / 2 + 40 * u;
  M.disc(cx0, cy0, Math.hypot(M.W, M.H) * open, C.gold); if (open <= 0) return;
  const k = prog(t, EV.logo + .1, EV.logo + .62, 'inOut'), bounce = t > EV.logo + .62 ? Math.abs(Math.sin((t - EV.logo - .62) * 9)) * 70 * u * Math.exp(-(t - EV.logo - .62) * 5) : 0, [dx, dy] = M.arcPath([cx0, cy0], [x0 + w + r * 2, y - r], k, -260 * u);
  M.camera({ zoom: 1 + .03 * prog(t, EV.logo, 13.2, 'linear') }, () => { M.kinetic('Nudge', x0, y, t, { in: EV.logo + .22, size, wt: 800, font: 'display', c: C.ink, align: 'left', step: .045, style: 'spring' }); M.disc(dx, dy - bounce, lerp(90 * u, r, k) * open, C.green); M.kinetic('Asks nicely. Until you’re paid.', M.W / 2, y + 150 * u, t, { in: EV.logo + .42, size: 68 * u, wt: 600, c: C.ink, by: 'word', step: .045, maxW: M.W * .86 }); });
}
export default {
  name: 'Nudge', format: 'feed', duration: 13.2, palette: { bg: C.sky }, grain: .03,
  sound: { bpm: 120, root: 43, mode: 'major', style: 'house', seed: 4,
    sections: [{ at: 0, drums: .5, bass: .8, chords: .7, lead: .4 }, { at: 2, drums: .12, bass: .55, chords: .35, lead: .25 }, { at: 4.5, drums: 0, bass: 0, chords: .35, lead: 0, muffle: .6 }, { at: 5.5, drums: 0, bass: 0, chords: 0, lead: 0 }, { at: 6.5, drums: .5, bass: .7, chords: .5, lead: .3 }, { at: 8.5, drums: 0, bass: 0, chords: 0, lead: 0 }, { at: 9, drums: 1, bass: 1, chords: 1, lead: .8 }, { at: 12.5, drums: 0, bass: 0, chords: 0, lead: 0 }],
    cues: [[.2, 'pop', { gain: .8 }], [EV.send + .15, 'whoosh', { gain: .9, pan: .5 }], ...Array.from({ length: 14 }, (_, i) => [2.55 + i * .19, 'tick', { gain: .9, pitch: i % 2 ? -3 : 0 }]), ...[0, 1, 2].map(i => [2.95 + i * .87, 'swipe', { gain: .35, pan: i - 1 }]), [EV.buzz, 'buzz', { gain: 1.3, pan: .3 }], [EV.buzz + .3, 'buzz', { gain: 1.2, pan: .3 }], [EV.chat - .1, 'whoosh', { gain: .9 }], ...EV.msg.map((t, i) => [t, 'pop', { gain: .9, pitch: i * 3 }]), [EV.paid, 'success', { gain: 1 }], [EV.rain, 'bigwhoosh', { gain: .6 }], [EV.rain + .5, 'hit', { gain: .7 }],
      ...Array.from({ length: 12 }, (_, i) => [EV.rain + .1 + hash(i + 1, 1) * 1.1, 'ping', { gain: .45, pan: signed(i) * .7, pitch: i % 4 * 2 }]), [EV.land, 'ding', { gain: .7 }], [EV.logo + .1, 'bigwhoosh', { gain: .6 }], [EV.logo + .62, 'tap', { gain: 1 }], [EV.logo + .97, 'tap', { gain: .5 }], [EV.logo + .7, 'shimmer', { gain: .7 }]] },
  init() {
    st = new ToonStage({ day: C.sky, night: C.night }); leo = new Toon(st, { color: '#ff5f38', extras: ['beard', 'tuft'], shoes: C.ink, beard: '#5b3020' }); leo.beardGroupVisible = v => { if (!v) leo.extra.beard.forEach(b => b.g.visible = false); };
    paper = sheet(st, .78, .98, 512); paper.paint((w, h) => { M.fill('#ffffff'); M.text('INVOICE', w / 2, 118, { size: 86, wt: 800, c: C.ink }); for (let i = 0; i < 3; i++) { M.rr(56, 190 + i * 74, 250 - i * 40, 26, 13, '#d9d3e3'); M.rr(w - 156, 190 + i * 74, 100, 26, 13, '#d9d3e3'); } M.rr(56, h - 190, w - 112, 120, 30, C.green); M.text('#204', w / 2, h - 106, { size: 74, wt: 760, c: '#fff' }); });
    phone = handset(st, .92, 600); coins = Array.from({ length: 30 }, () => coin(st, .24));
    floorBeard = new THREE.Group(); for (let i = 0; i < 40; i++) ball(floorBeard, '#5b3020', signed(i, 1) * .42, -.3 * hash(i, 2), .08 * signed(i, 3), .085, .2, .075); st.scene.add(floorBeard);
  },
  shots: [{ name: 'wait', at: [0, EV.chat], samples: 3, draw: street }, { name: 'party', at: [EV.rain - .25, EV.logo + .35], samples: 3, draw: party }, { name: 'chat', at: [EV.chat, EV.rain + .2], draw: chatFull }, { name: 'end', at: [EV.logo - .25, 13.2], samples: 4, draw: end }],
};
