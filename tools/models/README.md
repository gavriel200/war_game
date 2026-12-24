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
