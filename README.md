<div align="center">

<img src="docs/images/header-glow.svg" alt="ANIME ARCANA V2" width="100%" />

<br />

<img src="docs/images/hero-banner.jpg" alt="ANIME ARCANA V2 — Shibuya, Kon Spirit Fox & Celestial Peaks" width="100%" />

<br />

<p>
  <strong>A 3D browser spell-casting action game powered by Three.js, local MediaPipe hand tracking, WebRTC multiplayer, optional <code>.glb</code> rigs, and procedural Web Audio.</strong>
</p>

<p>
  <a href="#-quick-start"><img src="https://img.shields.io/badge/Version-2.0.0-fb7185?style=for-the-badge&labelColor=0f172a" alt="Version 2.0.0" /></a>
  <a href="#-tech-stack"><img src="https://img.shields.io/badge/React-19-38e8ff?style=for-the-badge&logo=react&logoColor=0f172a&labelColor=0f172a" alt="React 19" /></a>
  <a href="#-architecture"><img src="https://img.shields.io/badge/TypeScript-Strict-60a5fa?style=for-the-badge&logo=typescript&logoColor=white&labelColor=0f172a" alt="TypeScript" /></a>
  <a href="#-worlds--bosses"><img src="https://img.shields.io/badge/Three.js-WebGL2-c084fc?style=for-the-badge&logo=three.js&logoColor=white&labelColor=0f172a" alt="Three.js" /></a>
  <a href="#-12-hand-gesture-spells"><img src="https://img.shields.io/badge/MediaPipe-Hands-34d399?style=for-the-badge&logo=google&logoColor=white&labelColor=0f172a" alt="MediaPipe Hands" /></a>
  <a href="#-online-multiplayer"><img src="https://img.shields.io/badge/PeerJS-WebRTC_P2P-fbbf24?style=for-the-badge&labelColor=0f172a" alt="PeerJS" /></a>
  <a href="#-quick-start"><img src="https://img.shields.io/badge/Tests-27%2F27_Pass-22c55e?style=for-the-badge&labelColor=0f172a" alt="Tests Passing" /></a>
  <a href="#-deploy-in-one-click"><img src="https://img.shields.io/badge/Vercel-Ready-ffffff?style=for-the-badge&logo=vercel&logoColor=0f172a&labelColor=0f172a" alt="Vercel Ready" /></a>
</p>

<p>
  <a href="#-v2-showcase"><strong>Showcase</strong></a> ·
  <a href="#-core-highlights"><strong>Features</strong></a> ·
  <a href="#-worlds--bosses"><strong>Worlds & Bosses</strong></a> ·
  <a href="#-12-hand-gesture-spells"><strong>12 Spells</strong></a> ·
  <a href="#-online-multiplayer"><strong>Multiplayer</strong></a> ·
  <a href="#-custom-3d-glb-models"><strong>GLB Models</strong></a> ·
  <a href="#-quick-start"><strong>Quick Start</strong></a> ·
  <a href="#-deploy-in-one-click"><strong>Deploy</strong></a>
</p>

</div>

<img src="docs/images/divider-arcana.svg" alt="" width="100%" />

## ✦ What's New in V2.0

**ANIME ARCANA V2** elevates browser combat from a fun tech demo into a **snappy, cinematic, multiplayer-ready 3D arena action game** — **100% client-side, zero backend server required**:

<table>
  <tr>
    <td width="33%" align="center">
      <h3>⚡ Zero-Lag Combat</h3>
      <sub><b>85ms</b> gesture lock-in, <b>1.75×</b> faster projectiles, <b>120ms</b> input buffer, crisp <b>28ms</b> impact hit-stop, and shader pre-warming.</sub>
    </td>
    <td width="33%" align="center">
      <h3>🦊 Real <code>.glb</code> Pipeline</h3>
      <sub>Smart <code>AssetLoader.ts</code> with Draco + <code>AnimationMixer</code> support, slimmed FPS hand anatomy &amp; fierce obsidian-porcelain <b>Kon Kitsune</b>.</sub>
    </td>
    <td width="33%" align="center">
      <h3>🏙 Biome Worlds &amp; Parkour</h3>
      <sub>Custom destructibles per arena (<b>Pillars / Structures / Shrines</b>), Shibuya sky-bridge &amp; wall-runnable towers, and Celestial updraft wind rings.</sub>
    </td>
  </tr>
</table>

<img src="docs/images/divider-arcana.svg" alt="" width="100%" />

## 🎬 V2 Showcase

<div align="center">
  <img src="docs/images/v2-kon-fox.png" alt="ANIME ARCANA V2 — Menacing Kon Spirit Fox Bite" width="96%" />
  <br />
  <sub><em><b>Kon — Spirit Fox Bite</b>: porcelain &amp; dark-obsidian Kitsune mask with blazing crimson eyes erupting from a swirling cyan/crimson void rift.</em></sub>
</div>

<br />

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/v2-shibuya.png" alt="Twilight Shibuya City — 6/6 Structures" width="100%" /><br />
      <b>🌃 Twilight Shibuya City · <code>6/6 Structures</code></b><br />
      <sub>Parked sedans, glowing glass kiosks, neon barriers, overpass &amp; wet sunset reflections</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/images/v2-celestial.png" alt="Celestial Mountain Peaks — 6/6 Shrines" width="100%" /><br />
      <b>⛩ Celestial Mountain Peaks · <code>6/6 Shrines</code></b><br />
      <sub>Torii gates, grounded rune obelisks, lanterns, updraft wind rings &amp; karst peaks</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/v2-meadow.png" alt="Emerald Meadow Ruins — 6/6 Pillars" width="100%" /><br />
      <b>🌿 Emerald Meadow Ruins · <code>6/6 Pillars</code></b><br />
      <sub>Weathered limestone rune pillars, floating sanctuaries &amp; slim sculpted FPS hands</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/images/v2-invite-lobby.png" alt="1-Click Invite Link Lobby" width="100%" /><br />
      <b>🔗 1-Click Invite Link Lobby</b><br />
      <sub>Opening <code>?room=ZX98KP&amp;mp=coop&amp;world=shibuya</code> pre-fills everything automatically</sub>
    </td>
  </tr>
</table>

<br />

<table>
  <tr>
    <td width="33.3%" align="center">
      <img src="docs/images/boss-meadow.png" alt="Stage 1: Stone Colossus" width="100%" /><br />
      <b>Stage 1 · Stone Colossus</b><br />
      <sub>Ancient titan · <code>1150 HP</code></sub>
    </td>
    <td width="33.3%" align="center">
      <img src="docs/images/boss-shibuya.png" alt="Stage 2: Cursed Sovereign" width="100%" /><br />
      <b>Stage 2 · Cursed Sovereign</b><br />
      <sub>Oni monarch · <code>1550 HP</code></sub>
    </td>
    <td width="33.3%" align="center">
      <img src="docs/images/boss-celestial.png" alt="Stage 3: Sky Calamity" width="100%" /><br />
      <b>Stage 3 · Sky Calamity</b><br />
      <sub>Golden seraph · <code>1950 HP</code></sub>
    </td>
  </tr>
</table>

<br />

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/multiplayer-lobby.png" alt="Live Online Room with Copy Invite Link" width="100%" /><br />
      <b>Live PeerJS Room · Google STUN</b><br />
      <sub>Copy room code or full invite URL in one click</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/images/settings.png" alt="Settings & Audio Mix" width="100%" /><br />
      <b>Settings &amp; Audio Mixer</b><br />
      <sub>Independent SFX / Music buses, quality &amp; hand calibration</sub>
    </td>
  </tr>
</table>

<img src="docs/images/divider-arcana.svg" alt="" width="100%" />

## ✨ Core Highlights

| Pillar | Capabilities |
| :--- | :--- |
| 🖐 **Local Hand Tracking** | Real-time **MediaPipe Hands** (`@mediapipe/tasks-vision`) running locally in-browser with a **dual-tone glowing neon wireframe PiP**, 85ms stability lock-in, calibration modal, and seamless keyboard/mouse fallback. |
| 🪄 **12 GLSL Spell VFX** | Custom Fresnel, FBM plasma noise, volumetric beams, sky-darkening **Crimson Domain**, swirling **Void Purple** gravity vortex, **Kon** Kitsune rift bite, and **Aegis** parry barrier — backed by a strict **3-`PointLight` pool**. |
| 🌍 **Biome Destruction** | Unique destructible props, debris palettes, and dynamic HUD counters per arena: **Pillars** (Meadow), **Structures** (Shibuya sedans, kiosks, neon barriers), and **Shrines** (Celestial Torii gates, lanterns, obelisks). |
| 🏃 **Vertical Parkour** | Walkable Shibuya sky-bridge overpass &amp; stepped rooftops, **wall-runnable skyscrapers**, and glowing **Celestial updraft wind rings** that launch you into aerial boss combat while refreshing double jump. |
| ⚔️ **3-Stage Boss Campaign** | Multi-phase bosses with **Phase II** crimson enrage at 50% HP, **1.6× weak-point crits**, orbiting spectral minions, expanding shockwaves, and **Aegis Parry** projectile reflection. |
| 👥 **Reliable Multiplayer** | PeerJS WebRTC rooms with explicit **Google STUN servers** for NAT traversal, **1v1 Duel (Best-of-3)**, **Co-op Boss Raid** with host-authoritative **biome destruction &amp; boss Phase II sync**, and **1-click `?room=` invites**. |
| 🎭 **Zero-404 `.glb` Loader** | Drop rigged `.glb` models into `public/models/` and declare them in `manifest.json` — automatically loaded with `GLTFLoader` + `DRACOLoader` + `AnimationMixer` and graceful procedural fallbacks. |
| 🎧 **Procedural Web Audio** | Synthesized charge hums, impact booms, slashes, glass shatters, updraft whooshes, and dedicated **per-world ambient music loops** with zero audio file downloads. |
| 💎 **Glassmorphic HUD** | Translucent dark-glass UI with HP/Aura bars, combo ranker (`D → SS`), 2-page spell dock, FPS &amp; Quality selector (`Low` / `Medium` / `High`), Software WebGL badge, and **Gesture Guide (`Tab`)**. |

<img src="docs/images/divider-arcana.svg" alt="" width="100%" />

## 🌍 Worlds & Bosses

| Stage | Arena | Destructibles | Mobility Features | Boss | HP | Accent |
| :---: | :--- | :--- | :--- | :--- | :---: | :---: |
| **1** | **Emerald Meadow Ruins** | `6/6 Pillars` | Rolling hills &amp; reflective lake | **Stone Colossus** | `1150` | `#38bdf8` |
| **2** | **Twilight Shibuya City** | `6/6 Structures` | Sky-bridge, podiums &amp; wall-run towers | **Cursed Sovereign** | `1550` | `#f43f5e` |
| **3** | **Celestial Mountain Peaks** | `6/6 Shrines` | Updraft wind rings &amp; sky terraces | **Sky Calamity** | `1950` | `#fbbf24` |

> **Combat Tip:** Aim at the boss's glowing chest crystal for **1.6× CRIT** damage. Cast **Aegis Energy Armor** right before an incoming orb strikes to **PARRY** and reflect it straight back!

<img src="docs/images/divider-arcana.svg" alt="" width="100%" />

## 🪄 12 Hand-Gesture Spells

Switch sets anytime with **`Q` / `E`**. Cast with your webcam hand sign or **`1–6` + Left Click**.

### Set A · Strikes & Domain
| Key | Spell | Gesture | Combat Role | Aura | CD |
| :---: | :--- | :--- | :--- | :---: | :---: |
| `1` | **Kon — Spirit Fox Bite** | Fox Sign | Void rift · Fierce Kitsune chomp | `30` | `5.5s` |
| `2` | **Crimson Domain** | Crossed Fingers | Sky-darkening dome · Slashing arcs | `36` | `7.5s` |
| `3` | **Void Purple** | Pinched Fingers | Gravity vortex · Pulls &amp; vaporizes | `28` | `4.5s` |
| `4` | **Dimensional Cleave** | Two-Finger Swipe | Razor wave · Splits structures | `18` | `2.4s` |
| `5` | **Spiral Wind Orb** | Open Palm | Spinning vortex · Radial knockback | `16` | `2.2s` |
| `6` | **Lightning Blade** | Clawed Fingers | Storm dash · High-voltage burst | `22` | `3.4s` |

### Set B · Beams, Summons & Aegis
| Key | Spell | Gesture | Combat Role | Aura | CD |
| :---: | :--- | :--- | :--- | :---: | :---: |
| `1` | **Azure Energy Wave** | Two Cupped Palms | Sustained cyan beam · Heavy scorch | `26` | `4.2s` |
| `2` | **Zenith Spirit Bomb** | Hands Raised High | Solar sphere · Massive crater blast | `42` | `9.0s` |
| `3` | **Great Fireball** | Two-Finger Seal | Blazing orb · Ember trail blast | `22` | `3.6s` |
| `4` | **Shadow Clone Mirage** | Crossed Hands (`+`) | Smoke burst · 2 spectral clones | `24` | `8.0s` |
| `5` | **Shadow Hounds** | Cupped Thumbs Up | Ink portal · 2 homing wolves | `24` | `5.0s` |
| `6` | **Aegis Energy Armor** | Closed Fist | Ribbed barrier · Shields &amp; parries | `20` | `7.0s` |

<img src="docs/images/divider-arcana.svg" alt="" width="100%" />

## 👥 Online Multiplayer

Open **Online** in the top bar (or open any shared `?room=` link) to connect peer-to-peer via **PeerJS WebRTC** using public Google STUN servers (`stun.l.google.com:19302` / `stun1` / `stun2`):

- **⚔️ 1v1 Duel (Best-of-3):** Synced positions, spell VFX, hit popups, Aegis parry, live scoreboard &amp; instant **Rematch**.
- **🛡 Co-op Boss Raid:** Host-authoritative boss HP, **Phase II roar/aura/animation sync**, and **biome-specific destruction sync**.
- **🔗 1-Click Invite Links:** Click **Copy Invite Link** to share `?room=CODE&mp=duel|coop&world=...` — friends land straight on the pre-filled lobby ready to press **Join**.

<img src="docs/images/divider-arcana.svg" alt="" width="100%" />

<details>
<summary><b>🎮 Controls Reference</b> (click to expand)</summary>

<br />

| Input | Action |
| :--- | :--- |
| `W` `A` `S` `D` | Move |
| `Right-Click` / `L` | **Lock camera look** *(camera only rotates when locked or holding RMB)* |
| `Esc` | **Free mouse cursor** / Pause menu |
| `Left-Click` *(hold/release)* | Charge &amp; cast selected spell |
| `1` – `6` | Select spell slot on active set |
| `Q` / `E` | Switch between **Set A** and **Set B** |
| `Space` *(×2)* | Jump / Double Jump |
| `Shift` | Air Dash *(brief invulnerability)* |
| `V` | Toggle **1st-Person** / **3rd-Person** camera |
| `N` | Cycle arena (*Meadow → Shibuya → Peaks*) |
| `B` | Toggle **Boss Campaign** mode |
| `R` | Reset arena &amp; rebuild destructibles |
| `Tab` | Open **Gesture &amp; Spell Guide** |
| `M` | Mute / Unmute audio |

</details>

<details>
<summary><b>🧩 Custom 3D <code>.glb</code> Models (<code>public/models/</code>)</b></summary>

<br />

Built-in stylized procedural rigs work immediately with **zero 404s**. To upgrade any asset with a real rigged `.glb` model:

1. Place your `.glb` file(s) inside `public/models/`:
   - `fps_hands.glb` — rigged first-person hands (mirrors all 12 gestures)
   - `player_fighter.glb` — third-person / remote multiplayer fighter
   - `kon_fox.glb` — Kon Spirit Fox summon (`roar`, `bite`, `attack` clips)
   - `boss_colossus.glb` / `boss_sovereign.glb` / `boss_calamity.glb` — stage bosses (`idle`, `attack`, `roar`, `defeat` clips)
2. Register the uploaded files inside `public/models/manifest.json`:

```json
{
  "models": {
    "kon_fox": "/models/kon_fox.glb",
    "fps_hands": "/models/fps_hands.glb"
  }
}
```

See [`public/models/README.md`](public/models/README.md) for recommended bone names and scaling tips.

</details>

<details>
<summary><b>🏗 Project Architecture</b></summary>

<br />

```text
anime-arcana/
├── docs/images/                # V2 key-art banner, animated SVGs & screenshots
├── public/models/              # Optional .glb rigs + manifest.json (zero 404s)
├── src/
│   ├── combat/
│   │   ├── bossSpecs.ts        # Boss stats, phase thresholds, crit & parry math
│   │   ├── BossManager.ts      # Sculpted/GLB bosses, minions, shockwaves & sync
│   │   └── BossLogic.test.ts
│   ├── engine/
│   │   ├── AssetLoader.ts      # GLTFLoader + DRACOLoader + AnimationMixer pipeline
│   │   ├── GameEngine.ts       # Core loop, bloom, input buffer, networking & cameras
│   │   ├── PlayerPhysics.ts    # Movement, rooftops, wall-run & updraft wind rings
│   │   ├── PlayerRig.ts        # Slimmed animated 3D FP hands & GLB hooks
│   │   └── DestructionSystem.ts # Biome-specific destructibles & debris sync
│   ├── gestures/
│   │   ├── HandTracker.ts      # MediaPipe Hands wrapper + neon PiP overlay
│   │   └── GestureClassifier.ts # 12-pose classifier + 85ms stability lock-in
│   ├── network/
│   │   ├── PeerMultiplayer.ts  # PeerJS WebRTC + Google STUN + destruct_sync
│   │   ├── RemoteFighterRig.ts # Remote avatar interpolation & GLB fighter hook
│   │   └── multiplayerLogic.ts # Duel rules, seq filter & invite URL builder
│   ├── spells/
│   │   ├── SpellRegistry.ts    # 12-spell data registry & combo ranker
│   │   ├── AudioSynth.ts       # Procedural Web Audio SFX + ambient music buses
│   │   └── vfx/SpellVFXManager.ts # Custom GLSL VFX, shader pre-warm & Kon Fox
│   ├── ui/                     # GlassHUD, LobbyMenu, Settings, Calibration & Icons
│   ├── utils/                  # Settings persistence & defaults
│   └── worlds/                 # MeadowRuins, ShibuyaCity & CelestialPeaks
├── vercel.json                 # SPA rewrite + GLB MIME & cache headers
├── vite.config.ts              # Configurable VITE_BASE_PATH for Vercel / GH Pages
└── package.json                # Clean anime-arcana v2.0.0 scripts & test runner
```

</details>

<img src="docs/images/divider-arcana.svg" alt="" width="100%" />

## ⚡ Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Run locally
npm run dev
```

Open `http://localhost:3000` and press **Play**!

```bash
npm run lint    # Strict TypeScript check (tsc --noEmit)
npm test        # Run all 27 pure-logic unit tests
npm run build   # Produce optimized production bundle in dist/
npm run preview # Preview production build locally
```

---

## 🚀 Deploy in One Click

### Vercel *(Recommended)*
[`vercel.json`](vercel.json) is pre-configured with SPA fallback rewrites, proper `model/gltf-binary` headers, and long-lived immutable caching:

1. Push this repo to GitHub.
2. Import it in [Vercel](https://vercel.com/new) (auto-detects **Vite** → `npm run build` → `dist/`).
3. Click **Deploy** — live `?room=` multiplayer invites work immediately!

### GitHub Pages
```bash
VITE_BASE_PATH="/your-repo-name/" npm run build
```
Publish the resulting `dist/` directory via GitHub Pages or `gh-pages`.

---

## 🧰 Tech Stack

- **3D & Shaders:** `three` (`EffectComposer`, `UnrealBloomPass`, `GLTFLoader`, `DRACOLoader`, custom GLSL, `InstancedMesh`)
- **UI & Styling:** `react` 19, `tailwindcss` v4, `lucide-react`
- **Hand Tracking:** `@mediapipe/tasks-vision` (100% local in-browser)
- **Multiplayer:** `peerjs` (WebRTC P2P + explicit Google STUN)
- **Audio:** Native **Web Audio API**
- **Build & Test:** `vite` 8, `typescript`, `tsx` (`node:test`)

---

## 📄 License

Distributed for educational and portfolio demonstration purposes. Fork, remix, and forge your own anime spells!

<br />

<div align="center">
  <img src="docs/images/footer-wave.svg" alt="ANIME ARCANA Footer" width="100%" />
</div>
