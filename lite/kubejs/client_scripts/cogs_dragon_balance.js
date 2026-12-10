// Cogs & Clouds: dragon balance, client half (added 2026-12-10, Claude)
// The server script (server_scripts/cogs_dragon_balance.js) decides whether the dragon is overloaded
// and sends it here. When the rider's game steers the dragon, the movement limits are applied here.
// Nothing happens on servers that don't run the server script.
// Wrapped in a function so these names never clash with KubeJS globals or other scripts.
;(function () {
  let SPEED_KEEP = 0.6
  let SINK = 0.05
  let STALE_TICKS = 40

  let MoverType = Java.loadClass('net.minecraft.world.entity.MoverType')
  let Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3')

  let dragonStatus = null   // { over, ceiling, at }
  let lastPos = null        // { id, x, y, z }
  let clientTicks = 0

  NetworkEvents.dataReceived('cogs_dragon', event => {
    let d = event.data
    if (!d.getBoolean('riding')) { dragonStatus = null; lastPos = null; return }
    dragonStatus = { over: d.getBoolean('over'), ceiling: d.getInt('ceiling'), at: clientTicks }
  })

  ClientEvents.tick(event => {
    clientTicks++
    let player = Client.player
    if (player == null || dragonStatus == null) return
    let v = player.getVehicle()
    if (v == null || v.getEncodeId() == null || String(v.getEncodeId()).indexOf('bookofdragons:') !== 0) { lastPos = null; return }
    if (!v.isControlledByLocalInstance()) { lastPos = null; return }
    if (clientTicks - dragonStatus.at > STALE_TICKS) { lastPos = null; return }

    let over = dragonStatus.over
    let ceiling = dragonStatus.ceiling
    let x = v.getX(), y = v.getY(), z = v.getZ()
    let p = (lastPos != null && lastPos.id === v.getId()) ? lastPos : null
    let tx = x, ty = y, tz = z
    if (over && p) {
      tx = p.x + (x - p.x) * SPEED_KEEP
      tz = p.z + (z - p.z) * SPEED_KEEP
      let dy = y - p.y
      if (!v.onGround()) dy = Math.min(dy, -SINK)
      ty = p.y + dy
    }
    if (ty > ceiling) ty = Math.max(ceiling, Math.min(ty, y - 0.5))
    if (Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(tz - z) > 1e-4) {
      v.move(MoverType.SELF, new Vec3(tx - x, ty - y, tz - z))
    }
    if (over || v.getY() >= ceiling) {
      let dm = v.getDeltaMovement()
      if (dm.y() > 0) v.setMotion(dm.x(), 0, dm.z())
    }
    lastPos = { id: v.getId(), x: v.getX(), y: v.getY(), z: v.getZ() }
  })
})()
