# Pictures used in the 3D world
All of these are CC0 (free for any use, no credit needed). We say thanks anyway.
They were recoloured and shrunk by `test/look_assets.py`; the files in this folder are the results.

## Ground, paths and cliffs (`tex/w0` to `tex/w5`)
| World | Ground | Second ground | Path | Cliff |
|---|---|---|---|---|
| 1 Sunny Stacks | ambientCG Grass005 | Poly Haven forrest_ground_01 | Poly Haven dirt_floor | Poly Haven cliff_side |
| 2 Splash Cove | ambientCG Ground088 | ambientCG Ground061 (wind ripples) | ambientCG Ground054 | ambientCG Rock061 (layered sandstone) |
| 3 Glow Grove | ambientCG Moss003 | Poly Haven forrest_ground_01 | ambientCG Ground103 | ambientCG Rock064 |
| 4 Frosty Peaks | ambientCG Snow010A | ambientCG Snow014 | ambientCG Ice002 | ambientCG Rock023 |
| 5 Ember Forge | ambientCG Rock050 | Poly Haven burned_ground_01 | ambientCG Ground048 | ambientCG Rock022 |
| 6 Starfall Station | ambientCG MetalPlates017A | Poly Haven moon_01 | ambientCG MetalPlates016A | ambientCG Rock058 |

## The sea (`tex/sea.jpg`)
Made by our own script `test/sea_assets.py`, nothing downloaded: light nets, foam lace and sand ripples. The waves and the lava plates are worked out live in the game.

## Block surfaces (`tex/m`)
wood: ambientCG Wood049. stone: ambientCG Rock050. leaf: ambientCG Moss003. grain: ambientCG Ground054.

## Skies and light (`sky`)
s0 kloofendal_48d_partly_cloudy_puresky, s1 kloofendal_38d_partly_cloudy_puresky, s2 rogland_clear_night,
s3 belfast_sunset_puresky, s4 evening_road_01_puresky, all from Poly Haven. The space sky of world 6 is drawn by the game.
`light.bin` holds six tiny light probes made from the same skies.

Sources: https://polyhaven.com (license page: https://polyhaven.com/license) and https://ambientcg.com (license: https://docs.ambientcg.com/license)

# Outside assets

The textures and plants below are CC0 (public domain): free to use, change and publish, no credit needed. Listed so we always know where a thing came from.

## Poly Haven textures (polyhaven.com, CC0)

1. [bark_brown_02](https://polyhaven.com/a/bark_brown_02)
1. [bark_willow_02](https://polyhaven.com/a/bark_willow_02)
1. [blue_metal_plate](https://polyhaven.com/a/blue_metal_plate)
1. [coast_sand_01](https://polyhaven.com/a/coast_sand_01)
1. [dark_rock](https://polyhaven.com/a/dark_rock)
1. [fabric_leather_01](https://polyhaven.com/a/fabric_leather_01)
1. [oak_wood_planks](https://polyhaven.com/a/oak_wood_planks)
1. [palm_tree_bark](https://polyhaven.com/a/palm_tree_bark)
1. [pine_bark](https://polyhaven.com/a/pine_bark)
1. [raw_plank_wall](https://polyhaven.com/a/raw_plank_wall)
1. [rock_boulder_cracked](https://polyhaven.com/a/rock_boulder_cracked)
1. [rock_boulder_dry](https://polyhaven.com/a/rock_boulder_dry)
1. [rock_face_03](https://polyhaven.com/a/rock_face_03)
1. [rough_wood](https://polyhaven.com/a/rough_wood)
1. [rust_coarse_01](https://polyhaven.com/a/rust_coarse_01)
1. [sakura_bark](https://polyhaven.com/a/sakura_bark)
1. [snow_02](https://polyhaven.com/a/snow_02)
1. [thatch_roof_angled](https://polyhaven.com/a/thatch_roof_angled)

## ambientCG textures (ambientcg.com, CC0)

1. [Moss002](https://ambientcg.com/view?id=Moss002)

## Poly Haven scanned plants (CC0): single leaves cut out, recoloured and photographed in bunches (`art/leaves.py`, `art/cards.py`)

1. [fern_02](https://polyhaven.com/a/fern_02)
1. [island_tree_01](https://polyhaven.com/a/island_tree_01)
1. [periwinkle_plant](https://polyhaven.com/a/periwinkle_plant)
1. [shrub_01](https://polyhaven.com/a/shrub_01)
1. [shrub_03](https://polyhaven.com/a/shrub_03)
1. [shrub_04](https://polyhaven.com/a/shrub_04)

## Made for this game

1. The seven landmarks (`land_*.glb`): made with Higgsfield's AI 3D tool, then thinned and baked by `art/landmarks.py`. They are not CC0. Higgsfield's terms do not allow training AI models on what its tools make.
1. Every other shape: built by our own scripts in `art/`. The photos above are only used as paint. The petals, light threads and seed stars of Starfall are drawn with numbers (`art/alien.py`).

## Code

1. `vendor/three.module.min.js`, `vendor/GLTFLoader.js`, `vendor/BufferGeometryUtils.js`: three.js 0.160.1, MIT licence, imports changed to local paths.

## Fonts

1. Lilita One by Juan Montoreano and Nunito by The Nunito Project Authors, both under the SIL Open Font License 1.1 (`licenses/`).
