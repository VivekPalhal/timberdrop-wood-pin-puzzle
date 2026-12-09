# TimberDrop Audio Assets Folder (`/assets`)

Upload all your custom sound effects (`.mp3`, `.wav`, `.ogg`, `.m4a`) and background music tracks directly into this `/assets` folder!

The game's audio engine (`src/utils/soundEngine.ts`) and server (`/api/assets/sounds`) automatically serve and detect audio files placed in `/assets`.

---

## Recommended File Names for Automatic Sound Mapping

You can name your uploaded files using any of the filenames below (with `.mp3`, `.wav`, or `.ogg` extensions), or upload them with your own names and tell the assistant to link them:

### 1. Background Music (BGM)
- `bgm.mp3` / `background-music.mp3` / `marimba-workshop.mp3` — Main default background music loop
- `clockwork-kalimba.mp3` — Track 2 background music loop
- `cozy-hearth.mp3` — Track 3 background music loop
- `master-finale.mp3` — Track 4 background music loop

### 2. Pin & Plank Mechanics
- `pin-hover.mp3` — Light wooden tick when hovering over a pin
- `pin-pop.mp3` (or `pin-wood.mp3`) — Pulling a standard wooden peg
- `pin-brass.mp3` — Pulling a golden brass key pin
- `pin-crimson.mp3` — Pulling a crimson hazard pin
- `plank-swing.mp3` — Freed wooden beam swinging on its hinge
- `wood-knock.mp3` — Plank-on-plank hardwood impact thud

### 3. Marble Physics
- `marble-impact.mp3` — Marble hitting a wooden plank
- `marble-glass.mp3` — Cobalt glass marble impact clink
- `marble-metal.mp3` — Brushed steel marble strike
- `marble-roll.mp3` — Rolling marble wood-grain tick
- `wood-skid.mp3` — Marble skidding/sliding on a steep plank

### 4. Carpenter Power Tools & UI
- `hammer-smash.mp3` — Carpenter Hammer smashing a plank
- `drill-insert.mp3` — Brass Drill boring a new socket
- `undo-rewind.mp3` — Rewinding the last pulled pin
- `hint-chime.mp3` — Highlighting the target pin with a sparkle chime
- `button-click.mp3` — UI button click
- `shutter-wipe.mp3` — Wooden shutter transition wipe between levels

### 5. Victory, Confetti & Urgency Cues
- `cup-capture.mp3` — Marble dropping into the carved goal cup
- `confetti-burst.mp3` — Confetti & wood-chip cannon burst on level win
- `win-fanfare.mp3` — Level victory fanfare
- `timer-tick.mp3` — Final 15-second clockwork countdown tick
- `lose-sound.mp3` — Out-of-bounds or timeout cue
- `hazard-lose.mp3` — Falling into a crimson hazard trap cup
