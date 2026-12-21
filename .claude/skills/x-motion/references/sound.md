# Sound

Many people watch muted, so the film must work silent. Sound is what makes it feel expensive for everyone else. All of it is synthesised, so there is nothing to license.

```js
sound: {
  bpm: 120, root: 45, mode: 'minor' | 'major', style: 'house' | 'half' | 'pulse' | 'none', seed: 7,
  sections: [{ at: 0, drums: 1, bass: 1, chords: .6, lead: .5, muffle: 0 }, …],     // each holds until the next
  cues: [[EV.click, 'switch', { gain: 1.4, pan: -.3, pitch: 4 }], …],
  voice: 'assets/voice.wav', voice_at: 0, voice_gain: 1,           // optional voiceover; everything else ducks under it (see characters.md)
  music: 'assets/track.mp3', music_from: 12, music_gain: .8,       // optional: the user's own licensed track replaces the score
}
```

- `house` upbeat launch · `half` heavy and confident · `pulse` cinematic, technical · `none` effects only
- Grid: a beat is 60 / bpm. At 120 it is .5 s, at 128 .469, at 100 .6. Put cuts, clicks and landings on beats or half beats.
- **Use silence.** Drop the music to 0 at the turn, let one effect play alone, then bring it all back on the reveal. `muffle: 1` puts it underwater before a drop.

| Cue (t is the impact) | For |
|---|---|
| `click` `tap` `switch` | cursor, finger, toggle |
| `pop` `tick` `type` | items appearing, counters, typing |
| `swipe` `whoosh` `bigwhoosh` | small, medium, full-frame moves; t is peak speed |
| `suck` `riser` | things pulled in, build-up; t is the **end** |
| `hit` `boom` | landings; at most 3-4 per film |
| `ding` `ping` `success` `shimmer` | done, notification, final win, reveal |
| `buzz` `glitch` | annoyance, errors |

- Every visible action has a sound, at its exact time from `EV`. Not every sound needs to be loud: secondary ones at .3-.6.
- Rising `pitch` across a series makes it feel like progress. Pan follows position on screen.
- Do not fetch commercial songs. Warn the user that a copyrighted track can get a post muted or removed.
- You cannot hear the result. Say so, and ask the user to listen once on headphones and once on a phone.
