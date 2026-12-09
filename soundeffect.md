# TimberDrop — Complete Audio, Foley & Background Music Design Bible (`soundeffect.md`)

A comprehensive sound-design reference for making **TimberDrop: Wood Pin & Marble Workshop** feel tactile, hyper-responsive, and deeply satisfying (ASMR-style physical puzzle audio).

---

## 1. Core Audio Philosophy: Why Tactile Puzzle Games Feel Addictive

In physical pin-and-marble puzzle games (*Wood Nuts & Bolts*, *Pull the Pin*, *Brio Labyrinth*), **audio is 50% of the tactile illusion**. Players don't just see a wooden peg pull out or a glass marble drop—they feel the weight, friction, and resonance through three micro-sonic layers:

1. **Anticipation (Pre-Action Micro-Feedback)**: Light wooden ticks when hovering over pins or selecting workshop tools.
2. **Physical Release (The Action Transient)**: Crisp, hollow wooden socket pops (`180 Hz → 540 Hz`) paired with a brass ring when pulling a lock pin, immediately followed by the low creak of a freed oak plank swinging under gravity.
3. **Dopamine Escalation (The Chain Reaction)**: Rising pitch steps (`+1 semitone` per consecutive marble bounce or multi-marble capture) culminating in a cork-pop confetti cannon and marimba fanfare.

---

## 2. Complete Sound Effects (SFX) Catalog & Acoustic Recipes

### A. Pin & Plank Mechanics (Core Puzzle Loop)

| Sound Event | Trigger Moment | Acoustic / Foley Character | Frequency & Envelope Spec | Why It Hooks the Player |
| :--- | :--- | :--- | :--- | :--- |
| **Pin Hover Tick** (`playPinHover`) | Pointer enters a clickable pin hitbox | Crisp beechwood watch-escapement tick | `580 Hz → 340 Hz` triangle wave, `28 ms` decay | Makes pins feel physically protruding from the board before clicking |
| **Wood Peg Pop** (`playPinPop('wood')`) | Pulling a standard oak/maple pin | Hollow cork-from-oak-barrel pop + dry wood click | `190 Hz → 530 Hz → 280 Hz` pitch-bend triangle (`160 ms`) | Delivers instant "suction release" satisfaction on every tap |
| **Brass Lock Pin Ring** (`playPinPop('brass')`) | Pulling a golden brass key pin | Hollow socket pop layered with a warm brass bell harmonic | Pop + `1320 Hz → 1760 Hz` sine overtone (`200 ms`) | Signals high-value structural release |
| **Crimson Hazard Pin Pop** (`playPinPop('crimson')`) | Pulling a red danger/trap pin | Deeper, heavier walnut thud + low warning chime | `175 Hz → 490 Hz → 220 Hz` + `980 Hz → 740 Hz` (`210 ms`) | Creates tension when releasing a risky barrier |
| **Plank Hinge Swing** (`playPlankSwing`) | A 2-pin plank loses 1 pin and pivots on its remaining bolt | Warm wooden hinge creak + low air whoosh | `145 Hz → 88 Hz` resonant sine sweep (`150 ms`) | Reinforces the physical mass and torque of the swinging timber beam |
| **Plank-on-Plank Thud** (`playWoodKnock`) | Swinging plank slams into a static block or another plank | Dry hardwood marimba-bar knock with random pitch variation (`±12%`) | `165 Hz → 78 Hz` body + `360 Hz` transient click (`85 ms`) | Prevents ear fatigue while giving beams believable weight |

---

### B. Material-Aware Marble Physics (Skin-Specific Audio)

Every marble skin in the **Marble Collection** has its own acoustic signature on impact and rolling:

| Marble Skin Material | Impact Sound (`playMarbleImpact`) | Rolling Grain Tick (`playMarbleRollTick`) | Skid / Slide Sound (`playWoodSkid`) |
| :--- | :--- | :--- | :--- |
| **Classic Crimson (`Lacquer`)** | Warm lacquered billiard-ball clack (`740 Hz → 360 Hz`, `50 ms`) + oak thud | Soft rhythmic wood-grain tick (`155 Hz–250 Hz`) every `38 px` of travel | Bandpass-filtered noise (`520 Hz–760 Hz`, `Q = 3.2`) when sliding before rolling |
| **Cobalt Glass (`Glass`)** | Bright crystalline glass marble clink (`1480 Hz → 920 Hz`, `55 ms`) | Crisp high-pitched glass-on-oak tick (`240 Hz–345 Hz`) | Silky high-frequency wood-polish slide |
| **Brushed Steel (`Metallic`)** | Heavy anvil-grade steel bearing strike (`860 Hz → 420 Hz` triangle, `75 ms`) | Deep, weighty metallic rumble tick (`195 Hz–300 Hz`) | Gritty metallic scrape on steep inclines |
| **Golden Burl (`Wooden`)** | Hollow boxwood sphere knock (`420 Hz → 210 Hz`, `50 ms`) | Warm, woody marimba-like roll (`150 Hz–230 Hz`) | Dry timber-on-timber friction brush |
| **Emerald & Solar (`Glowing`)** | Harmonic crystal chime (`1120 Hz → 1640 Hz` upward shimmer, `90 ms`) | Luminescent resonant pulse tick (`280 Hz–385 Hz`) | Ethereal resonant whoosh |

> **Pro Tip — Pitch Escalation on Multi-Bounce:**  
> When a marble bounces rapidly down a staircase of planks, increment the impact pitch by `+4%` per bounce within a `600 ms` window (resetting after `600 ms` of calm). This turns every gravity cascade into a musical xylophone run.

---

### C. Carpenter Power Tools & Boosters

| Tool / Action | Sound Name | Sonic Texture | Design Purpose |
| :--- | :--- | :--- | :--- |
| **Carpenter Hammer Smash** | `playHammerSmash` | Explosive bandpass noise splinter burst (`680 Hz`, `190 ms`) + max-intensity oak thud | Makes smashing an obstructing plank feel viscerally powerful |
| **Brass Drill Socket** | `playDrillInsert` | High-torque sawtooth auger whir (`220 Hz → 520 Hz → 190 Hz`, `200 ms`) | Gives mechanical satisfaction when drilling a new pivot pin into a plank |
| **Undo Last Pin** | `playUndoRewind` | Ascending 3-note reverse clockwork ratchet (`G4 → B4 → D5`, `45 ms` spacing) | Feels like rewinding a mechanical wooden automaton |
| **Puzzle Hint Reveal** | `playHintChime` | Sparkling celesta triad (`E5 → A5 → E6`, `55 ms` arpeggio with `320 ms` tail) | Draws the eye and ear immediately to the pulsing golden target pin |

---

### D. Win, Confetti Burst, Cup Capture & Urgency Cues

1. **Goal Cup Capture (`playCupCapture`)**:
   - **Layer 1**: Hollow wooden barrel thump (`playWoodKnock(0.85)`) as the marble drops into the carved cup.
   - **Layer 2**: Ascending 4-note major arpeggio (`C5 → E5 → G5 → C6` at `55 ms` intervals).
   - *Multi-Ball Bonus*: In levels with 2+ marbles, shift the first cup capture to `C5–E5–G5` and the final winning cup capture up a fourth (`F5–A5–C6–F6`) for maximum climax.
2. **Confetti & Wood-Chip Cannon Burst (`playConfettiBurst`)**:
   - **Layer 1 (Cork Pop)**: Fast sine thump (`160 Hz → 420 Hz → 95 Hz` over `110 ms`) mimicking a pressurized confetti cannon.
   - **Layer 2 (Foil Shimmer)**: High-register sparkle cascade (`C6 → E6 → G6 → C7`) synced with the dual-stage particle burst on the `Master Crafted!` overlay (`0 ms` and `+520 ms`, plus whenever the player clicks the timber plaque).
3. **Level Victory Fanfare (`playWinFanfare`)**:
   - Full polyphonic workshop marimba & brass chord fanfare (`C5 → E5 → G5 → [C6 + G5 + E5]`) with a warm `550 ms` acoustic sustain.
4. **Final 15-Second Clockwork Countdown (`playTimerTick`)**:
   - **15s – 7s remaining**: Soft wooden pendulum tick (`620 Hz → 310 Hz`) once per second.
   - **6s – 1s remaining**: Urgent double-intensity escapement chime (`880 Hz → 440 Hz`) that heightens focus without harsh alarm buzzers.
5. **Failure Cues (`playLoseSound`)**:
   - **Out of Bounds / Timeout**: Gentle descending wooden sigh (`F4 → D#4 → C4` triangle wave) that encourages an instant retry without frustration.
   - **Hazard Trap Cup**: Dramatic sawtooth buzz-drop (`D#4 → C#4 → G#3`) signaling the crimson skull cup.

---

## 3. Background Music (BGM) Tracks & Dynamic Mixing

Background music in a puzzle game must maintain **flow state**: rhythmic enough to keep the brain engaged, warm enough to listen to for hours, and carved out in the `800 Hz – 2.5 kHz` range so pin pops and marble clacks always cut through clearly.

### The 4 Built-In Workshop Soundtracks (`WORKSHOP_MUSIC_TRACKS`)

| Track ID | Track Title | Tempo | Instrumentation & Scale | Best Mood / Use Case |
| :--- | :--- | :--- | :--- | :--- |
| `marimba-workshop` | **Artisan’s Marimba** *(Default)* | `108 BPM` | Warm rosewood marimba arpeggios (`C Major 9 Pentatonic`), plucked upright acoustic bass (`C3–A2–F2–G2`), and every-4th-step woodblock tick | Relaxed, tactile everyday puzzle solving |
| `clockwork-kalimba` | **Clockwork Kalimba** | `118 BPM` | Bright brass-tine thumb piano (`G Major`), walking bassline (`G2–B2–C3–D3`), and crisp double-time clockwork escapement ticks | Brisk, playful multi-pin contraption levels |
| `cozy-hearth` | **Hearthside Lute & Flute** | `92 BPM` | Gentle acoustic fingerpicked harp/lute harmonics (`F Lydian`) with deep, slow upright bass notes and sparse percussion | Calm, meditative concentration for tricky 3-star puzzles |
| `master-finale` | **Grand Contraption Tempo** | `128 BPM` | Energetic xylophone groove (`A Dorian`), driving bassline (`A2–C3–D3–E3`), and syncopated workshop woodblocks | High-stakes timed levels & boss contraptions |

---

## 4. Recommended Mixing Levels & Ducking Rules

To keep the audio crisp and never muddy, maintain this gain hierarchy in `soundEngine.ts`:

- **Master SFX Default Volume**: `85%` (`0.85`)
- **Master BGM Default Volume**: `55%` (`0.55`) — keeps background music `-8 dB` below foreground gameplay transients.
- **Frequency Separation**:
  - **Upright Bass (BGM)**: `87 Hz – 165 Hz` (warm foundation)
  - **Wood Knock & Plank Thuds (SFX)**: `115 Hz – 320 Hz` (physical weight)
  - **Marimba / Kalimba Lead (BGM)**: `261 Hz – 659 Hz` (warm midrange)
  - **Pin Pops, Marble Clacks & Hints (SFX)**: `500 Hz – 2100 Hz` (cuts cleanly above the music)
- **Cooldown / Anti-Spam Guards**:
  - `playPinHover`: Minimum `70 ms` cooldown between ticks so sweeping the cursor across pins feels like running a finger along a wooden xylophone rather than digital distortion.
  - `playMarbleRollTick`: Distance-gated (`every 38 px` of tangential rolling distance) so the tick rate naturally speeds up as the marble accelerates and slows down as it settles.
