#!/usr/bin/env node
// film.mjs: scaffold, look, check, render.  Run with no arguments for help.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync, cpSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join, resolve, dirname, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cpus } from 'node:os';
const SKILL = resolve(dirname(fileURLToPath(import.meta.url)), '..'), ENGINE = join(SKILL, 'engine');
const HELP = `film.mjs <command> <project folder> [options]
  new      DIR [--from starter|hush]                 copy a starting film
  clip     DIR recording.mp4 name [--fps 30] [--width 1600] [--from 2] [--len 6]   screen recording → assets/name/
  voice    DIR recording.m4a                         add a voiceover → assets/voice.wav, and print where each phrase starts
  still    DIR 0.4,2.1,5     [--format wide]          exact moments, full size → out/still-*.jpg
  sheet    DIR [--every .5] [--from 0] [--to 4]       contact sheet → out/sheet.jpg
  check    DIR                                        overlaps, clipping, small text, reading time, dead air, hook, ending
  sound    DIR                                        out/mix.wav only
  proof    DIR                                        half size, 30 fps, 2 blur samples, with sound
  final    DIR [--fps 60] [--samples 6]               full-quality MP4 for X → out/<name>-<format>.mp4
  preview  DIR [--port 4173]                          play it live in a browser
Every command accepts --format feed|wide|square|vertical (default: the film's own).`;
const argv = process.argv.slice(2), pos = [], opt = {};
for (let i = 0; i < argv.length; i++) argv[i].startsWith('--') ? opt[argv[i].slice(2)] = argv[++i] : pos.push(argv[i]);
const [cmd, dirArg, ...rest] = pos; if (!cmd || !dirArg) { console.log(HELP); process.exit(cmd ? 1 : 0); }
const DIR = resolve(dirArg), OUT = join(DIR, 'out'), die = m => { console.error(m); process.exit(1); };
const run = (c, a) => { const r = spawnSync(c, a, { stdio: ['ignore', 'inherit', 'inherit'] }); if (r.error) die(`${c}: ${r.error.message}`); if (r.status) die(`${c} failed`); };

if (cmd === 'new') {
  if (existsSync(join(DIR, 'film.js'))) die('There is already a film in ' + DIR);
  const src = join(SKILL, 'examples', opt.from || 'starter'); if (!existsSync(src)) die('No example called ' + opt.from);
  mkdirSync(DIR, { recursive: true }); cpSync(src, DIR, { recursive: true, filter: p => !p.slice(src.length).split(sep).includes('out') }); console.log('Edit ' + join(DIR, 'film.js')); process.exit(0);
}
if (!existsSync(join(DIR, 'film.js'))) die(`No film.js in ${DIR}. Start with: film.mjs new ${dirArg}`);
if (cmd === 'clip') {
  const [src, name] = rest; if (!src || !name || !existsSync(src)) die('clip DIR recording.mp4 name');
  const to = join(DIR, 'assets', name), fps = Number(opt.fps || 30); if (existsSync(to) && !existsSync(join(to, 'clip.json'))) die(to + ' exists and is not a clip'); rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true });
  run('ffmpeg', ['-v', 'error', '-ss', String(opt.from || 0), ...(opt.len ? ['-t', opt.len] : []), '-i', src, '-vf', `fps=${fps},scale='min(${opt.width || 1600},iw)':-2:flags=lanczos`, '-q:v', '2', '-start_number', '0', join(to, '%05d.jpg')]);
  const frames = readdirSync(to).length, p = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', join(to, '00000.jpg')], { encoding: 'utf8' }).stdout.trim().split(',').map(Number);
  writeFileSync(join(to, 'clip.json'), JSON.stringify({ fps, frames, width: p[0], height: p[1] })); console.log(`assets: { ${name}: 'assets/${name}/' }   ${frames} frames, ${(frames / fps).toFixed(2)} s`); process.exit(0);
}

if (cmd === 'voice') {
  const src = rest[0]; if (!src || !existsSync(src)) die('voice DIR recording'); const to = join(DIR, 'assets/voice.wav'); mkdirSync(dirname(to), { recursive: true }); if (resolve(src) === to) die('Keep the original recording somewhere else'); run('ffmpeg', ['-v', 'error', '-y', '-i', src, '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', to]);
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', to, '-af', `silencedetect=n=-${Math.abs(opt.floor || 34)}dB:d=${Number(opt.gap || .16)}`, '-f', 'null', '-'], { encoding: 'utf8' }).stderr, d = Number(/Duration: \d+:(\d+):([\d.]+)/.exec(r).slice(1).reduce((a, x) => a * 60 + Number(x), 0)), st = [...r.matchAll(/silence_start: (-?[\d.]+)/g)].map(m => Number(m[1])), en = [...r.matchAll(/silence_end: ([\d.]+)/g)].map(m => Number(m[1])); let at = 0; const ph = [];
  st.forEach((s, i) => { if (s - at > .08) ph.push([at, s]); at = en[i] ?? d; }); if (d - at > .08) ph.push([at, d]); console.log(`sound: { voice: 'assets/voice.wav' }   ${d.toFixed(2)} s, ${ph.length} phrases`); ph.forEach(([a, b]) => console.log(`${a.toFixed(2)}  to ${b.toFixed(2)}`)); process.exit(0);
}

// ── server: the project at /, the engine at /engine/
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.glb': 'model/gltf-binary' };
const server = createServer((q, r) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), eng = u === '/' || u.startsWith('/engine/'), base = eng ? ENGINE : DIR;
  const f = u === '/mix.wav' ? join(OUT, 'mix.wav') : resolve(base, '.' + (u === '/' ? '/index.html' : eng ? u.slice(7) : u));
  if (!f.startsWith(base + sep) && !f.startsWith(OUT)) { r.writeHead(403); return r.end(); }
  try { const d = readFileSync(f); r.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(d); } catch { r.writeHead(404); r.end(); }
});
await new Promise(ok => server.listen(cmd === 'preview' ? Number(opt.port || 4173) : 0, '127.0.0.1', ok));
const URL_ = `http://127.0.0.1:${server.address().port}/`;
if (cmd === 'preview') { if (!existsSync(join(OUT, 'mix.wav'))) console.log('No sound yet: run the sound command first.'); console.log(URL_ + (opt.format ? '?format=' + opt.format : '')); await new Promise(() => {}); }

function playwright() { for (const from of [import.meta.url, join(process.cwd(), 'x.js'), join(DIR, 'x.js')]) for (const n of ['playwright', 'playwright-core']) try { return createRequire(from)(n); } catch {} die('Playwright is missing. In the project folder run: npm i playwright && npx playwright install chromium'); }
const chrome = [process.env.CHROME_PATH, '/opt/pw-browsers/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => p && existsSync(p));
const pw = playwright(); const args = ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--force-color-profile=srgb'];
const launch = async () => { try { return await pw.chromium.launch({ args }); } catch (e) { if (!chrome) throw e; return pw.chromium.launch({ args, executablePath: chrome }); } };
const browsers = [];
async function open(k = 1) {   // one browser per worker: separate processes, so frames really render in parallel
  const b = await launch(); browsers.push(b); const p = await b.newPage(); p.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && console.error('page:', m.text())); p.on('response', r => r.status() === 404 && !/favicon|mix\.wav/.test(r.url()) && console.error('missing file:', r.url()));
  await p.goto(`${URL_}?k=${k}${opt.format ? '&format=' + opt.format : ''}`); await p.waitForFunction(() => window.ready || window.failed, null, { timeout: 120000 }); const f = await p.evaluate(() => window.failed); if (f) { await done(); die('film.js failed:\n' + f); } return p;
}
const done = async () => { await Promise.all(browsers.map(b => b.close())); server.close(); };
const info = p => p.evaluate(() => { const { duration, sound, name, format, checks } = window.film; return { duration, sound, name, checks, w: document.querySelector('canvas').width, h: document.querySelector('canvas').height, format: new URLSearchParams(location.search).get('format') || format || 'feed', shots: window.film.shots.map(s => ({ name: s.name, at: s.at })) }; });
mkdirSync(OUT, { recursive: true });

function mix(m) {   // returns an audio path or null
  if (!m.sound) return null; const wav = join(OUT, 'mix.wav'), js = join(OUT, 'score.json'); writeFileSync(js, JSON.stringify({ ...m.sound, voice_wav: m.sound.voice && !m.sound.music ? join(DIR, m.sound.voice) : undefined, style: m.sound.music ? 'none' : m.sound.style, duration: m.duration }));
  if (m.sound.voice && !existsSync(join(DIR, m.sound.voice))) die('Missing ' + m.sound.voice + ': run the voice command'); if (m.sound.voice && m.sound.music) console.error('NOTE: with your own music, the voice is mixed on top of it');
  const py = [process.env.PYTHON, 'python3', 'python'].filter(Boolean).find(c => spawnSync(c, ['-c', 'import numpy']).status === 0); if (!py) die('Sound needs Python with numpy: pip install numpy');
  const tmp = m.sound.music ? join(OUT, 'sfx.wav') : wav; run(py, ['-I', join(SKILL, 'scripts/sound.py'), js, tmp]);
  if (m.sound.music) run('ffmpeg', ['-v', 'error', '-y', '-ss', String(m.sound.music_from || 0), '-i', join(DIR, m.sound.music), '-i', tmp, ...(m.sound.voice ? ['-i', join(DIR, m.sound.voice)] : []), '-filter_complex', `[0:a]aresample=48000,volume=${m.sound.music_gain ?? .8},apad[m0];${m.sound.voice ? `[2:a]adelay=${Math.round((m.sound.voice_at || 0) * 1000)},loudnorm=I=-16:TP=-2,aresample=48000,aformat=channel_layouts=stereo,apad,asplit[v][k];[m0][k]sidechaincompress=threshold=.03:ratio=6:attack=15:release=250[m]` : '[m0]anull[m]'};[1:a]volume=${(m.sound.sfx_gain ?? 1) * .6}[s];[m][s]${m.sound.voice ? '[v]amix=3' : 'amix=2'}:normalize=0:duration=longest,atrim=0:${m.duration},afade=t=out:st=${m.duration - .5}:d=0.5`, '-t', String(m.duration), wav]);
  return wav;
}
async function video(file, k, fps, samples, crf, preset) {
  const n = Math.min(Number(opt.workers) || Math.max(1, cpus().length), 8), pages = await Promise.all(Array.from({ length: n }, () => open(k))), m = await info(pages[0]), total = Math.round(m.duration * fps), wav = mix(m), t0 = Date.now();
  const a = wav ? ['-i', wav] : [], af = wav ? ['-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '256k', '-shortest'] : [];
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', 'pipe:0', ...a, '-vf', 'crop=trunc(iw/2)*2:trunc(ih/2)*2,scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-profile:v', 'high', '-crf', String(crf), '-maxrate', '24M', '-bufsize', '48M', '-preset', preset, '-g', String(fps * 2), '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', ...af, '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  let next = 0, wrote = 0, fail = null; const buf = new Map(), wake = []; const closed = new Promise(ok => ff.on('close', ok)); ff.stdin.on('error', e => fail = e); ff.on('error', e => fail = e);
  const flush = async () => { while (buf.has(wrote)) { const d = buf.get(wrote); buf.delete(wrote); wrote++; if (!ff.stdin.write(d)) await Promise.race([new Promise(ok => ff.stdin.once('drain', ok)), closed]); if (wrote % (fps * 2) === 0) process.stderr.write(`\r${wrote}/${total} frames, ${((Date.now() - t0) / 1000).toFixed(0)} s `); wake.splice(0).forEach(f => f()); } };
  let chain = Promise.resolve();
  await Promise.all(pages.map(async p => { while (next < total && !fail) { const i = next++; const d = Buffer.from(await p.evaluate(([t, s, f]) => window.jpeg(t, s, f), [i / fps, samples, fps]), 'base64'); buf.set(i, d); chain = chain.then(flush); while (i - wrote > 90 && !fail) await new Promise(ok => wake.push(ok)); } }));
  await chain; ff.stdin.end(); if (await closed || fail) { await done(); die('Encoding failed: ' + (fail?.message || 'see ffmpeg output')); }
  const secs = (Date.now() - t0) / 1000; console.log(`\n${file}\n${m.w}x${m.h} ${fps} fps, ${m.duration} s, ${(statSync(file).size / 1e6).toFixed(1)} MB, rendered in ${secs.toFixed(0)} s`);
  const pr = spawnSync('ffprobe', ['-v', 'error', '-count_packets', '-select_streams', 'v', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', file], { encoding: 'utf8' }).stdout; if (parseInt(pr) !== total) console.error(`WARNING: expected ${total} frames, file has ${parseInt(pr)}`);
}
const tile = async (p, times, cols, w, file) => { await p.evaluate(async ([ts, cols, w]) => { const s = document.querySelector('canvas'), h = Math.round(w * s.height / s.width), c = document.createElement('canvas'); c.width = cols * (w + 6); c.height = Math.ceil(ts.length / cols) * (h + 6); const x = c.getContext('2d'); x.fillStyle = '#222'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; ts.forEach((t, i) => { window.frame(t, 3); const X = i % cols * (w + 6) + 3, Y = Math.floor(i / cols) * (h + 6) + 3; x.drawImage(s, X, Y, w, h); x.fillStyle = '#000c'; x.fillRect(X, Y, 58, 20); x.fillStyle = '#7f7'; x.font = '13px monospace'; x.fillText(t.toFixed(2), X + 6, Y + 14); }); window.sheet = c.toDataURL('image/jpeg', .9).split(',')[1]; }, [times, cols, w]); writeFileSync(file, Buffer.from(await p.evaluate(() => window.sheet), 'base64')); console.log(file); };

if (cmd === 'sound') { const p = await open(.25); mix(await info(p)); console.log(join(OUT, 'mix.wav')); }
else if (cmd === 'still') { const p = await open(); for (const t of (rest[0] || '0').split(',').map(Number)) { const f = join(OUT, `still-${t}.jpg`); writeFileSync(f, Buffer.from(await p.evaluate(t => window.jpeg(t, 4, 60), t), 'base64')); console.log(f); } }
else if (cmd === 'sheet') { const p = await open(.5), m = await info(p), e = Number(opt.every || .5), a = Number(opt.from || 0), b = Math.min(Number(opt.to || m.duration), m.duration), ts = []; for (let t = a; t < b - 1e-6; t += e) ts.push(t); const wide = m.w > m.h; await tile(p, ts, wide ? 4 : 7, wide ? 440 : 250, join(OUT, 'sheet.jpg')); }
else if (cmd === 'proof') await video(join(OUT, 'proof.mp4'), .5, 30, 2, 20, 'veryfast');
else if (cmd === 'final') { const j = opt.format || /format:\s*['"](\w+)/.exec(readFileSync(join(DIR, 'film.js'), 'utf8'))?.[1] || 'feed', n = (/name:\s*['"]([^'"]+)/.exec(readFileSync(join(DIR, 'film.js'), 'utf8'))?.[1] || 'film').toLowerCase().replace(/[^a-z0-9]+/g, '-'); await video(join(OUT, `${n}-${j}.mp4`), 1, Number(opt.fps || 60), Number(opt.samples || 6), 16, 'medium'); }
else if (cmd === 'check') {
  const ps = await Promise.all(Array.from({ length: Math.min(4, cpus().length) }, () => open(.5))), m = await info(ps[0]), step = .1, F = Array.from({ length: Math.ceil(m.duration / step - 1e-6) }, (_, i) => ({ t: i * step }));
  let nx = 0; await Promise.all(ps.map(async p => { while (nx < F.length) { const f = F[nx++]; Object.assign(f, await p.evaluate(t => window.probe(t), f.t)); } }));
  const s2 = m.format === 'wide' ? [1920, 1080] : m.format === 'feed' ? [1080, 1350] : m.format === 'square' ? [1080, 1080] : [1080, 1920], [W, H] = s2, bad = [], warn = [], diff = (a, b) => a.l.reduce((s, v, i) => s + Math.abs(v - b.l[i]), 0) / a.l.length, sd = f => { const m = f.l.reduce((a, b) => a + b) / f.l.length; return Math.sqrt(f.l.reduce((a, b) => a + (b - m) ** 2, 0) / f.l.length); };
  const seen = new Map(), hits = new Map(), edge = new Map(), small = new Map(), tm = x => x.toFixed(1) + 's';
  for (const f of F) { const T = f.text.filter(x => x.a > .6);
    for (const x of T) { const k = x.s.replace(/\d+/g, '#'); if (!x.ui && !x.caption && x.a > .85) { const e = seen.get(k) || { n: 0, words: x.s.trim().split(/\s+/).length, t: f.t, s: x.s }; e.n++; seen.set(k, e); }
      const on = x.x + x.w > 0 && x.x < W && x.y + x.h > 0 && x.y < H; if (!on) continue; const m = Math.min(W, H) * .035; if (!x.bleed && !x.ui && (x.x < m || x.x + x.w > W - m || x.y < m || x.y + x.h > H - m)) edge.set(k, [...(edge.get(k) || []), f.t]); const b = small.get(k); if (!b || x.px > b.px) small.set(k, { t: f.t, px: Math.round(x.px), ui: x.ui }); }
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j]; if (a.bleed || b.bleed || (a.ui && b.ui && a.s === b.s)) continue; const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (ox > 2 && oy > 2 && ox * oy > .08 * Math.min(a.w * a.h, b.w * b.h)) { const k = `"${a.s}" over "${b.s}"`; hits.set(k, [...(hits.get(k) || []), f.t]); } } }
  for (const [k, v] of hits) if (v.length > 1) bad.push(`text overlap: ${k} at ${tm(v[0])}-${tm(v.at(-1))}`);
  for (const [k, v] of edge) if (v.length > 2) bad.push(`text at or past the frame edge: "${k}" at ${tm(v[0])}-${tm(v.at(-1))} (mark bleed:true if intended)`);
  for (const [k, v] of small) if (v.px < Math.min(W, H) * (v.ui ? .018 : .03)) warn.push(`small for a phone: "${k}" ${v.px}px at ${tm(v.t)}${v.ui ? ' (UI)' : ''}`);
  for (const e of seen.values()) { const need = .25 + e.words * .22; if (e.n * step + .05 < need) warn.push(`too fast to read: "${e.s}" is settled for ${tm(e.n * step)}, needs about ${need.toFixed(1)}s`); }
  const D = F.slice(1).map((f, i) => diff(f, F[i])); let q = 0; D.forEach((d, i) => { if (d < .12) q++; else { if (q * step >= .8) warn.push(`dead air: nothing moves ${tm(F[i - q].t)}-${tm(F[i].t)}`); q = 0; } });
  if (sd(F[0]) < 6) bad.push('frame 0 is nearly blank: it is the thumbnail and the first thing in the feed'); const hook = F.find(f => f.text.some(x => !x.ui && x.a > .85 && x.px > Math.min(W, H) * .07)); if (!hook) bad.push('no large readable text anywhere: the film does not work muted'); else if (hook.t > 1.05) bad.push(`first large readable text settles at ${tm(hook.t)}; get it under 1.0s`);
  const tail = q * step; if (tail > 2.4) warn.push(`the last ${tm(tail)} are a still`); for (let i = 1; i < F.length - 1; i++) if (sd(F[i]) < 2 && sd(F[i + 1]) < 2) { warn.push(`empty frame around ${tm(F[i].t)}`); i += 5; }
  for (const c of m.sound?.cues || []) if (c[0] < 0 || c[0] > m.duration) bad.push(`cue outside the film: ${c}`); if (m.duration > 140) bad.push('longer than 140 s: free X accounts cannot post it'); else if (m.duration > 35) warn.push('over 35 s is long for a feed promo');
  console.log(`${m.format}, ${m.duration}s, ${F.length} samples, first readable text ${hook ? tm(hook.t) : 'never'}`); bad.forEach(x => console.log('FIX   ' + x)); warn.forEach(x => console.log('LOOK  ' + x)); console.log(bad.length ? `${bad.length} to fix` : 'CLEAN'); if (bad.length) process.exitCode = 1;
}
else { await done(); die(HELP); }
await done();
