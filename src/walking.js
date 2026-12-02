import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { walkDelta } from './walk-space.js'
import { walkInteriorAt, walkingSpeed } from './walk-travel.js'
import { angleDelta, easeWalkHeight, walkBob } from './walk-motion.js'
import { bindWalkTouch } from './walk-touch.js'
import { createWalkGyro } from './walk-gyro.js'
import { validWalkView } from './walk-viewpoints.js'

const defaultZoom = 4.9
const firstPersonZoom = 2.1
const lookLimit = 1.15
const eyeHeight = 1.58
const moveKeys = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'ShiftLeft', 'ShiftRight',
])

export function createWalkingView({
  canvas, host, joystick, createSpace, createAvatar, onChange, onInspect, onUnlock, onWalkTarget, onAutoStatus, onGyroStatus, invalidate, reducedMotion,
}) {
  const camera = new PerspectiveCamera(59, 1, 0.075, 690)
  const eye = new Vector3(), arm = new Vector3(), probe = new Vector3()
  const keys = new Set()
  const accessibleEdges = new Map()
  let space, defaultSpace, avatar, position, input, drag, resetTouch, lockRequest, auto
  let heading, pitch, zoom, armFraction, avatarHeading, stride, lastSafe
  let sensitivity = 1, cameraDistance = defaultZoom, pace = 1
  let invert = false, comfort = false, visualHeight = 0
  let gyroX = 0, gyroY = 0
  let motionX = 0, motionZ = 0, jogTime = 0
  let paused = false, cycling = false, interior = null, worldInterior = null
  let side = 0, forward = 0, running = false, jump = false, cameraSettling = false

  const locked = () => document.pointerLockElement === canvas
  const firstPerson = () => zoom < firstPersonZoom
  function report() {
    onChange({ firstPerson: firstPerson(), running, locked: locked(), cycling, interior })
    invalidate()
  }

  function look(dx, dy, scale) {
    const gain = scale * sensitivity
    heading += dx * gain
    pitch = MathUtils.clamp(pitch - dy * gain * (invert ? -1 : 1), -lookLimit, interior ? 1.48 : lookLimit)
    invalidate()
  }

  function setZoom(next) {
    const wasFirstPerson = firstPerson()
    zoom = MathUtils.clamp(next, 0, 7.2)
    if (firstPerson() === wasFirstPerson) {
      invalidate()
      return
    }
    armFraction = 1
    report()
  }

  const gyro = createWalkGyro((dx, dy) => {
    if (paused || document.hidden || document.querySelector('dialog[open]')) return
    gyroX += dx
    gyroY += dy
    invalidate()
  }, onGyroStatus)

  function cancelAuto() {
    if (!auto) return
    auto = null
    motionX = motionZ = 0
    invalidate()
  }

  function resetDrag() {
    const id = drag?.id
    drag = null
    if (id !== undefined && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
  }
  function resetInput() {
    keys.clear()
    motionX = motionZ = jogTime = 0
    resetDrag()
    jump = false
    resetTouch?.()
    side = forward = gyroX = gyroY = 0
    gyro.reset()
    cancelAuto()
  }
  function releaseInput() {
    lockRequest = null
    resetInput()
    if (locked()) document.exitPointerLock()
  }
  function pointerLockChanged() {
    if (locked() && (!position || lockRequest !== input)) {
      document.exitPointerLock()
      return
    }
    if (!position) return
    if (!locked()) {
      const releasedByBrowser = lockRequest !== null
      lockRequest = null
      resetInput()
      if (releasedByBrowser && document.hasFocus()) onUnlock?.()
    }
    report()
  }
  document.addEventListener('pointerlockchange', pointerLockChanged)

  function bindInput() {
    input = new AbortController()
    const on = (target, type, handler, options) =>
      target.addEventListener(type, handler, { ...options, signal: input.signal })

    on(host, 'keydown', (e) => {
      if (paused || e.ctrlKey || e.metaKey || e.altKey) return
      if (moveKeys.has(e.code)) {
        cancelAuto()
        keys.add(e.code)
      }
      else if (e.code === 'Space') {
        if (!e.repeat) { cancelAuto(); jump = true }
      } else if (e.code === 'KeyE') {
        if (!e.repeat) onInspect?.()
      } else if (e.code === 'KeyV') {
        if (!e.repeat) toggleView()
      } else if (e.code === 'KeyB') {
        if (!e.repeat) toggleCycle()
      } else return
      e.preventDefault()
      invalidate()
    })
    on(window, 'keyup', (e) => keys.delete(e.code))
    on(window, 'blur', resetInput)
    on(host, 'blur', () => keys.clear())
    on(document, 'visibilitychange', resetInput)

    on(canvas, 'pointerdown', (e) => {
      if (paused || e.pointerType === 'touch' || e.button !== 0 || drag) return
      host.focus({ preventScroll: true })
      if (locked()) return
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, distance: 0 }
      canvas.setPointerCapture(e.pointerId)
    })
    on(canvas, 'pointermove', (e) => {
      if (drag?.id !== e.pointerId || locked()) return
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y
      drag.x = e.clientX
      drag.y = e.clientY
      drag.distance += Math.hypot(dx, dy)
      look(dx, dy, .004)
    })
    on(canvas, 'pointerup', (e) => {
      if (drag?.id !== e.pointerId) return
      const click = drag.distance < 5
      drag = null
      if (!click || onInspect?.(e) || e.pointerType !== 'mouse') return
      // Embedded browsers can deny pointer lock. Drag-look remains available.
      lockRequest = input
      try {
        canvas.requestPointerLock?.()?.catch(() => {})
      } catch {}
    })
    on(canvas, 'pointercancel', (e) => {
      if (drag?.id === e.pointerId) resetDrag()
    })
    on(canvas, 'lostpointercapture', (e) => {
      if (drag?.id === e.pointerId) drag = null
    })
    on(document, 'mousemove', (e) => {
      if (locked()) look(e.movementX, e.movementY, 0.0025)
    })
    on(canvas, 'wheel', (e) => {
      if (paused || e.ctrlKey) return
      e.preventDefault()
      const amount = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY
      setZoom(zoom + MathUtils.clamp(amount * 0.012, -1.25, 1.25))
    }, { passive: false })

    if (joystick) resetTouch = bindWalkTouch({
      canvas, host, joystick, signal: input.signal, paused: () => paused,
      onLook(dx, dy) {
        if (auto) auto.follow = false
        look(dx, dy, .006)
      },
      onMove(x, z) {
        cancelAuto()
        side = x
        forward = z
        invalidate()
      },
      onTap: onInspect,
      onDoubleTap: onWalkTarget,
    })
    gyro.start()
  }

  function toggleView() {
    setZoom(firstPerson() ? cameraDistance : 0)
  }

  function toggleCycle() {
    cycling = !cycling
    jogTime = 0
    report()
  }

  function syncInterior() {
    const next = worldInterior ?? walkInteriorAt(position)
    if (next === interior) return
    interior = next
    if (!interior) pitch = Math.min(pitch, lookLimit)
    report()
  }

  function updateCamera(dt) {
    const s = Math.sin(heading), c = Math.cos(heading)
    const flat = Math.cos(pitch)
    const riding = cycling && !interior
    const steady = comfort || reducedMotion.matches
    visualHeight = easeWalkHeight(visualHeight, position.y, dt, position.grounded, reducedMotion.matches)
    const bob = steady || riding || paused ? 0 : walkBob(stride.phase, stride.amount)
    eye.set(position.x, visualHeight + (riding ? 1.7 : eyeHeight) + bob, position.z)
    camera.position.copy(eye)
    cameraSettling = false
    let showAvatar = false
    if (!firstPerson()) {
      const shoulder = interior ? 0.35 : 0.57
      const reach = interior ? Math.min(zoom, 2.55) : zoom
      arm.set(-s * flat * reach + c * shoulder, Math.max(-0.35, 0.56 - Math.sin(pitch) * reach),
        c * flat * reach + s * shoulder)
      let safe = 1
      const distance = arm.length()
      const count = Math.ceil(distance / 0.18)
      for (let i = 1; i <= count; i++) {
        probe.copy(eye).addScaledVector(arm, i / count)
        if (!space.clear(probe.x, probe.y - 0.12, probe.z, 0.16, 0.24)) {
          safe = (i - 1) / count
          break
        }
      }
      armFraction = Math.min(safe, MathUtils.damp(armFraction, safe, 9, dt))
      cameraSettling = (safe - armFraction) * distance > 0.01
      camera.position.addScaledVector(arm, armFraction)
      showAvatar = distance * armFraction >= 0.95
    }
    probe.set(s * flat, Math.sin(pitch), -c * flat).add(camera.position)
    camera.lookAt(probe)
    avatar.update({ ...position, y: visualHeight }, avatarHeading, stride, showAvatar, riding)
  }

  function applyFov() {
    camera.fov = (camera.aspect < .8 ? 68 : 59) - (comfort ? 12 : 0)
    camera.updateProjectionMatrix()
  }

  // The scene builds this index once. Every start, jump, route and debug view reuses it.
  const getSpace = () => (space ??= (defaultSpace ??= createSpace()))
  function findSpawn(point, searchRadius) {
    return getSpace().spawn(point, searchRadius)
  }

  function switchWorld({ space: nextSpace = null, spawn, heading: nextHeading, interior: nextInterior = null }) {
    if (!position) return false
    // Clear active movement and auto-walk without dropping pointer lock across transitions.
    resetInput()
    space = nextSpace ?? (defaultSpace ??= createSpace())
    accessibleEdges.clear()
    const candidate = spawn?.y !== undefined
      ? (space.restore(spawn) ?? space.spawn([spawn.x, spawn.z], 3))
      : space.spawn([spawn.x, spawn.z], 3)
    if (!candidate) return false
    position = { ...candidate }
    visualHeight = candidate.y
    lastSafe = { ...candidate }
    motionX = motionZ = jogTime = 0
    if (Number.isFinite(nextHeading)) {
      heading = nextHeading
      avatarHeading = Math.PI - nextHeading
    }
    armFraction = 1
    stride = { phase: 0, amount: 0 }
    worldInterior = nextInterior
    interior = nextInterior ?? walkInteriorAt(position)
    if (!interior) pitch = Math.min(pitch, lookLimit)
    updateCamera(0)
    report()
    return true
  }

  function placeWalker(start, yaw, view) {
    if (position) releaseInput()
    else {
      zoom = cameraDistance
      bindInput()
    }
    position = { ...start }
    visualHeight = start.y
    lastSafe = { ...start }
    motionX = motionZ = jogTime = 0
    heading = yaw
    avatarHeading = Math.PI - yaw
    pitch = view?.pitch ?? -.105
    if (view) zoom = view.zoom
    armFraction = 1
    stride = { phase: 0, amount: 0 }
    avatar ??= createAvatar()
    syncInterior()
    updateCamera(0)
    report()
  }

  return {
    camera,findSpawn,placeWalker,switchWorld,resetInput,
    get snapshot() { return position ? { x: position.x, y: position.y, z: position.z, heading, pitch, zoom } : null },
    hideAvatar() { avatar.update(position, avatarHeading, stride, false) },
    startView(view) {
      if (!validWalkView(view)) return false
      const spawn = getSpace().restore(view)
      if (!spawn) return false
      placeWalker(spawn, view.heading, view)
      return true
    },
    replayHeight(pose, desired) {
      if (!space.clear(pose.x, pose.y + 1.37, pose.z, .16, .24)) return 1.35
      let height = 1.62
      while (height + .25 <= desired && space.clear(pose.x, pose.y + height, pose.z, .17, .26)) height += .25
      return height
    },
    debugNearby(pose) { return space?.debugNearby(pose) ?? [] },
    get interior() { return interior },
    get paused() { return paused },
    get autoTarget() { return auto?.target },
    setGyro(enabled) {
      gyroX = gyroY = 0
      return gyro.setEnabled(enabled)
    },
    autoWalkTo(point) {
      if (!position || paused) return false
      const target = space.spawn([point.x, point.z], 0)
      const distance = Math.hypot(point.x - position.x, point.z - position.z)
      if (!target || distance > 35 || distance < .45 || Math.abs(point.y - target.y) > .5 ||
          !this.canReach([target.x, target.z])) return false
      auto = { target, follow: !gyro.enabled, distance, stalled: 0 }
      invalidate()
      return true
    },
    get riding() { return cycling && !interior },
    setPaused(value) {
      paused = value
      if (paused) releaseInput()
      invalidate()
    },
    get active() { return !!position },
    get locked() { return locked() },
    get pose() {
      return position ? { ...position, heading, radius: cycling && !interior ? .41 : .28 } : null
    },
    actorCanStand({ x, z, yaw, radius, halfLength }) {
      const dx = halfLength * Math.sin(yaw), dz = halfLength * Math.cos(yaw)
      return [-1, 0, 1].every(side => {
        const point = [x + dx * side, z + dz * side]
        const floor = space.spawn(point, 0)
        return floor && Math.abs(floor.y - .24) < .28 && space.clear(floor.x, floor.y, floor.z, radius, 1.75)
      })
    },
    isStepFree(a, b, usePlayerHeight = false) {
      return getSpace().isStepFree(a, b, usePlayerHeight ? position?.y : undefined)
    },
    groundHeight(point) { return space?.spawn(point, 0)?.y },
    stepFreeEdge(a, b) {
      getSpace()
      const key = [a.join(','), b.join(',')].sort().join('/')
      if (!accessibleEdges.has(key)) accessibleEdges.set(key, space.isStepFree(a, b) && space.isStepFree(b, a))
      return accessibleEdges.get(key)
    },
    clearAccessibleEdges() { accessibleEdges.clear() },
    canReach([x, z], from) {
      if (!position) return false
      const ground = space.spawn([x, z], 0)
      if (!ground) return false
      const sample = from ? space.spawn(from, 0) : { ...position }
      if (!sample) return false
      const length = Math.hypot(x - sample.x, z - sample.z)
      const steps = Math.ceil(length / 0.12)
      for (let i = 0; i < steps; i++) {
        const remaining = steps - i
        space.advance(sample, (x - sample.x) / remaining, (z - sample.z) / remaining, 0.05, false)
      }
      return Math.hypot(x - sample.x, z - sample.z) < 0.13 && Math.abs(sample.y - ground.y) <= 0.5
    },
    recover(saved) {
      const target = saved && space.clear(saved.x, saved.y, saved.z) ? saved : lastSafe
      if (!target || !space.clear(target.x, target.y, target.z)) return false
      releaseInput()
      position = { ...target }
      visualHeight = target.y
      syncInterior()
      updateCamera(0)
      invalidate()
      return true
    },
    configure({ lookSpeed, distance, walkPace, invertLook, comfortView }) {
      sensitivity = lookSpeed
      invert = invertLook
      comfort = comfortView
      applyFov()
      invalidate()
      cameraDistance = distance
      pace = walkPace
      if (position && !firstPerson()) setZoom(distance)
    },
    get moving() {
      return !!auto || Math.abs(gyroX) + Math.abs(gyroY) > .001 || keys.size > 0 || !!(side || forward) || jump || Math.hypot(motionX, motionZ) > .015 || !position?.grounded || stride?.amount > 0.01 || cameraSettling || Math.abs(visualHeight - (position?.y ?? visualHeight)) > .002
    },
    resize(width, height) {
      camera.aspect = width / height
      applyFov()
    },
    start(point, yaw, searchRadius) {
      const start = findSpawn(point, searchRadius)
      if (!start) return false
      placeWalker(start, yaw)
      return true
    },
    stop() {
      if (!position) return
      input.abort()
      resetTouch = undefined
      releaseInput()
      gyro.stop()
      running = paused = cycling = false
      worldInterior = interior = null
      if (defaultSpace) space = defaultSpace
      avatar.update(position, avatarHeading, stride, false)
      position = null
    },
    releaseInput,
    toggleView, toggleCycle,
    toggleRun() {
      running = !running
      report()
    },
    hop() {
      if (paused || (cycling && !interior)) return
      cancelAuto()
      jump = true
      invalidate()
    },
    update(dt, obstacles, onContact) {
      if (paused) { updateCamera(dt); return }
      if (Math.abs(gyroX) + Math.abs(gyroY) > .001) {
        const fraction = 1 - Math.exp(-18 * dt)
        const dx = gyroX * fraction, dy = gyroY * fraction
        heading += dx * sensitivity
        pitch = MathUtils.clamp(pitch + dy * sensitivity * (invert ? -1 : 1), -lookLimit, interior ? 1.48 : lookLimit)
        gyroX -= dx
        gyroY -= dy
      }
      let f = forward, s = side
      if (keys.has('KeyW') || keys.has('ArrowUp')) f++
      if (keys.has('KeyS') || keys.has('ArrowDown')) f--
      if (keys.has('KeyD')) s++
      if (keys.has('KeyA')) s--
      if (keys.has('ArrowLeft')) heading -= dt * 1.7
      if (keys.has('ArrowRight')) heading += dt * 1.7
      const sprint = running || keys.has('ShiftLeft') || keys.has('ShiftRight')
      const riding = cycling && !interior
      jogTime = sprint && (f || s) && !riding ? Math.min(1.25, jogTime + dt) : 0
      const speed = walkingSpeed(pace, jogTime, riding)
      const distance = speed * dt
      let [vx, vz] = walkDelta(heading, f, s, speed)
      if (auto) {
        const dx = auto.target.x - position.x, dz = auto.target.z - position.z
        const gap = Math.hypot(dx, dz)
        auto.stalled = auto.distance - gap > .009 ? 0 : auto.stalled + dt
        auto.distance = gap
        if (gap <= .35 || auto.stalled > .8) {
          if (gap > .35) onAutoStatus('Path blocked. Choose another spot.')
          cancelAuto()
        } else {
          const guidanceSpeed = Math.min(speed, 2.75 * pace, gap * 3.7)
          vx = guidanceSpeed * dx / gap
          vz = guidanceSpeed * dz / gap
          if (auto.follow) heading += angleDelta(Math.atan2(dx, -dz), heading) * (1 - Math.exp(-7 * dt))
        }
      }
      const { x, z } = position
      const count = Math.max(1, Math.ceil(dt / 0.025))
      for (let i = 0; i < count; i++) {
        const step = dt / count
        // Release quickly near corners and smoothly pick up speed when steering.
        const response = f || s || auto ? 24 : 34
        motionX = MathUtils.damp(motionX, vx, response, step)
        motionZ = MathUtils.damp(motionZ, vz, response, step)
        space.advance(position, motionX * step, motionZ * step, step, jump && !riding && i === 0, obstacles, onContact)
      }
      jump = false
      const travelled = Math.hypot(position.x - x, position.z - z)
      if (travelled > 0.001) {
        avatarHeading = MathUtils.damp(
          avatarHeading,
          avatarHeading + MathUtils.euclideanModulo(Math.atan2(position.x - x, position.z - z) - avatarHeading + Math.PI, Math.PI * 2) - Math.PI,
          14, dt,
        )
        stride.phase += travelled * (sprint ? 2.5 : 3.8)
      }
      const motion = distance && position.grounded ? Math.min(1, travelled / distance) : 0
      stride.amount = MathUtils.damp(stride.amount, motion * (sprint ? 0.61 : 0.43), 12, dt)
      syncInterior()
      updateCamera(dt)
    },
    dispose() {
      this.stop()
      gyro.stop()
      document.removeEventListener('pointerlockchange', pointerLockChanged)
      avatar?.dispose()
    },
  }
}
