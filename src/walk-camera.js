import { MathUtils, Vector3 } from 'three'

// Third-person camera for Walk mode. The pivot behind the shoulder follows the
// walker with a short lag, which gives motion its weight; turning the view stays
// immediate. Clearance is resolved after smoothing, along the line from the
// walker's eye, so the lag can never pull the camera through a wall.
export const cameraTuning = {
  shoulder: .45, indoorShoulder: .35, indoorReach: 2.55, lift: .56,
  follow: 10, maxLag: 1.6,
  restore: 7.5, probeStep: .18, probeRadius: .16, probeHeight: .24,
  jogReach: .4, jogResponse: 3,
  arrival: { from: 3, to: 12, seconds: 1.25, back: 5.5, up: 6.5 },
  fov: { landscape: 57, portrait: 68, comfort: 12 },
  avatarClearance: .95,
}

const smooth = t => t * t * (3 - 2 * t)

/** Follow stiffness during an arrival: rises from 3 to 12 s⁻¹ over 1.25 s. */
export function arrivalStiffness(elapsed, { from, to, seconds } = cameraTuning.arrival) {
  return MathUtils.lerp(from, to, smooth(MathUtils.clamp(elapsed / seconds, 0, 1)))
}

/** The boom from the pivot to the camera for a heading and pitch, before clearance. */
export function computeFollowPose(target, { heading, pitch, reach, shoulder, lift = cameraTuning.lift }) {
  const s = Math.sin(heading), c = Math.cos(heading), flat = Math.cos(pitch)
  return target.set(-s * flat * reach + c * shoulder, Math.max(-.35, lift - Math.sin(pitch) * reach), c * flat * reach + s * shoulder)
}

/**
 * Fraction of the line from `from` to `to` that is clear of solids. `clear(x, y, z,
 * radius, height)` is the walk space's query; probes run every 18 cm.
 */
export function resolveCameraClearance(clear, from, to, { step = cameraTuning.probeStep, radius = cameraTuning.probeRadius, height = cameraTuning.probeHeight } = {}) {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z
  const count = Math.ceil(Math.hypot(dx, dy, dz) / step)
  for (let i = 1; i <= count; i++) {
    const t = i / count
    if (!clear(from.x + dx * t, from.y + dy * t - .12, from.z + dz * t, radius, height)) return (i - 1) / count
  }
  return 1
}

export function createWalkCameraRig() {
  const pivot = new Vector3(), lift = new Vector3(), boom = new Vector3(), goal = new Vector3()
  let fraction = 1, extraReach = 0, arrival = null, placed = false, boomLength = null, shoulder = cameraTuning.shoulder
  return {
    /** Jumps straight to the walker, as after spawning, recovering or a restored view. */
    resetToPose(eye) {
      boomLength = null
      pivot.copy(eye)
      lift.set(0, 0, 0)
      fraction = 1
      extraReach = 0
      arrival = null
      placed = true
    },
    /** Starts behind and above the walker and settles in with rising stiffness. */
    beginArrival(eye, heading) {
      this.resetToPose(eye)
      const { back, up } = cameraTuning.arrival
      lift.set(-Math.sin(heading) * back, up, Math.cos(heading) * back)
      arrival = { elapsed: 0 }
    },
    skipArrival() {
      lift.set(0, 0, 0)
      arrival = null
    },
    get arriving() { return !!arrival },
    /**
     * Places `camera` and returns how far its boom reaches (metres). `steady`
     * (comfort view or reduced motion) removes the follow lag.
     */
    update(camera, { eye, heading, pitch, reach, interior, jog = 0, steady = false, shoulderSide = 1, clear, lift: boomLift }, dt) {
      if (!placed) this.resetToPose(eye)
      // The pivot lags the walker horizontally; height is eased by the caller.
      const stiffness = arrival ? arrivalStiffness(arrival.elapsed) : cameraTuning.follow
      if (steady) pivot.copy(eye)
      else {
        const k = 1 - Math.exp(-stiffness * dt)
        pivot.x += (eye.x - pivot.x) * k
        pivot.z += (eye.z - pivot.z) * k
        pivot.y = eye.y
        const lagX = pivot.x - eye.x, lagZ = pivot.z - eye.z, lag = Math.hypot(lagX, lagZ)
        if (lag > cameraTuning.maxLag) {
          pivot.x = eye.x + lagX / lag * cameraTuning.maxLag
          pivot.z = eye.z + lagZ / lag * cameraTuning.maxLag
        }
      }
      if (arrival) {
        arrival.elapsed += dt
        lift.multiplyScalar(Math.exp(-stiffness * dt * .55))
        if (lift.lengthSq() < 1e-4) this.skipArrival()
      }
      extraReach = MathUtils.damp(extraReach, interior ? 0 : jog * cameraTuning.jogReach, cameraTuning.jogResponse, dt)
      // Indoor and outdoor booms blend over about 0.3 s; walls still shorten it at once below.
      const target = interior ? Math.min(reach, cameraTuning.indoorReach) : reach + extraReach
      boomLength = boomLength === null || steady ? target : MathUtils.damp(boomLength, target, 10, dt)
      const shoulderTarget = shoulderSide * (interior ? cameraTuning.indoorShoulder : cameraTuning.shoulder)
      shoulder = steady ? shoulderTarget : MathUtils.damp(shoulder, shoulderTarget, 10, dt)
      computeFollowPose(boom, { heading, pitch, reach: boomLength, shoulder, lift: boomLift ?? cameraTuning.lift })
      goal.copy(pivot).add(boom).add(lift)
      const safe = resolveCameraClearance(clear, eye, goal)
      // Shorten at once on contact; lengthen again smoothly.
      fraction = Math.min(safe, MathUtils.damp(fraction, safe, cameraTuning.restore, dt))
      camera.position.lerpVectors(eye, goal, fraction)
      return { distance: eye.distanceTo(goal) * fraction, settling: Math.abs(shoulderTarget - shoulder) > .005 || (safe - fraction) * eye.distanceTo(goal) > .01 || !!arrival || pivot.distanceToSquared(eye) > 1e-4 }
    },
  }
}

export function walkFov(aspect, comfort) {
  const { landscape, portrait, comfort: narrower } = cameraTuning.fov
  return (aspect < .8 ? portrait : landscape) - (comfort ? narrower : 0)
}
