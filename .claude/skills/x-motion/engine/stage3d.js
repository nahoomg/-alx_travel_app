// stage3d.js: real 3D objects inside a 2D film. A phone, laptop or floating screen that shows whatever you paint.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as M from './motion.js';
export { THREE };

export function studio(renderer, tint) {                       // softbox room: white strips on grey give clean product highlights
  const s = new THREE.Scene(); s.background = new THREE.Color(tint).lerp(new THREE.Color('#b5b5b5'), .6).multiplyScalar(.34);
  const box = (x, y, z, w, h, k, c = '#ffffff') => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(0, 9, 2, 12, 6, 3.2); box(-9, 2, 3, 3, 10, 3.6); box(9, 1, 1, 2, 9, 2.6); box(0, 1, -9, 14, 2, 1.2); box(0, -8, 2, 12, 8, .5, tint); box(3, 3, 9, 1.2, 5, 1.6);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .025).texture; p.dispose(); return t;
}
export const shape = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; };
export function flat(w, h, r) { const g = new THREE.ShapeGeometry(shape(w, h, r), 24), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g; }
export function slab(w, h, d, r, b) { const g = new THREE.ExtrudeGeometry(shape(w - b * 2, h - b * 2, r - b), { depth: d - b * 2, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 8, curveSegments: 28 }); g.translate(0, 0, -d / 2 + b); return g; }

/**
 * const st = new Stage({ tint: '#ff4b1f' });  const phone = st.phone(1179);
 * each frame: phone.paint((w, h) => …2D drawing…); phone.pose({ x, y, z, rx, ry, rz, s }); st.draw({ dist, fov });
 * Units: the phone is 2.0 tall. The camera looks down -z at the origin.
 */
export class Stage {
  constructor({ tint = '#cfd3dc', px = 1, env = 1 } = {}) {
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1); r.setSize(M.W * px, M.H * px, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene(); this.scene.environment = studio(r, tint); this.scene.environmentIntensity = env;
    this.cam = new THREE.PerspectiveCamera(24, M.W / M.H, .01, 200);
    const key = new THREE.DirectionalLight('#ffffff', 1.4); key.position.set(-3, 5, 6); this.scene.add(key);
  }
  _device(group, screenW, screenH, texW, mesh) {
    const cv = M.canvas(texW, texW * screenH / screenW), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
    mesh.material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });   // screens emit: exact brand colours, no tone curve
    this.scene.add(group);
    return { group, screenW, screenH, texW, texH: cv.height,
      paint(fn) { M.paint(cv, texW, cv.height, () => fn(texW, cv.height)); tex.needsUpdate = true; },
      pose({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, visible = true }) { group.position.set(x, y, z); group.rotation.set(rx, ry, rz); group.scale.setScalar(s); group.visible = visible; } };
  }
  phone(texW = 900, { body = '#1b1b1f', edge = '#8d8d95' } = {}) {
    const g = new THREE.Group(), w = .972, h = 2, d = .108, r = .162, b = .016;
    g.add(new THREE.Mesh(slab(w, h, d, r, b), new THREE.MeshPhysicalMaterial({ color: edge, metalness: 1, roughness: .24 })));
    const glass = new THREE.Mesh(flat(w - .022, h - .022, r - .011), new THREE.MeshPhysicalMaterial({ color: '#050506', roughness: .08, metalness: 0, clearcoat: 1 })); glass.position.z = d / 2 + .0012; g.add(glass);
    const back = new THREE.Mesh(flat(w - .022, h - .022, r - .011), new THREE.MeshPhysicalMaterial({ color: body, roughness: .42, metalness: .2, clearcoat: .5 })); back.rotation.y = Math.PI; back.position.z = -d / 2 - .0012; g.add(back);
    for (const [x, y, l] of [[w / 2, .32, .24], [-w / 2, .38, .14], [-w / 2, .19, .14]]) { const k = new THREE.Mesh(new RoundedBoxGeometry(.016, l, .042, 3, .007), new THREE.MeshPhysicalMaterial({ color: edge, metalness: 1, roughness: .3 })); k.position.set(x, y, 0); g.add(k); }
    const sw = w - .066, sh = h - .066, scr = new THREE.Mesh(flat(sw, sh, r - .034)); scr.position.z = d / 2 + .0032; g.add(scr);
    const isl = new THREE.Mesh(flat(.25, .066, .033), new THREE.MeshBasicMaterial({ color: '#000' })); isl.position.set(0, sh / 2 - .062, d / 2 + .0046); g.add(isl);
    const dev = this._device(g, sw, sh, texW, scr); dev.screenZ = d / 2 + .0032; return dev;
  }
  /** a floating window: any screenshot or UI as a thin rounded slab. aspect = w / h, 2 units wide */
  screen(aspect = 16 / 10, texW = 1600, { r = .05, edge = '#e9e9ee', depth = .03 } = {}) {
    const g = new THREE.Group(), w = 2, h = 2 / aspect; g.add(new THREE.Mesh(slab(w, h, depth, r, Math.min(.008, depth / 3)), new THREE.MeshPhysicalMaterial({ color: edge, metalness: .1, roughness: .35, clearcoat: 1 })));
    const scr = new THREE.Mesh(flat(w - .012, h - .012, r - .004)); scr.position.z = depth / 2 + .002; g.add(scr); const dev = this._device(g, w - .012, h - .012, texW, scr); dev.screenZ = depth / 2 + .002; return dev;
  }
  laptop(texW = 1600, { body = '#b9bac0' } = {}) {
    const g = new THREE.Group(), metal = new THREE.MeshPhysicalMaterial({ color: body, metalness: 1, roughness: .32 }), w = 2.1, dp = 1.45, base = new THREE.Mesh(slab(w, dp, .05, .07, .01), metal); base.rotation.x = -Math.PI / 2; base.position.set(0, -.03, dp / 2); g.add(base);
    const keys = new THREE.InstancedMesh(new RoundedBoxGeometry(.112, .012, .1, 2, .006), new THREE.MeshStandardMaterial({ color: '#17171a', roughness: .6 }), 70), m = new THREE.Matrix4(); for (let i = 0; i < 70; i++) keys.setMatrixAt(i, m.makeTranslation((i % 14 - 6.5) * .131, 0, .2 + floor5(i / 14) * .122)); g.add(keys);
    const pad = new THREE.Mesh(flat(.72, .44, .03), new THREE.MeshPhysicalMaterial({ color: body, metalness: .9, roughness: .45 })); pad.rotation.x = -Math.PI / 2; pad.position.set(0, -.003, 1.12); g.add(pad);
    const lid = new THREE.Group(); g.add(lid); const lh = 1.36, shell = new THREE.Mesh(slab(w, lh, .032, .07, .008), metal); shell.position.set(0, lh / 2, -.016); lid.add(shell);
    const bez = new THREE.Mesh(flat(w - .02, lh - .02, .062), new THREE.MeshPhysicalMaterial({ color: '#060607', roughness: .1, clearcoat: 1 })); bez.position.set(0, lh / 2, .002); lid.add(bez);
    const scr = new THREE.Mesh(flat(w - .09, lh - .09, .03)); scr.position.set(0, lh / 2, .004); lid.add(scr);
    const dev = this._device(g, w - .09, lh - .09, texW, scr); dev.screenZ = .004; dev.lid = a => { lid.rotation.x = Math.PI / 2 * (1 - a) - .2 * a; }; dev.lid(1); return dev;   // lid(0) closed, lid(1) open
  }
  async glb(url, size = 2) { const o = (await new GLTFLoader().loadAsync(url)).scene, b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), k = size / Math.max(...b.getSize(new THREE.Vector3()).toArray()); o.position.sub(c).multiplyScalar(k); o.scale.multiplyScalar(k); const g = new THREE.Group(); g.add(o); this.scene.add(g); return g; }
  /** camera distance at which a surface at depth z shows `px` design pixels per unit: match cuts from 2D into 3D */
  distFor(pxPerUnit, fov = 24, z = 0) { return M.H / pxPerUnit / 2 / Math.tan(fov * Math.PI / 360) + z; }
  /** where a 3D point lands in design pixels, to pin 2D labels to 3D parts */
  project(x, y, z, group) { const v = new THREE.Vector3(x, y, z); if (group) group.localToWorld(v); v.project(this.cam); return [(v.x + 1) / 2 * M.W, (1 - v.y) / 2 * M.H]; }
  /** ox, oy move the picture in design pixels (a lens shift). Never translate the finished layer: its edge would slice the object. */
  render({ dist = 6, fov = 24, x = 0, y = 0, tx = x, ty = y, ox = 0, oy = 0 } = {}) { this.cam.fov = fov; this.cam.position.set(x, y, dist); this.cam.lookAt(tx, ty, 0); this.cam.setViewOffset(M.W, M.H, -ox, -oy, M.W, M.H); this.scene.updateMatrixWorld(true); this.r.render(this.scene, this.cam); return this.r.domElement; }
  /** render and composite. shadow drops the silhouette behind the object, softly */
  draw(o = {}) {
    const el = this.render(o), sh = { y: 70, blur: 110, a: .3, c: '#0b0a14', ...(o.shadow || {}) };
    M.group(() => { const k = M.pxScale(); M.ctx.imageSmoothingQuality = 'high'; if (o.shadow !== false) { M.ctx.shadowColor = M.rgba(sh.c, sh.a); M.ctx.shadowBlur = sh.blur * k; M.ctx.shadowOffsetY = sh.y * k; } M.ctx.drawImage(el, 0, 0, M.W, M.H); });
  }
}
const floor5 = Math.floor;
