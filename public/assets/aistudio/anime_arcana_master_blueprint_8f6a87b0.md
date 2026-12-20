# ANIME ARCANA — المخطط الهندسي الكامل وخطة البناء المرحلية لـ Google AI Studio

هذا المستند هو المرجع الهندسي والفني الشامل لبناء لعبة الويب ثلاثية الأبعاد **ANIME ARCANA** من الصفر إلى الاحتراف عبر **Google AI Studio** على 6 مراحل منظمة، بحيث يعمل كل جزء بدقة عالية، أداء ثابت (60 FPS)، وقابلية توسعة كاملة.

---

## 1. الرؤية العامة والبنية التقنية (Architecture & Tech Stack)

- **المحرك والرسومات:** React + TypeScript + Vite + **Three.js** (`EffectComposer` + `UnrealBloomPass` لتوهج الأنمي + Shaders مخصصة).
- **تتبع اليد بالذكاء الاصطناعي محلياً:** `@mediapipe/tasks-vision` (`HandLandmarker`) يعمل 100% داخل متصفح اللاعب بدون إرسال فيديو لأي سيرفر، ويدعم تتبع يد واحدة أو يدين (21 مفصل لكل يد).
- **الفيزياء والتدمير الذكي:** نظام فيزياء خفيف (شظايا `InstancedMesh` مع جاذبية وارتداد وتصادم) يضمن تحطم زجاج الأبراج والأعمدة والصخور بسلاسة دون هبوط الإطارات.
- **اللعب الجماعي مع الأصدقاء (Zero-Backend):** **PeerJS (WebRTC)** لإنشاء غرفة بكود أو رابط مباشر للعب `1v1 Duel` أو `Co-op Boss Raid` مع زميلك مباشرة من المتصفح بدون الحاجة لسيرفرات مدفوعة.
- **الصوتيات التوليدية:** **Web Audio API** لتوليد مؤثرات الشحن، القطع البُعدي، زئير الثعلب، والانفجارات لحظياً مع إمكانية إضافة ملفات صوتية لاحقاً.

### هيكل الملفات المقترح داخل المشروع

```text
src/
├── engine/
│   ├── SceneManager.ts        # إعداد Three.js, الإضاءة, Post-Processing Bloom, إعدادات الجودة
│   ├── CameraController.ts    # نظام الكاميرا المزدوجة (منظور أول لليدين + منظور ثالث للباركور والـ Ultimate)
│   ├── PlayerPhysics.ts       # حركة WASD، القفز المزدوج، الاندفاع الهوائي، الجري على الجدران (Wall-Run)
│   └── DestructionSystem.ts   # تكسير الأبراج والزجاج والصخور عبر InstancedMesh Debris
├── gestures/
│   ├── HandTracker.ts         # MediaPipe HandLandmarker + رسم الهيكل النيوني داخل نافذة PiP
│   └── GestureClassifier.ts   # معادلات الزوايا والمسافات لـ 21 مفصل + Debounce لمنع الإطلاق الخاطئ
├── spells/
│   ├── SpellRegistry.ts       # سجل المهارات المرن (إضافة أي حركة أنمي جديدة في كائن واحد)
│   ├── vfx/                   # شادر القبة، الثعلب الطيفي، الشعاع، الكرات الطاقية، البرق، الجسيمات
│   └── AudioSynth.ts          # مؤثرات صوتية إجرائية لكل مرحلة (شحن، إطلاق، ارتطام)
├── worlds/
│   ├── MeadowRuinsWorld.ts    # العالم 1: السهل الأثري والأعمدة العائمة
│   ├── ShibuyaCityWorld.ts    # العالم 2: المدينة السكنية والأبراج الزجاجية ومسارات الباركور
│   └── CelestialPeaksWorld.ts # العالم 3: القمم الجبلية الشاهقة والشلالات والمعابد المعلقة
├── combat/
│   ├── EnemyManager.ts        # موجات الأعداء والذكاء الاصطناعي
│   └── BossAI.ts              # 3 زعماء بمراحل قتال ونقاط ضعف وشريط صحة زجاجي
├── network/
│   └── PeerMultiplayer.ts     # ربط WebRTC (1v1 / Co-op) بمزامنة الموقع والحركات والدمار
└── ui/
    ├── GlassHUD.tsx           # الواجهة الزجاجية (شريط الطاقة، شريط المهارات، FPS، PiP الكاميرا)
    ├── GestureGuideModal.tsx  # دليل الختوم والحركات التفاعلي (Tab)
    └── LobbyMenu.tsx          # شاشة اختيار العالم، الطور (قصة/تدريب/أونلاين)، والرتب
```

---

## 2. حل معضلة الشخصية والكاميرا (Hybrid Smart Camera)

لتحقيق أعلى مستوى من الواقعية (أن يشعر اللاعب أنه هو من يطلق الضربة بيده) مع الاستمتاع بالحركات البهلوانية وضخامة الدمار:

1. **الوضع الافتراضي للقتال (First-Person Dynamic 3D Hands):**
   - يرى اللاعب يديه ثلاثيتَي الأبعاد أمام الكاميرا تتحركان وتتشكلان وفق الختم الذي يفعله أمام الكاميرا لحظياً مع هالة طاقية متوهجة تخرج من الأصابع.
2. **الوضع السينمائي والبهلواني (Auto Third-Person):**
   - بمجرد تنفيذ حركة بهلوانية (Wall-Run، قفزة مزدوجة هوائية، Dash) أو إطلاق قدرة كبرى مثل **Kon (الثعلب)** أو **توسيع المجال**، تنسحب الكاميرا بسلاسة لمدة ثوانٍ لمنظور الشخص الثالث (مع شخصية مقاتل أنمي بعباءة متفاعلة مع الرياح) لإظهار المشهد الأسطوري ثم تعود بسلاسة، مع إمكانية التبديل اليدوي بأي وقت بزر `V`.

---

## 3. نظام التحكم الهجين (AAA Controls + Hand Casting)

| الوظيفة | التحكم (كيبورد وماوس) | تكامل الكاميرا (Hand Casting) |
| :--- | :--- | :--- |
| **الحركة والتصويب** | `WASD` للحركة + الماوس للتصويب (Pointer Lock) | الكاميرا لا تعيق الماوس؛ تصويب الضربة يتبع نقطة الـ Crosshair بدقة |
| **الحركات البهلوانية** | `Space` قفز / قفز مزدوج + `Shift` اندفاع هوائي / جري على الجدران | يمكنك تنفيذ القفز البهلواني وتشكيل الختم في الهواء لإطلاق الضربة من الأعلى |
| **تفعيل سحر اليد** | تلقائي عند رفع اليد أمام الكاميرا (أو بزر `Right-Click` للتثبيت) | يبدأ الشحن بعد ثبات الإشارة `180ms` بدقة `>= 85%` لمنع الإطلاق العشوائي |
| **بديل بدون كاميرا** | أزرار الأرقام + `Left-Click` للشحن والإطلاق | يعمل تلقائياً لو الكاميرا مغلقة أو غير متوفرة |
| **تبديل المنظور / الدليل** | `V` للمنظور، `Tab` لدليل الختوم، `R` لإعادة بناء العالم المدمر | نافذة PiP زجاجية أسفل اليمين تعرض الهيكل النيوني ليدك واسم الحركة المكتشفة |

---

## 4. العوالم المفتوحة الـ 3 ونظام المراحل والزعماء

| المرحلة | العالم المفتوح | عناصر البيئة والتدمير | الزعيم (Boss) وأسلوب القتال |
| :--- | :--- | :--- | :--- |
| **المرحلة 1** | **السهل الأثري (Emerald Ruins)** | مروج خضراء، بحيرة عاكسة، أعمدة حجرية عائمة قابلة للتحطيم الكامل | **حارس الحجر (Stone Colossus):** هجمات صدمة أرضية وجدران صخرية، مثالي لإتقان الأساسيات |
| **المرحلة 2** | **مدينة شيبويا السكنية (Twilight City)** | أبراج زجاجية، شقق سكنية، جسور، أسطح للباركور، تحطم زجاج وخرسانة مع موجة صدمة | **السيد الملعون (Cursed Sovereign):** سريع الحركة، يقفز بين المباني ويطلق موجات طاقية تتطلب صدّها أو تفاديها بهلوانياً |
| **المرحلة 3** | **القمم السماوية (Celestial Peaks)** | قمم جبلية فوق الغيوم، شلالات، معابد معلقة وجسور، قتال جوي عمودي | **كارثة السماء (Sky Calamity):** زعيم طائر يطلق نيازك وأشعة، يتطلب دمج الحركات البهلوانية مع أقوى الختوم |

---

## 5. موسوعة الـ 12 حركة أنمي بدقة المفاصل والأنيميشن (Spell & Gesture Spec)

تعتمد معادلات التتبع على مفاصل MediaPipe الـ 21 (`0` الرسغ، `4` طرف الإبهام، `8` السبابة، `12` الوسطى، `16` البنصر، `20` الخنصر):

| # | اسم المهارة | إشارة اليد الدقيقة (Hand-Sign Math) | مراحل الأنيميشن والمؤثرات (VFX & Hit-Stop) |
| :--- | :--- | :--- | :--- |
| 1 | **كون — استدعاء الثعلب (Kon Fox Bite)** | السبابة `8` والخنصر `20` مرفوعان (أذنا الثعلب)؛ الوسطى `12` والبنصر `16` ملتصقان بالإبهام `4` (فم الثعلب) | هالة سماوية-بيضاء حول اليد -> تجميد خفيف (Hit-Stop `60ms`) -> انفتاح بوابة ظلامية في نقطة التصويب -> خروج رأس ثعلب طيفي عملاق أبيض وقرمزي يطبق فكيه محطماً الزجاج والمباني بموجة صدمة |
| 2 | **توسيع المجال (Domain Expansion)** | تقاطع السبابة `8` والوسطى `12` (أو ضم اليدين بختم الضريح) | تعتيم السماء فوراً -> توسع قبة طاقية قرمزية/سوداء شفافة تغلف الساحة -> تباطؤ الزمن للخصوم -> وابل من أقواس القطع الضوئية المستمرة |
| 3 | **البنفسجي الفارغ (Void Purple)** | تقارب الإبهام `4` مع الوسطى `12` (وضع النقر/Snap) ثم فتح سريع للإطلاق | ظهور كرة زرقاء وأخرى حمراء تندمجان في كرة بنفسجية مشحونة بالبرق -> سحب الحطام المحيط إليها -> إطلاق خطي يمحو كل ما في طريقه |
| 4 | **القطع البُعدي (Cleave / Dismantle)** | رفع السبابة `8` والوسطى `12` متلاصقتين + تحريك اليد بسرعة خطية (Swipe Vector) | تباطؤ لحظي -> رسم خط ضوئي حاد بزاوية حركة يدك -> انشطار المباني والأعمدة في مسار الخط مع شرارات ضوئية |
| 5 | **الراسينغان (Spiral Wind Orb)** | كف مفتوح مقوّس للأعلى (الأصابع الخمسة مثنية قليلاً وباطن الكف للأعلى) | دوامة رياح سماوية تدور بسرعة عالية داخل الكف مع حلقات هوائية -> اندفاع سريع للأمام وارتطام لولبي يطير الأعداء والحطام |
| 6 | **التشيدوري (Lightning Blade)** | يد على شكل مخلب (أصابع مشدودة ومفرّقة قليلاً مع اهتزاز طفيف) | تفريغ صواعق زرقاء متقطعة حول اليد مع صوت زقزقة كهربائي -> مضاعفة سرعة الجري والاندفاع لضربة اختراق فائقة |
| 7 | **كاميهاميها (Azure Energy Wave)** | يدان مقوّستان متقابلتان قريبتان من بعضهما (المسافة بين الرسغين صغيرة) ثم دفعهما للأمام | تجمع نواة طاقة زرقاء متوهجة بين الكفين -> إطلاق شعاع أسطواني عملاق مستمر مع اهتزاز كاميرا قوي وحرق للأرض |
| 8 | **قنبلة الطاقة (Spirit Bomb / Zenith)** | رفع اليدين معاً فوق الرأس (أعلى 25% من إطار الكاميرا) وباطن الكفين للأعلى | تشكل شمس/كرة طاقة ضخمة فوق اللاعب تكبر كلما استمر الرفع -> عند خفض اليدين تهبط الكرة وتحدث حفرة وانفجاراً هائلاً |
| 9 | **كرة النار العظيمة (Fireball Jutsu)** | ختم النمر/إصبعان متلاصقان أمام منتصف الصدر ثم فتح الكف ودفعه | انفجار شرر برتقالي يتضخم إلى كرة نار حجمية تترك أثراً مشتعلاً وتفجر الأبراج الزجاجية |
| 10 | **نسخ الظل (Shadow Clone Mirage)** | تقاطع إصبعي السبابة والوسطى لكلتا اليدين على شكل علامة `+` | سحابة دخان بيضاء سريعة تستدعي نسختين طيفيتين تقاتلان معك وتشتتان انتباه الزعيم لمدة 12 ثانية |
| 11 | **ذئاب الظل (Divine Shadow Hounds)** | تقريب اليدين مع رفع الإبهامين (شكل ظل كلب/ذئب) | بقعة حبر سوداء على الأرض تنطلق منها ذئاب ظل سريعة تتعقب أقرب عدو وتنقض عليه |
| 12 | **درع السوسانو (Aegis Energy Armor)** | قبضة مغلقة مشدودة (أو تقاطع الساعدين أمام الكاميرا بشكل `X`) | درع طاقي مضلع متوهج (أزرق/بنفسجي) يحيط باللاعب، يصد مقذوفات الزعماء ويعكسها نحوهم عند التوقيت المثالي |

---

## 6. نظام التصميم الزجاجي (Glassmorphic UI Tokens)

لضمان أن الواجهة تخرج بنفس فخامة الصورة المرجعية الثالثة ولقطة الثعلب:

- **الخلفية الزجاجية:** `background: rgba(10, 14, 24, 0.52); backdrop-filter: blur(18px) saturate(160%);`
- **الحدود المتوهجة:** `border: 1px solid rgba(255, 255, 255, 0.16);` مع تغيير لون التوهج الخارجي (`box-shadow`) تلقائياً ليتطابق مع لون المهارة النشطة (قرمزي للمجال، سماوي لكون والراسينغان، بنفسجي للبنفسجي الفارغ).
- **توزيع الشاشة النظيف:**
  - **أعلى اليسار:** شريط الصحة (HP) + شريط الطاقة (Aura/Mana) + مؤشر الرتبة والكومبو (`D -> C -> B -> A -> S -> SS`).
  - **أسفل المنتصف:** شريط مهارات دائري زجاجي يضيء أيقونة الحركة المكتشفة فوراً مع شريط التهدئة (Cooldown).
  - **أسفل اليمين:** مربع PiP زجاجي داكن يعرض هيكل اليد النيوني الـ 21 مفصلاً + اسم الختم المكتشف + شريط ثقة القراءة.
  - **أعلى اليمين:** عداد FPS + زر تغيير الجودة (`Low / Med / High`) + زر التبديل بين الكاميرا والكيبورد + زر القائمة.

---

## 7. خطة البناء المرحلية في Google AI Studio (6 برومبتات جاهزة للنسخ)

> **قاعدة ذهبية:** ابدأ بـ **البرومبت 1** وأرفق معه الصور المرجعية، وتأكد أنه يعمل بسلاسة قبل الانتقال لـ **البرومبت 2** في نفس المحادثة داخل Google AI Studio Build.

### المرحلة 1 — النواة، الكاميرا المزدوجة، الباركور، وتتبع اليد (ارفق الصور الـ 6 المرجعية هنا)

```text
Act as a Principal Three.js / WebGL Game Architect.
Use the attached reference images as our exact art direction: painterly anime open worlds (Meadow Ruins, Twilight Shibuya City, Celestial Mountain Peaks), dramatic glowing anime VFX, first-person expressive hand casting (like the Fox "Kon" gesture), and a sleek dark frosted-glass HUD with glowing borders and a bottom-right neon wireframe hand-tracking PiP box.

Let's build "ANIME ARCANA" cleanly in modular phases so we can scale it into a full multi-stage, multiplayer game.

PHASE 1 — CORE ENGINE, HYBRID CAMERA, ACROBATIC CONTROLS & HAND TRACKING:
1. Project Structure: Create clean modular TypeScript files (`src/engine/`, `src/gestures/`, `src/spells/`, `src/worlds/`, `src/ui/`).
2. Hybrid Smart Camera (`CameraController.ts`):
   - Default to First-Person POV with stylized 3D rigged anime hands visible in the foreground that react and glow when casting so the player feels they are personally unleashing the power.
   - Smoothly transition to Third-Person cinematic POV (showing a sleek cloaked anime fighter) when pressing `V`, during acrobatic dashes/wall-runs, or during Ultimate casts.
3. AAA Acrobatic Movement (`PlayerPhysics.ts`):
   - Pointer-lock Mouse look + WASD movement, Space Jump + Double Jump, Shift Air-Dash, and automatic Wall-Run when sprinting alongside tall surfaces/pillars.
4. Local Webcam Hand Tracking (`HandTracker.ts` + `GestureClassifier.ts`):
   - Integrate `@mediapipe/tasks-vision` (`HandLandmarker`, 1 or 2 hands) running 100% locally in the browser.
   - Add a 180ms stability debounce and confidence threshold (>= 0.85) to prevent accidental casts.
   - Provide full keyboard/mouse fallback (number keys + Left Click) if webcam is off.
5. Starter Arena & Glassmorphic HUD (`GlassHUD.tsx`):
   - Load a clean starter arena with destructible stone pillars (shattering into InstancedMesh physics debris) and an `R` Reset Arena shortcut.
   - Build the frosted-glass HUD (`backdrop-filter: blur(18px)`, glowing borders): top-left HP/Aura/Combo rank, bottom-center circular spell hotbar, top-right FPS + Quality preset (`Low/Med/High`), and bottom-right dark glass PiP rendering the glowing neon 21-landmark hand skeleton + detected gesture label.

Ensure 60 FPS performance, UnrealBloomPass post-processing, and zero broken imports. Wait for my confirmation before Phase 2.
```

---

### المرحلة 2 — سجل الـ 12 حركة أنمي بدقة المفاصل والمؤثرات (بما فيها "كون / الثعلب")

```text
PHASE 2 — THE 12-MOVE MODULAR ANIME SPELL & GESTURE REGISTRY:
Expand `src/gestures/GestureClassifier.ts` and `src/spells/SpellRegistry.ts` so every anime move is a clean modular definition (gesture landmark math, charge animation, 3D VFX, hit-stop freeze frame, camera shake, physics impulse, and Web Audio API procedural sound).

Implement these 12 anime-inspired hand-gesture abilities with exact 21-landmark detection and high-impact visuals:
1. "Kon — Spirit Fox Bite" (Index & Pinky UP; Middle & Ring touching Thumb): Cyan-white aura on 3D hand -> brief 60ms hit-stop -> dark portal opens at crosshair -> colossal spectral white-and-crimson fox head erupts and bites down, shattering nearby structures with a radial shockwave.
2. "Crimson Domain" (Crossed Index & Middle fingers): Darkens sky, expands a glowing crimson translucent dome with slashing light arcs and slow-motion inside.
3. "Void Purple" (Pinched Thumb + Middle/Index, release to fire): Merges a blue orb and red orb into a crackling violet gravitational sphere that pulls debris and vaporizes targets.
4. "Dimensional Cleave" (Index + Middle together + fast swipe velocity): Brief slow-mo, emits a glowing razor slash plane aligned to swipe angle that cuts pillars/buildings cleanly.
5. "Spiral Wind Orb / Rasengan" (Cupped open palm facing up): Tightly spinning sky-blue vortex orb with wind rings; lunges forward on release with spiral knockback.
6. "Lightning Blade / Chidori" (Clawed spread fingers): Crackling cyan lightning arcs around the hand + high-pitched electric synth + high-speed piercing dash.
7. "Azure Energy Wave / Kamehameha" (Two cupped palms close together, then thrust forward): Blazing cyan core charges between hands -> sustained massive beam cylinder with ground scorch and intense screen shake.
8. "Zenith Spirit Bomb" (Both hands raised high above top 25% of camera frame): Growing sun-like energy sphere overhead; lowering hands drops it for a massive crater blast.
9. "Great Fireball" (Two-finger seal pushed outward): Expanding volumetric fireball with ember trail and burning debris.
10. "Shadow Clone Mirage" (Crossed fingers of both hands forming a `+`): Smoke burst spawns 2 glowing spectral decoy clones that move and mirror attacks for 12 seconds.
11. "Shadow Hounds" (Two hands cupped with thumbs up): Dark ink portal spawns 2 fast spectral shadow wolves that home in on targets.
12. "Aegis Energy Armor / Susanoo" (Closed fist held or crossed forearms): Glowing translucent ribbed energy barrier around player that blocks and reflects incoming attacks.

Also add a glassmorphic "Gesture Guide (Tab)" modal showing clear icons, finger rules, and keyboard shortcuts for all 12 moves, plus a hotbar pager to switch between Set A (1–6) and Set B (7–12).
```

---

### المرحلة 3 — العوالم المفتوحة الـ 3 القابلة للتدمير (السهل + المدينة السكنية + الجبال)

```text
PHASE 3 — 3 OPEN-WORLD DESTRUCTIBLE BIOMES & WORLD SELECTOR:
Build a clean World Manager (`src/worlds/`) with a glassmorphic World Selector in the main menu and pause screen, supporting seamless switching between 3 distinct open-world arenas matching our reference images:

1. "Emerald Meadow Ruins" (`MeadowRuinsWorld.ts`):
   - Sunlit painted meadow with swaying instanced grass, reflective lake, volumetric clouds, floating monoliths, and destructible ancient stone arches/towers.
2. "Twilight Shibuya City" (`ShibuyaCityWorld.ts`):
   - Modern Japanese residential & downtown district at golden twilight: tall glass skyscrapers, residential apartment blocks, elevated highway, glowing neon signs, and rooftop parkour bridges for wall-running.
   - High-impact destruction: glass window panels shatter into sparkling shards, concrete facade blocks crumble under Kon, Void Purple, and Azure Wave impacts.
3. "Celestial Mountain Peaks" (`CelestialPeaksWorld.ts`):
   - Towering vertical cliffs above a sea of clouds, cascading animated waterfalls, floating cliffside shrines, hanging bridges, and wind updrafts for extreme aerial acrobatic combat.

Optimize all 3 worlds with instanced meshes, distance fog, and LOD scaling tied to the `Low / Medium / High` quality toggle so frame rate stays locked near 60 FPS.
```

---

### المرحلة 4 — المراحل، موجات الأشرار، والزعماء الـ 3 ونظام الرتب

```text
PHASE 4 — PROGRESSION STAGES, ENEMY WAVES & 3 EPIC BOSSES:
Add a complete Campaign / Stage Mode alongside Sandbox Mode:
1. Enemy & Boss System (`src/combat/EnemyManager.ts`, `BossAI.ts`):
   - Stage 1 (Emerald Ruins) Boss: "Stone Colossus" — shockwave slams, rock barriers, glowing chest weak point.
   - Stage 2 (Twilight Shibuya City) Boss: "Cursed Sovereign" — rapid rooftop dashes, energy slash barrages, phase-2 aura rage.
   - Stage 3 (Celestial Peaks) Boss: "Sky Calamity" — aerial dives, meteor barrages, sweeping laser beams requiring acrobatic dodges and Aegis Armor parries.
2. Combat Feel & Feedback:
   - Floating glassmorphic Boss Health Bar at top-center with phase markers.
   - Dynamic Combo & Rank System (`D -> C -> B -> A -> S -> SS`) rewarding chained hand gestures, aerial casts, and perfect parries.
   - Crisp damage numbers, hit-stop frames, and directional danger indicators.
```

---

### المرحلة 5 — اللعب الجماعي مع الأصدقاء (1v1 Duel & Co-op Boss Raid)

```text
PHASE 5 — ZERO-BACKEND MULTIPLAYER WITH A FRIEND (PeerJS / WebRTC):
Build `src/network/PeerMultiplayer.ts` and a glassmorphic Multiplayer Lobby (`LobbyMenu.tsx`) using PeerJS (WebRTC) so two players can play together immediately via a 6-character Room Code or shareable link with zero paid servers:
1. Two Modes:
   - "1v1 Anime Duel": Best of 3 rounds in any of the 3 destructible worlds (players can clash beams, counter spells with Aegis Armor, and cast Kon/Domain Expansion against each other).
   - "Co-op Boss Raid": Two players team up to take down any of the 3 Bosses together.
2. Smooth Network Sync:
   - Interpolate remote player position, rotation, acrobatic state, active hand-gesture charge aura, spell launches, HP, and synced arena destruction events at 20–30 Hz with low bandwidth overhead.
```

---

### المرحلة 6 — الصقل النهائي، الصوتيات السينمائية، وتجربة المستخدم (Polish & 60 FPS)

```text
PHASE 6 — CINEMATIC POLISH, AUDIO MIXING & PERFORMANCE AUDIT:
Perform a complete polish pass across ANIME ARCANA:
1. Audio & Impact: Upgrade `AudioSynth.ts` with layered charge swells, Kon spirit roar, glass shatter chimes, domain bass drop, and toggleable ambient music per world (with volume sliders in Settings).
2. Hand-Tracking Calibration Wizard: Add a 5-second glassmorphic webcam calibration overlay when first enabling Hand Casting so lighting/hand-size adapts automatically to any player's camera.
3. Performance & Stability Audit: Eliminate memory leaks on world switches and arena resets (dispose geometries/materials cleanly), pool all particles and debris, and verify smooth 60 FPS on Medium preset with zero console errors.
```
