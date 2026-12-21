// toons.js: a clay-look mascot you can direct. Everything is posed from scratch each frame, so any instant renders alone.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as M from './motion.js';
import { flat, slab, studio } from './stage3d.js';
export { THREE };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { sin, cos, PI, abs, min, max } = Math;
const mats = new Map();
/** shared soft-vinyl material by colour */
export function clay(c, rough = .55, extra = {}) { const k = c + rough + JSON.stringify(extra); if (!mats.has(k)) mats.set(k, new THREE.MeshPhysicalMaterial({ color: c, roughness: rough, sheen: .6, sheenRoughness: .5, sheenColor: new THREE.Color(c).lerp(new THREE.Color('#fff'), .5), ...extra })); return mats.get(k); }
const mesh = (p, g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, typeof m === 'string' ? clay(m) : m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const SPH = new THREE.SphereGeometry(1, 40, 28);
export const ball = (p, c, x, y, z, rx, ry = rx, rz = rx) => { const o = mesh(p, SPH, c, x, y, z); o.scale.set(rx, ry, rz); return o; };
export const box = (p, c, x, y, z, w, h, d, r = .05) => mesh(p, new RoundedBoxGeometry(w, h, d, 5, min(r, w / 2.1, h / 2.1, d / 2.1)), c, x, y, z);
export const cyl = (p, c, x, y, z, r, h, r2 = r) => mesh(p, new THREE.CylinderGeometry(r2, r, h, 48), c, x, y, z);
export const group = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };

// ── the set: an endless studio floor whose light can change
export class ToonStage {
  constructor({ day = '#ffd9a8', night = '#25305c', floor = null, shadows = 2048 } = {}) {
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(M.W, M.H, false); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.12; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const s = this.scene = new THREE.Scene(); this.day = new THREE.Color(day); this.night = new THREE.Color(night); s.background = this.day.clone(); s.fog = new THREE.Fog(this.day.clone(), 9, 20); s.environment = studio(r, day); s.environmentIntensity = .42;
    this.cam = new THREE.PerspectiveCamera(32, M.W / M.H, .05, 80);
    const k = this.key = new THREE.DirectionalLight('#fff', 2.6); k.castShadow = true; k.shadow.mapSize.set(shadows, shadows); Object.assign(k.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: .5, far: 30 }); k.shadow.normalBias = .025; k.shadow.bias = -.0003; k.shadow.radius = 5; s.add(k, k.target);
    this.hemi = new THREE.HemisphereLight('#fff', day, 1); this.rim = new THREE.DirectionalLight('#fff', 1.6); this.rim.position.set(3, 4, -6); s.add(this.hemi, this.rim);
    this.floorMat = new THREE.MeshStandardMaterial({ color: floor || day, roughness: .95, envMapIntensity: .3 }); const f = new THREE.Mesh(new THREE.CircleGeometry(60, 48), this.floorMat); f.rotation.x = -PI / 2; f.receiveShadow = true; s.add(f); this.floorDay = new THREE.Color(floor || day); this.light();
  }
  /** night 0..1 blends the sky; sun is the key light's angle around the subject in radians (sweep it for a time-lapse) */
  light({ night = 0, sun = -.7, height = 6.5, power = 1 } = {}) {
    const c = this.day.clone().lerp(this.night, night); this.scene.background.copy(c); this.scene.fog.color.copy(c); this.floorMat.color.copy(this.floorDay).lerp(this.night, night);
    this.key.position.set(sin(sun) * 6, height, cos(sun) * 6); this.key.color.set('#fff6e6').lerp(new THREE.Color('#8fb0ff'), night); this.key.intensity = M.lerp(2.6, 1.7, night) * power; this.hemi.intensity = M.lerp(1.05, .8, night); this.hemi.groundColor.copy(c); this.scene.environmentIntensity = M.lerp(.42, .2, night); this.rim.intensity = M.lerp(1.4, 2, night);
  }
  /** from, to: [x, y, z] */
  shot(from, to, fov = 32, roll = 0) { this.cam.fov = fov; this.cam.up.set(sin(roll), cos(roll), 0); this.cam.position.set(...from); this.cam.lookAt(...to); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(true); }
  /** a 3D point in design pixels: pin 2D type, bubbles or an iris to the scene */
  project(p, obj) { const v = V(...p); this.scene.updateMatrixWorld(true); if (obj) obj.localToWorld(v); v.project(this.cam); return [(v.x + 1) / 2 * M.W, (1 - v.y) / 2 * M.H]; }
  draw() { this.r.render(this.scene, this.cam); M.ctx.drawImage(this.r.domElement, 0, 0, M.W, M.H); }
}

// ── the character
/** brow: + raised, tilt: + worried / - cross, curve: + smile, open: mouth 0..1, lid: 1 open, wide: eye size, w: mouth width */
export const MOODS = {
  calm: { brow: 0, tilt: 0, curve: .35, open: 0, lid: 1, wide: 1, w: 1 }, happy: { brow: .5, tilt: .15, curve: 1, open: .35, lid: 1, wide: 1.05, w: 1.15 }, thrilled: { brow: 1, tilt: .1, curve: 1, open: 1, lid: 1, wide: 1.2, w: 1.25 },
  smug: { brow: .1, tilt: -.35, curve: .75, open: 0, lid: .62, wide: .95, w: .9 }, worried: { brow: .55, tilt: .9, curve: -.55, open: 0, lid: 1, wide: 1.1, w: .75 }, sad: { brow: .1, tilt: 1, curve: -.9, open: 0, lid: .66, wide: 1, w: .8 },
  cross: { brow: -.35, tilt: -1, curve: -.6, open: 0, lid: .8, wide: .95, w: .85 }, shocked: { brow: 1.2, tilt: .3, curve: -.1, open: .85, lid: 1, wide: 1.4, w: .55 }, tired: { brow: -.1, tilt: .5, curve: -.15, open: 0, lid: .38, wide: 1, w: .7 },
};
/** hand positions [out, up, forward] from the body centre; `out` is mirrored for the left hand */
export const HANDS = { rest: [.72, -.42, .12], up: [.86, .98, .1], hold: [.5, .02, .74], present: [.95, .22, .5], hips: [.62, -.2, .1], chin: [.2, -.02, .72], shrug: [.98, .02, .36], point: [1.12, .3, .3], phone: [.42, .16, .8] };
const blend = (set, v) => { if (!Array.isArray(v) || typeof v[0] === 'number') return typeof v === 'string' ? set[v] : v; const a = blend(set, v[0]), b = blend(set, v[1]), p = v[2]; return Array.isArray(a) ? a.map((x, i) => M.lerp(x, b[i], p)) : Object.fromEntries(Object.keys(a).map(k => [k, M.lerp(a[k], b[k], p)])); };

export class Toon {
  /** color, limbs, shoes: colours. build: 'bean' | 'tall' | 'round'. extras: 'glasses' 'cap' 'tuft' 'bow' 'beard' */
  constructor(stage, { color = '#ff6b3d', limbs = null, shoes = '#2a2230', build = 'bean', extras = [], accent = '#2b55ff', beard = '#6b3a22' } = {}) {
    [this.R, this.HH] = { bean: [.56, .8], tall: [.46, .98], round: [.7, .72] }[build]; this.leg = .46; this.P = 2.5;
    this.root = group(stage.scene); this.body = group(this.root); this.skin = clay(color, .5); this.limb = clay(limbs || '#' + new THREE.Color(color).multiplyScalar(.82).getHexString(), .55); this.color = color;
    const pts = Array.from({ length: 49 }, (_, i) => { const a = -PI / 2 + PI * i / 48, y = sin(a); return new THREE.Vector2(max(.0001, this.rad(y * this.HH)), y * this.HH); }), lg = new THREE.LatheGeometry(pts, 72); lg.computeVertexNormals(); mesh(this.body, lg, this.skin);
    this.eyes = [-1, 1].map(d => { const g = this.anchor(.2, d * .34, .01), white = ball(g, clay('#ffffff', .25), 0, 0, 0, .135, .165, .06), pupil = group(g, 0, 0, .042); ball(pupil, clay('#17121c', .15), 0, 0, 0, .078, .096, .032); ball(pupil, new THREE.MeshBasicMaterial({ color: '#fff' }), -.026, .038, .026, .024, .026, .012); const brow = mesh(g, new THREE.CapsuleGeometry(.024, .15, 6, 12), clay('#2a1c24'), 0, .24, .02); return { d, g, white, pupil, brow }; });
    this.mouth = mesh(this.body, new THREE.BufferGeometry(), clay('#2a121a', .4)); this.mouth.castShadow = false; this.gape = this.anchor(-.12, 0, -.012); this.hole = ball(this.gape, clay('#3a0f1c', .6), 0, 0, 0, .14, .1, .03); this.tongue = ball(this.gape, clay('#ff7a86', .5), 0, -.05, .012, .08, .04, .026);
    this.cheeks = [-1, 1].map(d => ball(this.anchor(.0, d * .72, -.028), clay('#' + new THREE.Color(color).lerp(new THREE.Color('#ff3b5c'), .45).getHexString()), 0, 0, 0, .085, .058, .03));
    this.tubes = Array.from({ length: 4 }, () => mesh(this.root, new THREE.BufferGeometry(), this.limb)); this.hands = [-1, 1].map(() => { const g = group(this.root); ball(g, this.limb, 0, 0, 0, .125); return g; }); this.feet = [-1, 1].map(() => { const g = group(this.root); ball(g, clay(shoes, .4), 0, .085, .07, .15, .1, .23); return g; });
    this.extra = {};
    if (extras.includes('glasses')) { const m = clay('#1d1a22', .3); for (const e of this.eyes) { const o = mesh(e.g, new THREE.TorusGeometry(.2, .02, 12, 40), m, 0, 0, .07); o.scale.y = 1.05; } const b = this.anchor(.24, 0, .06); box(b, m, 0, 0, 0, .1, .025, .025, .01); }
    if (extras.includes('cap')) { const g = this.extra.cap = group(this.body, 0, this.HH * .76, 0), r = this.rad(this.HH * .76) * 1.05; const dome = mesh(g, new THREE.SphereGeometry(r, 48, 24, 0, PI * 2, 0, PI / 2), clay(accent)); dome.scale.y = .95; const brim = ball(g, accent, 0, .02, r * .95, r * .75, .035, r * .6); brim.rotation.x = .12; ball(g, accent, 0, r * .95, 0, .045); }
    if (extras.includes('tuft')) { const g = this.extra.tuft = group(this.body, 0, this.HH * .97, 0); for (let i = 0; i < 3; i++) { const o = mesh(g, new THREE.CapsuleGeometry(.035, .16, 6, 12), this.limb, (i - 1) * .055, .07, 0); o.rotation.z = -(i - 1) * .5; } }
    if (extras.includes('bow')) { const g = this.anchor(-.42, 0, .04); for (const d of [-1, 1]) { const o = mesh(g, new THREE.ConeGeometry(.1, .17, 24), accent, d * .09, 0, 0); o.rotation.z = d * PI / 2; } ball(g, accent, 0, 0, .02, .05); }
    if (extras.includes('beard')) { const m = clay(beard, .8); this.extra.beard = Array.from({ length: 46 }, (_, i) => { const a = (M.hash(i, 1) - .5) * 2.1, y = -.2 - .34 * M.hash(i, 2) - .08 * (1 - abs(a)), g = this.anchor(y, a, 0), o = ball(g, m, 0, 0, 0, .1); return { g, o, i, a, y }; }); this.beard(0); }
    this.pose({});
  }
  rad(y) { return this.R * Math.pow(max(0, 1 - Math.pow(abs(y / this.HH), this.P)), 1 / this.P); }
  /** point on the skin: y from the body centre, a = angle from the front */
  surf(y, a, lift = 0) { const r = this.rad(y) + lift; return V(sin(a) * r, y, cos(a) * r); }
  /** a group stuck to the skin and facing outwards: attach badges, logos, props */
  anchor(y, a, lift = 0) { const g = group(this.body); g.position.copy(this.surf(y, a, lift)); g.rotation.set(-Math.atan((this.rad(y + .01) - this.rad(y - .01)) / .02), a, 0, 'YXZ'); return g; }
  /** 0 clean-shaven → 1 long. Time passing, in one parameter */
  beard(p) { for (const { g, o, i, y } of this.extra.beard || []) { const q = M.clamp(p * 1.4 - M.hash(i, 5) * .4); g.visible = q > .01; o.scale.set(.09 + .035 * q, .05 + (.09 + .17 * max(0, -y - .1)) * q * (1 + p), .07 + .05 * q).multiplyScalar(max(.01, q)); o.position.y = -.12 * q * p; } }
  _tube(i, a, m, b, r) { const t = this.tubes[i]; t.geometry.dispose(); t.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 18, r, 12); }
  /**
   * x, z, yaw: place (yaw 0 faces +z, PI/2 faces +x). walk: DISTANCE walked in units; feet then never slide if the root moves by the same amount.
   * jump: height. squash: 1 neutral, <1 flat, >1 stretched. lean, tilt: radians. look: [-1..1, -1..1]. t drives breathing and blinks.
   * mood: a name, an object, or ['worried', 'thrilled', p]. l, r: hand name, [out, up, forward], or ['rest', 'up', p]. talk: 0..1 mouth from a voice.
   */
  pose({ t = 0, x = 0, y = 0, z = 0, yaw = 0, s = 1, walk = null, jump = 0, squash = 1, lean = 0, tilt = 0, mood = 'calm', look = [0, 0], l = 'rest', r = 'rest', talk = 0, blink = true, visible = true, seed = 0 }) {
    this.root.visible = visible; this.root.position.set(x, y, z); this.root.rotation.y = yaw; this.root.scale.setScalar(s);
    const md = blend(MOODS, mood), stride = 1.15, ph = walk == null ? 0 : walk / stride, going = walk != null, bob = going ? abs(sin(ph * PI * 2)) * .055 : .012 * sin(t * 2.6 + seed), sq = squash * (1 + (going ? .025 * cos(ph * PI * 4) : .012 * sin(t * 2.6 + seed)));
    const hip = this.leg * (2 - 1 / max(.5, sq)) + bob + jump, by = hip + this.HH * .9 * sq; this.body.position.set(0, by, 0); this.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); this.body.rotation.set(lean + (going ? .07 : 0), going ? sin(ph * PI * 2) * .1 : 0, tilt + (going ? sin(ph * PI * 2) * .045 : 0)); this.body.updateMatrix(); const loc = v => v.applyMatrix4(this.body.matrix);
    // blink: a quick close every ~2.7 s, never half-shut by accident
    const bt = (t + seed * 1.37 + 1.1) % 2.7, bl = blink ? 1 - max(0, 1 - abs(bt - .08) / .075) : 1;
    for (const e of this.eyes) { const open = max(.05, md.lid * bl); e.white.scale.set(.135 * md.wide, .165 * md.wide * open, .06); e.pupil.position.set(look[0] * .055 * md.wide, look[1] * .06 * md.wide * open, .042); e.pupil.scale.set(1, max(.06, min(1, open * 1.25)), 1); e.brow.position.y = .235 * md.wide + md.brow * .06 - (1 - md.lid) * .05; e.brow.rotation.z = PI / 2 - e.d * md.tilt * .42; }
    const op = max(md.open, talk), mw = .2 * md.w, my = -.1, P = []; for (let i = 0; i <= 14; i++) { const k = i / 14 * 2 - 1; P.push(this.surf(my + md.curve * .085 * (k * k - .5), k * mw / this.R * 1.25, .006)); }
    this.mouth.visible = op < .12; if (this.mouth.visible) { this.mouth.geometry.dispose(); this.mouth.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 28, .02, 8); }
    this.gape.visible = !this.mouth.visible; this.hole.scale.set(.15 * md.w, .03 + .115 * op, .03); this.tongue.position.y = -.035 - .055 * op; this.tongue.scale.set(.09 * md.w, .012 + .045 * op, .026);
    for (const c of this.cheeks) c.visible = md.curve > .2;
    // legs: a planted foot moves back exactly as fast as the body moves on
    [-1, 1].forEach((d, i) => { const q = ((ph + (i ? .5 : 0)) % 1 + 1) % 1, st = q < .5, f = !going ? 0 : st ? stride * (.25 - q) : stride * (-.25 + M.ease.sine((q - .5) * 2) * .5), up = going && !st ? sin((q - .5) * 2 * PI) * .2 : 0, tuck = jump * .72;
      const foot = this.feet[i]; foot.position.set(d * (.22 + (going ? 0 : .02)), up + tuck, f); foot.rotation.set(going && !st ? .5 * cos((q - .5) * 2 * PI) : jump > .05 ? .35 : 0, d * (going ? .05 : .22), 0); const a = loc(V(d * .21, -this.HH * .82, 0)), b = foot.position.clone().add(V(0, .12, 0)); this._tube(i, a, a.clone().lerp(b, .5).add(V(d * .03, 0, .1 + up * .7 + max(0, .35 - a.distanceTo(b)))), b, .085); });
    [-1, 1].forEach((d, i) => { const h = blend(HANDS, i ? r : l), sw = going ? sin(ph * PI * 2 + (i ? PI : 0)) : 0, isRest = (i ? r : l) === 'rest', H = loc(V(d * h[0], h[1] + .012 * sin(t * 2.6 + 1), h[2] + (isRest ? sw * .42 : 0))), a = loc(this.surf(-.12, d * 1.45, -.05)); this.hands[i].position.copy(H); this.hands[i].rotation.set(0, 0, 0); const len = a.distanceTo(H), slack = max(.05, .34 - len * .16); this._tube(i + 2, a, a.clone().lerp(H, .5).add(V(d * slack, -slack * .7, -.04)), H, .075); });
    return this;
  }
  /** put a prop in a hand: 0 left, 1 right. Offsets are from the palm */
  hold(o, hand = 1, [x, y, z] = [0, .1, .08], [rx, ry, rz] = [0, 0, 0]) { if (o.parent !== this.hands[hand]) this.hands[hand].add(o); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; }
}

// ── props
export function coin(stage, r = .28, c = '#ffb91f') { const g = group(stage.scene), m = clay(c, .28, { metalness: .55 }), d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, r * .24, 56), m); d.rotation.x = PI / 2; d.castShadow = true; g.add(d); for (const k of [-1, 1]) { const o = mesh(g, new THREE.TorusGeometry(r * .8, r * .06, 12, 56), m, 0, 0, k * r * .12); o.castShadow = false; } return g; }
/** a flat thing you can paint: paper, sign, poster, card. paint((w, h) => …) */
export function sheet(stage, w = .7, h = .9, texW = 512, { depth = .02, r = .04, edge = '#ffffff' } = {}) { const g = group(stage.scene); mesh(g, slab(w, h, depth, r, min(.006, depth / 3)), edge); return screenOn(g, w - .01, h - .01, r, depth / 2 + .002, texW, false); }
export function handset(stage, h = .8, texW = 600, { body = '#1b1b1f' } = {}) { const g = group(stage.scene), w = h * .49; mesh(g, slab(w, h, h * .055, h * .08, h * .008), clay(body, .3)); const d = screenOn(g, w * .93, h * .966, h * .066, h * .0275 + .002, texW, true); return d; }
function screenOn(g, w, h, r, z, texW, glow) { const cv = M.canvas(texW, texW * h / w), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const o = new THREE.Mesh(flat(w, h, r), glow ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) : new THREE.MeshStandardMaterial({ map: tex, roughness: .8 })); o.position.z = z; o.receiveShadow = !glow; g.add(o); return { group: g, w, h, z, texW, texH: cv.height, paint(fn) { M.paint(cv, texW, cv.height, () => fn(texW, cv.height)); tex.needsUpdate = true; } }; }
