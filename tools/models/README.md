# Ready-made models

Finished models we build on (user: "check out prebuilt models… keep our style; take a prebuilt
model and edit it"). They are converted to data the game draws in its own painted look
(`src/render/prebuilt/`): our palette, our shading, the team colour only on our banners.

## Sources (all CC0)

| Pack                                                                         | What                                      | Where                                                              | Notes                                                         |
| ---------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------- |
| KayKit Medieval Hexagon 1.0 (Kay Lousberg)                                   | buildings, walls, props, nature           | github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0     | glTF, palette texture: imported by `importKayKit.ts`          |
| KayKit Character Pack: Adventurers                                           | rigged chibi characters, weapons, shields | github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0 | big-head proportions, unlike ours; weapons and shields usable |
| Kenney Castle Kit, Fantasy Town Kit, Retro Medieval Kit                      | walls, towers, town pieces                | kenney.nl                                                          | glTF/GLB; colormap texture (a converter like the KayKit one)  |
| Quaternius Medieval Village MegaKit, LowPoly RPG Characters, Animated Knight | modular village, animated characters      | quaternius.com, opengameart.org                                    | FBX/OBJ/Blend: needs Blender to convert                       |

## Importing KayKit models

1. `git clone --depth 1 https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0`
   somewhere outside the project.
2. Add the model to `kaykit.json` (`id`, `file` under `Assets/gltf`, `parts` to keep separate
   so they can move, such as a saw blade or windmill sails).
3. `node tools/models/importKayKit.ts <clone>/addons/kaykit_medieval_hexagon_pack/Assets/gltf`
   writes `src/render/prebuilt/data/<id>.ts`.
4. Use it from a catalog option with `prebuiltModel` / `prebuiltGeometry`
   (`render/prebuilt/prebuilt.ts`, helpers in `render/catalog/readyMade.ts`), as a new lab option.

## Importing rigged people (Quaternius, needs Blender)

People are worn on our own skeleton, so our animations, tools and shields drive them.

1. Download a character pack (OpenGameArt hosts Quaternius' zips: RPG Characters, Ultimate
   Animated Character Pack) and unzip it outside the project.
2. Export with Blender (5.x):
   `blender -b --python tools/models/blenderExport.py -- <Character.fbx> <textures folder> <out.json> [triangle budget]`
   (rest-pose triangles, texture or material colour, up to four bone weights per vertex;
   decimated to the budget, about 2,400 for a person).
3. Add the character to `rigged.json` (team materials or a team hue range, recoloured materials
   such as skin), then `node tools/models/importRigged.ts <out.json> <id>` writes
   `src/render/prebuilt/data/<id>.ts`.
4. Use it with `riggedPerson(DATA, team, tool)` (`render/prebuilt/riggedPerson.ts`) in a catalog
   option. Our "l" joints stand at -x; the converter maps bones by side, sums weights onto our 14
   joints and binds in the T-pose.

## Importing animations (Quaternius Universal Animation Library 1 and 2, CC0, needs Blender)

Clips are retargeted onto our own rig, so they play on every body (ours or ready-made).

1. Download `universal_animation_librarystandard.zip` and `universal_animation_library_2standard.zip`
   from OpenGameArt and unzip them outside the project (use the `.glb` in each).
2. `blender -b --python tools/models/blenderRetarget.py -- <library.glb> <out.json> 20 <Action> …`
   samples each action at 20 fps: per joint the bone's world turn from its rest pose; arms and
   legs also turn our rest direction onto the source's (so a T-pose source fits our hanging arms).
3. `node tools/models/importClips.ts ual <ual1.json> <ual2.json>` writes
   `src/render/models/clips/ual.ts`.
4. Map actions to clips in `render/catalog/motionSets.ts` (`impact` puts a blow on the sim's
   tick, `tool` turns the tool in the clip's hand, `posture` tames the library's stoop).

Useful clips not used yet: Jog, Sprint, Death01, Hit_Chest, Push_Loop, Sitting, Sword_Block,
Shield_OneShot, Farm_Harvest, Consume, Chest_Open, Idle_Lantern_Loop, ClimbUp_1m_RM.
