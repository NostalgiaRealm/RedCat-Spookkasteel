# The enemies: how many, where, and how a player gets to them

What was counted and run on 2026-12-24 for version 2.0.4, after a player's report that the totals on the
results screen are wrong. The fix that came out of it (`enemyTotals`) and the error found on the way
(`enemyTouch`) are in [`original-fixes.md`](original-fixes.md) 12.

**C** confirmed (run, or read in the original's code, level files or scripts), **I** inferred, **U** unresolved.

## The count

| World | In the level file | In the running level | Beaten one by one, counted by the game | Results screen, original | Results screen, 2.0.4 |
|---|---|---|---|---|---|
| Forest | 4 | 4 | 4 | 4 | 4 |
| Castle | 40 | 40 | 40 | 40 | 40 |
| Graveyard | 59 | 59 | 59 | 59 | 59 |
| Caves | 43 | 43 | 43 | **42** | 43 |
| Tower | 16 (11 moving, 5 gargoyles) | 16 | 16 | **11** | 16 |
| Together | 162 | 162 | 162 | 156 | 162 |

By kind:

| World | |
|---|---|
| Forest | 2 frogs, 1 plant, Brutus |
| Castle | 22 knights, 13 spiders, 4 bats, Max |
| Graveyard | 22 spiders, 12 zombies, 10 bats, 6 ghosts, 4 skeletons, 3 frogs, 1 plant, Brutus |
| Caves | 13 skeletons, 11 spiders, 10 frogs, 4 ghosts, 4 bats, Max |
| Tower | 5 guards, 5 bats, 5 gargoyles, Grizella |

- **C.** The end bosses are enemies and count. The results screen (0x4900D0) shows the kill counter
  `props+0x6C` and `NrEnemies` from `Game.ini`.
- **C.** Makkelijk, Normaal and Moeilijk hold the same numbers.
- **C.** A kill counts only when the enemy has noticed RedCat (`+0x170`, tested at 0x4240A9). One that is
  beaten unnoticed is left out, so a player can beat them all and still end below the total.
- **C.** With every enemy on and RedCat standing at the start for 150 seconds, none disappeared, was hurt or
  was counted, in any world.
- **U.** The player wrote that the Graveyard shows 59 "instead of 55". The original's results screen shows
  59 as well, and there are 59. No 55 was found in any copy of `Game.ini` here, in the code or on the website. All
  originals here are the edition with the patch of June 2001; an unpatched CD was not available.

## Can a player get at all of them?

**Yes. No enemy was found that cannot be reached or beaten.** Three kinds of evidence, all from one-off
scripts in the Node runner (not kept), fixes on, Normaal:

1. **C, fights.** Each of the 162 was beaten with RedCat's own weapon and counted: real key presses
   (turn, fire), with the skills he has in that world, from a place the map below calls reachable ("Beaten
   from" in the lists). The host put him on that place, switched the enemy on where a script would, and kept him alive. So
   this says nothing about how hard a fight is. The witch was beaten with the charged shot and with ordinary ones.
2. **I, reach map.** RedCat's own box was moved with the game's own collision function (0x5B7D80, contents 0x43 as his moves
   use), with the measured step (16) and the normal jump, without the super jump: 42 up, 130 far, and 150 far to the middle of the
   Graveyard's ferries. Doors count as openable, and moving platforms stand at every place of their recorded path. Timing, falls,
   lifts, water, wind and springs are not in it.
3. **The JavaScript port's run with ordinary keys** (another engine, the same levels) covers what the map cannot: all four
   branches of the Caves with their guards, the Graveyard's ferries and the way up the Tower
   (`docs/campaign-validation-2026-10-18.md` on the branch `javascript-port`).

**U.** No world was played from start to finish with all its enemies beaten in one go.

### How they are reached

| World | From the start of the level, normal jump | Only with a further starting place in the map |
|---|---|---|
| Forest (4) | the plant in the maze | the two frogs and Brutus: from a save point |
| Castle (40) | 36 | 3 knights through `secretdoor04`, 1 spider through `secretdoor02` |
| Graveyard (59) | 28, among them all of the mausoleum | 27 from a save point (the 4 ghosts of the maze, the 3 frogs and 4 zombies at the rafts, 4 skeletons, 11 spiders, Brutus), 4 bats from the ferries |
| Caves (43) | 20: the entrance, the main hall, Earth, Max | 20 from a save point (Water: 10 frogs and 3 skeletons; Air: 4 bats and 3 skeletons), 3 skeletons over Fire's turning platform once its four buttons have lowered the bridges |
| Tower (16) | the 5 bats and 5 guards at the bottom | the 5 gargoyles through the teleporters, Grizella in her arena |

"From a save point" says what the map could not follow, not that a player needs that save point: there is a
fall, a lift, water, wind or a spring on the way. The Caves' three fire skeletons do not need the super jump, so a Snelspel, which
starts without it, can reach them too (I).

### Easy to miss

All of this is as in the original; nothing was changed.

| World | Enemies | Why |
|---|---|---|
| Forest | the plant in the maze (`plant_1`) | no way back to it was found from the end of the level (I) |
| Castle | 3 knights at (2974, -22, -338), (2652, -22, -564) and (2652, -22, -686) | behind the secret door `secretdoor04` at (2164, -12, -628), which opens when RedCat walks into it. With that door shut the map misses exactly these three (I) |
| Castle | 1 spider, `spider02` | behind the secret door `secretdoor02` at (-183, -182, -1595). From the nearest place in front of it, 310 away, a minute of shots did nothing (C, run) |
| Graveyard | 3 zombies, `frogzom1` to `3` | come out of their graves only when RedCat walks past them, north of the rafts (C, script) |
| Graveyard | 1 zombie, `frogzom4` | comes out only when the hidden switch `easterknop1_tr` in an opened grave at (2429, 500, -252) is touched (C, script) |
| Graveyard | `ghost1`, `ghost2`, `zombie6` | a chain: each comes out only when the one before it is beaten, starting with `zombie5` (C, script) |
| Graveyard | every enemy but Brutus | the door of Brutus' arena shuts behind RedCat and does not open again (C, run, fixes on and off) |
| Tower | the 5 bats and 5 guards at the bottom | all five teleporters lead up, none down (C, script); no other way back was found (I) |

Two more things that help:

- **The ceiling spiders of the Caves** hang 190 to 325 above the floor. From right under them most attempts failed (two were not hit once in
  70 seconds); from 90 to 220 to the side all were beaten (C, run).
- **The three mausoleum spiders of the Graveyard** come out by themselves while the painting is solved, each when its pillar (2, 4, 5)
  is turned right, so they cannot be missed by solving it at once (C, run, fixes off).

## All 162

- **Place**: where the enemy stands when the level starts (x, y, z).
- **Comes out**: "from the start", or the object of the level script that switches it on (C, script).
- **Reached from**: what the reach map needed (I). `start`: the start of the level with the normal jump. `save point`, `teleporter`,
  `ferry`, `bridges`, a secret door: see above.
- **Beaten from**: where RedCat stood when it was beaten and counted (C, run).

### Forest (4)

| Enemy | Kind | Place | Comes out | Reached from | Beaten from |
|---|---|---|---|---|---|
| `brutus` | Brutus | 2452, -157, -1490 | after the scene `CSL011` | save point | 2452, -105, -1688 |
| `froga` | frog | 2192, -156, -3312 | from the start | save point | 2510, -105, -3166 |
| `frogb` | frog | 2500, -156, -3108 | from the start | save point | 2339, -105, -3019 |
| `plant_1` | plant | 1264, -157, -2201 | from the start | start | 1238, -105, -2279 |

### Castle (40)

| Enemy | Kind | Place | Comes out | Reached from | Beaten from |
|---|---|---|---|---|---|
| `Max` | Max | -79, 73, -2711 | after the scene `CSL105` | start | -126, 127, -2710 |
| `BAT02` | bat | 1158, 374, -762 | from the start | start | 1240, 367, -704 |
| `BAT03` | bat | 580, 354, -598 | from the start | start | 702, 367, -558 |
| `BAT04` | bat | 637, 414, -630 | from the start | start | 572, 431, -682 |
| `Bat01` | bat | 1234, 333, -787 | from the start | start | 1223, 367, -687 |
| (no name, 1) | knight | 2974, -22, -338 | from the start | `secretdoor04` | 2922, 31, -346 |
| (no name, 10) | knight | -2, 86, -1108 | from the start | start | -54, 123, -1037 |
| (no name, 11) | knight | -393, -156, -1287 | from the start | start | -361, -104, -1325 |
| (no name, 12) | knight | -89, -156, -1287 | from the start | start | -121, -104, -1325 |
| (no name, 13) | knight | 212, -156, -1287 | from the start | start | 232, -137, -1342 |
| (no name, 14) | knight | 221, -31, -312 | from the start | start | 210, 23, -265 |
| (no name, 15) | knight | -390, -31, -316 | from the start | start | -344, 23, -327 |
| (no name, 16) | knight | -1, -31, -309 | from the start | start | -47, 23, -320 |
| (no name, 17) | knight | -177, -31, -313 | from the start | start | -176, 23, -265 |
| (no name, 2) | knight | 2652, -22, -564 | from the start | `secretdoor04` | 2634, 31, -610 |
| (no name, 3) | knight | 2652, -22, -686 | from the start | `secretdoor04` | 2634, 31, -642 |
| (no name, 4) | knight | -380, 98, -1746 | from the start | start | -331, 152, -1749 |
| (no name, 5) | knight | 204, 98, -1750 | from the start | start | 234, 152, -1786 |
| (no name, 6) | knight | -174, 86, -1216 | from the start | start | -166, 142, -1170 |
| (no name, 7) | knight | -172, 86, -884 | from the start | start | -126, 142, -891 |
| (no name, 8) | knight | -172, 86, -992 | from the start | start | -98, 123, -945 |
| (no name, 9) | knight | 0, 86, -880 | from the start | start | -54, 123, -867 |
| `knightstanding01` | knight | 5, 86, -992 | from the start | start | -41, 142, -986 |
| `knightstanding02` | knight | -8, 86, -1202 | from the start | start | -58, 123, -1226 |
| `knightstanding03` | knight | -4, 86, -1323 | from the start | start | -41, 142, -1291 |
| `knightstanding04` | knight | -177, 86, -1102 | from the start | start | -137, 142, -1074 |
| `knightstanding05` | knight | -165, 86, -1327 | from the start | start | -126, 142, -1352 |
| `spider01` | spider | -708, 66, -2004 | from the start | start | -753, -57, -2011 |
| `spider02` | spider | 59, 12, -1562 | from the start | `secretdoor02` | 58, -89, -1532 |
| `spider03` | spider | 140, 12, -1399 | from the start | start | 150, -137, -1438 |
| `spider04` | spider | 361, 79, -1942 | from the start | start | 399, -57, -1917 |
| `spider05` | spider | 640, 196, -1129 | from the start | start | 560, 95, -1098 |
| `spider06` | spider | 1391, 168, -435 | from the start | start | 1380, 31, -436 |
| `spider07` | spider | 1680, 125, -297 | from the start | start | 1599, 31, -391 |
| `spider08` | spider | 2163, 146, -900 | from the start | start | 2175, 31, -861 |
| `spider09` | spider | 2158, 140, -431 | from the start | start | 2151, 31, -391 |
| `spider11` | spider | 828, 252, -211 | from the start | start | 921, 96, -233 |
| `spider12` | spider | 1270, 252, -35 | from the start | start | 1240, 150, -80 |
| `spider13` | spider | 1192, 240, 556 | from the start | start | 1092, 79, 688 |
| `spider14` | spider | 1440, 131, -519 | from the start | start | 1455, 31, -559 |

### Graveyard (59)

| Enemy | Kind | Place | Comes out | Reached from | Beaten from |
|---|---|---|---|---|---|
| `bonecollector` | Brutus | -1685, 149, 3282 | after the scene `CSL206` | save point | -1745, 195, 3039 |
| `bat1` | bat | 1521, -6, 767 | `dubbeltrigger` | start | 1482, 15, 686 |
| `bat2` | bat | 1482, -6, 689 | `dubbeltrigger` | start | 1482, 15, 782 |
| `mausobat1` | bat | 911, -84, -1869 | from the start | start | 852, -177, -1845 |
| `mausobat2` | bat | 1830, -84, -1861 | from the start | start | 1865, -177, -1809 |
| `mausobat3` | bat | 913, -84, -1670 | from the start | start | 917, -177, -1733 |
| `mausobat4` | bat | 1838, -84, -1633 | from the start | start | 1792, -177, -1676 |
| `zweefbat1` | bat | 2664, 612, -1840 | from the start | ferry | 2747, 583, -1908 |
| `zweefbat2` | bat | 3372, 612, -1848 | from the start | ferry | 3362, 583, -1908 |
| `zweefbat3` | bat | 2592, 612, -1272 | from the start | ferry | 2651, 583, -1339 |
| `zweefbat4` | bat | 3400, 612, -1272 | from the start | ferry | 3476, 583, -1318 |
| `frog01` | frog | 2828, 528, -880 | from the start | save point | 2779, 583, -815 |
| `frog02` | frog | 2716, 528, -396 | from the start | save point | 2799, 583, -388 |
| `frog03` | frog | 2496, 528, -396 | from the start | save point | 2562, 583, -344 |
| `ghost2` | ghost | 3016, -225, -3175 | when `ghost1` is beaten | start | 3051, -177, -3252 |
| `mazeghost1` | ghost | -1096, 520, -692 | from the start | save point | -1144, 567, -543 |
| `mazeghost2` | ghost | -1424, 520, -844 | from the start | save point | -1408, 567, -927 |
| `mazeghost3` | ghost | -1264, 520, -856 | from the start | save point | -1312, 567, -927 |
| `mazeghost4` | ghost | -1368, 520, -1256 | from the start | save point | -1288, 567, -1287 |
| `zombie6` | ghost | 3294, -225, -3370 | when `ghost2` is beaten | start | 3219, -177, -3324 |
| `plant` | plant | 1083, -60, -149 | from the start | start | 1043, -9, -75 |
| `skeleton1` | skeleton | -480, 220, -572 | from the start | save point | -437, 271, -642 |
| `skeleton2` | skeleton | -556, 220, 72 | from the start | save point | -619, 271, 16 |
| `skeleton3` | skeleton | -1224, 220, 356 | from the start | save point | -1300, 271, 322 |
| `skeleton4` | skeleton | -872, 220, 940 | from the start | save point | -834, 271, 908 |
| (no name, 43) | spider | 1912, -81, -3264 | from the start | start | 1890, -177, -3208 |
| `jspider1` | spider | 484, 708, -1144 | from the start | save point | 630, 579, -1142 |
| `jspider2` | spider | 488, 708, -908 | from the start | save point | 528, 507, -886 |
| `jspider3` | spider | 748, 696, -1052 | from the start | save point | 702, 579, -1046 |
| `mspina` | spider | 1305, -85, -2133 | puzzle pillar 2 turned right | start | 1362, -176, -2104 |
| `mspinb` | spider | 1466, -85, -2135 | puzzle pillar 4 turned right | start | 1434, -176, -2080 |
| `mspinc` | spider | 1621, -85, -2139 | puzzle pillar 5 turned right | start | 1602, -176, -2200 |
| `spider10` | spider | -980, 296, -204 | from the start | save point | -1027, 271, -248 |
| `spider11` | spider | -1276, 296, -204 | from the start | save point | -1163, 271, -285 |
| `spider12` | spider | -852, 296, 400 | from the start | save point | -786, 271, 274 |
| `spider13` | spider | -1000, 296, 536 | from the start | save point | -1074, 271, 586 |
| `spider14` | spider | -1268, 296, 968 | from the start | save point | -1098, 271, 860 |
| `spider15` | spider | -1600, 296, 852 | from the start | save point | -1650, 271, 884 |
| `spider16` | spider | -1304, 296, 1188 | from the start | save point | -1290, 271, 1244 |
| `spider17` | spider | -1676, 296, 1432 | from the start | save point | -1684, 271, 1374 |
| `spider1` | spider | 1867, -52, -589 | from the start | start | 1913, -137, -641 |
| `spider2` | spider | 2176, -81, -3340 | from the start | start | 2154, -177, -3376 |
| `spider3` | spider | 2176, -81, -3160 | from the start | start | 2130, -177, -3208 |
| `spider5` | spider | 1796, -81, -3392 | from the start | start | 1818, -177, -3448 |
| `spider6` | spider | 2060, -52, -816 | from the start | start | 2057, -169, -857 |
| `spider7` | spider | 1488, -4, -1096 | from the start | start | 1437, -89, -1141 |
| `spider8` | spider | 1316, -4, -1200 | from the start | start | 1245, -89, -1189 |
| `frogzom1` | zombie | 2384, 472, -240 | `frogzom12_tr` | save point | 2431, 583, -251 |
| `frogzom2` | zombie | 2552, 472, -240 | `frogzom12_tr` | save point | 2515, 583, -268 |
| `frogzom3` | zombie | 3256, 472, -224 | `frogzom34_tr` | save point | 3226, 553, -158 |
| `frogzom4` | zombie | 3416, 472, -224 | hidden switch `easterknop1_tr` | save point | 3442, 553, -158 |
| `ghost1` | zombie | 3294, -225, -3906 | when `zombie5` is beaten | start | 3161, -177, -3934 |
| `mausozom1` | zombie | 1050, -230, -2502 | from the start | start | 976, -177, -2465 |
| `mausozom2` | zombie | 1437, -230, -2502 | from the start | start | 1362, -177, -2536 |
| `zombie1` | zombie | 3866, -118, 996 | `graf1_trigger` | start | 3799, -33, 1007 |
| `zombie2` | zombie | 2636, -111, 517 | `graf2_trigger` | start | 2684, -1, 516 |
| `zombie3` | zombie | 2246, -111, 207 | button `dknopa` | start | 2229, -30, 275 |
| `zombie4` | zombie | 2207, -111, 1107 | button `dknopb` | start | 2253, -1, 1097 |
| `zombie5` | zombie | 3012, -225, -4103 | `zombie5tr_tr` | start | 2986, -177, -4023 |

### Caves (43)

| Enemy | Kind | Place | Comes out | Reached from | Beaten from |
|---|---|---|---|---|---|
| `Max` | Max | 1, 1, -2183 | door `door_left_endbattle` shuts | start | 101, 53, -2295 |
| `bat01` | bat | 1353, 57, 3441 | door `door_right_airlab01`, or `trigger_save2` | save point | 1393, 39, 3360 |
| `bat02` | bat | 1414, 210, 3609 | door `door_right_airlab01`, or `trigger_save2` | save point | 1318, 215, 3574 |
| `bat03` | bat | 787, 57, 3282 | door `door_right_airlab01`, or `trigger_save2` | save point | 861, 37, 3337 |
| `bat04` | bat | 808, 210, 3888 | door `door_right_airlab01`, or `trigger_save2` | save point | 865, 191, 3819 |
| `frog01` | frog | -1674, -159, 2637 | door `door_left_walab01`, or `trigger_save4` | save point | -1610, -73, 2611 |
| `frog02` | frog | -1459, -159, 2647 | door `door_left_walab01`, or `trigger_save4` | save point | -1455, -129, 2736 |
| `frog03` | frog | -1455, -159, 2936 | door `door_left_walab01`, or `trigger_save4` | save point | -1521, -129, 2878 |
| `frog04` | frog | -1689, -159, 2927 | door `door_left_walab01`, or `trigger_save4` | save point | -1767, -129, 2968 |
| `frog05` | frog | -2133, -4, 2382 | door `door_watlab02a` | save point | -2049, 39, 2398 |
| `frog06` | frog | -2124, -4, 2759 | door `door_watlab02a` | save point | -2131, 39, 2674 |
| `frog07` | frog | -2484, -4, 2750 | door `door_watlab02a` | save point | -2561, 39, 2793 |
| `frog08` | frog | -2486, -4, 2371 | door `door_watlab02a` | save point | -2566, 39, 2337 |
| `frog09` | frog | -3534, -12, 2110 | door `door_watlab02a` | save point | -3451, 39, 2117 |
| `frog10` | frog | -3144, -12, 2100 | door `door_watlab02a` | save point | -3229, 39, 2099 |
| `ghost01` | ghost | 377, -15, 1684 | door `door_left_to_mainlab` | start | 193, 39, 1763 |
| `ghost02` | ghost | 350, -15, 894 | door `door_left_to_mainlab` | start | 334, 39, 974 |
| `ghost03` | ghost | -356, -15, 885 | door `door_left_to_mainlab` | start | -325, 39, 809 |
| `ghost04` | ghost | -345, -15, 1669 | door `door_left_to_mainlab` | start | -409, 39, 1617 |
| `skelet01` | skeleton | -2131, 64, -2800 | leaving `trigger_earth_coronas` | start | -2185, 119, -2739 |
| `skelet02` | skeleton | -1807, 64, -2473 | leaving `trigger_earth_coronas` | start | -1733, 119, -2508 |
| `skelet03` | skeleton | -2455, 64, -2473 | leaving `trigger_earth_coronas` | start | -2481, 119, -2431 |
| `skelet04` | skeleton | 2796, -13, -957 | door `fire_door02` | bridges | 2750, 39, -880 |
| `skelet05` | skeleton | 3124, -13, -626 | door `fire_door02` | bridges | 3170, 39, -607 |
| `skelet06` | skeleton | 2467, -13, -630 | door `fire_door02` | bridges | 2436, 39, -588 |
| `skelet07` | skeleton | 2034, 160, 2412 | `cam_back06` | save point | 2041, 197, 2551 |
| `skelet08` | skeleton | 2363, 160, 2737 | `cam_back06` | save point | 2317, 217, 2743 |
| `skelet09` | skeleton | 1713, 160, 2737 | `cam_back06` | save point | 1635, 215, 2767 |
| `skelet10` | skeleton | -3340, -14, 1226 | door `door_watlab02a` | save point | -3331, 39, 1308 |
| `skelet11` | skeleton | -3016, -14, 1552 | door `door_watlab02a` | save point | -2976, 39, 1523 |
| `skelet12` | skeleton | -3666, -14, 1550 | door `door_watlab02a` | save point | -3593, 39, 1602 |
| `skelet14` | skeleton | 1419, -15, -70 | door `door_left_to_firelab`, or `trigger_save3` | start | 1340, 39, -90 |
| `spider01` | spider | -63, 246, 2391 | from the start | start | 49, 39, 2291 |
| `spider02` | spider | -1054, 232, 1264 | door `door_right_to_water` | start | -1162, 39, 1367 |
| `spider03` | spider | -1098, 232, 434 | door `door_right_to_earth` | start | -985, 39, 533 |
| `spider04` | spider | 849, 232, 164 | door `door_left_to_fire` | start | 924, 39, 37 |
| `spider05` | spider | 1205, 232, 1344 | door `door_right_to_air` | start | 1122, 39, 1218 |
| `spider06` | spider | -478, 232, -145 | door `door_left_to_end` | start | -615, 39, -201 |
| `spider07` | spider | -1659, 424, -1798 | `trigger_frame_sluis03`, or `trigger_save1` | start | -1602, 119, -1692 |
| `spider08` | spider | -1438, 444, -1855 | `trigger_frame_sluis03`, or `trigger_save1` | start | -1410, 119, -1884 |
| `spider09` | spider | -1418, 444, -1589 | `trigger_frame_sluis03`, or `trigger_save1` | start | -1458, 119, -1596 |
| `spider10` | spider | -1574, 424, -1982 | `trigger_frame_sluis03`, or `trigger_save1` | start | -1434, 119, -1812 |
| `spider11` | spider | -1587, 424, -1644 | `trigger_frame_sluis03`, or `trigger_save1` | start | -1380, 119, -1720 |

### Tower (16)

| Enemy | Kind | Place | Comes out | Reached from | Beaten from |
|---|---|---|---|---|---|
| `The_Witch` | Grizella | 0, 2380, 51 | after the scene `CSL402` | arena | 300, 2424, 250 |
| `bat01` | bat | 258, -3861, 399 | from the start | start | 172, -3865, 371 |
| `bat02` | bat | -235, -3740, 413 | from the start | start | -357, -3753, 481 |
| `bat03` | bat | -435, -3633, -71 | from the start | start | -511, -3636, -81 |
| `bat04` | bat | 1, -3516, -417 | from the start | start | -66, -3521, -540 |
| `bat05` | bat | 400, -3416, -71 | from the start | start | 515, -3417, -56 |
| `gar01` | gargoyle | 0, 2448, -584 | door `door_witch01` | teleporter | -27, 2423, -384 |
| `gar02` | gargoyle | -624, 2448, -136 | door `door_witch01` | teleporter | -488, 2439, -185 |
| `gar03` | gargoyle | -384, 2448, 584 | door `door_witch01` | teleporter | -246, 2423, 439 |
| `gar04` | gargoyle | 384, 2448, 584 | door `door_witch01` | teleporter | 338, 2503, 589 |
| `gar05` | gargoyle | 616, 2448, -136 | door `door_witch01` | teleporter | 604, 2503, -181 |
| `guard01` | guard | 387, -3918, 591 | from the start | start | 189, -3865, 148 |
| `guard02` | guard | 622, -3468, -132 | from the start | start | 467, -3330, 396 |
| `guard03` | guard | 1, -3574, -577 | from the start | start | 197, -3491, -446 |
| `guard04` | guard | -603, -3690, -132 | from the start | start | -613, -3636, -43 |
| `guard05` | guard | -372, -3808, 560 | from the start | start | -232, -3773, 593 |
