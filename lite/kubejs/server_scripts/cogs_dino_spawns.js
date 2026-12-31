// Cogs & Clouds: rare dinosaur spawns (added 2026-12-30, Claude)
// Archie's Dinosaurs would fill its biomes, so its natural spawns are switched off in zz_cogs_dinos.zip
// and this slow spawner replaces them. The numbers copy Book of Dragons' spawn_settings.json.
// Coralosaurs are not here: they sleep in nests that only generate with new ocean chunks.
// Test from the console (position must be in a loaded chunk):
//   execute in minecraft:the_end positioned 1500 70 0 run cogs_dinos
//   cogs_dinos tidy   (removes this spawner's animals with nobody near)
;(function () {
  let PERIOD = 12000          // ticks between attempts (10 minutes)
  let CAP = 3                 // wild roaming dinosaurs loaded per dimension...
  let PER_EXTRA_PLAYER = 1    // ...plus this many per extra player there
  let DENSITY_CAP = 2         // at most this many within DENSITY_RADIUS of the player
  let DENSITY_RADIUS = 256
  let MIN_DIST = 40           // how far from the player they appear
  let MAX_DIST = 80
  let LIVED = 36000           // roamers older than this leave if no player is within SAFE_RADIUS
  let SAFE_RADIUS = 96
  let TRIES = 60

  let SPECIES = [
    { id: 'ec_ad:therimoss', tag: 'ec_ad:spawns_therimoss', surface: true, group: 1 },
    { id: 'ec_ad:chorusoatl', tag: 'ec_ad:spawns_chorusoatls', surface: true, group: 2 },
    { id: 'ec_ad:lushsaur', tag: 'ec_ad:spawns_lushsaurs', surface: false, group: 1 },
    { id: 'ec_ad:obsidiceratops', tag: 'ec_ad:spawns_obsidiceratopses', surface: false, group: 1 },
    { id: 'ec_ad:sculkraptor', tag: 'ec_ad:spawns_sculkraptors', surface: false, group: 2 }
  ]

  let EntityTypes = Java.loadClass('net.minecraft.world.entity.EntityType')
  let SpawnReason = Java.loadClass('net.minecraft.world.entity.MobSpawnType')
  let HeightTypes = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
  let Pos = Java.loadClass('net.minecraft.core.BlockPos')

  let known = {}
  for (let i = 0; i < SPECIES.length; i++) {
    known[SPECIES[i].id] = true
  }

  function isWild(e) {
    let id = e.getEncodeId()
    if (id == null || known[String(id)] !== true) return false
    return !e.isTame()
  }

  function wildIn(level) {
    let out = []
    let it = level.getAllEntities().iterator()
    while (it.hasNext()) {
      let e = it.next()
      if (isWild(e)) out.push(e)
    }
    return out
  }

  function speciesAt(level, pos) {
    let tags = level.getBiome(pos).tags().toList()
    for (let t = 0; t < tags.size(); t++) {
      let name = String(tags.get(t).location())
      for (let i = 0; i < SPECIES.length; i++) {
        if (SPECIES[i].tag === name) return SPECIES[i]
      }
    }
    return null
  }

  // Finds solid ground with room for the animal, in the right biome. Only looks in loaded chunks.
  let why = {}   // why spots were rejected, shown by the test command

  function findSpot(level, x0, y0, z0, minD, maxD) {
    why = { unloaded: 0, biome: 0, ground: 0, tight: 0 }
    for (let n = 0; n < TRIES; n++) {
      let a = Math.random() * Math.PI * 2
      let r = minD + Math.random() * (maxD - minD)
      let x = Math.floor(x0 + Math.cos(a) * r)
      let z = Math.floor(z0 + Math.sin(a) * r)
      let y = Math.floor(y0 + Math.random() * 32 - 16)
      if (!level.hasChunkAt(new Pos(x, y, z))) { why.unloaded++; continue }
      let top = level.getHeight(HeightTypes.MOTION_BLOCKING_NO_LEAVES, x, z)
      let sp = speciesAt(level, new Pos(x, y, z))
      if (sp == null || sp.surface) {
        let up = speciesAt(level, new Pos(x, top, z))
        if (up == null || !up.surface || top <= level.getMinBuildHeight() + 1) { why.biome++; continue }
        sp = up
        y = top
      }
      let type = EntityTypes.byString(sp.id).get()
      for (let d = 0; d < (sp.surface ? 1 : 14); d++) {
        let p = new Pos(x, y - d, z)
        let below = p.below()
        if (!level.getBlockState(below).isFaceSturdy(level, below, 'up')) { why.ground++; continue }
        if (!level.getFluidState(p).isEmpty()) continue
        // the big ones are over 3 blocks wide, so on uneven ground they may start up to 3 blocks up
        for (let up = 0; up <= 3; up++) {
          if (level.noCollision(type.getSpawnAABB(x + 0.5, y - d + up, z + 0.5))) return { sp: sp, type: type, pos: p.above(up) }
        }
        why.tight++
      }
    }
    return null
  }

  function spawnNear(level, x, y, z, minD, maxD) {
    let spot = findSpot(level, x, y, z, minD, maxD)
    if (spot == null) return null
    let n = 0
    for (let i = 0; i < spot.sp.group; i++) {
      let e = spot.type.spawn(level, spot.pos, SpawnReason.EVENT)
      if (e != null) { e.addTag('cogs_dino_roamer'); n++ }
    }
    return n + 'x ' + spot.sp.id + ' at ' + spot.pos.toShortString()
  }

  function dist2(a, b) {
    let dx = a.getX() - b.getX(), dy = a.getY() - b.getY(), dz = a.getZ() - b.getZ()
    return dx * dx + dy * dy + dz * dz
  }

  function playerNear(e, players) {
    for (let i = 0; i < players.size(); i++) {
      if (dist2(e, players.get(i)) < SAFE_RADIUS * SAFE_RADIUS) return true
    }
    return false
  }

  // Removes roamers that have been around for a long time with nobody near. Returns the wild ones left.
  function tidy(level, players, lived) {
    let wild = wildIn(level)
    let left = []
    for (let i = 0; i < wild.length; i++) {
      let e = wild[i]
      if (e.getTags().contains('cogs_dino_roamer') && e.tickCount > lived && !e.hasCustomName() &&
          !playerNear(e, players)) e.discard()
      else left.push(e)
    }
    return left
  }

  function runLevel(level) {
    let players = level.players
    if (players.size() === 0) return
    let left = tidy(level, players, LIVED)
    let cap = CAP + PER_EXTRA_PLAYER * (players.size() - 1)
    for (let i = 0; i < players.size(); i++) {
      let p = players.get(i)
      if (p.isSpectator() || left.length >= cap) continue
      let near = 0
      for (let k = 0; k < left.length; k++) {
        if (dist2(left[k], p) < DENSITY_RADIUS * DENSITY_RADIUS) near++
      }
      if (near >= DENSITY_CAP) continue
      let made = spawnNear(level, p.getX(), p.getY(), p.getZ(), MIN_DIST, MAX_DIST)
      if (made != null) console.info('[cogs_dino_spawns] ' + made)
    }
  }

  let ticks = 0
  ServerEvents.tick(event => {
    ticks++
    if (ticks % PERIOD !== 0) return
    let it = event.server.getAllLevels().iterator()
    while (it.hasNext()) {
      try { runLevel(it.next()) } catch (err) { console.error('[cogs_dino_spawns] ' + err) }
    }
  })

  ServerEvents.basicCommand('cogs_dinos', event => {
    let b = event.block
    if (String(event.input).trim() === 'tidy') {
      let before = wildIn(event.level).length
      let after = tidy(event.level, event.level.players, 0).length
      console.info('[cogs_dino_spawns] tidy: ' + before + ' -> ' + after + ' wild')
      return
    }
    let made = spawnNear(event.level, b.x, b.y, b.z, 0, 24)
    console.info('[cogs_dino_spawns] test: ' + (made == null ? 'no valid spot ' + JSON.stringify(why) : made) + ', wild loaded: ' + wildIn(event.level).length)
  })
})()
