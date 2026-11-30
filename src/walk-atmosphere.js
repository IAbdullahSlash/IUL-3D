import * as THREE from 'three'

export const defaultWalkHour = 13.5

const daylight = [
  [0, '#202e50', '#657ca7', 0.67, '#9ab1df', .10, .0086],
  [5, '#283653', '#697f9e', 0.70, '#c3c8e3', .13, .008],
  [6.5, '#e4bcab', '#f4d8ce', 1.05, '#ffd0a0', 1.15, .0067],
  [9, '#c2d9e4', '#f1f5fa', 1.46, '#fff3de', 2.12, .0057],
  [13.5, '#d6e6e9', '#f3f7ff', 1.64, '#fffcf8', 2.30, .0054],
  [16.5, '#d6dce6', '#f1eeee', 1.43, '#ffe4be', 1.99, .0059],
  [18, '#c89789', '#d7bcc2', .98, '#ffc68b', 1.05, .0072],
  [19.75, '#263655', '#7f90b1', .72, '#b8c6ea', .16, .0082],
  [24, '#202e50', '#657ca7', .67, '#9ab1df', .10, .0086],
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
  }
}

const fixtureStyle = {
  street: { color: '#ffc479', range: 23, power: 155 },
  lantern: { color: '#ffce8c', range: 14, power: 45 },
  building: { color: '#ffe0a7', range: 16, power: 52 },
  flood: { color: '#e1edff', range: 95, power: 2450 },
  floodLens: { color: '#e1edff', range: 0, power: 0 },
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

export function createWalkAtmosphere({ world, renderer, sun, hemi, siteCenter, siteRadius, fixtures, invalidate }) {
  const map = {
    background: world.background, fog: world.fog, sunColor: sun.color.clone(), sunlight: sun.intensity,
    ambientColor: hemi.color.clone(), ambient: hemi.intensity,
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
  // A fixed pool illuminates nearby surfaces without creating a point light per bulb.
  const lamps = Array.from({ length: 5 }, () => new THREE.PointLight('#fff4db', 0, 1, 2))
  group.add(...lamps)
  let hour = defaultWalkHour, active = false, profile
  let shadowX, shadowZ, previousX, previousZ, flightFrame = false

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
      .sort((a, b) => a.score - b.score).slice(0, lamps.length) : []
    for (const [i, lamp] of lamps.entries()) {
      const item = nearby[i]
      lamp.intensity = item ? item.style.power * profile.lamps * (1 - THREE.MathUtils.smoothstep(item.score, .78, 1)) : 0
      if (!item) continue
      const { source, style } = item
      lamp.color.set(style.color)
      lamp.distance = style.range
      lamp.position.set(source.x, source.y, source.z)
    }
  }

  function setHour(value, pose) {
    hour = value
    if (!active) return
    profile = walkLightAt(hour)
    world.background = profile.sky
    world.fog = fog
    fog.color.copy(profile.sky)
    fog.density = profile.fogDensity
    hemi.color.copy(profile.ambientColor)
    hemi.intensity = profile.ambient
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
      hemi.intensity = map.ambient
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
      lamps.forEach(lamp => lamp.dispose())
    },
  }
}
