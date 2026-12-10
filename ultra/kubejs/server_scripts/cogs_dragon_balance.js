// Cogs & Clouds: dragon balance (added 2026-12-10, Claude)
// Dragons from Book of Dragons get two limits (altitude and cargo):
//  1. Altitude ceiling: a ridden dragon is pushed back down above CEILING_Y.
//  2. Cargo limit: materials in the main inventory (36 slots) are counted as "slots' worth".
//     Over FREE_SLOTS the dragon can't climb, keeps only SPEED_KEEP of its horizontal speed and sinks slowly.
//     Wearing a Better Inventory backpack = overloaded, no matter what else is carried.
// Movement is corrected on whichever side controls the dragon: here when the server does,
// in client_scripts/cogs_dragon_balance.js when the rider's game does. Both read the status this script sends.
// Wrapped in a function so these names never clash with KubeJS globals or other scripts.
;(function () {
  let CEILING_Y = 200        // dragons can't fly above this Y
  let FREE_SLOTS = 18        // load allowance, in full-stack slots
  let CONTAINER_LOAD = 4     // shulker boxes and Create toolboxes count as this many slots
  let BACKPACK_LOAD = 9      // a carried (not worn) backpack counts as a full row
  let SPEED_KEEP = 0.6       // overloaded dragons keep 60% of their horizontal speed
  let SINK = 0.05            // overloaded dragons sink this many blocks per tick (1 block/s)
  let CHECK_EVERY = 10       // ticks between inventory checks
  let DEBUG = false          // TEMP: logs what each player rides every 2 s

  let MoverType = Java.loadClass('net.minecraft.world.entity.MoverType')
  let Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3')
  let TextComponent = Java.loadClass('net.minecraft.network.chat.Component')
  let ChatFormatting = Java.loadClass('net.minecraft.ChatFormatting')

  let LOADOUT = null
  try {
    LOADOUT = Java.loadClass('dev.fallingcloud.betterinventory.registry.ModAttachments').LOADOUT.get()
  } catch (err) {
    console.warn('[cogs_dragon_balance] Better Inventory loadout not found, worn backpacks are not checked: ' + err)
  }

  let serverTicks = 0
  ServerEvents.tick(event => { serverTicks++ })

  let status = {}   // player uuid -> { over, worn, load }
  let last = {}     // dragon entity id -> last position

  function isDragon(v) {
    if (v == null) return false
    let id = v.getEncodeId()
    return id != null && String(id).indexOf('bookofdragons:') === 0
  }

  function wearingBackpack(p) {
    if (LOADOUT == null) return false
    try {
      let lo = p.getData(LOADOUT)
      return lo != null && lo.hasAnyBackpack()
    } catch (err) {
      return false
    }
  }

  function loadOf(p) {
    let inv = p.getInventory()
    let load = 0
    for (let i = 0; i < 36; i++) {
      let s = inv.getItem(i)
      if (s.isEmpty()) continue
      let id = String(s.getItem().builtInRegistryHolder().key().location())
      if (id.indexOf('betterinventory:backpack_') === 0) load += BACKPACK_LOAD
      else if (/shulker_box$/.test(id) || (id.indexOf('sophisticatedstorage:') === 0 && id.indexOf('shulker') >= 0) || /^create:.*toolbox$/.test(id)) load += CONTAINER_LOAD
      else if (s.getMaxStackSize() > 1) load += s.getCount() / s.getMaxStackSize()
    }
    return load
  }

  function applyPenalty(v, st) {
    let id = v.getId()
    let x = v.getX(), y = v.getY(), z = v.getZ()
    let p = last[id]
    let tx = x, ty = y, tz = z
    if (st.over && p) {
      tx = p.x + (x - p.x) * SPEED_KEEP
      tz = p.z + (z - p.z) * SPEED_KEEP
      let dy = y - p.y
      if (!v.onGround()) dy = Math.min(dy, -SINK)
      ty = p.y + dy
    }
    if (ty > CEILING_Y) ty = Math.max(CEILING_Y, Math.min(ty, y - 0.5))
    if (Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(tz - z) > 1e-4) {
      v.move(MoverType.SELF, new Vec3(tx - x, ty - y, tz - z))
    }
    if (st.over || v.getY() >= CEILING_Y) {
      let dm = v.getDeltaMovement()
      if (dm.y() > 0) v.setMotion(dm.x(), 0, dm.z())
    }
    last[id] = { x: v.getX(), y: v.getY(), z: v.getZ() }
  }

  PlayerEvents.tick(event => {
    let player = event.player
    let v = player.getVehicle()
    if (DEBUG && serverTicks % 40 === 0) {
      let root = null
      try { root = player.getRootVehicle() } catch (err) {}
      console.info('[dragon-debug] ' + player.getScoreboardName() + ' vehicle=' + (v == null ? 'none' : v.getEncodeId())
        + ' root=' + (root == null ? 'none' : root.getEncodeId())
        + ' wornBackpack=' + wearingBackpack(player) + ' load=' + loadOf(player).toFixed(2))
    }
    let key = String(player.getUuid())
    if (!isDragon(v)) {
      if (status[key]) {
        if (status[key].vid != null) delete last[status[key].vid]
        delete status[key]
        player.sendData('cogs_dragon', { riding: false })
      }
      return
    }

    let st = status[key]
    if (st == null || serverTicks % CHECK_EVERY === 0) {
      let worn = wearingBackpack(player)
      let load = loadOf(player)
      st = { worn: worn, load: load, over: worn || load > FREE_SLOTS, vid: v.getId() }
      status[key] = st
      player.sendData('cogs_dragon', { riding: true, over: st.over, ceiling: CEILING_Y })

      let msg = null
      if (worn) msg = 'Your dragon can\'t fly well with a worn backpack. Take it off to keep flying.'
      else if (st.over) msg = 'Your dragon is overloaded (' + load.toFixed(1) + '/' + FREE_SLOTS + '). Lighten your load to keep flying.'
      else if (v.getY() >= CEILING_Y - 1) msg = 'The air is too thin for your dragon above Y ' + CEILING_Y + '.'
      else if (load >= FREE_SLOTS * 0.75) msg = 'Dragon load ' + load.toFixed(1) + '/' + FREE_SLOTS
      if (msg != null) {
        player.displayClientMessage(TextComponent.literal(msg).withColor(st.over ? 0xFF5555 : 0xFFAA00), true)
      }
    }

    // Only correct movement here when the server steers the dragon; otherwise the rider's client does it.
    if (v.isControlledByLocalInstance()) applyPenalty(v, st)
  })
})()
