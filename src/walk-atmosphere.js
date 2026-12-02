import * as THREE from 'three'

export const defaultWalkHour = 13.5

// [hour, horizon sky, ambient, ambient strength, sun colour, sunlight, haze,
//  zenith sky, ambient ground bounce]. The horizon colour also tints the haze so
// distant buildings fade into the sky behind them.
const daylight = [
  [0, '#202e50', '#657ca7', 0.67, '#9ab1df', .10, .0086, '#0c1430', '#2a2f38'],
  [5, '#283653', '#697f9e', 0.70, '#c3c8e3', .13, .008, '#111b38', '#30343c'],
  [6.5, '#e4bcab', '#f4d8ce', 1.05, '#ffd0a0', 1.15, .0067, '#7d9cc9', '#8a7a68'],
  [9, '#c2d9e4', '#f1f5fa', 1.46, '#fff3de', 2.12, .0057, '#6fa3d6', '#a9a58f'],
  [13.5, '#d6e6e9', '#f3f7ff', 1.64, '#fffcf8', 2.30, .0054, '#78acdf', '#bdc9c1'],
  [16.5, '#d6dce6', '#f1eeee', 1.43, '#ffe4be', 1.99, .0059, '#7da6d4', '#b8b39c'],
  [18, '#c89789', '#d7bcc2', .98, '#ffc68b', 1.05, .0072, '#6c7fb0', '#8d7466'],
  [19.75, '#263655', '#7f90b1', .72, '#b8c6ea', .16, .0082, '#101a35', '#2e323a'],
  [24, '#202e50', '#657ca7', .67, '#9ab1df', .10, .0086, '#0c1430', '#2a2f38'],
]
const colors = (hexA, hexB, fraction) => new THREE.Color(hexA).lerp(new THREE.Color(hexB), fraction)

export function walkLightAt(hour) {
  const time = THREE.MathUtils.clamp(Number.isFinite(hour) ? hour : defaultWalkHour, 0, 24)
  const index = daylight.findIndex((frame, i) => i && frame[0] >= time)
  const [a, b] = [daylight[index - 1], daylight[index]]
  const t = (time - a[0]) / (b[0] - a[0])
  const mix = (i) => THREE.MathUtils.lerp(a[i], b[i], t)
  const lamps = Math.max(
    1 - THREE.MathUtils.smoothstep(time, 5.15, 7),
    THREE.MathUtils.smoothstep(time, 17.15, 19.3),
  )
  return {
    sky: colors(a[1], b[1], t), ambientColor: colors(a[2], b[2], t), ambient: mix(3),
    sunColor: colors(a[4], b[4], t), sunlight: mix(5), fogDensity: mix(6), lamps,
    skyTop: colors(a[7], b[7], t), groundColor: colors(a[8], b[8], t),
    // Lit windows follow the street lamps a little ahead of full dark.
    windows: Math.max(1 - THREE.MathUtils.smoothstep(time, 5.4, 6.8), THREE.MathUtils.smoothstep(time, 17.6, 19)),
  }
}

// A dome shaded from the horizon colour to the zenith colour, drawn behind
// everything and centred on the walker.
function skyDome() {
  const material = new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() } },
    vertexShader: `varying float vHeight;
      void main() {
        vHeight = normalize(position).y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; varying float vHeight;
      void main() {
        gl_FragColor = vec4(mix(horizon, top, pow(clamp(vHeight, 0.0, 1.0), 0.55)), 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  })
  const dome = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), material)
  dome.name = 'Walk sky'
  dome.renderOrder = -1
  dome.frustumCulled = false
  return dome
}

/** Seconds for a pooled lamp to fade out before it moves, and to fade in after. */
export const lampFade = { out: .2, in: .3 }

const fixtureStyle = {
  street: { color: '#ffc479', range: 23, power: 155 },
  lantern: { color: '#ffce8c', range: 14, power: 45 },
  building: { color: '#ffe0a7', range: 16, power: 52 },
  flood: { color: '#e1edff', range: 95, power: 2450 },
  floodLens: { color: '#e1edff', range: 0, power: 0 },
}

/**
 * Gives pooled lamp slots their next fixtures. A fixture keeps its slot while it
 * stays among the nearest; freed slots take the newcomers, nearest first.
 * `nearby` holds { source, style, score } sorted by score.
 */
export function assignLamps(slots, nearby, budget, lampLevel) {
  const power = item => item.style.power * lampLevel * (1 - THREE.MathUtils.smoothstep(item.score, .78, 1))
  const wanted = new Map(nearby.map(item => [item.source, item]))
  const kept = new Set()
  for (const [i, slot] of slots.entries()) {
    const item = i < budget ? wanted.get(slot.next) : undefined
    if (item) { kept.add(item.source); slot.power = power(item) }
    else slot.next = null
  }
  const arrivals = nearby.filter(item => !kept.has(item.source))
  for (const [i, slot] of slots.entries()) {
    if (slot.next || i >= budget || !arrivals.length) continue
    const item = arrivals.shift()
    slot.next = item.source
    slot.power = power(item)
  }
}

function glowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  const fade = ctx.createRadialGradient(32, 32, 1, 32, 32, 32)
  fade.addColorStop(0, '#ffffff')
  fade.addColorStop(.26, 'rgba(255,255,255,.92)')
  fade.addColorStop(.52, 'rgba(255,255,255,.21)')
  fade.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(canvas)
}

export function createWalkAtmosphere({ world, renderer, sun, hemi, siteCenter, siteRadius, fixtures, invalidate, setNightWindows = () => {} }) {
  const map = {
    background: world.background, fog: world.fog, sunColor: sun.color.clone(), sunlight: sun.intensity,
    ambientColor: hemi.color.clone(), ambient: hemi.intensity, groundColor: hemi.groundColor.clone(),
  }
  const mapOffset = sun.position.clone().sub(siteCenter)
  const sunOffset = new THREE.Vector3()
  const focus = new THREE.Vector3()
  const fog = new THREE.FogExp2('#d6e6e9', .0054)
  const group = new THREE.Group()
  group.name = 'Walk atmosphere'
  group.userData.excludeFromExport = true
  const texture = glowTexture()
  const glows = []
  const sources = fixtures.filter(f => fixtureStyle[f.kind].power)
  for (const [kinds, size] of [[['street', 'lantern', 'building'], 1.35], [['floodLens'], .95]]) {
    const vertices = [], colors = []
    for (const f of fixtures.filter(light => kinds.includes(light.kind))) {
      vertices.push(f.x, f.y, f.z)
      const tint = new THREE.Color(fixtureStyle[f.kind].color)
      colors.push(tint.r, tint.g, tint.b)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    const material = new THREE.PointsMaterial({
      map: texture, size, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })
    const points = new THREE.Points(geometry, material)
    group.add(points)
    glows.push(points)
  }
  const sky = skyDome()
  group.add(sky)
  // A fixed pool illuminates nearby surfaces without creating a point light per
  // bulb. When a slot's nearest fixture changes it fades out, moves, then fades in.
  const lamps = Array.from({ length: 5 }, () => new THREE.PointLight('#fff4db', 0, 1, 2))
  const slots = lamps.map(() => ({ source: null, next: null, level: 0, power: 0 }))
  group.add(...lamps)
  let hour = defaultWalkHour, active = false, profile, budget = lamps.length, lastTime
  let shadowX, shadowZ, previousX, previousZ, flightFrame = false

  function blendLamps(dt) {
    let changing = false
    for (const [i, lamp] of lamps.entries()) {
      const slot = slots[i]
      if (slot.next !== slot.source) {
        slot.level = Math.max(0, slot.level - dt / lampFade.out)
        if (slot.level === 0) {
          slot.source = slot.next
          if (slot.source) {
            const style = fixtureStyle[slot.source.kind]
            lamp.color.set(style.color)
            lamp.distance = style.range
            lamp.position.set(slot.source.x, slot.source.y, slot.source.z)
          }
        }
      } else if (slot.source && slot.level < 1) slot.level = Math.min(1, slot.level + dt / lampFade.in)
      lamp.intensity = slot.source ? slot.power * slot.level : 0
      changing ||= slot.next !== slot.source || (!!slot.source && slot.level < 1)
    }
    if (changing) invalidate()
    return changing
  }

  function shadowAt(x, z, local) {
    const size = local ? 56 : siteRadius
    focus.set(x, 0, z)
    sun.target.position.copy(focus)
    sun.position.copy(focus).add(local || active ? sunOffset : mapOffset)
    // Keep the original shadow texture and tighten its coverage around the walker.
    Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size })
    sun.shadow.normalBias = local ? .065 : .26
    sun.shadow.camera.updateProjectionMatrix()
    renderer.shadowMap.needsUpdate = true
  }

  function update(pose, flight = false, force = false) {
    if (!active || !pose) return
    const now = performance.now()
    const dt = lastTime === undefined ? 0 : Math.min(.25, (now - lastTime) / 1000)
    lastTime = now
    sky.position.set(pose.x, 0, pose.z)
    blendLamps(dt)
    const x = Math.round(pose.x / 7) * 7, z = Math.round(pose.z / 7) * 7
    if (force || flight !== flightFrame || (!flight && (x !== shadowX || z !== shadowZ))) {
      shadowX = x
      shadowZ = z
      flightFrame = flight
      shadowAt(flight ? siteCenter.x : x, flight ? siteCenter.z : z, !flight)
    }
    if (!force && Math.hypot(pose.x - previousX, pose.z - previousZ) < 3) return
    previousX = pose.x
    previousZ = pose.z
    const nearby = profile.lamps > 0.002 ? sources
      .map(source => {
        const style = fixtureStyle[source.kind]
        return { source, style, score: Math.hypot(source.x - pose.x, source.y - 1.6, source.z - pose.z) / style.range }
      })
      .filter(entry => entry.score < 1)
      .sort((a, b) => a.score - b.score).slice(0, budget) : []
    assignLamps(slots, nearby, budget, profile.lamps)
    blendLamps(0)
  }

  function setHour(value, pose) {
    hour = value
    if (!active) return
    profile = walkLightAt(hour)
    world.background = profile.sky
    world.fog = fog
    fog.color.copy(profile.sky)
    fog.density = profile.fogDensity
    sky.material.uniforms.horizon.value.copy(profile.sky)
    sky.material.uniforms.top.value.copy(profile.skyTop)
    hemi.color.copy(profile.ambientColor)
    hemi.groundColor.copy(profile.groundColor)
    hemi.intensity = profile.ambient
    setNightWindows(profile.windows)
    sun.color.copy(profile.sunColor)
    sun.intensity = profile.sunlight
    sun.castShadow = profile.sunlight > .34
    sunOffset.copy(mapOffset)
    sunOffset.x += (defaultWalkHour - hour) * 19
    sunOffset.y = 65 + 245 * Math.max(0, Math.sin((hour - 6) * Math.PI / 12))
    for (const glow of glows) {
      glow.visible = profile.lamps > .002
      glow.material.opacity = profile.lamps * .9
    }
    update(pose, flightFrame, true)
    invalidate()
  }

  return {
    fog,
    setHour, update,
    get hour() { return hour },
    /** 0 at night to 1 at midday, for effects that fade with the sun. */
    get daylight() { return profile ? Math.min(1, profile.sunlight / 2.3) : 1 },
    /** Pooled lamps in use: fewer on lower graphics tiers. */
    setLampBudget(count) {
      budget = THREE.MathUtils.clamp(count, 0, lamps.length)
      if (active && previousX !== undefined) update({ x: previousX, z: previousZ }, flightFrame, true)
    },
    start(pose) {
      active = true
      flightFrame = false
      world.add(group)
      setHour(hour, pose)
    },
    stop() {
      if (!active) return
      active = false
      world.remove(group)
      world.background = map.background
      world.fog = map.fog
      sun.color.copy(map.sunColor)
      sun.intensity = map.sunlight
      sun.castShadow = true
      hemi.color.copy(map.ambientColor)
      hemi.groundColor.copy(map.groundColor)
      hemi.intensity = map.ambient
      setNightWindows(0)
      for (const slot of slots) Object.assign(slot, { source: null, next: null, level: 0, power: 0 })
      for (const lamp of lamps) lamp.intensity = 0
      lastTime = undefined
      shadowAt(siteCenter.x, siteCenter.z, false)
      invalidate()
    },
    dispose() {
      this.stop()
      for (const glow of glows) {
        glow.material.dispose()
        glow.geometry.dispose()
      }
      texture.dispose()
      sky.geometry.dispose()
      sky.material.dispose()
      lamps.forEach(lamp => lamp.dispose())
    },
  }
}
