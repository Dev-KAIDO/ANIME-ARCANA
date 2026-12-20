<div align="center">

<img src="docs/images/hero-banner.jpg" alt="ANIME ARCANA Banner" width="100%" />

# ✦ ANIME ARCANA ✦

**A 3D browser spell-casting action game powered by Three.js, local MediaPipe hand tracking, WebRTC multiplayer, and procedural Web Audio.**

<p>
  <a href="#-quick-start"><img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=0f172a" alt="React 19" /></a>
  <a href="#-architecture"><img src="https://img.shields.io/badge/TypeScript-5%2F7-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" /></a>
  <a href="#-worlds--bosses"><img src="https://img.shields.io/badge/Three.js-WebGL-000000?style=for-the-badge&logo=three.js&logoColor=white" alt="Three.js" /></a>
  <a href="#-12-hand-gesture-spells"><img src="https://img.shields.io/badge/MediaPipe-Hand_Tracking-00BFA5?style=for-the-badge&logo=google&logoColor=white" alt="MediaPipe Hands" /></a>
  <a href="#-online-multiplayer"><img src="https://img.shields.io/badge/PeerJS-WebRTC_P2P-F59E0B?style=for-the-badge" alt="PeerJS" /></a>
  <a href="#-quick-start"><img src="https://img.shields.io/badge/Vite-Build-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" /></a>
</p>

<p>
  <a href="#-gallery">Gallery</a> ·
  <a href="#-features">Features</a> ·
  <a href="#-worlds--bosses">Worlds & Bosses</a> ·
  <a href="#-12-hand-gesture-spells">12 Spells</a> ·
  <a href="#-online-multiplayer">Multiplayer</a> ·
  <a href="#-controls">Controls</a> ·
  <a href="#-quick-start">Quick Start</a>
</p>

</div>

---

## ✨ Overview

**ANIME ARCANA** brings anime hand-sign combat straight into the browser — **100% client-side, zero external paid assets, zero backend server required**.

Cast **12 custom GLSL shader abilities** using your webcam with **MediaPipe Hands** (with live neon skeleton tracking in the bottom-right PiP box) or effortlessly switch to **keyboard & mouse (`1–6`, `Q/E`, `Left Click`)**. Shatter destructible stone pillars across **3 distinct painted worlds**, battle **3 multi-phase bosses** with weak-point crits and Aegis parries, or challenge a friend online via **1v1 Duel** and **Co-op Boss Raid** room codes.

---

## 🖼 Gallery

<div align="center">
  <img src="docs/images/title.png" alt="ANIME ARCANA Title Screen — Emerald Meadow Ruins" width="96%" />
  <br />
  <sub><em>Emerald Meadow Ruins — sunlit floating sanctuaries, swaying instanced grass, reflective lake, and destructible rune pillars.</em></sub>
</div>

<br />

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/boss-meadow.png" alt="Stage 1: Stone Colossus" width="100%" /><br />
      <b>Stage 1 · Stone Colossus</b><br />
      <sub>Emerald Meadow Ruins — Rune-carved ancient titan</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/images/boss-shibuya.png" alt="Stage 2: Cursed Sovereign" width="100%" /><br />
      <b>Stage 2 · Cursed Sovereign</b><br />
      <sub>Twilight Shibuya City — Oni-armored phantom monarch</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/boss-celestial.png" alt="Stage 3: Sky Calamity" width="100%" /><br />
      <b>Stage 3 · Sky Calamity</b><br />
      <sub>Celestial Mountain Peaks — Ivory & gold seraph</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/images/multiplayer-lobby.png" alt="Online Arcana WebRTC Lobby" width="100%" /><br />
      <b>Online Arcana Lobby</b><br />
      <sub>Direct PeerJS WebRTC rooms for 1v1 Duel & Co-op Raid</sub>
    </td>
  </tr>
</table>

<div align="center">
  <img src="docs/images/settings.png" alt="Settings & Audio Mix" width="68%" />
  <br />
  <sub><em>Glassmorphic Settings modal with separate SFX / ambient music sliders, graphics quality presets, and webcam calibration.</em></sub>
</div>

---

## 🚀 Features

| Category | Highlights |
| :--- | :--- |
| 🖐 **Local Hand Tracking** | Real-time **MediaPipe Hands** (`@mediapipe/tasks-vision`) running locally in-browser at a smooth throttled rate, complete with a **dual-tone glowing neon wireframe PiP overlay**, stability meter, and webcam calibration modal. Full keyboard/mouse fallback included. |
| 🪄 **12 GLSL Spell VFX** | Custom Fresnel, FBM plasma noise, volumetric beams, sky-darkening **Crimson Domain**, swirling **Void Purple** vortex, **Kon** spirit fox portal, and **Aegis** parry barrier — all backed by a strict **3-`PointLight` pool** for steady 60 FPS performance. |
| 🌍 **3 Destructible Worlds** | Switch instantaneously (`N`) between **Emerald Meadow Ruins**, **Twilight Shibuya City**, and **Celestial Mountain Peaks**. Shatter ancient rune pillars into pooled physics debris with **Reset Arena (`R`)**. |
| ⚔️ **3-Stage Boss Campaign** | Toggle Boss Mode (`B`) to fight 3 sculpted multi-phase bosses with **Phase II** enrage at 50% HP, glowing **1.6× critical weak points**, orbiting spectral minions, expanding shockwaves, and **Aegis Parry** projectile reflection. |
| 👥 **WebRTC Multiplayer** | Zero-server P2P online rooms via **PeerJS** supporting **1v1 Duel (Best-of-3)** with hit/parry sync & rematch, and **Co-op Boss Raid** with host-authoritative boss synchronization and shareable invite URLs. |
| 🎧 **Procedural Web Audio** | Synthesized charge hums, impact booms, slashes, glass shatters, plus dedicated **per-world ambient music loops** with independent SFX and Music volume buses. |
| 💎 **Frosted Glass HUD** | Translucent dark-glass interface featuring HP/Aura bars, combo ranker (`D → SS`), arched 2-page spell dock, top-center world/boss/online bar, FPS & Quality toggle (`Low` / `Medium` / `High`), and **Gesture Guide (`Tab`)**. |
| 🎯 **Clean Camera Control** | Toggleable **1st-person (sculpted animated 3D hands)** & **3rd-person** views (`V`). Mouse look **only engages when locked (`RMB` / `L`) or holding Right-Click**, leaving your cursor completely free when unlocked (`Esc`). |

---

## 🌍 Worlds & Bosses

| Stage | Arena | Atmosphere | Boss | HP | Accent |
| :---: | :--- | :--- | :--- | :---: | :---: |
| **1** | **Emerald Meadow Ruins** | Sunlit sky dome, floating islands, swaying grass & reflective lake | **Stone Colossus** — *Guardian of the Ancient Ruins* | `1150` | `#38bdf8` |
| **2** | **Twilight Shibuya City** | Neon crosswalk, rain streaks, twilight skyscrapers & wet reflections | **Cursed Sovereign** — *Monarch of Twilight Crossing* | `1550` | `#f43f5e` |
| **3** | **Celestial Mountain Peaks** | Golden sunset sea of clouds, floating peaks & drifting petals | **Sky Calamity** — *Seraph of the Floating Peaks* | `1950` | `#fbbf24` |

> **Combat Tip:** Aim at the boss's glowing chest crystal for **1.6× CRIT** damage. Cast **Aegis Energy Armor** just before an incoming orb hits to **PARRY** and reflect it straight back for massive cyan damage!

---

## 🪄 12 Hand-Gesture Spells

Switch between **Set A** and **Set B** anytime with **`Q` / `E`** (or the hotbar arrows). Cast with the webcam hand gesture or **`1–6` + Left Click**.

### Set A · Strikes & Domain
| Key | Spell | Hand Gesture | Combat Role | Aura | CD |
| :---: | :--- | :--- | :--- | :---: | :---: |
| `1` | **Kon — Spirit Fox Bite** | Fox Sign | Dark portal · Colossal spectral fox chomp | `30` | `5.5s` |
| `2` | **Crimson Domain** | Crossed Fingers | Sky-darkening dome · Rapid slashing arcs | `36` | `7.5s` |
| `3` | **Void Purple** | Pinched Fingers | Gravity orb · Pulls debris then vaporizes | `28` | `4.5s` |
| `4` | **Dimensional Cleave** | Two-Finger Swipe | Razor slash wave · Splits stone pillars | `18` | `2.4s` |
| `5` | **Spiral Wind Orb** | Open Palm | Spinning wind vortex · Radial knockback | `16` | `2.2s` |
| `6` | **Lightning Blade** | Clawed Fingers | Piercing storm dash · High-voltage burst | `22` | `3.4s` |

### Set B · Beams, Summons & Aegis
| Key | Spell | Hand Gesture | Combat Role | Aura | CD |
| :---: | :--- | :--- | :--- | :---: | :---: |
| `1` | **Azure Energy Wave** | Two Cupped Palms | Sustained cyan beam · Heavy ground scorch | `26` | `4.2s` |
| `2` | **Zenith Spirit Bomb** | Hands Raised High | Solar energy orb · Massive crater blast | `42` | `9.0s` |
| `3` | **Great Fireball** | Two-Finger Seal | Blazing sphere · Ember trail explosion | `22` | `3.6s` |
| `4` | **Shadow Clone Mirage** | Crossed Hands (`+`) | Smoke burst · 2 spectral clones for 12s | `24` | `8.0s` |
| `5` | **Shadow Hounds** | Cupped Thumbs Up | Ink portal · 2 fast homing shadow wolves | `24` | `5.0s` |
| `6` | **Aegis Energy Armor** | Closed Fist | Ribbed barrier · Shields & reflects strikes | `20` | `7.0s` |

---

## 👥 Online Multiplayer

Open the **Online** button in the top bar to connect directly peer-to-peer with a friend (via **PeerJS WebRTC**):

- **⚔️ 1v1 Duel (Best-of-3):** Real-time position, spell VFX, damage popups, Aegis parry sync, live scoreboard, and instant **Rematch**.
- **🛡 Co-op Boss Raid:** Team up against any stage boss with synchronized host-authoritative HP, phases, and positioning.
- **🔗 One-Click Invite Link:** Share your room URL (`?room=CODE&mp=duel|coop&world=...`) so friends jump straight into the same arena.

---

## 🎮 Controls

| Input | Action |
| :--- | :--- |
| `W` `A` `S` `D` | Move |
| `Right-Click` / `L` | **Lock camera look** *(camera only rotates while locked or holding RMB)* |
| `Esc` | **Free mouse cursor** / Pause menu |
| `Left-Click` *(hold/release)* | Charge & cast selected spell |
| `1` – `6` | Select spell slot on active set |
| `Q` / `E` | Switch between **Set A** and **Set B** |
| `Space` *(×2)* | Jump / Double Jump |
| `Shift` | Air Dash *(with brief invulnerability)* |
| `V` | Toggle **1st-Person** / **3rd-Person** camera |
| `N` | Cycle arena world (*Meadow → Shibuya → Peaks*) |
| `B` | Toggle **Boss Campaign** mode |
| `R` | Reset arena & rebuild destructible pillars |
| `Tab` | Open **Gesture & Spell Compendium** |
| `M` | Mute / Unmute audio |

---

## 🏗 Architecture

```text
anime-arcana/
├── docs/images/              # README banner & real gameplay screenshots
├── src/
│   ├── combat/
│   │   ├── bossSpecs.ts      # Boss stats, phase thresholds, crit & parry math
│   │   ├── BossManager.ts    # Sculpted 3D bosses, minions, shockwaves & sync
│   │   └── BossLogic.test.ts
│   ├── engine/
│   │   ├── GameEngine.ts     # Core loop, post-processing bloom, input & cameras
│   │   ├── PlayerPhysics.ts  # Movement, double jump, air dash & wall-run logic
│   │   ├── PlayerRig.ts      # Sculpted animated 3D FP hands & TP fighter model
│   │   └── DestructionSystem.ts # Destructible stone pillars & pooled debris
│   ├── gestures/
│   │   ├── HandTracker.ts    # MediaPipe Hands wrapper + neon PiP renderer
│   │   └── GestureClassifier.ts # 12 hand-sign classifier + stability buffer
│   ├── network/
│   │   ├── PeerMultiplayer.ts   # PeerJS WebRTC room signaling & packet sync
│   │   ├── RemoteFighterRig.ts  # Remote player 3D avatar & aura interpolation
│   │   └── multiplayerLogic.ts  # Best-of-3 Duel rules & URL invite parser
│   ├── spells/
│   │   ├── SpellRegistry.ts  # Extensible 12-spell data registry & combo ranker
│   │   ├── AudioSynth.ts     # Procedural Web Audio SFX + per-world music loops
│   │   └── vfx/SpellVFXManager.ts # Custom GLSL shaders + 3-PointLight pool
│   ├── ui/                   # GlassHUD, TitleScreen, Modals, Lobby & Icons
│   ├── utils/                # Settings persistence & defaults
│   └── worlds/               # MeadowRuinsWorld, ShibuyaCityWorld, CelestialPeaksWorld
└── package.json
```

---

## ⚡ Quick Start

### Prerequisites
- **Node.js** 18+ (or Bun)
- A modern WebGL2 browser (Chrome / Edge / Firefox)
- *Optional:* A webcam for live hand-gesture casting

### Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Start the development server
npm run dev
```

Open `http://localhost:3000` in your browser and press **Play**!

### Scripts & Tests

```bash
# Type-check with TypeScript
npm run lint

# Build production bundle
npm run build

# Preview production build
npm run preview

# Run all 25 unit tests (pure game logic)
npx --yes tsx --test \
  src/gestures/GestureClassifier.test.ts \
  src/spells/SpellRegistry.test.ts \
  src/engine/PlayerPhysics.test.ts \
  src/combat/BossLogic.test.ts \
  src/network/MultiplayerLogic.test.ts \
  src/utils/settings.test.ts
```

---

## 🧰 Tech Stack

- **Rendering & Post-Processing:** `three` (`EffectComposer`, `UnrealBloomPass`, custom GLSL `ShaderMaterial`, `InstancedMesh`)
- **UI & Styling:** `react` 19, `tailwindcss` v4, `lucide-react`
- **Hand Tracking:** `@mediapipe/tasks-vision` (local browser inference)
- **Multiplayer:** `peerjs` (WebRTC P2P data channels)
- **Audio:** Native **Web Audio API** (zero audio file downloads)
- **Tooling:** `vite`, `typescript`, `tsx` (`node:test`)

---

## 🔮 Adding a New Spell

The spell system is modular by design:
1. Add the spell metadata to `REGISTRY` in [`src/spells/SpellRegistry.ts`](src/spells/SpellRegistry.ts).
2. Add its gesture matching rule in [`src/gestures/GestureClassifier.ts`](src/gestures/GestureClassifier.ts).
3. Implement its GLSL visual effect inside [`src/spells/vfx/SpellVFXManager.ts`](src/spells/vfx/SpellVFXManager.ts).
4. Add an icon emblem in [`src/ui/SpellIcons.tsx`](src/ui/SpellIcons.tsx).

---

## 📄 License

Distributed for educational and portfolio demonstration purposes. Feel free to fork, remix, and craft your own anime abilities!

<div align="center">
  <sub>Built with ✦ Three.js · MediaPipe Hands · PeerJS · Web Audio API</sub>
</div>
