# ANIME ARCANA V2 — خطة الترقية الاحترافية (5 مراحل لحل كل المشاكل الهندسية والبصرية)

## لماذا بدت اليد والثعلب والزعماء والمباني "مركّبة هندسياً"؟ (الحقيقة الهندسية)

أي محرك Three.js يبني تشريح يد أو ثعلب أو زعماء أو مبانٍ بالكود فقط (`BoxGeometry`, `CapsuleGeometry`, `ConeGeometry`) سيبقى شكله هندسياً مهما عدّلت البرومبت. ألعاب الويب الفخمة تحل هذا بـ **3 أسرار**:

1. **نماذج `.glb` حقيقية عبر `GLTFLoader`:** بدل بناء اليد وثعلب كون والزعماء من مكعبات وكبسولات، تضع ملفات `.glb` حقيقية في `public/models/` فيحمّلها المحرك مع عظامها وأنيميشنها (`AnimationMixer`) ويلبسها شادر طاقة الأنمي.
2. **إضاءة HDRI + خامات PBR + انعكاسات أسفلت مبلل:** إضاءة السماء الواقعية (`RGBELoader` / PMREM) مع انعكاسات الزجاج والأسفلت المبلل في شيبويا تعطي واقعية فورية تقارب ألعاب الـ AAA.
3. **قتال خفيف وفوري (Zero-Lag Snappy Combat):** التخلص من ثقل الضرب عبر تجميع الشادرات مسبقاً (`renderer.compile`), تقليص وقت الاستجابة (`90ms`), تسريع المقذوفات `1.8x`, وفصل حركة اليد عن ثقل التحميل.

---

## دليل الـ 5 دقائق: كيف تجهز ملفات `.glb` الحقيقية مجاناً قبل المرحلة B

ضع الملفات التالية داخل مجلد `public/models/` في مشروعك (المشروع سيقرأها تلقائياً بمجرد تنفيذ المرحلة B، ويحافظ على بديل محسّن لو ملف ناقص):

| الملف المطلوب داخل `public/models/` | أسرع طريقة مجانية للحصول عليه بدقة احترافية |
| :--- | :--- |
| `fps_hands.glb` | حمّل نموذج **Rigged FPS Anime/Realistic Hands** مجاني (CC0) من [Sketchfab](https://www.google.com/search?q=https%3A%2F%2Fsketchfab.com%2Fsearch%3Fq%3Drigged%2Bfps%2Bhands%26type%3Dmodels%26features%3Ddownloadable) |
| `kon_fox.glb` | ارفع صورة ثعلب كون التي ولدناها إلى [Tripo3D](https://www.google.com/search?q=https%3A%2F%2Fwww.tripo3d.ai%2F) أو [Meshy.ai](https://www.google.com/search?q=https%3A%2F%2Fwww.meshy.ai%2F) (Image-to-3D) وحمّل المجسم بصيغة `.glb` في 30 ثانية |
| `player_fighter.glb` | حمّل شخصية أنمي أو محارب من [Mixamo](https://www.google.com/search?q=https%3A%2F%2Fwww.mixamo.com%2F) مع حركات (`Idle`, `Run`, `Jump`, `Cast`) بصيغة `.glb` |
| `boss_colossus.glb` / `boss_sovereign.glb` / `boss_calamity.glb` | نفس الطريقة عبر **Mixamo** أو **Tripo3D / Meshy** أو **Sketchfab CC0** |

---

## المرحلة A — علاج ثقل الضرب، 60 FPS حقيقية، وإعادة ضبط الإحساس القتالي (Snappy Combat)

> **الهدف:** جعل كل ضربة سريعة، خفيفة، فورية الاستجابة، وبدون أي تجميد فريمات.

```text
UPGRADE PHASE A — SNAPPY ZERO-LAG COMBAT & 60 FPS PERFORMANCE OVERHAUL:
Audit and fix the sluggish/heavy combat feel and frame-rate drops across `GameEngine.ts`, `SpellVFXManager.ts`, `GestureClassifier.ts`, and `DestructionSystem.ts`:

1. Eliminate Cast Sluggishness (Instant Responsive Combat):
   - Reduce gesture lock-in debounce in `GestureClassifier.ts` from 180ms to 85ms with immediate visual/audio anticipation on frame 1 so casting feels crisp and snappy.
   - Increase projectile velocities (`Void Purple`, `Rasengan`, `Fireball`, `Shadow Hounds`, `Cleave`) by 1.75x and shorten wind-up animations so attacks hit with sharp anime speed instead of feeling heavy/floaty.
   - Tighten hit-stop freeze frames to a crisp 28ms on impact only (never stall the camera during startup).
   - Add instant input buffering (120ms buffer window) so clicking or flashing a hand sign right before a cooldown finishes fires cleanly without feeling ignored.

2. Pre-Warm Shaders & Lock 60 FPS:
   - Pre-compile all 37 VFX shaders and world materials during startup/world load (`renderer.compileAsync` / warm-up pass) so the first cast of Kon, Domain Expansion, or Kamehameha NEVER stutters to 0–1 FPS.
   - Strictly pool all VFX meshes, shockwaves, lightning bolts, and debris (`InstancedMesh`), disposing all temporary resources cleanly when switching worlds.
   - Add a subtle non-intrusive glass warning badge in `GlassHUD.tsx` ONLY if software WebGL (`SwiftShader`/`llvmpipe`) is detected, advising the user to enable Browser Hardware Acceleration.

Verify `npm run lint` and `npm run build` pass cleanly.
```

---

## المرحلة B — استبدال اليد الـ 3D الغريبة وثعلب كون والزعماء بنظام `.glb` حقيقي (`AssetLoader.ts`)

> **الهدف:** التخلص نهائياً من الشكل الهندسي الغريب لليد والثعلب والزعماء والشخصية عبر نظام تحميل نماذج 3D حقيقية (`GLTFLoader`) + ترقية درامية لثعلب كون.

```text
UPGRADE PHASE B — REAL 3D GLB ASSET PIPELINE (HANDS, KON FOX, PLAYER & BOSSES):
Eliminate the boxy/primitive geometric look of the 3D hands, Kon Fox, 3rd-person character, and the 3 bosses by building a production `src/engine/AssetLoader.ts` using Three.js `GLTFLoader` + `DRACOLoader` + `AnimationMixer`:

1. Smart GLB Loader (`src/engine/AssetLoader.ts`):
   - Automatically load real 3D `.glb` models from `/models/` (`fps_hands.glb`, `kon_fox.glb`, `player_fighter.glb`, `boss_colossus.glb`, `boss_sovereign.glb`, `boss_calamity.glb`) with graceful fallback if a file is not yet placed in `public/models/`.
   - Support binding skeletal bone rotations (`AnimationMixer` + procedural finger bone overrides) so `fps_hands.glb` mirrors all 12 anime hand signs and live MediaPipe landmarks smoothly.

2. Fix the Weird Fallback 3D Hand Proportions (`src/engine/PlayerRig.ts`):
   - Until the user drops `fps_hands.glb`, completely fix the procedural fallback hand anatomy so it NEVER looks swollen or stubby: slim down palm thickness by 40%, lengthen fingers with realistic 1.0 : 0.72 : 0.55 phalanx ratios, add natural slight finger curl at rest, angle the wrist naturally from the lower-right corner (FPS camera framing), and use realistic matte-satin skin shading + tailored dark sleeve.

3. Re-Engineer Kon (Spirit Fox) & Spectral Summons (`src/spells/vfx/SpellVFXManager.ts`):
   - Load `kon_fox.glb` when present and wrap it in a terrifying dark-white + crimson Fresnel rim-glow shader with animated jaw snap, black-and-red rift distortion portal, anime 35ms high-contrast impact frame, and radial glass/stone shatter.
   - If `kon_fox.glb` is absent, replace any geometric/primitive fox head with a dramatic multi-layered dark-spectral energy silhouette + glowing fierce fox-eye streaks + razor fang energy arcs erupting from a swirling GLSL void rift so it feels genuinely menacing and cinematic, never cartoonish.

4. Bosses & Remote Fighter (`BossManager.ts` & `RemoteFighterRig.ts`):
   - Connect `BossManager.ts` and `RemoteFighterRig.ts` to `AssetLoader.ts` so each boss loads its real `.glb` rig with `AnimationMixer` (Idle, Attack, Stagger, Defeat) plus glowing anime aura shaders, with sleeker dark-energy silhouettes as fallback instead of colorful geometric boxes/cones.

Verify `npm run lint` and `npm run build` pass cleanly.
```

---

## المرحلة C — عوالم طبيعية واقعية + تدمير مخصص لكل عالم + باركور الأسطح

> **الهدف:** إزالة الأعمدة الأثرية من شيبويا والقمم، تحويل المدينة السكنية والجبال لبيئات طبيعية مقنعة بـ PBR ومطر عاكس وأسطح قابلة للتسلق والباركور.

```text
UPGRADE PHASE C — BIOME-AWARE DESTRUCTION, REALISTIC ARCHITECTURE & ROOFTOP PARKOUR:
Fix the visual mismatch where Emerald Meadow stone pillars appear inside Shibuya City and Celestial Peaks, and elevate world realism dramatically:

1. Biome-Specific Destructibles (`src/engine/DestructionSystem.ts`):
   - Refactor `DestructionSystem` to take `worldId` and spawn authentic destructible props per biome:
     * `meadow`: Ancient weathered stone pillars & mossy monoliths (stone debris).
     * `shibuya`: Glass storefront pavilions, parked modern sedans, neon streetlamp poles, and concrete barriers (sparkling glass shards + twisted metal + concrete chunks).
     * `peaks`: Vermilion wooden Torii gates, carved stone temple lanterns, and suspended rock obelisks (wood splinters + rock chunks).
   - Update HUD counter label dynamically (`Pillars` -> `Structures` in Shibuya -> `Shrines` in Peaks).

2. Grounded Realistic Shibuya City (`src/worlds/ShibuyaCityWorld.ts`):
   - Upgrade buildings from flat boxes to layered urban architecture: recessed ground-floor glowing storefronts, balconies, rooftop AC units, antenna masts, fire escapes, crosswalks, traffic lights, and wet rain-slicked asphalt with realistic subtle reflections (`roughnessMap` + `envMapIntensity`).
   - Add real vertical Parkour Colliders (`PlayerPhysics.ts`): walkable low/mid rooftops, elevated highway deck, and climbable/wall-runnable skyscraper facades so Double Jump, Air-Dash, and Wall-Run feel like a true open-world anime action game.

3. Natural Sculpted Celestial Peaks & Meadow (`CelestialPeaksWorld.ts`, `MeadowRuinsWorld.ts`):
   - Replace sharp geometric mountain cones with organically displaced FBM terrain meshes, layered volumetric mist clouds below the cliffs, natural rocky cliff strata textures, and updraft wind rings in Celestial Peaks that launch the player upward for aerial boss combat.

Verify `npm run lint` and `npm run build` pass cleanly.
```

---

## المرحلة D — ترقية اللعب الجماعي (`PeerMultiplayer.ts`) بروابط دعوة مباشرة

> **الهدف:** ضمان اتصال مستقر بين أي صديقين على شبكات مختلفة + دخول الغرفة بضغطة رابط واحد.

```text
UPGRADE PHASE D — RELIABLE MULTIPLAYER & 1-CLICK INVITE LINKS:
Upgrade `src/network/PeerMultiplayer.ts` and `src/ui/LobbyMenu.tsx`:
1. Add explicit public STUN servers (`stun:stun.l.google.com:19302`, `stun:stun1.l.google.com:19302`) to PeerJS `config.iceServers` for reliable NAT traversal across different Wi-Fi and mobile networks.
2. Add a "Copy Invite Link" button in `LobbyMenu.tsx` that copies `${window.location.origin}${window.location.pathname}?room=${roomCode}&mode=${mode}&world=${world}`.
3. On app startup (`src/App.tsx`), auto-detect `?room=` in URL parameters, open the Multiplayer Lobby pre-filled with the room code, and let the friend join with one click.
4. Sync biome-specific destructibles and boss phase transitions cleanly across host and guest.

Verify `npm run lint`, `npm run test` (if configured), and `npm run build` pass cleanly.
```

---

## المرحلة E — تنظيف المشروع وتجهيزه للنشر الحي على Vercel / GitHub Pages

> **الهدف:** تنظيف `package.json` وتجهيز نشر حي بضغطة زر لتجربة اللعبة مع أصدقائك أونلاين.

```text
UPGRADE PHASE E — PRODUCTION CLEANUP & DEPLOYMENT READY:
1. Clean up `package.json`: rename package to `"anime-arcana"`, remove unused template server dependencies (`express`, `@types/express`, `@google/genai`, `dotenv`) if not imported anywhere in `src/`, and add a `"test"` script running our unit tests.
2. Add a clean `vercel.json` (SPA fallback + proper caching headers for `/models/*.glb` and `/assets/*`) and verify `vite.config.ts` supports both Vercel and GitHub Pages builds cleanly.
3. Update `README.md` with clear instructions on adding custom `.glb` models to `public/models/` and deploying to Vercel in one click.

Verify `npm run lint` and `npm run build` produce a clean, zero-warning production bundle.
```
