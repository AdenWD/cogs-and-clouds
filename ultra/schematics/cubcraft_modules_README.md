# Cub Craft modular schematics

Built from the WorldEdit selection (-532,64,-373) to (-396,166,-505) in 'Cub Craft - Retaining Wall Only'. Every block that differs from 'Cub Craft - Original Terrain' is in exactly one module (57,379 changed blocks).

Each module keeps its real-world origin, so pasting every module at its origin (or at the same offset from it) rebuilds the port exactly.

| module | world origin (x,y,z) | size (x,y,z) | blocks | cleared (air) |
|---|---|---|---|---|
| building_hall_north | -479, 115, -486 | 42 x 32 x 29 | 6267 | 0 |
| building_south | -478, 115, -412 | 24 x 20 x 24 | 3605 | 0 |
| building_works_east | -455, 115, -445 | 40 x 35 x 50 | 11233 | 0 |
| clocktower | -476, 115, -461 | 13 x 48 x 14 | 1826 | 0 |
| dock_north | -530, 99, -453 | 28 x 25 x 11 | 949 | 0 |
| dock_south | -525, 69, -429 | 25 x 55 x 11 | 1270 | 0 |
| monument | -497, 116, -438 | 5 x 10 x 5 | 50 | 0 |
| plateau_fill | -511, 65, -492 | 107 x 50 x 111 | 20423 | 0 |
| plaza_streets_beds | -508, 115, -492 | 99 x 7 x 107 | 4781 | 0 |
| retaining_wall | -511, 88, -491 | 105 x 31 x 110 | 3083 | 0 |
| stair_south | -508, 65, -387 | 56 x 56 x 8 | 999 | 0 |
| terrain_and_clearing | -532, 64, -505 | 137 x 103 x 133 | 259 | 2634 |
| _all_changes | -532, 64, -505 | 137 x 103 x 133 | 54745 | 2634 |

To place a module relative to another, use the difference between their origins (for example dock_north sits at clocktower origin + [-54, -16, 8]).

Notes:
- Only changed blocks are included. In the .nbt files every other position is a structure void, so pasting never overwrites surrounding terrain.
- terrain_and_clearing holds the 2,634 blocks that were removed (trees, carved ground) as explicit air in the .nbt. Litematica cannot tell 'air' from 'nothing', so in the .litematic those removals are only visible to the schematic verifier.
- Block entity data (copycat materials, barrels, cogwheels, etc.) is included. The 6 super glue entities in the area are not.
- _all_changes is every module combined, for reference/alignment.
