// Starter: three connected beats on a 7 s timeline. Replace the content, palette, type and idea; keep the structure.
// The one rule: draw(t) is a pure function of time. Run `film.mjs sheet .` after every change and look at it.
import * as M from 'x-motion';
const { prog, spring, lerp, kick } = M;

const C = { bg: '#dfe8d8', ink: '#13261c', main: '#1f7a4d', pop: '#ffb700', white: '#ffffff' };   // from the product's own brand
const EV = { press: 1.5, open: 1.6, result: 3, end: 5 };                                          // every moment lives here, on the beat grid

function hook(t) {                                    // 0-1.6: the claim, readable by 0.5 s, and the thing you press
  M.fill(C.bg); const u = M.S, cx = M.W / 2, cy = M.H / 2;
  M.kinetic('Say the\none thing', cx, cy - 190 * u, t, { in: -.25, out: EV.press + .05, size: 190 * u, wt: 780, font: 'display', c: C.ink, step: .02, maxW: M.W * .86 });
  const press = M.inout(t, EV.press - .1, EV.press, EV.press + .02, EV.press + .2, 'move', 'move');
  M.at(cx, cy + 210 * u, { s: spring(t, .15, 2.4, .6) }, () => M.button(0, 0, 540 * u, 160 * u, 'Do it', { bg: C.main, press, size: 66 * u }));
  M.cursor(t, [[.5, M.W * .8, M.H * .95], [1.35, cx + 90 * u, cy + 225 * u]], [EV.press], { s: 2.4 * u, out: EV.press + .3 });
}
function result(t) {                                  // the button opens into the product; put a real screenshot here
  if (t < EV.open) return; const u = M.S, cx = M.W / 2, cy = M.H / 2, p = prog(t, EV.open, EV.open + .6, 'inOut');
  const [x, y, w, h, r] = M.morphBox([cx, cy + 210 * u, 540 * u, 160 * u, 80 * u], [cx, cy, M.W * 1.05, M.H * 1.05, 0], p);
  M.clip(() => M.ctx.roundRect(x - w / 2, y - h / 2, w, h, r), () => {
    M.fill(C.main); const k = kick(t, EV.result + .9, 7);
    M.camera({ zoom: 1 + .04 * k + .012 * (t - EV.open) }, () => {
      M.odometer(lerp(0, 100, prog(t, EV.open + .5, EV.result + .9, 'soft')), cx, cy + 120 * u, { size: 350 * u, wt: 800, font: 'display', c: C.white, suffix: '%' });
      M.kinetic('show the proof', cx, cy + 260 * u, t, { in: EV.open + .55, size: 92 * u, wt: 640, c: C.pop, by: 'word', step: .07 });
    });
  });
  // M.image('shot', x, y, w, h, { r: 24, focus: [.5, lerp(.2, .7, p)], zoom: 1.4 });     a screenshot, pushing in on a detail
  // M.footage('demo', t - EV.open, x, y, w, h, { r: 24 });                               a screen recording (film.mjs clip)
}
function end(t) {                                     // name and one line, still for 1.5 s
  if (t < EV.end - .4) return; const u = M.S, cx = M.W / 2, cy = M.H / 2; M.slabs(t, EV.end - .4, .7, [C.pop, C.white, C.bg]);
  M.kinetic('Product', cx, cy + 40 * u, t, { in: EV.end + .05, size: 250 * u, wt: 800, font: 'display', c: C.ink, maxW: M.W * .84, step: .035 });
  M.kinetic('One line people repeat.', cx, cy + 170 * u, t, { in: EV.end + .3, size: 72 * u, wt: 560, c: C.main, by: 'word', step: .05, maxW: M.W * .84 });
}
export default {
  name: 'Starter', format: 'feed', duration: 7, palette: { bg: C.bg }, assets: {},     // assets: { shot: 'assets/shot.png', demo: 'assets/demo/' }
  sound: { bpm: 120, root: 43, mode: 'major', style: 'house', sections: [{ at: 0, drums: .6, bass: .6, chords: .5, lead: 0 }, { at: 2, drums: 1, bass: 1, chords: 1, lead: .5 }, { at: 6, drums: 0, bass: 0, chords: 0, lead: 0 }],
    cues: [[EV.press, 'click'], [EV.open + .3, 'whoosh'], [EV.result + .9, 'hit'], [EV.end, 'bigwhoosh'], [EV.end + .4, 'success']] },
  shots: [{ name: 'hook', at: [0, 2.3], draw: hook }, { name: 'result', at: [EV.open, 5.5], draw: result }, { name: 'end', at: [EV.end - .4, 7], draw: end }],
};
