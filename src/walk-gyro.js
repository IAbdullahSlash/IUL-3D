import { Euler, MathUtils, Quaternion, Vector3 } from 'three'

const alphaCorrection = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2)
const screenAxis = new Vector3(0, 0, 1)

export function sensorAngles({ alpha, beta, gamma }, screenAngle = 0) {
  if (![alpha, beta, gamma].every(Number.isFinite)) return null
  const rad = MathUtils.degToRad
  const camera = new Quaternion().setFromEuler(new Euler(rad(beta), rad(alpha), -rad(gamma), 'YXZ'))
  camera.multiply(alphaCorrection).multiply(new Quaternion().setFromAxisAngle(screenAxis, -rad(screenAngle)))
  const aim = new Vector3(0, 0, -1).applyQuaternion(camera)
  const up = new Vector3(0, 1, 0).applyQuaternion(camera)
  // Nearly vertical aim has no useful bearing. Keep the screen's upright direction as a fallback.
  const horizontal = Math.hypot(aim.x, aim.z)
  const heading = horizontal < .01 ? Math.atan2(up.x, -up.z) : Math.atan2(aim.x, -aim.z)
  return { heading, pitch: Math.atan2(aim.y, horizontal) }
}

export function angleDelta(now, previous) {
  const angle = now - previous
  return Math.atan2(Math.sin(angle), Math.cos(angle))
}

export function createWalkGyro(onMove, onStatus = () => {}) {
  let enabled = false, active = false, previous, screenAngle
  let request = 0, waiting
  function reset() { previous = undefined }
  function orient(event) {
    const angle = screen.orientation?.angle ?? window.orientation ?? 0
    const next = sensorAngles(event, angle)
    if (!next) return
    if (waiting) {
      clearTimeout(waiting)
      waiting = undefined
      onStatus('ready')
    }
    if (previous && angle === screenAngle) {
      const dx = angleDelta(next.heading, previous.heading), dy = next.pitch - previous.pitch
      if (Math.abs(dx) < .75 && Math.abs(dy) < .65) onMove(dx, dy)
    }
    previous = next
    screenAngle = angle
  }
  function listen() {
    window.addEventListener('deviceorientation', orient)
    onStatus('waiting')
    waiting = setTimeout(() => onStatus('no-data'), 2200)
  }
  function unlisten() {
    window.removeEventListener('deviceorientation', orient)
    clearTimeout(waiting)
    waiting = undefined
    reset()
  }
  return {
    get enabled() { return enabled },
    reset,
    start() { active = true; if (enabled) listen() },
    stop() { active = false; unlisten() },
    async setEnabled(value) {
      const id = ++request
      if (!value) {
        enabled = false
        unlisten()
        onStatus('off')
        return true
      }
      const Orientation = window.DeviceOrientationEvent
      if (!window.isSecureContext || !Orientation) {
        onStatus('unavailable')
        return false
      }
      try {
        if (typeof Orientation.requestPermission === 'function' && await Orientation.requestPermission() !== 'granted') {
          if (id !== request) return true
          onStatus('denied')
          return false
        }
      } catch {
        if (id !== request) return true
        onStatus('denied')
        return false
      }
      if (id !== request) return true
      enabled = true
      if (active) listen()
      return true
    },
  }
}
