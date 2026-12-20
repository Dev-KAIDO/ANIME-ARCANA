# Custom 3D `.glb` Models (`public/models/`)

ANIME ARCANA automatically supports real rigged `.glb` (and Draco-compressed `.glb`) models with **zero console errors** when files are absent.

To plug in a custom model:
1. Drop your `.glb` file into this `public/models/` folder.
2. Add its key to `manifest.json`, for example:

```json
{
  "models": {
    "fps_hands": "/models/fps_hands.glb",
    "kon_fox": "/models/kon_fox.glb",
    "player_fighter": "/models/player_fighter.glb",
    "boss_colossus": "/models/boss_colossus.glb",
    "boss_sovereign": "/models/boss_sovereign.glb",
    "boss_calamity": "/models/boss_calamity.glb"
  }
}
```

Any omitted key seamlessly uses the built-in sculpted anime fallback rig.
