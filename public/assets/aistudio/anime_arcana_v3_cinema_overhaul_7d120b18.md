# ANIME ARCANA V3 — خطة النقلة السينمائية الكاملة (بمستوى أعلى من الفيديوهين)

## التحليل الدقيق للفجوة بين مشروعك الحالي والفيديوهين

بعد مقارنة أحدث لقطات مستودعك (`v2-kon-fox.png` و`v2-shibuya.png`) مع الفيديوهين (`1000152036.mp4` و`1000151955.mp4`) فريم بفريم، اتضح السبب الحقيقي وراء كل نقطة أزعجتك:

| العنصر | ما تفعله الفيديوهات المرجعية | ما يحدث حالياً في مستودعك |
| :--- | :--- | :--- |
| **اليد الـ 3D** | مجسم ذراع ويد **SkinnedMesh `.glb` حقيقي** بعظام مرنة تتبع دوران وحركة يد اللاعب 1:1 في الكاميرا | مجلد `public/models/` فارغ، فالمحرك يعرض البديل البرمجي (كف كروي وأصابع رفيعة متفرقة) |
| **حركة Kon (الثعلب)** | تسلسل سينمائي من 4 نبضات: تعتيم سماء قرمزي -> **رسم خطي نيوني عملاق لختم اليد** -> كلمة **`KON`** -> **ثعلب أنمي 2D/2.5D حاد مع بقع حبر مانغا سوداء على الشاشة** يخرج من بوابة دوامية ويحطم المبنى | كرة حمراء (`SphereGeometry`) مع مثلثين للأذنين ومخاريط للأسنان |
| **تأثيرات الضربات** | **إطارات صدمة مانغا (Manga Impact Frames)**، دوائر رون متعددة الطبقات تصعد للسماء، شمس بلازما تغلي مع قبة ضغط هوائي شفافة، قطع مائل فعلي للبرج، وصواعق متشعبة من دائرة سماوية | كرات وأسطوانات شادر مفردة بدون بناء تصاعدي (Anticipation) ولا إطارات صدمة ولا قبة ضغط هوائي |
| **البيئة والمباني** | إضاءة غروب دافئة + ضباب أزرق جوي ناعم + ظلال طبيعية + مبانٍ بأسقف مائلة وحجارة مفصلة + عشب كثيف متمايل | سيارات من صندوقين فوق بعض، أبراج مسطحة بنوافذ مربعة متكررة، وأعمدة حادة |

---

## الخطوة التمهيدية الأهم (قبل تشغيل البرومبتات — 3 دقائق فقط)

لكي تتوقف اليد والثعلب والزعماء عن الظهور كأشكال هندسية **نهائياً**:

1. احفظ صورة **ثعلب كون الشفاف** التي جهزناها سابقاً داخل مشروعك في المسار:
   `public/assets/vfx/kon_fox_head.png`
2. حمّل نموذج **يد 3D مُعظّمة (Rigged FPS Arm & Hand)** مجاني بصيغة `.glb` من [Sketchfab](https://www.google.com/search?q=https%3A%2F%2Fsketchfab.com%2Fsearch%3Fq%3Drigged%2Bfps%2Bhand%26type%3Dmodels%26features%3Ddownloadable) وضعه في:
   `public/models/fps_hands.glb`
3. (اختياري للزعماء) حمّل 3 مجسمات مقاتلين/وحوش من [Mixamo](https://www.google.com/search?q=https%3A%2F%2Fwww.mixamo.com%2F) وضعها في `public/models/boss_colossus.glb` و`boss_sovereign.glb` و`boss_calamity.glb`.

---

## المرحلة V3-1 — محرك الإثارة الأنمي السينمائي (Anime Cinema & Impact Engine)

> **الهدف:** إعادة هندسة كل الحركات الـ 12 لتعمل بنظام **النبضات الأربع (4-Beat Anime Choreography)** الموجود في الفيديوهين: تعتيم الجو -> دوائر الرون / الختم المضيء -> إطار صدمة المانغا (Impact Frame) -> الانفجار وقبة الضغط الهوائي.

```text
V3 UPGRADE PHASE 1 — ANIME CINEMA VFX & 4-BEAT IMPACT ENGINE:
Upgrade `src/spells/vfx/SpellVFXManager.ts` and add `src/ui/AnimeImpactOverlay.tsx` so EVERY major anime ability delivers true high-budget anime spectacle (matching top-tier browser magic games and Chainsaw Man / Jujutsu Kaisen impact choreography):

1. Full-Screen Anime Impact & Manga Overlay (`src/ui/AnimeImpactOverlay.tsx`):
   - Build a lightweight HTML/Canvas/SVG overlay triggered by `GameEngine.ts` on spell climaxes:
     * Mode A — "Kon Neon Seal & Ink Splatter": Darkens screen into deep crimson twilight, draws a giant glowing animated white-pink anime line-art Fox hand-seal across the center, flashes bold brush typography ("KON"), and splatters black manga ink splashes at screen corners for 450ms as the fox strikes.
     * Mode B — "Cleave Rune Freeze": Brief 140ms high-contrast black-and-white parchment impact frame with a giant rotating calligraphic rune circle and a razor slash line cutting across the exact aim angle.
     * Mode C — "Solar Speed-Lines": 90ms radial orange-black-white anime speed-line flash on massive impacts (Spirit Bomb / Zenith / Great Fireball / Void Purple).

2. Re-Engineer Signature Spells (`src/spells/vfx/SpellVFXManager.ts`):
   - **Kon (Spirit Fox Bite)**: DELETE the primitive sphere/triangle/cone fox head completely! Use a high-impact 2.5D layered sprite/billboard loading `/assets/vfx/kon_fox_head.png` (with a crisp painted SVG canvas fallback if missing) erupting from a swirling orange-black spiral vortex portal, lunging forward to bite the target, triggering Mode A overlay, shattering structures, and leaving billowing dark smoke.
   - **Dimensional Cleave**: Pause/slow world motion for 140ms -> trigger Mode B impact frame -> slice the targeted building/pillar cleanly along a diagonal cut plane so the top half tilts, hangs briefly, and topples realistically with dust plumes!
   - **Great Fireball / Explosion**: Stack 4–5 glowing rotating magic rune circles rising vertically from the ground into the sky while charging -> on release, erupt a volumetric boiling-lava mushroom cloud (animated FBM displacement sphere + rising fire plumes + expanding transparent air-compression shockwave dome).
   - **Zenith Spirit Bomb**: Levitate the player upward while a realistic boiling solar-flare plasma sphere (Voronoi/FBM GLSL shader with coronal flares) swells overhead -> on drop, trigger Mode C speed-lines + gigantic expanding transparent shockwave hemisphere + lingering ground embers.
   - **Lightning Blade / Zeus Spear**: Open a large rotating cyan magic circle in front of the hand -> fire multi-branching jagged 3D lightning bolts that illuminate the darkened sky and leave electrified craters.
   - **Crimson Domain, Void Purple, Rasengan, Kamehameha**: Add multi-ring rune anticipation, shockwave distortion domes, and camera FOV punch on every cast.

Keep 60 FPS by pre-compiling shaders and pooling shockwaves/particles. Verify `npm run lint` and `npm run build`.
```

---

## المرحلة V3-2 — يد 3D حقيقية متفاعلة 1:1 مع الكاميرا (`PlayerRig.ts` + `HandTracker.ts`)

> **الهدف:** إنهاء منظر اليد الكروية الغريبة نهائياً، وربط حركة الذراع واليد الـ 3D بحركة يد اللاعب الحقيقية أمام الكاميرا (دوران، ارتفاع، فتح وإغلاق الكف) تماماً كما في الفيديو الثاني.

```text
V3 UPGRADE PHASE 2 — 1:1 REALISTIC SKINNED HAND & LIVE WEBCAM ARM TRACKING:
Overhaul `src/engine/PlayerRig.ts`, `src/engine/AssetLoader.ts`, and `src/gestures/HandTracker.ts` so the player's 3D hand feels natural, expressive, and directly mirrors their real hand:

1. Real Skinned `.glb` Hand First (`AssetLoader.ts` + `PlayerRig.ts`):
   - Automatically load `/models/fps_hands.glb` with full `SkinnedMesh` bone binding (`Wrist`, `Thumb1-3`, `Index1-3`, `Middle1-3`, `Ring1-3`, `Pinky1-3`).
   - If `fps_hands.glb` is not present, replace the balloon-like `SphereGeometry` palm in `PlayerRig.ts` with a single smoothly sculpted tapered low-profile anatomical palm (`ExtrudeGeometry` with soft bevels, NOT a sphere!), properly proportioned 3-joint articulated fingers with realistic spacing and fingernails, and a natural wrapped cloth/anime sleeve entering from the bottom-right corner.

2. Live 1:1 Webcam Pose & Arm Mirroring:
   - When webcam hand tracking is active, map the real wrist position (`landmark[0]`), palm orientation (computed from landmarks `0, 5, 17`), and individual finger curl angles directly onto the 3D arm and fingers with smooth spring damping (so raising your hand raises the 3D arm, opening your palm opens the 3D fingers, and pinching/fist-closing animates smoothly in real time).
   - Add a subtle dynamic spell-charge point light on the fingertips (clamped so it never blows out the screen) and delicate magic rune arcs orbiting the wrist during charge.

Verify `npm run lint` and `npm run build`.
```

---

## المرحلة V3-3 — بيئات طبيعية وعمارة واقعية (إلغاء شكل الصناديق والمكعبات)

> **الهدف:** تحويل عالم السهل وشيبويا والقمم الجبلية إلى عوالم طبيعية مقنعة بإضاءة سينمائية، ضباب جوي ناعم، أشجار متعددة الطبقات، ومبانٍ وسيارات حقيقية التفاصيل.

```text
V3 UPGRADE PHASE 3 — NATURAL CINEMATIC WORLDS & ARCHITECTURAL REALISM:
Upgrade `src/worlds/MeadowRuinsWorld.ts`, `src/worlds/ShibuyaCityWorld.ts`, `src/worlds/CelestialPeaksWorld.ts`, and `src/engine/DestructionSystem.ts` so environments feel like a rich, cohesive modern indie game instead of stacked geometric boxes:

1. Atmospheric Lighting & Cohesion (All 3 Worlds):
   - Add smooth distance-based aerial perspective fog blending horizon hills seamlessly into the sky dome.
   - Use soft warm golden-hour / twilight directional sunlight with crisp PCF shadows, subtle ambient sky bounce, and animated drifting cloud shadows / floating atmospheric dust or sakura petals.

2. Meadow Ruins (Painterly Living Landscape):
   - Replace plain sphere trees with layered multi-cluster stylized foliage canopies swaying gently in the wind.
   - Build recognizable, detailed landmarks: a medieval stone watchtower, a timber-framed cottage with pitched shingled roof & chimney, and a slowly rotating wooden windmill beside a reflective lake — all built from modular destructible sections that fracture and topple cleanly.
   - Increase instanced swaying grass density with wind-wave vertex shader animation and scattered wildflowers.

3. Twilight Shibuya City (Real Urban Architecture, No 2-Box Cars):
   - Replace boxy 2-rectangle cars with properly sloped aerodynamic sedan silhouettes (angled windshield, wheel arches, glowing headlights & red taillights).
   - Upgrade skyscrapers with stepped architectural setbacks, rooftop water towers/AC units/helipads, glowing vertical Japanese neon signs, recessed street-level storefronts, traffic lights, overhead crosswalks, and wet rain-reflective asphalt with crisp reflections.
   - Keep rooftop parkour colliders smooth and intuitive for Double Jump + Wall-Run combat.

4. Celestial Peaks (Sculpted Cliffs & Mist Sea):
   - Use organically sculpted FBM rock spires, cascading animated foam waterfalls, vermilion Torii gates with curved top lintels (`kasagi`), and glowing updraft wind rings.

Verify `npm run lint` and `npm run build`.
```

---

## المرحلة V3-4 — هيبة الزعماء، قتال ديناميكي، وصوتيات أنمي سينمائية

> **الهدف:** تحويل الزعماء من مجسمات هندسية إلى خصوم مرعبين بتحذيرات سحرية على الأرض، تفاعل فيزيائي عند الضرب، ومؤثرات صوتية ثقيلة (Sub-Bass + Voice Callout + Glass Shatter).

```text
V3 UPGRADE PHASE 4 — CINEMATIC BOSSES, TELEGRAPHED COMBAT & LAYERED ANIME AUDIO:
Upgrade `src/combat/BossManager.ts` and `src/spells/AudioSynth.ts`:

1. Menacing Boss Presence & Telegraphing (`BossManager.ts`):
   - Prioritize loading real `.glb` boss rigs from `/models/` with `AnimationMixer`.
   - Upgrade fallback boss visuals from bright geometric shapes into menacing dark-aura spectral silhouettes with flowing energy cloaks, glowing weapon trails, and dynamic Fresnel rim shaders.
   - Add clear glowing AoE Magic Warning Circles on the ground 1.2 seconds before boss slams/beams so the player can react with acrobatic Air-Dashes, Wall-Runs, or Aegis Armor parries.
   - Add boss stagger animations, knockback reactions, and dramatic slow-motion defeat disintegration.

2. Cinema-Grade Layered Audio (`AudioSynth.ts`):
   - Upgrade procedural sound design with deep sub-bass drops (40–65Hz) on Domain Expansion and Kon, rising harmonic choir/shimmer swells during Spirit Bomb and Explosion charge, crisp metallic slice chimes on Cleave, and realistic layered rubble/glass crash sounds on destruction.
   - Optional Web Speech / synthesized dramatic whisper effect for signature callouts ("Kon...", "Domain...") toggleable in Settings.

Verify `npm run lint`, unit tests, and `npm run build` pass with zero errors.
```
