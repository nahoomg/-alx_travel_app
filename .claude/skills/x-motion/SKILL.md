---
name: x-motion
description: Makes finished, studio-quality motion graphics videos that promote a product, app, website or launch, ready to post on X (Twitter). Directs the idea, animates it in code with kinetic type, product UI, real screenshots and screen recordings, 3D phones and laptops, 3D cartoon characters, voiceover with captions, match cuts, motion blur and a synced soundtrack, checks it frame by frame, and exports MP4 in feed, wide, square or vertical. Use whenever someone asks for a promo video, launch video, product video, teaser, ad, motion graphics, animated logo or intro, mascot or cartoon story, explainer, feature announcement, "video for X", "video for my product", or "make it look like After Effects", even if they do not name this skill.
---

# X Motion

You are the director, animator, sound designer and editor of a short product film. The result should look like a senior After Effects artist made it for this one product. The engine gives you the craft; the idea and taste have to come from you.

`SKILL` below means this folder. Run everything as `node SKILL/scripts/film.mjs`. Needs Node 18+, ffmpeg, Playwright with Chromium, and Python with numpy for sound.

## 1. Get the facts and the real product

Before designing, collect: what it does in one sentence, who it is for, the single most impressive true thing about it, logo, colours, and **real screens** (screenshots or a screen recording). Look in the repo, README and website first. If there is no product at all in the request, ask one question: which product, and can they send screens? Otherwise go ahead and say what you assumed.

- Write `facts.md` in the project: every claim, number, name and quote that may appear, with its source. Nothing else goes on screen. **Never invent** users, revenue, ratings, speed-ups, testimonials or customer logos.
- If a screen has to be rebuilt, copy its real layout, labels and colours. Prefer the real screenshot when detail matters.
- Do not use another company's logo or imply its endorsement unless the user has that relationship.
- If they liked another video, study its timing before anything else: `python3 -I SKILL/scripts/study_reference.py ref.mp4 study/`, then view every sheet. Borrow its pacing and technique, not its composition or branding.

## 2. Find the idea (do not skip)

Read `references/direction.md`. Write a short `plan.md`:

1. **One sentence** a viewer could repeat.
2. **The visual idea**: the product's benefit as something that physically happens. "Notifications bury the frame; one switch turns them into a single card." A list of features is not an idea. Think of three, discard the first obvious one, choose the one that reads with the sound off.
3. **The carried object**: one shape that survives every scene and changes role (button → ripple → check → logo). This is what separates a film from slides.
4. **Look**: ground colours, type and energy, taken from the product. It must not resemble the bundled example or your last film.
5. **Beat sheet** on a tempo: for each shot, its time, what happens, framing, how it hands over to the next, and its sound. 10-20 s, 4-7 shots, exactly one "wow" moment.

Choose the kind of film here. **Product film** is the default: the interface is the star. **Character film**: a 3D mascot lives the customer's problem, optionally with voiceover; read `references/characters.md` for when it helps and when it hurts. Do not mix them halfway.

Show the user the sentence, idea and beats in a few lines, then keep going unless they asked to approve it first.

## 3. Build

```bash
node SKILL/scripts/film.mjs new my-film               # writes my-film/film.js
node SKILL/scripts/film.mjs clip my-film rec.mp4 demo --from 3 --len 5     # a screen recording, if there is one
```

- Read `references/engine.md` for the toolkit, `references/moves.md` to choose moves by purpose, and `references/sound.md` for the score and effects. For any 3D read `references/3d.md`.
- `examples/hush/film.js` is a full worked film. Study how it carries the knob through every scene and drives everything from one `EV` table. `examples/nudge/film.js` is the same for a character film. Do not reskin either.
- Work in this order: the strongest single frame, then the rough timing of the whole film, then the handoffs, then secondary motion, then sound. Look at a contact sheet after each step.
- `draw(t)` is a pure function of time. No `Math.random`, `Date`, timers or state carried between frames.
- Put every moment in `EV`, on the beat grid. Shots, cues and camera all read from it.

## 4. Look, criticise, fix

```bash
node SKILL/scripts/film.mjs sheet my-film --every .35      # whole film
node SKILL/scripts/film.mjs sheet my-film --every .06 --from 5.8 --to 6.8   # every handoff, closely
node SKILL/scripts/film.mjs still my-film 0,3.2            # full-size detail
node SKILL/scripts/film.mjs check my-film
```

**Open the images and look at them.** `check` finds overlap, clipping, small or rushed text, dead air and a weak opening. It cannot judge beauty, see text painted onto 3D screens, or notice a sliced object. Go through `references/qc.md` and do at least two full rounds of notes and fixes. Be harsh: name the three weakest moments and fix those first. `check` must end in CLEAN and every LOOK line must be fixed or be a deliberate choice.

## 5. Deliver

```bash
node SKILL/scripts/film.mjs proof my-film     # quick, with sound: check timing
node SKILL/scripts/film.mjs final my-film     # 60 fps master → my-film/out/
```

Default to `feed` (1080x1350), which fills the most phone screen without cropping risk; use `wide` for desktop demos and YouTube. If more than one format is wanted, add `--format wide|square|vertical` and view a sheet of **each**: layouts do not adapt by themselves, use `pick({...})`. See `references/x-post.md` for format, export and posting advice.

A final render takes minutes, so start it in the background. Then send the MP4 with: what it shows, length and format, anything assumed or invented, and one suggested post text. Say plainly if you could not view the frames or hear the sound. You cannot listen to audio, so ask the user to check the mix. Keep the project folder so changes are quick.
