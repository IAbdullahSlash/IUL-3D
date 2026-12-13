export const holdTime = 145
export const tapInterval = 300
const dragSlop = 8

export function isDoubleTap(first, second) {
  return !!first && second.time - first.time <= tapInterval &&
    Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY) <= 26
}

export function joystickAxes(dx, dy, radius = 34) {
  const length = Math.hypot(dx, dy)
  const scale = Math.min(1, radius / (length || 1))
  const strength = Math.max(0, Math.min(1, (length / radius - .09) / .91))
  return {
    x: dx * scale, y: dy * scale,
    side: dx / (length || 1) * strength, forward: -dy / (length || 1) * strength,
  }
}

/** A short hold moves, an immediate drag looks, and quick taps remain available for selection. */
export function bindWalkTouch({ canvas, host, joystick, signal, paused, onLook, onFreeLook, onMove, onTap, onDoubleTap }) {
  const contacts = new Map()
  let stickId, lookId, lastTap, tapTimer, orbiting = false
  const on = (type, listener) => canvas.addEventListener(type, listener, { signal })
  const cancelTap = () => {
    clearTimeout(tapTimer)
    lastTap = undefined
  }

  function placeStick(contact) {
    if (!contacts.has(contact.id) || stickId !== undefined || paused()) return
    cancelTap()
    stickId = contact.id
    if (lookId !== undefined) {
      orbiting = true
      onFreeLook?.(true)
    }
    contact.kind = 'stick'
    const origin = joystick.parentElement.getBoundingClientRect()
    joystick.style.setProperty('--stick-left', `${contact.x - origin.left}px`)
    joystick.style.setProperty('--stick-top', `${contact.y - origin.top}px`)
    joystick.hidden = false
    onMove(0, 0)
  }

  function finishContact(id) {
    const contact = contacts.get(id)
    if (!contact) return null
    clearTimeout(contact.timer)
    contacts.delete(id)
    if (id === stickId) {
      stickId = undefined
      joystick.hidden = true
      joystick.style.setProperty('--stick-x', '0px')
      joystick.style.setProperty('--stick-y', '0px')
      onMove(0, 0)
    }
    if (id === lookId) lookId = undefined
    if (orbiting && (stickId === undefined || lookId === undefined)) {
      orbiting = false
      onFreeLook?.(false)
    }
    return contact
  }

  on('pointerdown', event => {
    if (event.pointerType !== 'touch' || event.button !== 0 || paused() || contacts.size >= 2) return
    host.focus({ preventScroll: true })
    const contact = { id: event.pointerId, x: event.clientX, y: event.clientY, started: event.timeStamp, kind: 'pending' }
    if (contacts.size) {
      // The other thumb can look while the first one moves.
      contact.kind = lookId === undefined ? 'look' : 'ignored'
      if (contact.kind === 'look') {
        lookId = contact.id
        if (stickId !== undefined) {
          orbiting = true
          onFreeLook?.(true)
        }
      }
    } else {
      contact.timer = setTimeout(() => placeStick(contact), holdTime)
    }
    contacts.set(contact.id, contact)
    canvas.setPointerCapture(contact.id)
  })

  on('pointermove', event => {
    const contact = contacts.get(event.pointerId)
    if (!contact) return
    const dx = event.clientX - contact.x, dy = event.clientY - contact.y
    if (contact.kind === 'pending' && Math.hypot(dx, dy) >= dragSlop) {
      clearTimeout(contact.timer)
      cancelTap()
      contact.kind = lookId === undefined ? 'look' : 'ignored'
      if (contact.kind === 'look') lookId = contact.id
    }
    if (contact.kind === 'stick') {
      const axes = joystickAxes(dx, dy, joystick.clientWidth * .36)
      joystick.style.setProperty('--stick-x', `${axes.x}px`)
      joystick.style.setProperty('--stick-y', `${axes.y}px`)
      onMove(axes.side, axes.forward)
    } else if (contact.kind === 'look') {
      contact.x = event.clientX
      contact.y = event.clientY
      onLook(dx, dy)
    }
  })

  on('pointerup', event => {
    const contact = finishContact(event.pointerId)
    if (!contact || (contact.kind !== 'pending' && !(contact.kind === 'stick' &&
      event.timeStamp - contact.started < holdTime &&
      Math.hypot(event.clientX - contact.x, event.clientY - contact.y) < dragSlop))) return
    const tap = { clientX: event.clientX, clientY: event.clientY, time: event.timeStamp }
    if (isDoubleTap(lastTap, tap)) {
      cancelTap()
      onDoubleTap(tap)
      return
    }
    if (lastTap) {
      const first = lastTap
      cancelTap()
      if (onTap(first)) return
    }
    lastTap = tap
    tapTimer = setTimeout(() => {
      cancelTap()
      if (!contacts.size && !paused()) onTap(tap)
    }, tapInterval)
  })
  on('contextmenu', event => {
    if (contacts.size || event.pointerType === 'touch') event.preventDefault()
  })
  on('pointercancel', event => finishContact(event.pointerId))
  on('lostpointercapture', event => finishContact(event.pointerId))

  const reset = () => {
    cancelTap()
    for (const id of contacts.keys()) {
      finishContact(id)
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
    }
  }
  signal.addEventListener('abort', reset, { once: true })
  return reset
}
