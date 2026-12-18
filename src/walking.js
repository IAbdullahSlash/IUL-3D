import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { footRadius, walkDelta } from './walk-space.js'
import { footprintOffset } from './walk-traffic.js'
import { walkInteriorAt, walkingSpeed } from './walk-travel.js'
import { angleDelta, easeWalkHeight, walkBob } from './walk-motion.js'
import { bindWalkTouch } from './walk-touch.js'
import { createWalkGyro } from './walk-gyro.js'
import { validWalkView } from './walk-viewpoints.js'
import { createWalkCameraRig, resolveCameraClearance, walkFov } from './walk-camera.js'
import { ARRIVAL_RADIUS, createPathFollower, passingLane } from './walk-navigation.js'
import { seatHeading, sitPose, standingExit } from './walk-seats.js'

const defaultZoom = 4.9
const firstPersonZoom = 2.1
const lookLimit = 1.15
const eyeHeight = 1.58
// Collision radii: a walker, and a rider whose handlebars and pedals reach wider.
const walkerRadius = footRadius
const riderRadius = .41
// Velocity response (s⁻¹): softer than an instant start, a little quicker to stop.
export const moveResponse = { accelerate: 15, turn: 21, reverse: 27, release: 24 }
const moveKeys = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'ShiftLeft', 'ShiftRight',
])

export function createWalkingView({
  canvas, host, joystick, createSpace, createAvatar, onChange, onInspect, onUnlock, onWalkTarget, onAutoStatus, onGyroStatus, onMotion, invalidate, reducedMotion,
}) {
  const camera = new PerspectiveCamera(59, 1, 0.075, 690)
  const eye = new Vector3(), probe = new Vector3()
  const rig = createWalkCameraRig()
  const keys = new Set()
  const accessibleEdges = new Map()
  let space, defaultSpace, avatar, position, input, drag, resetTouch, lockRequest, auto
  let heading, pitch, zoom, avatarHeading, stride, lastSafe, rigReset = true, arrivalPending = false
  // A bench the walker is sitting on: { seat, phase: 'sitting' | 'seated' | 'standing', t, from, exit }.
  let bench = null
  // A point the view turns toward during a conversation.
  let faceTarget = null
  let sensitivity = 1, cameraDistance = defaultZoom, pace = 1
  let invert = false, comfort = false, visualHeight = 0
  // Counts moves that put the walker somewhere new instead of walking there
  // (a world change, quick travel, a shared view, Return to path). Escorts
  // catch up after one rather than follow a straight line from the old spot.
  let relocations = 0
  let gyroX = 0, gyroY = 0
  let orbit = null, shoulderSide = 1, precisionKey = 'KeyC', touchOrbit = true, assistDoors = true
  // Free look separates view rotation from the direction of travel, including
  // while the camera is easing back. Normal look takes over immediately.
  function freeLook(held) {
    if (held) {
      orbit ??= { heading, pitch }
      orbit.held = true
      rig.skipArrival()
    } else if (orbit) orbit.held = false
    invalidate()
  }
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
    rig.skipArrival()
    // Looking around stops an auto-walk from steering the view.
    if (!orbit?.held) {
      orbit = null
      if (auto) auto.follow = false
    }
    const gain = scale * sensitivity
    heading += dx * gain
    pitch = MathUtils.clamp(pitch - dy * gain * (invert ? -1 : 1), -lookLimit, interior ? 1.48 : lookLimit)
    invalidate()
  }

  function setZoom(next) {
    const wasFirstPerson = firstPerson()
    zoom = MathUtils.clamp(next, 0, 7.2)
    rig.skipArrival()
    if (firstPerson() === wasFirstPerson) {
      invalidate()
      return
    }
    rigReset = true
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
    if (drag?.orbiting) freeLook(false)
    drag = null
    if (id !== undefined && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
  }
  function resetInput() {
    keys.clear()
    motionX = motionZ = jogTime = 0
    resetDrag()
    jump = false
    resetTouch?.()
    orbit = null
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
        standUp()
      }
      else if (e.code === precisionKey) {
        keys.add(e.code)
      } else if (e.code === 'KeyQ') {
        if (!e.repeat && !firstPerson()) shoulderSide *= -1
      } else if (e.code === 'Space') {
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
      if (paused || e.pointerType === 'touch' || (e.button !== 0 && e.button !== 2) || drag) return
      host.focus({ preventScroll: true })
      const orbiting = e.button === 2
      if (locked() && !orbiting) return
      if (orbiting) freeLook(true)
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, distance: 0, orbiting }
      if (!locked()) canvas.setPointerCapture(e.pointerId)
    })
    on(canvas, 'contextmenu', (e) => {
      if (!paused && e.pointerType !== 'touch') e.preventDefault()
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
      if (drag.orbiting) { freeLook(false); drag = null; return }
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
      if (drag?.id === e.pointerId) resetDrag()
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
      onFreeLook(held) { if (touchOrbit) freeLook(held) },
      onLook(dx, dy) { look(dx, dy, .006) },
      onMove(x, z) {
        cancelAuto()
        if (x || z) standUp()
        side = x
        forward = z
        invalidate()
      },
      onTap: onInspect,
      onDoubleTap: onWalkTarget,
    })
    gyro.start()
  }

  // Figures near the walker on the last update, so standing up avoids them.
  let nearbyFigures = []
  function standUp() {
    if (!bench || bench.phase === 'standing') return
    // Leave by the approach if it is clear, otherwise by a side exit; a person
    // or vehicle standing there blocks it as much as a wall does.
    const occupied = ([x, z]) => nearbyFigures.some((figure) =>
      Math.hypot(...footprintOffset(figure, x, z)) < figure.radius + walkerRadius)
    // An exit must be walkable ground within a step of where the walker sat; the
    // walker ends on that ground, whatever its height.
    const exit = standingExit(bench.seat, position.y, space.supportAt, occupied)
    if (!exit) { onAutoStatus('No room to stand here.'); return }
    bench = { ...bench, phase: 'standing', t: 0, from: { x: position.x, y: position.y, z: position.z }, exit }
    invalidate()
  }

  function toggleView() {
    setZoom(firstPerson() ? cameraDistance : 0)
  }

  function toggleCycle() {
    if (bench) { onAutoStatus('Stand up before riding.'); return }
    cancelAuto()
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
    const sit = bench ? sitPose(bench) : 0
    // Seated, the hips rest on the seat board whatever the ground beneath it.
    const bodyHeight = bench ? visualHeight + (bench.seat.seatHeight - .6 - visualHeight) * sit : visualHeight
    eye.set(position.x, bodyHeight + (riding ? 1.7 : eyeHeight - sit * .45) + bob, position.z)
    camera.position.copy(eye)
    cameraSettling = false
    let showAvatar = false
    if (firstPerson()) rigReset = true
    else {
      if (rigReset) rig.resetToPose(eye)
      rigReset = false
      if (arrivalPending && !steady) rig.beginArrival(eye, heading)
      arrivalPending = false
      const { distance, settling } = rig.update(camera, {
        eye, heading, pitch, reach: bench ? Math.min(zoom, 2.4) : faceTarget ? Math.min(zoom, 3.2) : zoom, interior, steady,
        lift: bench ? .8 : undefined, shoulderSide,
        jog: riding ? 1 : jogTime / 1.25,
        clear: (x, y, z, radius, height) => space.clear(x, y, z, radius, height),
      }, dt)
      cameraSettling = settling
      showAvatar = distance >= .95
    }
    arrivalPending = false
    probe.set(s * flat, Math.sin(pitch), -c * flat).add(camera.position)
    camera.lookAt(probe)
    avatar.update({ ...position, y: bodyHeight }, avatarHeading, stride, showAvatar, riding, sit, dt)
  }

  function applyFov() {
    camera.fov = walkFov(camera.aspect, comfort)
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
    clearTransientState()
    space = nextSpace ?? (defaultSpace ??= createSpace())
    const candidate = spawn?.y !== undefined
      ? (space.restore(spawn) ?? space.spawn([spawn.x, spawn.z], 3))
      : space.spawn([spawn.x, spawn.z], 3)
    if (!candidate) return false
    relocations++
    position = { ...candidate }
    visualHeight = candidate.y
    lastSafe = { ...candidate }
    motionX = motionZ = jogTime = 0
    if (Number.isFinite(nextHeading)) {
      heading = nextHeading
      avatarHeading = Math.PI - nextHeading
    }
    rigReset = true
    stride = { phase: 0, amount: 0 }
    worldInterior = nextInterior
    interior = nextInterior ?? walkInteriorAt(position)
    if (!interior) pitch = Math.min(pitch, lookLimit)
    updateCamera(0)
    report()
    return true
  }

  // Seating, a conversation's facing and an auto-walk all belong to where the
  // walker was; moving the walker elsewhere ends them.
  function clearTransientState() {
    bench = null
    faceTarget = null
    auto = null
  }
  function placeWalker(start, yaw, view) {
    clearTransientState()
    if (position) releaseInput()
    else {
      zoom = cameraDistance
      bindInput()
    }
    relocations++
    position = { ...start }
    visualHeight = start.y
    lastSafe = { ...start }
    motionX = motionZ = jogTime = 0
    heading = yaw
    avatarHeading = Math.PI - yaw
    pitch = view?.pitch ?? -.105
    if (view) zoom = view.zoom
    rigReset = true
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
    /**
     * Starts `view` in an interior world's collision space (Block B): the view's
     * own position must be standable there. `interior` names it for the camera.
     */
    startViewIn(view, { space: worldSpace, interior: worldName }) {
      if (!validWalkView(view) || !worldSpace) return false
      const spawn = worldSpace.restore(view)
      if (!spawn) return false
      space = worldSpace
      worldInterior = worldName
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
    /** Whether a clear line runs between two points (eye to eye, for name plates). */
    canSee(from, to, step = .5) {
      return !!space && resolveCameraClearance((x, y, z, radius, height) => space.clear(x, y, z, radius, height), from, to, { step, radius: .05, height: .1 }) === 1
    },
    get interior() { return interior },
    get paused() { return paused },
    get autoTarget() { return auto?.target },
    get onAutoExit() { return auto?.onExit },
    get onAutoEnter() { return auto?.onEnter },
    get autoPath() { return auto && [[position.x, position.z], ...auto.follower.remainingPoints] },
    get autoWalking() { return !!auto },
    get autoProgress() { return Math.max(0, auto?.best ?? 0) },
    stopAutoWalk() { cancelAuto() },
    get seated() { return bench?.phase === 'seated' || bench?.phase === 'sitting' },
    /**
     * Walks along `points` ([x, z] pairs) on the walker's behalf. `stopShort` ends
     * the walk that far from the last point; `onArrive` runs on arrival. Any
     * movement input cancels it, including an optional continuation through
     * an interior exit.
     */
    followPath(points, { stopShort = .35, arrivalRadius = ARRIVAL_RADIUS, onArrive, onBlocked, onExit, onEnter, endHeight } = {}) {
      if (!position || paused || points.length < 2) return false
      standUp()
      if (bench && bench.phase !== 'standing') return false
      const [ex, ez] = points.at(-1)
      const end = space.supportAt(ex, ez, position.y) ?? space.spawn([ex, ez], 0)
      auto = {
        follower: createPathFollower(points, { stopShort }), target: { x: ex, y: endHeight ?? end?.y ?? position.y, z: ez },
        follow: !gyro.enabled, stalled: 0, best: -Infinity, arrivalRadius, onArrive, onBlocked, onExit, onEnter,
      }
      invalidate()
      return true
    },
    /** Sits on `seat` (see walk-seats.js), walking to its approach first if needed. */
    sitOn(seat) {
      if (!position || paused || bench || (cycling && !interior)) return false
      // Sitting mid-hop would keep the airborne height and leave no exit in reach.
      if (!position.grounded) return false
      const [ax, az] = seat.approach
      const begin = () => {
        if (!position.grounded) return
        bench = { seat, phase: 'sitting', t: 0, from: { x: position.x, z: position.z } }
        invalidate()
      }
      if (Math.hypot(ax - position.x, az - position.z) < .9) { begin(); return true }
      return this.followPath([[position.x, position.z], [ax, az]], { stopShort: .2, onArrive: begin })
    },
    standUp,
    /** Turns the view toward a point (a conversation partner, or a sign with y); null releases it. */
    faceToward(point) {
      if (point && !faceTarget) {
        // Preserve the approach bearing while talking. Restore it on close
        // so the next forward step still follows the route.
        orbit = { heading, pitch, held: true }
      } else if (!point && faceTarget) freeLook(false)
      faceTarget = point
      invalidate()
    },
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
      return this.followPath([[position.x, position.z], [target.x, target.z]])
    },
    get riding() { return cycling && !interior },
    /** Settles the third-person camera in from behind and above (see walk-camera.js). */
    beginArrival() {
      arrivalPending = true
      invalidate()
    },
    skipArrival() { rig.skipArrival(); arrivalPending = false },
    get arriving() { return arrivalPending || rig.arriving },
    /** Comfort view or reduced motion: automatic camera travel becomes a cut. */
    get steadyCamera() { return comfort || reducedMotion.matches },
    setPaused(value) {
      paused = value
      if (paused) releaseInput()
      invalidate()
    },
    get active() { return !!position },
    get locked() { return locked() },
    get pose() {
      return position ? { ...position, heading, relocations, radius: cycling && !interior ? riderRadius : walkerRadius } : null
    },
    actorCanStand({ x, z, yaw, radius, halfLength }) {
      const dx = halfLength * Math.sin(yaw), dz = halfLength * Math.cos(yaw)
      // Pedestrians have a circular footprint. A bike also needs clearance
      // at its front and rear.
      return (halfLength ? [-1, 0, 1] : [0]).every(side => {
        // Sample the same footprint we clear. With the smaller player radius,
        // a paving edge under a student's outer foot could look like a wall.
        const floor = space.supportAt(x + dx * side, z + dz * side, .24, radius)
        return floor && Math.abs(floor.y - .24) < .28 && space.clear(floor.x, floor.y, floor.z, radius, 1.75)
      })
    },
    isStepFree(a, b, usePlayerHeight = false) {
      return getSpace().isStepFree(a, b, usePlayerHeight ? position?.y : undefined)
    },
    groundHeight(point) { return space?.spawn(point, 0)?.y },
    /** True if the walker can walk straight to [x, z] and arrive at height y, on any floor. */
    reachesAtHeight([x, z], y) {
      if (!position) return false
      const end = space.traverse([position.x, position.z], [x, z], position.y)
      return end !== null && Math.abs(end - y) <= 0.5
    },
    /** Walkable support at [x, z] within a step of height y (any floor), or null. */
    supportNear(point, y) { return space?.supportAt(point[0], point[1], y) ?? null },
    // Route stretches are campus geometry, so they are checked against the campus
    // collision space even while the walker is inside an interior.
    stepFreeEdge(a, b) {
      const campus = (defaultSpace ??= createSpace())
      const key = [a.join(','), b.join(',')].sort().join('/')
      if (!accessibleEdges.has(key)) accessibleEdges.set(key, campus.isStepFree(a, b) && campus.isStepFree(b, a))
      return accessibleEdges.get(key)
    },
    /** Whether `view` is a valid outdoor start: well-formed and standable on the campus. */
    canStartView(view) {
      return validWalkView(view) && !!(defaultSpace ??= createSpace()).restore(view)
    },
    clearAccessibleEdges() { accessibleEdges.clear() },
    // A straight, swept walk from `from` (or the walker) to [x, z]: no sliding round
    // obstacles, so a reachable answer means the straight line itself is walkable.
    canReach([x, z], from) {
      if (!position) return false
      const ground = space.spawn([x, z], 0)
      if (!ground) return false
      const sample = from ? space.spawn(from, 0) : { ...position }
      if (!sample) return false
      const end = space.traverse([sample.x, sample.z], [x, z], sample.y)
      return end !== null && Math.abs(end - ground.y) <= 0.5
    },
    recover(saved) {
      const target = saved && space.clear(saved.x, saved.y, saved.z) ? saved : lastSafe
      if (!target || !space.clear(target.x, target.y, target.z)) return false
      releaseInput()
      clearTransientState()
      relocations++
      position = { ...target }
      visualHeight = target.y
      rigReset = true
      syncInterior()
      updateCamera(0)
      invalidate()
      return true
    },
    configure({ lookSpeed, distance, walkPace, invertLook, comfortView, precision = 'KeyC', freeLookTouch = true, doorwayAssist = true }) {
      precisionKey = precision
      touchOrbit = freeLookTouch
      assistDoors = doorwayAssist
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
      // With reduced motion a conversation holds the original orbit without
      // turning. Invalidate on open and close, then let a still frame rest.
      const turning = faceTarget ? !(comfort || reducedMotion.matches) : !!orbit
      return !!auto || turning || !!bench || Math.abs(gyroX) + Math.abs(gyroY) > .001 || keys.size > 0 || !!(side || forward) || jump || Math.hypot(motionX, motionZ) > .015 || !position?.grounded || stride?.amount > 0.01 || cameraSettling || Math.abs(visualHeight - (position?.y ?? visualHeight)) > .002
    },
    resize(width, height) {
      camera.aspect = width / height
      applyFov()
    },
    /** The campus collision space, for checking an outdoor start before leaving an interior. */
    get campusSpace() { return (defaultSpace ??= createSpace()) },
    /** Makes the campus the walker's collision world again (after an interior). */
    useCampusSpace() {
      space = (defaultSpace ??= createSpace())
      worldInterior = null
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
      bench = null
      faceTarget = null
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
      nearbyFigures = obstacles ?? []
      stride.speed = 0
      stride.sprinting = false
      if (paused) { updateCamera(dt); return }
      if (Math.abs(gyroX) + Math.abs(gyroY) > .001) {
        const fraction = 1 - Math.exp(-18 * dt)
        const dx = gyroX * fraction, dy = gyroY * fraction
        heading += dx * sensitivity
        pitch = MathUtils.clamp(pitch + dy * sensitivity * (invert ? -1 : 1), -lookLimit, interior ? 1.48 : lookLimit)
        gyroX -= dx
        gyroY -= dy
      }
      if (orbit && !orbit.held) {
        const k = comfort || reducedMotion.matches ? 1 : 1 - Math.exp(-10 * dt)
        heading += angleDelta(orbit.heading, heading) * k
        pitch += (orbit.pitch - pitch) * k
        if (Math.abs(angleDelta(orbit.heading, heading)) + Math.abs(orbit.pitch - pitch) < .001) {
          heading = orbit.heading
          pitch = orbit.pitch
          orbit = null
        }
      }
      if (faceTarget && !(comfort || reducedMotion.matches)) {
        const k = 1 - Math.exp(-6 * dt)
        const toward = Math.atan2(faceTarget.x - position.x, position.z - faceTarget.z)
        heading += angleDelta(toward, heading) * k
        if (!bench) avatarHeading += angleDelta(Math.PI - toward, avatarHeading) * k
        // A person is met at eye level; a sign with a height is looked up (or down) at.
        const eyeY = bench ? bench.seat.seatHeight - .6 + eyeHeight - .45 : position.y + eyeHeight
        const level = faceTarget.y === undefined ? -.12 : MathUtils.clamp(Math.atan2(faceTarget.y - eyeY,
          Math.hypot(faceTarget.x - position.x, faceTarget.z - position.z)), -.3, .45)
        pitch += (level - pitch) * k
      }
      if (bench) {
        // Sitting and standing blend over 0.45 s; the walker does not collide meanwhile.
        bench.t = Math.min(1, bench.t + dt / .45)
        const { seat } = bench
        const standing = bench.phase === 'standing'
        const [tx, tz] = standing ? [bench.exit.x, bench.exit.z] : [seat.x, seat.z]
        const ease = bench.t * bench.t * (3 - 2 * bench.t)
        position.x = bench.from.x + (tx - bench.from.x) * ease
        position.z = bench.from.z + (tz - bench.from.z) * ease
        if (standing) position.y = bench.from.y + (bench.exit.y - bench.from.y) * ease
        // A sign being looked at takes the heading while seated (see faceTarget).
        if (!standing) {
          if (!faceTarget) heading += angleDelta(seatHeading(seat), heading) * (1 - Math.exp(-8 * dt))
          avatarHeading = seat.facing
        }
        if (bench.t === 1) {
          if (bench.phase === 'sitting') bench.phase = 'seated'
          else if (standing) {
            Object.assign(position, { y: bench.exit.y, grounded: true, velocity: 0 })
            lastSafe = { ...position }
            bench = null
          }
        }
        motionX = motionZ = 0
        stride.amount = MathUtils.damp(stride.amount, 0, 12, dt)
        jump = false
        syncInterior()
        updateCamera(dt)
        return
      }
      let f = forward, s = side
      if (keys.has('KeyW') || keys.has('ArrowUp')) f++
      if (keys.has('KeyS') || keys.has('ArrowDown')) f--
      if (keys.has('KeyD')) s++
      if (keys.has('KeyA')) s--
      const turn = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'))
      heading += turn * dt * 1.7
      if (orbit) orbit.heading += turn * dt * 1.7
      const riding = cycling && !interior
      const precise = keys.has(precisionKey) && !riding && !auto
      const sprint = !precise && (running || keys.has('ShiftLeft') || keys.has('ShiftRight'))
      jogTime = sprint && (f || s) && !riding ? Math.min(1.25, jogTime + dt) : 0
      const speed = precise ? 1.1 : walkingSpeed(pace, jogTime, riding)
      const distance = speed * dt
      const bearing = orbit?.heading ?? heading
      let [vx, vz] = walkDelta(bearing, f, s, speed)
      // Bias only straight, intentional walking. Countersteer, a hop, or a
      // precision input immediately hands control back to the player.
      let offset = 0
      if (assistDoors && f > 0 && Math.abs(s) < .08 && !turn && !auto && !precise &&
          !jump && position.grounded && !riding) {
        const fx = Math.sin(bearing), fz = -Math.cos(bearing)
        offset = space.doorwayOffset(position, fx, fz)
        if (offset) {
          const limit = .55 * Math.hypot(vx, vz)
          const bias = MathUtils.clamp(offset * 10, -limit, limit)
          const scale = Math.sqrt(1 - (bias / Math.hypot(vx, vz)) ** 2)
          vx = vx * scale - fz * bias
          vz = vz * scale + fx * bias
        }
      }
      if (auto) {
        const steer = auto.follower.step(position, auto.target.y)
        // Progress is measured along the route, so a detour that briefly leads
        // away from the destination still counts. A short wait for a passer-by
        // is fine; 2.5 s without 5 cm of progress gives up.
        if (steer.progress > auto.best + .05) { auto.best = steer.progress; auto.stalled = 0 }
        else auto.stalled += dt
        // Held up inside the arrival radius counts as arrival only when the route is
        // nearly walked too (not a hairpin's far side) and the end is at this level.
        const end = auto.follower.points.at(-1)
        const nearEnd = Math.hypot(end[0] - position.x, end[1] - position.z) <= auto.arrivalRadius &&
          auto.follower.total - Math.max(auto.best, steer.progress) <= auto.arrivalRadius + .5 &&
          Math.abs((auto.target.y ?? position.y) - position.y) <= .5
        const reached = auto.follower.done || (auto.stalled > .8 && nearEnd)
        if (reached && this.reachesAtHeight(end, auto.target.y)) {
          const { onArrive } = auto
          cancelAuto()
          onArrive?.()
        } else if (auto.stalled >= 2.5 - 1e-6) {
          // `onBlocked` may try another way (true); otherwise say so.
          const { onBlocked } = auto
          cancelAuto()
          if (!onBlocked?.()) onAutoStatus('Path blocked. Walk around it or choose another route.')
        } else {
          // A crossing may clear while we wait, or a gap can open on the
          // other side. Retry at most every 350 ms within the same stall budget.
          auto.retryIn = Math.max(0, (auto.retryIn ?? 0) - dt)
          if (auto.stalled > .8 && auto.actorBlocked && !auto.retryIn && !riding && position.grounded) {
            auto.retryIn = .35
            const lane = passingLane(position, auto.follower.nextCorner,
              points => space.clearPassage(position, points, nearbyFigures))
            if (lane) auto.pass = lane
          }
          const next = auto.pass?.[0]
          if (next && Math.hypot(next.x - position.x, next.z - position.z) < .18) {
            auto.pass.shift()
            if (!auto.pass.length) auto.pass = null
          }
          const aim = auto.pass?.[0] ?? steer
          const dx = aim.x - position.x, dz = aim.z - position.z, gap = Math.hypot(dx, dz) || 1
          const guidanceSpeed = aim === steer ? 2.75 * pace * steer.speed
            : Math.min(2.75 * pace * .72, gap / Math.max(dt, .001))
          vx = guidanceSpeed * dx / gap
          vz = guidanceSpeed * dz / gap
          if (auto.follow && aim === steer) {
            const delta = angleDelta(Math.atan2(dx, -dz), bearing) * (1 - Math.exp(-7 * dt))
            if (orbit) orbit.heading += delta
            else heading += delta
          }
        }
      }
      const { x, z } = position
      const count = Math.max(1, Math.ceil(dt / 0.025))
      let blocker = null
      if (auto) auto.actorBlocked = false
      const contact = onMotion || auto ? hit => {
        if (auto && hit.radius !== undefined) auto.actorBlocked = true
        blocker = hit.radius !== undefined ? (hit.dx || hit.dz ? 'bike' : 'person')
          : hit.nx !== undefined ? 'boundary' : 'geometry'
        onContact?.(hit)
      } : onContact
      const targetSpeed = Math.hypot(vx, vz)
      const alignment = (motionX * vx + motionZ * vz) / (Math.hypot(motionX, motionZ) * targetSpeed || 1)
      const response = !targetSpeed ? moveResponse.release
        : alignment < -.5 ? moveResponse.reverse
        : alignment < .65 && Math.hypot(motionX, motionZ) > .2 ? moveResponse.turn
        : moveResponse.accelerate
      for (let i = 0; i < count; i++) {
        const step = dt / count
        // Release quickly near corners and smoothly pick up speed when steering.
        motionX = MathUtils.damp(motionX, vx, response, step)
        motionZ = MathUtils.damp(motionZ, vz, response, step)
        space.advance(position, motionX * step, motionZ * step, step, jump && !riding && i === 0, obstacles, contact, riding ? riderRadius : walkerRadius)
      }
      jump = false
      const travelled = Math.hypot(position.x - x, position.z - z)
      // Animate only the distance the collision solver actually allowed.
      // Camera cuts, seat transitions and world changes are never strides.
      stride.speed = dt > 0 && position.grounded ? travelled / dt : 0
      stride.sprinting = sprint && !riding
      onMotion?.({
        dt, requested: targetSpeed * dt, travelled, blocker, offset, bearing, pace,
        passing: !!auto?.pass?.length, stalled: auto?.stalled ?? 0,
        action: auto ? 'auto' : riding ? 'cycle' : !position.grounded ? 'air' :
          !targetSpeed ? 'stop' : precise ? 'precision' : sprint ? 'jog' : 'walk',
      })
      if (travelled > 0.001) {
        avatarHeading = MathUtils.damp(
          avatarHeading,
          avatarHeading + MathUtils.euclideanModulo(Math.atan2(position.x - x, position.z - z) - avatarHeading + Math.PI, Math.PI * 2) - Math.PI,
          alignment < -.5 ? 24 : 16, dt,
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
