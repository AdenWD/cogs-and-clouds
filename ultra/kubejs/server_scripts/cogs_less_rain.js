// Cogs & Clouds: less rain (added 2026-12-12, Claude)
// Vanilla has no setting for how often it rains, so this watches the overworld's weather:
//  - when rain starts, SKIP_CHANCE of the time it is cancelled and replaced by a normal clear spell
//  - rain that does happen is cut down to at most MAX_RAIN_TICKS
// Note: /weather rain typed by a player can also be skipped by the same chance.
// Written with `let` and wrapped in a function on purpose (KubeJS's JS engine mishandles `const` in ticks
// and shares global names between scripts).
;(function () {
  let SKIP_CHANCE = 0.6        // share of rain/thunder starts that are skipped
  let MAX_RAIN_TICKS = 12000   // longest allowed rain, in ticks (12000 = 10 minutes)
  let CHECK_EVERY = 20         // ticks between checks

  let ticks = 0
  let wasRaining = null

  ServerEvents.tick(event => {
    ticks++
    if (ticks % CHECK_EVERY !== 0) return
    let level = event.server.overworld()
    if (level == null) return
    let data = level.getLevelData()
    let raining = data.isRaining()
    if (wasRaining === null) { wasRaining = raining; return }
    if (raining && !wasRaining) {
      if (Math.random() < SKIP_CHANCE) {
        // vanilla's own clear-weather range: 12000-180000 ticks
        let clear = 12000 + Math.floor(Math.random() * 168000)
        level.setWeatherParameters(clear, 0, false, false)
        raining = false
      } else if (data.getRainTime() > MAX_RAIN_TICKS) {
        data.setRainTime(MAX_RAIN_TICKS)
        if (data.isThundering() && data.getThunderTime() > MAX_RAIN_TICKS) data.setThunderTime(MAX_RAIN_TICKS)
      }
    }
    wasRaining = raining
  })
})()
