// motion.js: the 2D core. Every frame is a pure function of time.
// Compose in design pixels (W x H, set by the film's format). Never use Math.random, Date or timers.

// ───────────────────────────────────────────────────────────── maths and time
export const TAU = Math.PI * 2, { sin, cos, PI, abs, min, max, floor, hypot, exp, pow, sqrt, round } = Math;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const remap = (x, a, b, c, d) => lerp(c, d, clamp((x - a) / (b - a)));

/** cubic-bezier easing, same numbers as CSS or an After Effects speed graph */
export function bez(x1, y1, x2, y2) {
  const f = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return x => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 22; i++) { f(x1, x2, t) < x ? lo = t : hi = t; t = (lo + hi) / 2; }
    return f(y1, y2, t);
  };
}
export const ease = {
  linear: x => x,
  out: bez(.16, 1, .3, 1),          // hard arrival, the default entrance
  soft: bez(.22, 1, .36, 1),        // calmer arrival
  in: bez(.7, 0, .84, 0),           // exits, speed ramps into a cut
  inOut: bez(.83, 0, .17, 1),       // the pro travel curve: slow, very fast, slow
  move: bez(.65, 0, .35, 1),        // gentler travel
  sine: x => .5 - .5 * cos(PI * x),
  back: bez(.34, 1.56, .64, 1),     // one small overshoot
};
const E = e => typeof e === 'function' ? e : ease[e] || ease.out;
/** 0 before a, 1 after b, eased between */
export const prog = (t, a, b, e = 'out') => E(e)(clamp((t - a) / (b - a)));
/** in at [a,b], out at [c,d]: 0→1→0 */
export const inout = (t, a, b, c, d, ei = 'out', eo = 'in') => prog(t, a, b, ei) * (1 - prog(t, c, d, eo));
/** real damped spring from 0 to 1 starting at t0. freq in Hz, damp <1 overshoots */
export function spring(t, t0, freq = 2.4, damp = .55) {
  const x = t - t0; if (x <= 0) return 0;
  const w = TAU * freq, wd = w * sqrt(max(1e-4, 1 - damp * damp));
  return 1 - exp(-damp * w * x) * (cos(wd * x) + damp * w / wd * sin(wd * x));
}
/** 1 at t0, decaying after: hits, flashes, camera punches */
export const kick = (t, t0, k = 9) => t < t0 ? 0 : exp(-k * (t - t0));
/** keyframes: keys(t, [[0, 10], [1, 50, 'inOut'], [2, 0, 'in']]) — the ease belongs to the span ending there */
export function keys(t, list) {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) if (t < list[i][0]) return lerp(list[i - 1][1], list[i][1], prog(t, list[i - 1][0], list[i][0], list[i][2] || 'inOut'));
  return list.at(-1)[1];
}
export const hash = (n, s = 0) => { let x = sin(n * 127.1 + s * 311.7 + 17.3) * 43758.5453; return x - floor(x); };
export const signed = (n, s = 0) => hash(n, s) * 2 - 1;
export function noise(x, s = 0) { const i = floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(signed(i, s), signed(i + 1, s), u); }
/** point on a curved path a→b that bows by `arc` px. Things that travel follow arcs. */
export function arcPath(a, b, p, arc = 80) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1, k = sin(PI * clamp(p)) * arc;
  return [lerp(a[0], b[0], p) - dy / l * k, lerp(a[1], b[1], p) + dx / l * k];
}

// ───────────────────────────────────────────────────────────── stage
export const FORMATS = { wide: [1920, 1080], feed: [1080, 1350], square: [1080, 1080], vertical: [1080, 1920] };
export let W = 1920, H = 1080, S = 1, ctx, format = 'wide';
let frameCv, outCv, outCtx, scale = 1, grainCv, ledger = [], measuring = false;
/** choose a value by format: pick({ wide: 90, feed: 70 }). Falls back to `feed`, then the first key. */
export const pick = o => o[format] ?? (format === 'vertical' || format === 'square' ? o.feed : undefined) ?? Object.values(o)[0];
export const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: round(w), height: round(h) });
export function setup(fmt, k = 1) {
  if (!FORMATS[fmt]) throw Error('Unknown format ' + fmt);
  format = fmt; [W, H] = FORMATS[fmt]; S = min(W, H) / 1080; scale = k;
  frameCv = canvas(W * k, H * k); ctx = frameCv.getContext('2d', { alpha: false });
  outCv = canvas(W * k, H * k); outCtx = outCv.getContext('2d', { alpha: false });
  grainCv = canvas(512, 512); const g = grainCv.getContext('2d'), d = g.createImageData(512, 512);
  let s = 90210; for (let i = 0; i < d.data.length; i += 4) { s = s * 16807 % 2147483647; const v = s % 256; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0);
  return outCv;
}
/** draw into another canvas with the same helpers: textures for 3D screens, cached layers */
export function paint(cv, w, h, fn) {
  const keep = [ctx, W, H, scale, measuring]; ctx = cv.getContext('2d'); W = w; H = h; scale = cv.width / w; measuring = false;
  ctx.save(); ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.clearRect(0, 0, w, h);
  try { fn(); } finally { ctx.restore(); [ctx, W, H, scale, measuring] = keep; }
  return cv;
}
export const group = fn => { ctx.save(); try { fn(); } finally { ctx.restore(); } };
export const alpha = (a, fn) => { if (a > .002) group(() => { ctx.globalAlpha *= clamp(a); fn(); }); };
/** transform around a point: at(x, y, { s, sx, sy, r, a }, fn) then draw around 0,0 */
export const at = (x, y, o, fn) => alpha(o.a ?? 1, () => { ctx.translate(x, y); if (o.r) ctx.rotate(o.r); ctx.scale((o.s ?? 1) * (o.sx ?? 1), (o.s ?? 1) * (o.sy ?? 1)); fn(); });
/** 2D camera: looks at x,y (world) and puts it mid-frame */
export const camera = ({ x = W / 2, y = H / 2, zoom = 1, r = 0, shake = 0, t = 0 }, fn) => group(() => {
  ctx.translate(W / 2 + noise(t * 23, 1) * shake, H / 2 + noise(t * 23, 2) * shake); ctx.rotate(r + noise(t * 19, 3) * shake * .0004); ctx.scale(zoom, zoom); ctx.translate(-x, -y); fn();
});
export const pxScale = () => { const m = ctx.getTransform(); return hypot(m.a, m.b); };

/** Render the film at time t. samples = motion-blur sub-frames across a 180° shutter. */
export function drawFilm(film, t, samples = 1, fps = 60, shutter = .5) {
  const n = max(1, round(samples)), edges = film.shots.flatMap(s => s.at).concat(0, film.duration), lo = max(...edges.filter(e => e <= t + 1e-6)), hi = min(film.duration, ...edges.filter(e => e > t + 1e-6)) - 1e-4;   // the shutter never spans a cut
  for (let i = 0; i < n; i++) {
    const tt = clamp(t + (n > 1 ? ((i + .5) / n - .5) * shutter / fps : 0), lo, max(lo, hi));
    measuring = i === floor(n / 2); if (measuring) ledger = [];
    ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    fill(film.palette?.bg || '#fff');
    for (const s of film.shots) if (tt >= s.at[0] && tt < s.at[1]) group(() => s.draw(tt, (tt - s.at[0]) / (s.at[1] - s.at[0]), s));
    outCtx.globalAlpha = 1 / (i + 1); outCtx.drawImage(frameCv, 0, 0);
  }
  const g = film.grain ?? .035;
  if (g) { outCtx.save(); outCtx.globalAlpha = g; outCtx.globalCompositeOperation = 'overlay'; const o = floor(hash(floor(t * 24)) * 512), q = floor(hash(floor(t * 24), 5) * 512); outCtx.translate(-o, -q); outCtx.fillStyle = outCtx.createPattern(grainCv, 'repeat'); outCtx.fillRect(o, q, outCv.width, outCv.height); outCtx.restore(); }
  return outCv;
}
export const getLedger = () => ledger;

// ───────────────────────────────────────────────────────────── colour, light, shape
export const rgba = (hex, a = 1) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
export function mixc(a, b, t) { const p = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)), A = p(a), B = p(b); return '#' + A.map((v, i) => round(lerp(v, B[i], clamp(t))).toString(16).padStart(2, '0')).join(''); }
export const fill = c => { ctx.fillStyle = c; ctx.fillRect(-W, -H, W * 3, H * 3); };
export const lin = (x0, y0, x1, y1, ...c) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); c.forEach((k, i) => g.addColorStop(i / (c.length - 1), k)); return g; };
export const rr = (x, y, w, h, r, c) => { ctx.beginPath(); ctx.roundRect(x, y, max(0, w), max(0, h), min(r, w / 2, h / 2)); if (c) { ctx.fillStyle = c; ctx.fill(); } };
export const disc = (x, y, r, c) => { if (r <= 0) return; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); };
export const stroke = (c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'; ctx.stroke(); };
export const clip = (path, fn) => group(() => { ctx.beginPath(); path(); ctx.clip(); fn(); });
/** Layered shadow (contact + ambient): one big blur is what makes UI look cheap. */
export function shadowed(fn, { y = 24, blur = 60, a = .16, c = '#0b0a14' } = {}) {
  const k = pxScale();
  for (const [f, q] of [[1, 1], [.22, .7]]) group(() => { ctx.shadowColor = rgba(c, a * q); ctx.shadowBlur = blur * f * k; ctx.shadowOffsetY = y * f * k; fn(); });
}
export const card = (x, y, w, h, r, c = '#ffffff', sh = {}) => shadowed(() => rr(x, y, w, h, r, c), sh);
/** Soft light. Use it to light something, not as decoration. */
export function light(x, y, r, c, a = 1) { group(() => { ctx.translate(x, y); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); for (let i = 0; i <= 8; i++) { const u = i / 8; g.addColorStop(u, rgba(c, a * (1 - u) ** 2 * (1 + 2 * u))); } ctx.fillStyle = g; ctx.fillRect(-r, -r, 2 * r, 2 * r); }); }
/** Slow gradient ground from 3-5 brand colours */
export function mesh(colors, t = 0, amt = 1) { fill(colors[0]); colors.slice(1).forEach((c, i) => light(W * (.5 + .42 * cos(t * .35 + i * 2.4)), H * (.5 + .42 * sin(t * .28 + i * 1.7)), max(W, H) * .75, c, .8 * amt)); }
/** draw a Path2D or point list on, 0→1 */
export function drawOn(d, p, c, w, len = 2000) {
  if (p <= 0) return; group(() => { if (Array.isArray(d)) { len = 0; d.forEach((q, i) => i && (len += hypot(q[0] - d[i - 1][0], q[1] - d[i - 1][1]))); const P = new Path2D(); d.forEach((q, i) => i ? P.lineTo(...q) : P.moveTo(...q)); d = P; } else d = new Path2D(d);
    ctx.setLineDash([len * clamp(p), len + w * 2]); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'; ctx.stroke(d); });
}
export function check(x, y, s, p, c, w = .17) { group(() => { ctx.translate(x, y); ctx.scale(s, s); drawOn([[-.38, .03], [-.1, .3], [.4, -.27]], p, c, w); }); }

// ───────────────────────────────────────────────────────────── type
export const fonts = { sans: 'Inter Tight', display: 'Bricolage Grotesque', serif: 'Instrument Serif', mono: 'JetBrains Mono' };
const DEF = { size: 64, wt: 620, font: 'sans', c: '#111111', track: null, align: 'center', italic: false, lead: 1.02 };
const setFont = o => { ctx.font = `${o.italic ? 'italic ' : ''}${o.font === 'serif' ? 400 : o.wt} ${o.size}px "${fonts[o.font] || o.font}", "Inter Tight", sans-serif`; ctx.letterSpacing = (o.track ?? (o.font === 'mono' ? 0 : o.font === 'serif' ? -.02 : -.045 * min(1, .45 + o.size / 120))) * o.size + 'px'; ctx.textBaseline = 'alphabetic'; };
export function measure(str, o = {}) { o = { ...DEF, ...o }; let w = 0; group(() => { setFont(o); w = ctx.measureText(str).width; }); return w; }
/** largest size at which every line fits maxW */
export function fit(str, maxW, o = {}) { const base = 100, w = max(...str.split('\n').map(s => measure(s, { ...o, size: base }))); return min(o.max || 1e9, base * maxW / w); }
function log(str, x, y, w, h, o) {
  if (!measuring || !str.trim() || o.quiet) return; const m = ctx.getTransform(), P = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([a, b]) => [(m.a * a + m.c * b + m.e) / scale, (m.b * a + m.d * b + m.f) / scale]);
  const X = P.map(p => p[0]), Y = P.map(p => p[1]);
  ledger.push({ s: str, x: min(...X), y: min(...Y), w: max(...X) - min(...X), h: max(...Y) - min(...Y), a: ctx.globalAlpha * (o.vis ?? 1), px: o.size * hypot(m.a, m.b) / scale, ui: !!o.ui, caption: !!o.caption, bleed: !!o.bleed });
}
/** Static text. y is the baseline. \n makes lines. Options: size wt font c track align italic lead maxW ui bleed quiet */
export function text(str, x, y, o = {}) {
  o = { ...DEF, ...o }; if (o.maxW) o.size = min(o.size, fit(str, o.maxW, o));
  group(() => { setFont(o); ctx.fillStyle = o.c; ctx.textAlign = 'left';
    str.split('\n').forEach((s, i) => { const w = ctx.measureText(s).width, X = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x, Y = y + i * o.size * o.lead; ctx.fillText(s, X, Y); log(s, X, Y - o.size * .74, w, o.size * .78, o); }); });
}
/**
 * Kinetic type. in/out are start times. style: rise | drop | slam | spring | fade | roll | track; by: char | word | line.
 * rise and roll are masked by the line, so letters come from behind an edge. exit: 'up' | 'down' | 'fade' | 'scale'.
 * *word* sets that word in o.accent (colour) and o.accentFont (for example serif italic).
 */
export function kinetic(str, x, y, t, o = {}) {
  o = { ...DEF, in: 0, style: 'rise', by: 'char', step: .028, dur: .62, exit: 'up', ...o }; if (o.maxW) o.size = min(o.size, fit(str.replace(/\*/g, ''), o.maxW, o));
  if (t < o.in) return; const outEnd = o.out == null ? 1e9 : o.out + .34 + .1; if (t > outEnd + 1) return;
  group(() => {
    let n = 0;
    str.split('\n').forEach((line, li) => {
      const Y = y + li * o.size * o.lead, units = [];
      let X = 0, acc = false;
      line.split(/(\*)/).forEach(run => { if (run === '*') { acc = !acc; return; } if (!run) return;
        const so = acc ? { ...o, ...(o.accentFont || {}) } : o; so.size = o.size * ((acc && o.accentFont?.scale) || 1); setFont(so);
        const parts = o.by === 'char' ? [...run] : o.by === 'word' ? run.split(/(?<= )/) : [run];
        let pre = ''; for (const p of parts) { units.push({ p, x: X + ctx.measureText(pre).width, w: ctx.measureText(p).width, so, c: acc ? o.accent || o.c : o.c }); pre += p; } X += ctx.measureText(run).width; });
      const x0 = o.align === 'center' ? x - X / 2 : o.align === 'right' ? x - X : x, masked = o.style === 'rise' || o.style === 'roll', pad = o.size * .12;
      const first = o.in + n * o.step, end = o.in + (n + units.length) * o.step + o.dur * .55;
      group(() => {
        if (masked) { ctx.beginPath(); ctx.rect(x0 - o.size, Y - o.size * 1.02, X + o.size * 2, o.size * 1.3); ctx.clip(); }
        for (const u of units) {
          const a = o.in + n * o.step, p = prog(t, a, a + o.dur, 'out'), q = o.out == null ? 0 : prog(t, o.out + (o.exit === 'fade' ? 0 : n * .006), o.out + .34 + n * .006, 'in'); n++;
          if (t < a || q >= 1) continue;
          let dx = 0, dy = 0, s = 1, r = 0, al = 1;
          if (o.style === 'rise') dy = (1 - p) * o.size * 1.16;
          else if (o.style === 'roll') { dy = (1 - p) * o.size * 1.1; r = (1 - p) * .22; }
          else if (o.style === 'drop') { const k = spring(t, a, 2.3, .5); dy = (k - 1) * o.size * .9; al = clamp((t - a) * 12); r = (1 - k) * -.12; }
          else if (o.style === 'spring') { const k = spring(t, a, 2.5, .5); s = max(0, k); dy = (1 - k) * o.size * .35; r = (1 - k) * .2; }
          else if (o.style === 'slam') { s = 1 + (1 - prog(t, a, a + .16, 'in')) * 1.5; al = clamp((t - a) / .07); }
          else if (o.style === 'track') { dx = (u.x + u.w / 2 - X / 2) * (1 - p) * .35; al = clamp(p * 1.4); }
          else al = clamp((t - a) / .3);
          if (q) { if (o.exit === 'up') dy -= q * o.size * 1.2; else if (o.exit === 'down') dy += q * o.size * 1.2; else if (o.exit === 'scale') { s *= 1 + q * .35; } if (o.exit !== 'up' && o.exit !== 'down' || !masked) al *= 1 - q; }
          setFont(u.so); ctx.fillStyle = u.c;
          at(x0 + u.x + u.w / 2 + dx, Y + dy - o.size * .33, { s, r, a: al }, () => ctx.fillText(u.p, -u.w / 2, o.size * .33));
        }
      });
      if (o.out == null || t < o.out) log(line.replace(/\*/g, ''), x0, Y - o.size * .74, X, o.size * .78, { ...o, vis: t >= end ? 1 : clamp((t - first) / (end - first)) * .5 });
    });
  });
}
/** Rolling counter: digits physically roll. value may be fractional. Tabular, so nothing jitters. */
export function odometer(value, x, y, o = {}) {
  o = { ...DEF, digits: 0, prefix: '', suffix: '', ...o }; const v = max(0, value), n = max(o.digits, String(floor(v * 1.04 + 1e-6)).length);
  group(() => {
    setFont(o); ctx.fillStyle = o.c; ctx.fontVariantCaps = 'normal'; const cw = max(...'0123456789'.split('').map(d => ctx.measureText(d).width)), pw = ctx.measureText(o.prefix).width, sw = ctx.measureText(o.suffix).width;
    // a leading digit gives up its width as it rolls away, so a falling number re-centres smoothly
    const wide = Array.from({ length: n }, (_, i) => { const pl = 10 ** (n - 1 - i); return i === n - 1 || o.digits > n - 1 - i ? 1 : ease.sine(clamp((v - pl * .96) / (pl * .06))); }), dw = wide.reduce((a, b) => a + b, 0) * cw;
    const total = pw + dw + sw; let X = o.align === 'center' ? x - total / 2 : o.align === 'right' ? x - total : x; const X0 = X;
    ctx.fillText(o.prefix, X, y); X += pw; ctx.save(); ctx.beginPath(); ctx.rect(X - o.size * .05, y - o.size * .86, dw + o.size * .1, o.size * 1.02); ctx.clip(); X -= cw * n - dw;
    for (let i = 0; i < n; i++) { const place = 10 ** (n - 1 - i), low = v % place / place; let d = floor(v / place + 1e-9), f = place === 1 ? v - floor(v) : clamp((low - (1 - 1 / place)) * place); f = ease.move(f);
      for (const k of [0, 1]) { const ch = String((d + k) % 10), hide = i < n - 1 && d + k === 0 && !o.digits; if (hide) continue; ctx.fillText(ch, X + i * cw + (cw - ctx.measureText(ch).width) / 2, y + (k - f) * o.size); } }
    ctx.restore(); ctx.fillText(o.suffix, X + cw * n, y); log(o.prefix + floor(v) + o.suffix, X0, y - o.size * .74, total, o.size * .78, { ...o, vis: abs(v - round(v)) < .01 ? 1 : .5 });
  });
}
/** typed text with caret */
export function typed(str, x, y, t, o = {}) { o = { ...DEF, font: 'mono', wt: 500, cps: 26, in: 0, align: 'left', caret: true, ...o }; if (t < o.in) return; const n = floor((t - o.in) * o.cps), s = str.slice(0, n); const lines = s.split('\n'); text(s, x, y, { ...o, quiet: n < str.length || o.quiet }); if (o.caret && (n < str.length || floor(t * 2.2) % 2 === 0)) { const w = measure(lines.at(-1), o); ctx.fillStyle = o.caretC || o.c; ctx.fillRect(x + w + o.size * .06, y + (lines.length - 1) * o.size * o.lead - o.size * .78, o.size * .09, o.size * .98); } }

// ───────────────────────────────────────────────────────────── product UI
/** Pointer with travel along an arc. path: [[t, x, y], ...]; clicks: [t, ...]. Returns its position. */
export function cursor(t, path, clicks = [], o = {}) {
  let i = 0; while (i < path.length - 2 && t >= path[i + 1][0]) i++; const a = path[i], b = path[i + 1] || a, dur = o.travel || .62;
  const p = b === a ? 1 : prog(t, max(a[0], b[0] - dur), b[0], 'inOut'), [x, y] = arcPath([a[1], a[2]], [b[1], b[2]], p, o.arc ?? 60), press = max(0, ...clicks.map(c => inout(t, c - .09, c, c + .02, c + .22, 'move', 'move')));
  at(x, y, { s: (o.s || 1.5) * (1 - .14 * press), a: inout(t, path[0][0], path[0][0] + .15, o.out ?? 1e9, (o.out ?? 1e9) + .2), r: -.03 }, () => { const P = new Path2D('M0 0 L0 37 L8.8 29 L15 43.5 L21.8 40.6 L15.6 26.4 L27.4 26.4 Z'); group(() => { const k = pxScale(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 10 * k; ctx.shadowOffsetY = 5 * k; ctx.lineJoin = 'round'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.stroke(P); }); ctx.fillStyle = '#0a0a0a'; ctx.fill(P); });
  return { x, y, press };
}
/** finger tap for phone screens */
export const tap = (t, x, y, t0, r = 60, c = '#000000') => { const p = prog(t, t0 - .25, t0, 'move'), q = prog(t, t0 + .05, t0 + .4, 'out'); if (p > 0 && q < 1) disc(x, y, r * lerp(1.5, .85, p) * (1 + q * .7), rgba(c, .22 * p * (1 - q))); };
export const ripple = (t, t0, x, y, r, c, w = 6, n = 2) => { for (let i = 0; i < n; i++) { const p = prog(t, t0 + i * .08, t0 + .75 + i * .08); if (p > 0 && p < 1) { ctx.beginPath(); ctx.arc(x, y, r * p, 0, TAU); stroke(rgba(c, 1 - p), w * (1 - p) + .5); } } };
export const burst = (t, t0, x, y, r, c, n = 12, w = 6) => { const p = prog(t, t0, t0 + .5), q = prog(t, t0 + .06, t0 + .56); if (p > 0 && q < 1) for (let i = 0; i < n; i++) { const a = i / n * TAU; ctx.beginPath(); ctx.moveTo(x + cos(a) * r * (.55 + .45 * q), y + sin(a) * r * (.55 + .45 * q)); ctx.lineTo(x + cos(a) * r * (.55 + .45 * p), y + sin(a) * r * (.55 + .45 * p)); stroke(c, w * (1 - q)); } };
/** switch; p 0→1. Centre x,y; h is its height. The knob stretches as it travels. */
export function toggle(x, y, h, p, { on = '#16a34a', off = '#c9c9ce', knob = '#ffffff', knobFn } = {}) {
  const w = h * 1.72, st = sin(PI * clamp(p)) * h * .22, r = h * .41, kx = x + lerp(-w / 2 + h / 2, w / 2 - h / 2, p); rr(x - w / 2, y - h / 2, w, h, h / 2, mixc(off, on, p));
  if (knobFn) knobFn(kx, r); else shadowed(() => rr(kx - r - st / 2, y - r, 2 * r + st, 2 * r, r, knob), { y: h * .05, blur: h * .12, a: .25 }); return { x: kx, r };
}
export function button(x, y, w, h, label, { bg = '#111111', c = '#ffffff', press = 0, r = h / 2, size = h * .38 } = {}) { at(x, y, { s: 1 - .06 * press }, () => { rr(-w / 2, -h / 2, w, h, r, bg); text(label, 0, size * .35, { size, c, ui: true }); }); }
/** browser or app window; draw content in its own coordinates: fn(w, contentHeight) */
export function appWindow(x, y, w, h, fn, { r = 22, bg = '#ffffff', bar = 46, barC = '#f3f3f5', title = '', dark = false } = {}) {
  card(x, y, w, h, r, bg, { y: 40, blur: 100, a: .22 }); clip(() => ctx.roundRect(x, y, w, h, r), () => { if (bar) { ctx.fillStyle = barC; ctx.fillRect(x, y, w, bar); for (let i = 0; i < 3; i++) disc(x + bar * .6 + i * bar * .46, y + bar / 2, bar * .14, dark ? '#4a4a52' : '#d4d4da'); if (title) text(title, x + w / 2, y + bar * .63, { size: bar * .36, wt: 520, c: '#77777f', ui: true }); } ctx.translate(x, y + bar); fn(w, h - bar); });
}

// ───────────────────────────────────────────────────────────── real product footage
const media = {};
export const asset = n => { if (!media[n]) throw Error(`Asset "${n}" is not in film.assets`); return media[n]; };
/** film.assets: { shot: 'assets/a.png', demo: 'assets/demo/' (made by film.mjs clip) } */
export async function loadAssets(list = {}) {
  await Promise.all(Object.entries(list).map(async ([n, src]) => {
    const img = s => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('Cannot load ' + s)); i.src = s; });
    if (!src.endsWith('/')) { media[n] = await img(src); return; }
    const m = await (await fetch(src + 'clip.json')).json(), frames = []; for (let i = 0; i < m.frames; i += 24) frames.push(...await Promise.all(Array.from({ length: min(24, m.frames - i) }, (_, j) => img(src + String(i + j).padStart(5, '0') + '.jpg'))));
    media[n] = { ...m, frames, at: t => frames[clamp(floor(t * m.fps), 0, frames.length - 1)], get width() { return m.width; }, get height() { return m.height; } };
  }));
}
/** Cover-fit an image in a box, focused and zoomed: focus is 0..1 of the source, so a screenshot can push in on a detail. */
export function image(img, x, y, w, h, { r = 0, focus = [.5, .5], zoom = 1 } = {}) {
  if (typeof img === 'string') img = asset(img); const iw = img.width, ih = img.height, k = max(w / iw, h / ih) * zoom, sw = w / k, sh = h / k;
  clip(() => ctx.roundRect(x, y, w, h, r), () => { ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, clamp(focus[0] * iw - sw / 2, 0, iw - sw), clamp(focus[1] * ih - sh / 2, 0, ih - sh), sw, sh, x, y, w, h); });
}
/** screen recording made by `film.mjs clip`: footage('demo', t - start, x, y, w, h, opts). Speed ramps: pass keys(t, …) as the time. */
export const footage = (n, t, x, y, w, h, o) => image(asset(n).at(t), x, y, w, h, o);

// ───────────────────────────────────────────────────────────── transitions
/** everything in fn appears inside a growing circle from x,y */
export function iris(x, y, p, fn) { if (p <= 0) return; if (p >= 1) return group(fn); const R = max(hypot(x, y), hypot(W - x, y), hypot(x, H - y), hypot(W - x, H - y)); clip(() => ctx.arc(x, y, R * p * 1.02, 0, TAU), fn); }
/** leading colour rings ahead of an iris; gives a wipe weight */
export function irisBands(x, y, t, t0, dur, colors, fn, lag = .05) { const R = hypot(max(x, W - x), max(y, H - y)) * 1.04; colors.forEach((c, i) => disc(x, y, R * prog(t, t0 + i * lag, t0 + dur + i * lag * .5, 'inOut'), c)); iris(x, y, prog(t, t0 + colors.length * lag, t0 + dur + colors.length * lag * .5, 'inOut'), fn); }
/** slanted colour slabs sweep up and leave the last colour as the ground */
export function slabs(t, t0, dur, colors, slant = .28, lag = .055) { colors.forEach((c, i) => { const p = prog(t, t0 + i * lag, t0 + dur + i * lag, 'inOut'), y = lerp(H * (1.05 + slant), -H * slant * 1.1, p); if (p <= 0) return; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y - W * slant * .5); ctx.lineTo(W, H * 3); ctx.lineTo(0, H * 3); ctx.fillStyle = c; ctx.fill(); }); }
/** whip pan between two draws; fast enough for the shutter to blur it */
export function whip(p, a, b, dir = 1, axis = 'x') { const d = (axis === 'x' ? W : H) * 1.04, q = ease.inOut(clamp(p)); for (const [fn, o] of [[a, -q], [b, 1 - q]]) if (abs(o) < 1) group(() => { ctx.translate(axis === 'x' ? o * d * dir : 0, axis === 'y' ? o * d * dir : 0); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip(); fn(); }); }
/** morph a rounded box between two boxes [x,y,w,h,r] (centre based) and return it */
export const morphBox = (a, b, p, q = p) => [lerp(a[0], b[0], p), lerp(a[1], b[1], p), lerp(a[2], b[2], p), lerp(a[3], b[3], q), lerp(a[4], b[4], p)];

// ───────────────────────────────────────────────────────────── captions
/**
 * Spoken-word captions. script lines: "2.1 So why|on earth|does it work?" — start time, then groups split by |.
 * A group lasts until the next one; a line that is just "3.4 -" clears the screen. Times inside a line are spread by length,
 * so give a line its own time wherever the voice pauses. *word* takes the accent colour.
 */
export function parseCaptions(src) {
  const L = src.trim().split('\n').map(l => l.trim()).filter(Boolean).map(l => { const m = /^(-?[\d.]+)\s+(.*)$/.exec(l); if (!m) throw Error('Caption line needs a start time: ' + l); return [Number(m[1]), m[2]]; }), out = [];
  L.forEach(([t, s], i) => { const g = s.split('|').map(x => x.trim()), end = L[i + 1]?.[0] ?? t + s.length * .07 + .5, tot = g.reduce((a, b) => a + b.length + 3, 0); let k = t; for (const x of g) { const e = k + (end - t) * (x.length + 3) / tot; if (x !== '-') out.push({ t: k, end: e, s: x }); k = e; } }); return out;
}
export function captions(list, t, { x = W / 2, y = H * .8, size = 92 * S, wt = 800, font = 'display', c = '#ffffff', accent = '#ffd23f', ink = '#17121c', edge = .16, maxW = W * .86 } = {}) {
  const g = list.find(g => t >= g.t && t < g.end); if (!g) return; const plain = g.s.replace(/\*/g, ''), o = { size, wt, font, track: -.02 }; o.size = min(size, fit(plain, maxW, o));
  const k = spring(t, g.t - .03, 4.2, .6), tw = measure(plain, o); let X = -tw / 2, acc = false;
  at(x, y, { s: .82 + .18 * k, a: clamp((t - g.t) / .05 + .4) }, () => { for (const pass of [0, 1]) { X = -tw / 2; acc = false; for (const run of g.s.split(/(\*)/)) { if (run === '*') { acc = !acc; continue; } if (!run) continue; group(() => { setFont({ ...DEF, ...o }); ctx.textAlign = 'left'; if (!pass) { ctx.lineJoin = 'round'; ctx.lineWidth = o.size * edge; ctx.strokeStyle = ink; ctx.strokeText(run, X, 0); } else { ctx.fillStyle = acc ? accent : c; ctx.fillText(run, X, 0); } }); X += measure(run, o); } } log(plain, -tw / 2, -o.size * .74, tw, o.size * .78, { ...o, caption: true }); });
}
