# Engine

`film.js` exports the film. Times are seconds, sizes are design pixels, `M.W` x `M.H` is the frame (feed 1080x1350, wide 1920x1080, square 1080x1080, vertical 1080x1920).

```js
import * as M from 'x-motion';
export default {
  name, format: 'feed', duration, palette: { bg }, grain: .035,
  assets: { shot: 'assets/shot.png', demo: 'assets/demo/' },   // images, or folders made by `clip`
  fonts: { display: 'Brand Sans' }, fontFiles: { 'Brand Sans': 'assets/brand.woff2' },    // optional
  sound: { bpm, root, mode, style, sections, cues },           // sound.md
  async init() {},                                             // build 3D stages, precompute layouts
  shots: [{ name, at: [start, end], samples: 4, draw(t, p) {} }],   // drawn in order; overlap them for handoffs
};
```

`t` is film time, `p` is 0→1 through the shot. `samples` caps motion blur for a heavy shot. Motion blur never mixes two sides of a shot boundary. `M.ctx` is a normal 2D canvas context; read it as `M.ctx` each time, since it changes inside `paint`. Read `M.W`, `M.H` and `M.pick` inside `init` or `draw`, not at the top of the file.

**Time** `prog(t, a, b, ease)` 0→1 · `inout(t, a, b, c, d)` 0→1→0 · `spring(t, t0, freq, damp)` · `kick(t, t0, k)` 1 then decays · `keys(t, [[t, v, ease], …])` · `ease.out soft in inOut move sine back linear`, or `bez(x1, y1, x2, y2)` · `hash(i)`, `signed(i)`, `noise(x)` for repeatable chance · `arcPath(a, b, p, bow)`
Two eased scale moves in a row: interpolate `Math.log(scale)`, so the zoom has constant apparent speed.

**Place** `at(x, y, { s, sx, sy, r, a }, fn)` draws around 0,0 · `camera({ x, y, zoom, r, shake, t }, fn)` · `alpha(a, fn)` · `group(fn)` · `clip(pathFn, fn)` · `pick({ wide, feed, square, vertical })` · `M.S` scales sizes across formats

**Shape** `fill(c)` · `rr(x, y, w, h, r, c)` · `disc` · `card(x, y, w, h, r, c, { y, blur, a, c })` with a layered shadow · `shadowed(fn)` · `light(x, y, r, c, a)` · `mesh([colours], t)` · `drawOn(points or svg path, p, c, width, length)` · `check(x, y, size, p, c)` · `mixc(a, b, t)` · `lin(...)`

**Type** fonts: `sans` Inter Tight, `display` Bricolage Grotesque, `serif` Instrument Serif, `mono` JetBrains Mono
- `kinetic(str, x, y, t, { in, out, style, by, step, dur, exit, size, wt, font, c, align, maxW, accent, accentFont })`
  styles: `rise` (masked, default) `roll` `drop` `slam` `spring` `track` `fade`; by `char` `word` `line`; exit `up` `down` `fade` `scale`. `*word*` takes the accent colour and font.
- `text(...)` static · `typed(str, x, y, t, { in, cps })` · `odometer(value, x, y, { size, prefix, suffix, digits })` · `measure`, `fit`
- Mark text inside product UI `ui: true`, text meant to leave the frame `bleed: true`, decorative text `quiet: true`, so `check` judges it correctly.

**Product** `image('shot', x, y, w, h, { r, focus: [x, y], zoom })`: animate focus and zoom to push in on a detail · `footage('demo', time, x, y, w, h, opts)`: pass `keys(t, …)` as the time for speed ramps and freeze frames · `appWindow(x, y, w, h, (w, h) => …, { title })` · `button` `toggle` `cursor(t, [[t, x, y], …], [clicks], { s, out, arc })` `tap` `ripple` `burst`

**Handoffs** `morphBox(a, b, p)` boxes are `[cx, cy, w, h, r]` · `iris(x, y, p, fn)` · `irisBands(x, y, t, t0, dur, [colours], fn)` · `slabs(t, t0, dur, [colours])` · `whip(p, drawA, drawB, dir, axis)`

## Traps
- Shadows and blurs are the slow part. Large blurs on 50 objects can double render time.
- Do not put `shadowed` around text.
- Entrances need about .5 s, so a word needed at beat 4 starts before it. Align the *landing* with the beat.
- A masked `rise` clips at 1.02 above and .28 below the baseline; use `drop` or `spring` for very decorative fonts.
- Bundled fonts are Latin only. For other scripts supply a font in `fontFiles`.
