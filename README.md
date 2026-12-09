<div align="center">

<img src="docs/media/cover-landscape.png" alt="TimberDrop: Wood Pin Puzzle" width="100%" />

# 🪵 TimberDrop: Wood Pin Puzzle

**A tactile HTML5 physics puzzle game powered by Matter.js, React 19, and a studio-grade ASMR Web Audio engine.**

[![React 19](https://img.shields.io/badge/React-19.0-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5+-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Matter.js](https://img.shields.io/badge/Physics-Matter.js-4B5563?style=for-the-badge)](https://brm.io/matter-js/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Web Audio API](https://img.shields.io/badge/Audio-Web_Audio_API-F59E0B?style=for-the-badge)](soundeffect.md)

*Pull the wooden pins in the right sequence, swing hinged oak beams under real gravity, and guide every marble safely into the checkmark barrel.*

</div>

---

## 🎬 Gameplay Preview

<div align="center">

https://github.com/VivekPalhal/timberdrop-wood-pin-puzzle/raw/main/docs/media/gameplay-preview.mp4

*(If the video player doesn't load inline in your viewer, [watch the landscape preview MP4](docs/media/gameplay-preview.mp4) or [portrait preview MP4](docs/media/gameplay-portrait.mp4).)*

</div>

### 📸 In-Game Workshop View

<div align="center">
  <img src="docs/media/gameplay-screenshot.png" alt="TimberDrop In-Game Puzzle Board" width="88%" />
</div>

---

## ✨ Key Features

- **Realistic 2D Rigid-Body Physics (`Matter.js`)**: Fixed-60Hz simulation with hinged 1-pin pivoting beams, 2-pin locked planks, angular velocity damping, and sliding-to-rolling marble friction regimes with sawdust & ribbon trails.
- **10 Hand-Crafted Contraption Stages**: Progressive puzzle design introducing trapdoors, decoy hazard barrels, drawbridges, pendulum diverters, and multi-marble cascades.
- **Carpenter Power Tools & Boosters**:
  - **Undo (`1 Free` / `5 Gems`)**: Full physics-state snapshot rewind (pins, planks, velocities, and marbles).
  - **Auto-Pull Pin (`10 Gems`)**: Automatically pulls the next optimal pin in the solution sequence.
  - **Hammer (`15 Gems`)**: Smashes and splinters any obstructing wooden plank off the board.
  - **Add Pin / Brass Drill (`15 Gems`)**: Bores a new brass pivot pin anywhere on the board or inside a plank.
  - **Carpenter's Hint (`5 Gems`)**: Highlights the target pin with golden sparkles and tactical guidance.
- **Tactile ASMR Audio & Dynamic Music Engine**:
  - **50 Curated Studio Foley WAVs** with stereo panning, room convolver reverb, anti-spam cooldowns, and dynamic music ducking.
  - **Material-Aware Marble Acoustics**: Lacquer, wood, steel, glass, and glowing marbles each produce distinct impact and rolling textures.
  - **Xylophone Bounce Combos**: Rapid multi-plank bounces escalate up a musical xylophone scale.
  - **4 Dynamic Workshop Soundtracks**: *Artisan's Marimba*, *Clockwork Kalimba*, *Hearthside Lute & Flute*, and *Grand Contraption Tempo* with smooth crossfading and intensity states.
- **Polished Workshop UI**: Carved wooden shutter transitions (`WoodScreenWipe`), 3-star victory wood-chip & confetti cannons (`WoodChipVictoryOverlay`), and persistent `localStorage` save progress.

---

## 🗺️ Workshop Stages

| Stage | Title | Puzzle Challenge |
| :---: | :--- | :--- |
| **1** | **The Workshop Ramp** | Pull the blocking brass pin to release the marble down the carved oak chute. |
| **2** | **Hinged Trapdoor** | Unbolt the right side of the upper shelf so it swings down as a bridge. |
| **3** | **Zig-Zag Cascade** | Prepare the lower switchback ramp before releasing the marble from the top. |
| **4** | **The Decoy Trap** | One pin drops the marble into the skull trap; the other guides it safely home. |
| **5** | **Drawbridge Chasm** | Drop the suspended bridge beam onto the lower trestle before tilting the launch shelf. |
| **6** | **Pendulum Diverter** | Tilt the center diverter plank left to bypass the hazard barrel below. |
| **7** | **Twin Marbles** | Both the crimson and golden workshop marbles must land in the goal barrel. |
| **8** | **The Precision Sluice** | Thread the marble past two hazard barrels using sequential hinged chutes. |
| **9** | **Crossfire Workshop** | Clear the central cross-beam and pivot both ramps into the center basket. |
| **10** | **Master Carpenter’s Finale** | Orchestrate a three-stage timber cascade across the entire workshop. |

---

## 🔮 Workshop Marble Skins

Unlock and equip 6 material-themed marbles in the **Master Lathe & Foundry** shop—each changing both visual shaders/particle trails and impact acoustics:

| Skin | Material | Cost | Description |
| :--- | :--- | :---: | :--- |
| **Crimson Lacquer** | `Lacquer` | Starter | Hand-polished workshop lacquer sphere with ivory equator bands. |
| **Burl Heartwood** | `Wooden` | 30 Gems | Lathe-turned walnut and honey-oak sphere with concentric growth rings. |
| **Mirror Anvil Steel** | `Metallic` | 45 Gems | Heavy forged ball-bearing steel with high-contrast specular chrome reflection. |
| **Artisan Sea Glass** | `Glass` | 55 Gems | Translucent blown aquamarine glass marble with internal caustic bubbles. |
| **Gilded Clockwork Brass** | `Metallic` | 65 Gems | Burnished workshop brass sphere with engraved meridian rings. |
| **Luminous Forge Ember** | `Glowing` | 80 Gems | Radiant hearth-forged core casting a warm golden-emerald luminescence. |

---

## 🗂️ Project Structure

```text
├── public/
│   └── audio/
│       ├── music/                  # Workshop soundtrack assets
│       └── sfx/                    # 50 curated studio WAVs (pins, wood, marble, tools, goals, timer, UI)
├── docs/
│   └── media/                      # Cover art, gameplay screenshot, and preview MP4s
├── src/
│   ├── audio/
│   │   ├── audioAssets.ts          # Typed SFX registry, buses, cooldowns & priorities
│   │   ├── audioConfig.ts          # Volume defaults, thresholds & intensity multipliers
│   │   ├── audioUtils.ts           # Stereo panning, material normalization & room impulse response
│   │   ├── gameEvents.ts           # Typed game event emitter
│   │   ├── musicManager.ts         # Dynamic adaptive BGM & crossfader
│   │   ├── sfxManager.ts           # Buffer-cached foley player + combo & voice-limit manager
│   │   └── soundEngine.ts          # Master hierarchical audio bus & public API
│   ├── components/
│   │   ├── LevelSelectScreen.tsx   # Wooden pegboard level map
│   │   ├── MarbleShopModal.tsx     # Material-filtered marble skin foundry
│   │   ├── WoodChipVictoryOverlay.tsx # Confetti & wood-chip particle victory screen
│   │   ├── WoodPuzzleCanvas.tsx    # Matter.js physics engine & 2D Canvas renderer
│   │   └── WoodScreenWipe.tsx      # Carved wooden shutter screen transitions
│   ├── data/
│   │   ├── levels.ts               # 10 hand-crafted puzzle definitions
│   │   └── marbleSkins.ts          # 6 marble skin definitions & palettes
│   ├── types/game.ts               # Shared TypeScript interfaces
│   ├── App.tsx                     # Game state machine, HUD, power tools & settings
│   └── main.tsx                    # React entry point
├── server.ts                       # Express + Vite dev/prod server & optional Gemini endpoints
├── soundeffect.md                  # Complete audio & foley design bible
├── package.json
└── vite.config.ts
```

---

## 🚀 Run Locally

### Prerequisites
- **Node.js** `18+`

### 1. Install Dependencies
```bash
npm install --legacy-peer-deps
```

### 2. Optional Environment Variables
Copy `.env.example` to `.env` if you want to enable optional Gemini music/art endpoints in `server.ts`:
```bash
cp .env.example .env
```

### 3. Start Development Server
```bash
npm run dev
```
Open **`http://localhost:3000`** in your browser.

### 4. Production Build & Type Check
```bash
npm run lint      # Runs tsc --noEmit
npm run build     # Outputs production bundle to dist/
```

---

<div align="center">
  <img src="docs/media/cover-square.png" alt="TimberDrop Square Cover" width="220" />
  <br /><br />
  <sub>Built with Matter.js, React 19, Tailwind CSS, and the Web Audio API.</sub>
</div>
