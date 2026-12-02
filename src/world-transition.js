/**
 * GTA Vice City-style full-screen fade transition controller for switching
 * seamlessly between the exterior campus (World A) and independent building
 * interiors (World B).
 */

export function createWorldTransition({
  host,
  fadeOutMs = 500,
  fadeInMs = 500,
  cooldownMs = 700,
  reducedMotion = null,
} = {}) {
  let overlay = null
  let titleEl = null
  let active = false
  let cooldownUntil = 0
  let destroyed = false

  if (host && typeof document !== 'undefined') {
    overlay = document.createElement('div')
    overlay.className = 'world-fade-overlay'
    overlay.setAttribute('aria-hidden', 'true')
    titleEl = document.createElement('div')
    titleEl.className = 'world-fade-label'
    overlay.appendChild(titleEl)
    host.appendChild(overlay)
  }

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

  function setOpacity(value, durationMs) {
    if (!overlay) return
    overlay.style.transition = durationMs > 0 ? `opacity ${durationMs}ms ease` : 'none'
    // Force layout flush before applying target opacity when transitioning
    if (durationMs > 0) void overlay.offsetWidth
    overlay.style.opacity = String(value)
  }

  async function run({ label = '', onSwitch } = {}) {
    const now = performance.now()
    if (destroyed || active || now < cooldownUntil) return false
    active = true
    const instant = !!reducedMotion?.matches
    const outMs = instant ? 0 : fadeOutMs
    const inMs = instant ? 0 : fadeInMs

    if (overlay) {
      overlay.classList.add('active')
      if (titleEl) titleEl.textContent = label
    }

    try {
      setOpacity(1, outMs)
      if (outMs > 0) await sleep(outMs)
      if (destroyed) return false

      if (onSwitch) await onSwitch()
      if (destroyed) return false

      // Brief settle frame at full black so newly loaded geometry renders cleanly
      await sleep(30)
      setOpacity(0, inMs)
      if (inMs > 0) await sleep(inMs)
      return true
    } finally {
      active = false
      cooldownUntil = performance.now() + cooldownMs
      if (overlay) overlay.classList.remove('active')
    }
  }

  return {
    get transitioning() {
      return active
    },
    get coolingDown() {
      return performance.now() < cooldownUntil
    },
    run,
    dispose() {
      destroyed = true
      active = false
      overlay?.remove()
      overlay = null
      titleEl = null
    },
  }
}
