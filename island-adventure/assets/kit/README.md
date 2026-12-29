# The model kit

Made by the scripts in `art/`. Load it with `js/kit.js`:

```js
import { loadKit, kit } from './kit.js';
const ok = await loadKit('w1');          // null when the file is missing or broken: draw the simple version instead
kit.names('w1');                         // the pieces of one file
const p = kit.piece('tree1');            // { geo, mat, far: { geo, mat } | null, size }   mat is an array when a piece uses two materials
scene.add(kit.instances('tree1', [{ x: 1, y: 0, z: 2, r: 0.5, s: 1.1 }], { far: false, shadow: true }));
scene.add(kit.mesh('chest'));            // one movable copy
kit.eachMaterial(m => { ... }, 'w1');    // every material of a file (or of all files)
kit.drop('w1');                          // free it again
```

1. y is up, metres are the game's metres (the hero is about 1.6 tall), the origin is the ground centre, the front looks at +z.
2. `geo.attributes.color`: red = how much it moves in the wind (0 to 1), green = baked shade, blue = a random tint (0 cool, 1 warm).
   The colours are data, not paint. The kit's own shader words turn them into light. If you set your own `onBeforeCompile`, call
   `kit.patch(shader, material)` first, then add wind, fog and sleepy colour. Do not use `instanceColor`, it would mix with this data.
3. Leaf materials have `alphaTest` and `alphaToCoverage` (soft edges on a multisampled target).
4. `far` is the light version for things far from the camera. The far landmarks are rough: use them beyond about 40 m.
   Trees, palms and bushes have none: `geo.attributes._card` tells for every leaf where it hangs (x, y, z), when it goes away with distance
   and its beat in the wind (both packed in w: rank * 128 + beat, an odd rank means it keeps its size). `js/scenery.js` thins them out smoothly.
5. `kit.instances(name, list)` items: x, y, z, r (turn round y), s (size), and rx, rz for a lean.
6. Glow (crystals, lava, gills, lamps) sits in `material.emissiveMap`. `material.emissiveIntensity` turns it up or down for a whole world.
7. The classroom: `scene.add(kit.room('classroom'))`. Camera: PerspectiveCamera(36) at (0.35, 1.75, 6.4) looking at (0.35, 1.62, 0).
   The light is painted in, so its materials ignore lamps. Draw it without extra tone mapping, or it gets duller.
   The board's clean surface: x -0.62 to 3.73, y 0.85 to 3.39, z -1.17. Project these corners to place the page's own board on top.
   Teacher spot: (-1.35, 0, 1.0), the middle of the rug. For him, a warm light from the back left (window) and a soft one from the front.
   Movable children: globe, abacus, bell, desk, stars, board, plants, room.
8. Build again: `art/all.sh` (all) or `python3 art/w1.py`. Look: `python3 test/kit.py out.jpg 'f=w1&m=scene'`. Check: `python3 test/kitapi.py`.

## World 1, Sunny Stacks (`w1.glb`, 2.28 MB)

| piece | triangles | far | size (w x h x d) | materials | note |
|---|---|---|---|---|---|
| tree1 | 2510 |  | 4.94 x 4.73 x 4.59 | flora | wide apple tree |
| tree2 | 1974 |  | 4.43 x 5.67 x 3.78 | flora | tall oak |
| tree3 | 1986 |  | 3.23 x 5.61 x 2.94 | flora | slim lime-green tree |
| tree4 | 1890 |  | 5.02 x 4.24 x 4.17 | flora | leaning tree with flat roofs of leaves |
| sapling | 560 |  | 1.54 x 2.01 x 1.17 | flora | young tree tied to a stake |
| bush1 | 664 |  | 1.73 x 0.95 x 1.47 | flora |  |
| bush2 | 544 |  | 1.59 x 1.02 x 1.07 | flora |  |
| rock1 | 384 | 133 | 1.4 x 0.83 x 1.22 | solid |  |
| rock2 | 374 | 129 | 1.09 x 1.07 x 0.95 | solid |  |
| rock3 | 288 | 114 | 1.45 x 0.54 x 1.21 | solid |  |
| rock4 | 526 | 182 | 1.37 x 0.5 x 0.87 | solid |  |
| log | 558 | 222 | 2.0 x 0.75 x 0.58 | solid |  |
| stump | 558 | 221 | 1.34 x 0.65 x 1.33 | solid |  |
| daisy | 196 |  | 0.48 x 0.38 x 0.5 | flora |  |
| poppy | 308 |  | 0.67 x 0.53 x 0.68 | flora |  |
| bluebell | 528 |  | 0.54 x 0.59 x 0.51 | flora |  |
| fern | 108 |  | 1.54 x 0.5 x 1.39 | flora |  |
| clover | 38 |  | 1.13 x 0.28 x 1.11 | flora |  |
| tuft | 6 |  | 0.64 x 0.6 x 0.59 | flora |  |
| mushrooms | 522 |  | 0.64 x 0.47 x 0.44 | solid |  |
| fence | 214 | 122 | 2.5 x 1.09 x 0.29 | solid |  |
| cliff | 1450 | 435 | 8.82 x 5.26 x 3.79 | solid | backdrop, 9 m wide |

## World 2, Splash Cove (`w2.glb`, 1.52 MB)

| piece | triangles | far | size (w x h x d) | materials | note |
|---|---|---|---|---|---|
| palm1 | 1350 |  | 3.62 x 5.21 x 3.34 | flora | tall, bends to +x |
| palm2 | 1326 |  | 3.34 x 4.47 x 3.31 | flora | short, with a swing in its trunk |
| palm3 | 2484 |  | 4.58 x 4.89 x 3.21 | flora | two of them from one foot |
| beachgrass | 6 |  | 0.77 x 0.8 x 0.7 | flora |  |
| creeper | 4 |  | 1.1 x 0.19 x 0.92 | flora | flat beach plant with pink flowers |
| seaweed | 6 |  | 0.5 x 1.0 x 0.43 | flora |  |
| driftwood | 460 | 184 | 2.14 x 0.69 x 0.68 | solid |  |
| shells | 588 |  | 0.59 x 0.24 x 0.5 | solid |  |
| starfish | 190 |  | 0.52 x 0.13 x 0.54 | solid |  |
| coral1 | 759 | 264 | 0.8 x 0.95 x 0.68 | solid | stag horn, pink |
| coral2 | 259 | 102 | 1.0 x 0.52 x 0.82 | solid | brain coral |
| coral3 | 6 |  | 0.99 x 1.0 x 0.75 | flora | sea fan, purple |
| coral4 | 550 | 219 | 0.83 x 0.79 x 0.76 | solid | tube sponge, orange |
| searock1 | 401 | 139 | 1.31 x 0.88 x 1.17 | solid |  |
| searock2 | 372 | 130 | 1.06 x 1.28 x 0.91 | solid |  |
| searock3 | 507 | 173 | 1.46 x 0.5 x 0.96 | solid |  |
| barrel | 738 | 290 | 0.76 x 0.84 x 0.77 | solid |  |
| crabtrap | 930 | 462 | 1.03 x 0.49 x 1.2 | solid |  |
| umbrella | 432 | 216 | 2.81 x 2.71 x 2.81 | solid |  |
| torch | 316 | 156 | 0.35 x 2.23 x 0.37 | solid | the flame glows |
| seastack | 1172 | 350 | 6.36 x 6.94 x 4.06 | solid | backdrop, a tall rock in the sea |

## World 3, Glow Grove (`w3.glb`, 1.61 MB)

| piece | triangles | far | size (w x h x d) | materials | note |
|---|---|---|---|---|---|
| mush1 | 914 | 288 | 3.45 x 3.95 x 3.49 | solid | wide, pink |
| mush2 | 1790 | 563 | 3.29 x 2.93 x 2.53 | solid | teal family of three |
| mush3 | 914 | 288 | 2.69 x 5.3 x 2.71 | solid | tall violet bell |
| twist1 | 1792 |  | 4.37 x 4.5 x 3.65 | flora |  |
| twist2 | 1564 |  | 4.51 x 4.24 x 3.0 | flora | purple leaves |
| glowfern | 96 |  | 1.4 x 0.52 x 1.43 | flora |  |
| glowbulb | 432 |  | 1.45 x 0.69 x 1.11 | solid | hanging bells of light |
| glowlily | 408 |  | 0.62 x 0.47 x 0.5 | flora |  |
| glowtuft | 6 |  | 0.64 x 0.6 x 0.59 | flora |  |
| jar | 296 |  | 0.34 x 0.62 x 0.34 | solid | fireflies in a jar, stands on the ground |
| jarpost | 555 | 246 | 0.84 x 2.33 x 0.34 | solid | the same jar on a crooked post |
| roots | 619 | 247 | 2.97 x 0.89 x 1.04 | solid |  |
| groverock1 | 369 | 129 | 1.35 x 0.83 x 1.22 | solid |  |
| groverock2 | 356 | 123 | 1.04 x 1.07 x 0.92 | solid |  |
| groverock3 | 480 | 167 | 1.43 x 0.55 x 1.09 | solid |  |
| glowcrystal1 | 126 |  | 1.16 x 1.42 x 0.79 | solid |  |
| glowcrystal2 | 108 |  | 0.78 x 0.86 x 0.56 | solid |  |
| grovecliff | 1459 | 437 | 8.05 x 5.2 x 3.88 | solid | backdrop |

## World 4, Frosty Peaks (`w4.glb`, 1.32 MB)

| piece | triangles | far | size (w x h x d) | materials | note |
|---|---|---|---|---|---|
| pine1 | 1441 |  | 3.61 x 5.2 x 3.69 | flora | tall |
| pine2 | 1297 |  | 3.31 x 4.35 x 3.52 | flora |  |
| pine3 | 1089 |  | 2.65 x 3.17 x 2.63 | flora | small |
| ice1 | 126 |  | 1.24 x 1.52 x 0.83 | solid | tall ice crystals |
| ice2 | 108 |  | 0.84 x 0.86 x 0.54 | solid |  |
| ice3 | 198 |  | 3.51 x 2.91 x 2.13 | solid | big, for the edges |
| snowrock1 | 405 | 141 | 1.4 x 0.89 x 1.22 | solid |  |
| snowrock2 | 374 | 129 | 1.24 x 1.01 x 1.02 | solid |  |
| snowrock3 | 533 | 183 | 1.51 x 0.63 x 1.19 | solid |  |
| snowman | 1260 | 507 | 1.67 x 2.14 x 1.19 | solid |  |
| sled | 782 | 390 | 0.73 x 0.47 x 1.96 | solid |  |
| lantern | 470 | 212 | 0.79 x 2.52 x 0.78 | solid | lamp post, the glass glows |
| frostbush | 880 |  | 1.68 x 0.94 x 1.19 | flora |  |
| icegrass | 6 |  | 0.6 x 0.56 x 0.56 | flora |  |
| icecliff | 1469 | 439 | 7.76 x 5.61 x 3.7 | solid | backdrop |

## World 5, Ember Forge (`w5.glb`, 1.56 MB)

| piece | triangles | far | size (w x h x d) | materials | note |
|---|---|---|---|---|---|
| burnt1 | 1353 |  | 2.97 x 3.86 x 2.54 | flora, solid | tall, still glowing inside |
| burnt2 | 1143 |  | 2.98 x 2.97 x 2.09 | flora, solid | short and crooked |
| basalt1 | 196 |  | 1.55 x 2.87 x 1.61 | solid | seven columns |
| basalt2 | 112 |  | 1.31 x 1.02 x 0.91 | solid | low step |
| basalt3 | 364 |  | 4.42 x 4.95 x 3.14 | solid | big wall, for the edges |
| lavarock1 | 388 | 134 | 1.42 x 0.86 x 1.22 | solid |  |
| lavarock2 | 377 | 131 | 1.2 x 1.07 x 0.99 | solid |  |
| lavarock3 | 489 | 167 | 1.52 x 0.54 x 1.18 | solid |  |
| anvil | 788 | 312 | 1.29 x 1.1 x 0.75 | solid | on a stump, with a horn to +x |
| chain | 864 | 342 | 0.28 x 1.84 x 0.28 | solid | 6 links, hangs from y 2.05 to 0.26 |
| brazier | 892 | 444 | 1.0 x 1.61 x 0.98 | solid | the coals and the flame glow |
| gear | 888 | 444 | 1.23 x 1.22 x 0.28 | solid | stands on its teeth, spins round z |
| embergrass | 6 |  | 0.6 x 0.56 x 0.56 | flora |  |
| fireflower | 456 |  | 0.86 x 0.23 x 0.61 | flora | a flower of flames |
| embercrystal | 126 |  | 1.02 x 1.2 x 0.83 | solid |  |
| embercliff | 1472 | 441 | 7.95 x 5.64 x 3.82 | solid | backdrop with glowing cracks |

## World 6, Starfall Station (`w6.glb`, 1.66 MB)

| piece | triangles | far | size (w x h x d) | materials | note |
|---|---|---|---|---|---|
| starcrystal1 | 126 |  | 1.24 x 1.52 x 0.83 | solid | cyan |
| starcrystal2 | 108 |  | 0.91 x 1.01 x 0.65 | solid | pink |
| starcrystal3 | 162 |  | 2.82 x 2.75 x 1.66 | solid | big, violet |
| panel1 | 212 | 80 | 1.24 x 1.24 x 0.2 | solid | wall panel with a light |
| panel2 | 368 | 136 | 1.11 x 0.86 x 0.93 | solid | space box, stands on the ground |
| pipe1 | 448 | 173 | 2.0 x 0.48 x 0.45 | solid | lies on the ground, 2 m, ends fit together |
| pipe2 | 554 | 216 | 1.23 x 1.38 x 0.55 | solid | comes out of the ground, with a wheel |
| dish | 712 | 295 | 1.99 x 2.64 x 1.5 | solid | looks up and to +z |
| antenna | 506 | 294 | 0.57 x 3.13 x 0.6 | solid | red light on top |
| spacelamp | 360 | 159 | 0.47 x 2.3 x 0.48 | solid |  |
| dome | 1128 | 381 | 3.89 x 2.11 x 3.97 | solid | door looks at +z |
| moonrock1 | 386 | 135 | 1.42 x 0.85 x 1.24 | solid |  |
| moonrock2 | 348 | 120 | 1.09 x 0.94 x 0.95 | solid |  |
| floatrock1 | 610 | 272 | 1.77 x 2.39 x 1.49 | solid | hangs in the air: lift it and let it bob |
| floatrock2 | 574 | 236 | 1.17 x 1.66 x 1.08 | solid | hangs in the air: lift it and let it bob |
| startree1 | 2422 |  | 3.77 x 4.31 x 3.27 | flora | five parasol flowers, pink |
| startree3 | 2026 |  | 2.92 x 4.88 x 2.1 | flora | flowers one above the other, blue |
| startree2 | 2777 |  | 3.17 x 4.71 x 2.65 | flora | globes of flying seeds |
| startuft | 6 |  | 0.62 x 0.58 x 0.58 | flora |  |
| starflower | 288 |  | 0.97 x 0.2 x 0.66 | flora | glowing blue moon plant |
| starcliff | 1736 | 708 | 8.07 x 4.96 x 4.38 | solid | backdrop with crystals |

## Shared play props (`shared.glb`, 1.18 MB)

| piece | triangles | far | size (w x h x d) | materials | note |
|---|---|---|---|---|---|
| crate | 712 | 230 | 0.98 x 0.95 x 0.99 | solid | smash box |
| goldcrate | 712 | 230 | 0.98 x 0.95 x 0.99 | solid |  |
| chest | 822 | 316 | 1.4 x 0.73 x 1.06 | solid | open box with gold inside. Put the lid at (0, 0.72, -0.5) |
| chestlid | 308 | 116 | 1.4 x 0.65 x 1.15 | solid | the zero point is the hinge: turn it round x to open |
| goldchest | 822 | 316 | 1.4 x 0.73 x 1.06 | solid | open box with gold inside. Put the lid at (0, 0.72, -0.5) |
| goldchestlid | 308 | 116 | 1.4 x 0.65 x 1.15 | solid | the zero point is the hinge: turn it round x to open |
| plank | 124 | 62 | 2.5 x 0.19 x 0.44 | solid | top is at y 0, runs across the bridge |
| ropepost | 360 | 128 | 0.29 x 1.03 x 0.29 | solid | bridge corner post |
| rope | 72 | 36 | 0.06 x 0.15 x 1.01 | solid | 1 m along z, hangs a little: stretch it with scale z |
| bridgepost | 176 | 96 | 0.42 x 1.66 x 0.42 | solid | number bridge corner, gold cap |
| gatepost1 | 738 | 332 | 0.75 x 1.31 x 0.66 | solid | short stone guard, 0.74 wide. Four of them, 0.82 apart, make a gate |
| gatepost2 | 740 | 332 | 0.75 x 1.61 x 0.67 | solid | tall stone guard, 0.74 wide. Four of them, 0.82 apart, make a gate |
| tnt | 514 | 153 | 1.0 x 1.22 x 1.0 | solid | 1 m block |
| spring | 528 | 208 | 1.7 x 0.92 x 1.7 | solid | jump pad, pushes to -z like the arrow |
| cannon | 1816 | 624 | 2.07 x 2.47 x 2.81 | solid | shoots toward +z and up |
| goal | 244 | 128 | 2.66 x 1.86 x 0.96 | flora, solid | 2.68 wide, opens to +z. For the home island use scale 1.5 |
| ball | 320 | 112 | 0.92 x 0.92 x 0.92 | solid | the zero point is its middle |
| signpost | 116 | 69 | 1.23 x 1.67 x 0.23 | solid | arrow board to +x, 1.2 wide: put words on its front at z 0.14 |
| gem | 46 |  | 0.38 x 0.51 x 0.38 | solid | the zero point is its middle |
| gempink | 46 |  | 0.38 x 0.51 x 0.38 | solid | the zero point is its middle |
| gemgold | 46 |  | 0.38 x 0.51 x 0.38 | solid | the zero point is its middle |
| heart | 300 |  | 0.68 x 0.58 x 0.24 | solid | the zero point is its middle, 0.7 wide |
| nest | 444 | 231 | 2.1 x 0.42 x 2.1 | flora, solid |  |
| egg1 | 252 | 126 | 0.84 x 1.15 x 0.86 | solid | common, stands on its fat end. In the nest: y 0.12 |
| egg2 | 252 | 126 | 0.84 x 1.15 x 0.86 | solid | rare, stands on its fat end. In the nest: y 0.12 |
| egg3 | 252 | 126 | 0.84 x 1.15 x 0.86 | solid | epic, stands on its fat end. In the nest: y 0.12 |
| egg4 | 252 | 126 | 0.84 x 1.15 x 0.86 | solid | legendary, stands on its fat end. In the nest: y 0.12 |
| flag | 163 |  | 0.92 x 2.04 x 0.15 | solid | check point |

## Treehouse School classroom (`classroom.glb`, 1.03 MB)

| piece | triangles | far | size (w x h x d) | materials | note |
|---|---|---|---|---|---|
| room | 8035 |  | 10.6 x 5.52 x 9.4 | solid | walls, floor, roof, window, bookcases, books, rug, pictures, paper lamp |
| board | 482 |  | 4.61 x 3.82 x 1.2 | solid | stand with the big board: surface x -0.62 to 3.73, y 0.85 to 3.39 at z -1.17 |
| desk | 600 |  | 1.9 x 1.08 x 1.42 | solid | sits at [-2.3, 0.0, -0.85] |
| globe | 550 |  | 0.42 x 0.62 x 0.42 | solid | sits at [-3.08, 1.04, -1.71] |
| abacus | 816 |  | 0.63 x 0.5 x 0.34 | solid | sits at [-1.29, 1.04, -3.28] |
| bell | 252 |  | 0.25 x 0.37 x 0.26 | solid | sits at [-2.72, 0.84, -0.72] |
| stars | 490 |  | 7.65 x 1.12 x 0.37 | solid | paper stars on a string |
| plants | 390 |  | 6.78 x 3.02 x 4.15 | flora | leaves only |

## land_icecastle (`land_icecastle.glb`, 0.80 MB)

| piece | triangles | far | size (w x h x d) | materials | note |
|---|---|---|---|---|---|
| icecastle | 15999 | 1700 | 10.97 x 9.5 x 8.35 | solid | gate toward +z, about 1.8 wide |

## land_mushrooms (`land_mushrooms.glb`, 0.71 MB)

| piece | triangles | far | size (w x h x d) | materials | note |
|---|---|---|---|---|---|
| mushrooms | 14000 | 1699 | 9.32 x 8.49 x 7.41 | solid | door toward +z |

## land_rocket (`land_rocket.glb`, 0.70 MB)

| piece | triangles | far | size (w x h x d) | materials | note |
|---|---|---|---|---|---|
| rocket | 14000 | 1700 | 7.09 x 9.0 x 7.83 | solid | ladder toward +z |

## land_shipwreck (`land_shipwreck.glb`, 0.82 MB)

| piece | triangles | far | size (w x h x d) | materials | note |
|---|---|---|---|---|---|
| shipwreck | 16999 | 2049 | 8.14 x 9.41 x 11.72 | solid | lies in the sand, leaning |

## land_skullgate (`land_skullgate.glb`, 0.79 MB)

| piece | triangles | far | size (w x h x d) | materials | note |
|---|---|---|---|---|---|
| skullgate | 15000 | 1699 | 9.47 x 9.49 x 4.43 | solid | walk-through arch, face toward +z |

## land_stonehead (`land_stonehead.glb`, 0.63 MB)

| piece | triangles | far | size (w x h x d) | materials | note |
|---|---|---|---|---|---|
| stonehead | 12999 | 1699 | 7.23 x 6.99 x 6.85 | solid | open mouth toward +z |

## land_treehouse (`land_treehouse.glb`, 0.90 MB)

| piece | triangles | far | size (w x h x d) | materials | note |
|---|---|---|---|---|---|
| treehouse | 14580 | 3780 | 13.18 x 12.33 x 8.28 | flora, solid | the Treehouse School, doors and slide toward +z |

