# Characters, stories and voiceover

A clay-style mascot acting out the customer's problem. Different genre from a UI film, so choose it on purpose.

**Use it when** the pain is human and visible (waiting, chasing, forgetting, drowning in something), when the product is boring to look at, or when there is a true story worth telling. **Do not use it when** the interface itself is the impressive part, for a serious or security product with a sober brand, or to avoid showing the product: the real screen must still appear for at least a quarter of the film.

## The story comes first

1. **Open on a choice or sight that looks wrong**, understandable in one second, with the key prop already in shot. "Why is he growing a beard?"
2. Every beat answers the question the last one raised. One new fact per shot.
3. **Exaggerate one thing only**, and make it physical: time becomes a beard, messages become a pile.
4. The product arrives as the cause of the change, not as a logo.
5. **The last shot gives an early detail a new meaning**: same place, same framing, opposite state.

Promo: 10-20 s and 3-5 shots. Narrated story: 25-50 s, a cut every 1-2 s, always on a word. Never present an invented story as something that happened; keep real events and figures in `facts.md` with sources.

## The kit

```js
import { ToonStage, Toon, coin, sheet, handset, ball, box, cyl, group, clay } from 'x-motion/toons';
// init()
st = new ToonStage({ day: '#ffcf8f', night: '#27316b' });
leo = new Toon(st, { color: '#ff5f38', build: 'bean' | 'tall' | 'round', extras: ['glasses', 'cap', 'tuft', 'bow', 'beard'], accent: '#2b55ff' });
phone = handset(st, .92); phone.paint((w, h) => { /* any 2D drawing or image() */ });
// draw(t)
st.light({ night: 0..1, sun: radians });              // sweep both for a time-lapse
leo.pose({ t, x, z, yaw, mood: ['worried', 'thrilled', p], l: 'hips', r: ['rest', 'up', p], look: [x, y], jump, squash, lean, tilt, talk });
leo.hold(phone.group, 1, [0, .3, .17]);               // 0 left, 1 right. z under .15 lets the palm poke through flat props
st.shot([x, y, z], [tx, ty, tz], 32); st.draw();
captions(SCRIPT, t, { accent });
```

Moods: calm happy thrilled smug worried sad cross shocked tired. Hands: rest up hold present hips chin shrug point phone, or `[out, up, forward]`. `st.project(point, object)` gives design pixels for pinning type or an iris.

Give the user's mascot its own silhouette, colours and one signature item. Do not reuse the orange one from `examples/nudge`, and do not imitate a known character. `anchor(y, angle)` returns a spot on the skin for a badge or logo.

## Acting

- Every action is three beats: **anticipate** (`squash` .85, .15 s), **act** (.2-.3 s), **settle** (overshoot, then rest).
- Eyes move first, then the body, then the hands. A look in `look` two or three frames ahead of the turn sells thought.
- One pose per idea, held long enough to read. Constant wobbling reads as nerves, not life.
- Walking: `walk` is the **distance covered**, and x or z must move by that same distance, or the feet slide. For walking along x use `yaw: Math.PI / 2`.
- Change the prop's parent at the exact frame it is released and start its path at the hand.
- Day and night, or a change of ground colour, separates time without a title card.
- Cut on movement, and put the eyes of the next shot where the last ones were.

## Voice and captions

```bash
node SKILL/scripts/film.mjs voice my-film recording.m4a     # → assets/voice.wav, prints where phrases start
```

- **Voice first, pictures second.** Lock the recording, then put cuts on its words. Set `sound: { voice: 'assets/voice.wav', voice_at: 0, voice_gain: 1 }`. The score and effects drop by themselves while someone speaks.
- The command finds pauses, not words. If someone speaks without gaps it finds few: try `--floor 28 --gap 0.1`. Ask the user for the script, and for word times if they have them. You cannot hear it, so ask them to confirm caption sync.
- This skill does not generate a voice. Use the user's own recording or a voice service they have. Never clone a real person's voice without that person's permission.
- Captions: `parseCaptions('2.1 So why|on earth|does it work?\n4.0 -')`. Groups of 1-4 spoken words, `*accent*` on at most one per line, `-` clears the screen. Start the first line at `-1` so frame 0 already carries text.
- Keep captions off faces, hands and the prop. Many people watch muted, so the captions must tell the whole story.

## Check by eye

`sheet --every .06` over the hardest movement, then look for: feet sliding or floating · hands or props through the body · palm through a flat prop · face or key prop cropped (in **every** format) · eyes pointing at nothing · a limb that pops between two frames · night so dark the expression is lost.
