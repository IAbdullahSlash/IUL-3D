import * as THREE from 'three'
import { terrace, terraceArc, terraceBands } from './block-b-layout.js'

function terraceSolid(band) {
  const shapes = band.sweeps.map(sweep => {
    const outline = [...terraceArc(band.outer, sweep), ...terraceArc(band.inner, sweep).reverse()]
    return new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x - terrace.x, terrace.z - z)))
  })
  const geometry = new THREE.ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: false })
    .rotateX(-Math.PI / 2).translate(0, -0.5, 0)
  if (band.weathered) {
    const { position, normal, uv } = geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i)
      if (Math.abs(normal.getY(i)) > 0.5) uv.setXY(i, x / 5.5, -z / 5.5)
      else uv.setXY(i, (x + z) / 5.5, position.getY(i) * (band.top - band.bottom) / 5.5)
    }
  }
  return geometry
}

function photovoltaicTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 192
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#b4bcc1'
  ctx.fillRect(0, 0, 128, 192)
  const colors = ['#2e4671', '#334d79', '#314872', '#354c77']
  const w = 20, h = 18.4
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 6; col++) {
      const x = 4 + col * w, y = 4 + row * h
      ctx.fillStyle = colors[(row * 3 + col) % colors.length]
      ctx.beginPath()
      ctx.moveTo(x + 1.35, y)
      ctx.lineTo(x + w - 1.6, y)
      ctx.lineTo(x + w - 0.45, y + 1.2)
      ctx.lineTo(x + w - 0.45, y + h - 1.55)
      ctx.lineTo(x + w - 1.6, y + h - 0.4)
      ctx.lineTo(x + 1.35, y + h - 0.4)
      ctx.lineTo(x, y + h - 1.55)
      ctx.lineTo(x, y + 1.2)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#637698'
      ctx.fillRect(x + 6, y + 0.7, 0.5, h - 1.6)
      ctx.fillRect(x + 13, y + 0.7, 0.5, h - 1.6)
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

// Unit-length pinnate frond. Each leaflet droops away from its central rib.
function palmFrond() {
  const positions = []
  const height = t => 0.19 * Math.sin(t * Math.PI) - 0.32 * t * t
  function triangle(a, b, c) { positions.push(...a, ...b, ...c) }
  for (let i = 0; i < 16; i++) {
    const a = i / 16, b = (i + 1) / 16
    const left = [-0.009, height(a), a], right = [0.009, height(a), a]
    const endLeft = [-0.006, height(b), b], endRight = [0.006, height(b), b]
    triangle(left, endLeft, right)
    triangle(right, endLeft, endRight)
    for (const sign of [-1, 1]) {
      const spread = 0.055 + 0.17 * Math.sin(a * Math.PI)
      const root = [0, height(a), a]
      const mid = [sign * spread * 0.5, height(a) + 0.018, a + 0.06]
      const tip = [sign * spread, height(a) - spread * 0.55, a + 0.11]
      const trailing = [0, height(b), b]
      triangle(root, trailing, mid)
      triangle(root, mid, tip)
      triangle(mid, trailing, tip)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.computeVertexNormals()
  return geometry
}

export function copyInstances(mesh, indices, material = mesh.material) {
  const subset = new THREE.InstancedMesh(mesh.geometry, material, indices.length)
  const matrix = new THREE.Matrix4()
  const color = new THREE.Color()
  mesh.updateWorldMatrix(true, false)
  indices.forEach((source, target) => {
    mesh.getMatrixAt(source, matrix)
    subset.setMatrixAt(target, matrix.premultiply(mesh.matrixWorld))
    if (mesh.instanceColor) {
      mesh.getColorAt(source, color)
      subset.setColorAt(target, color)
    }
  })
  subset.castShadow = mesh.castShadow
  subset.receiveShadow = mesh.receiveShadow
  return subset
}

/** Shared instance transforms for rendering and headless collision tests. */
export function modelParts() {
  const transform = new THREE.Object3D()
  const batches = new Map()
  const lightFixtures = []
  const anchors = []
  let placeTransform = null
  let owner = null
  let layer = 'terrain'
  let walkCover = null
  let keepClear = null
  function part(shape, x, y, z, w, h, d, color, yaw = 0, pitch = 0, roll = 0) {
    if (w <= 0 || h <= 0 || d <= 0) return
    // Drops generated trees and street furniture without changing their random sequence.
    if (keepClear && (layer === 'trees' || layer === 'furniture') && !placeTransform && keepClear(x, z)) return
    const key = layer + '/' + shape + (walkCover ? '/' + walkCover : '')
    if (!batches.has(key)) batches.set(key, {layer, shape, walkCover, instances: []})
    if(placeTransform){
      const p=placeTransform,a=p.rotation||0,dx=x-p.x,dz=z-p.z
      x=p.x+Math.cos(a)*dx+Math.sin(a)*dz
      z=p.z-Math.sin(a)*dx+Math.cos(a)*dz
      yaw+=a
    }
    transform.position.set(x, y, z)
    transform.rotation.set(pitch, yaw, roll, 'YXZ')
    transform.scale.set(w, h, d)
    transform.updateMatrix()
    batches.get(key).instances.push([transform.matrix.clone(), color, owner])
  }
  /** An interaction point, such as a bench seat; `yaw` turns with its place. */
  function anchor(kind, x, y, z, yaw = 0) {
    if (placeTransform) {
      const p = placeTransform, a = p.rotation || 0, dx = x - p.x, dz = z - p.z
      x = p.x + Math.cos(a) * dx + Math.sin(a) * dz
      z = p.z - Math.sin(a) * dx + Math.cos(a) * dz
      yaw += a
    }
    anchors.push({ kind, x, y, z, yaw })
  }
  function light(x, y, z, kind) {
    if (placeTransform) {
      const p = placeTransform, dx = x - p.x, dz = z - p.z
      const c = Math.cos(p.rotation), s = Math.sin(p.rotation)
      x = p.x + c * dx + s * dz
      z = p.z - s * dx + c * dz
    }
    lightFixtures.push({ x, y, z, kind })
  }
  const box = (...args) => part('box', ...args)
  const cylinder = (...args) => part('cylinder', ...args)
  function strip(ax, az, bx, bz, width, top, color, height = .08) {
    const dx = bx - ax, dz = bz - az
    box((ax + bx) / 2, top - height / 2, (az + bz) / 2, width, height, Math.hypot(dx,dz), color, Math.atan2(dx,dz))
  }
  function oval(x,z,rx,rz,width,top,color,start=0,end=Math.PI*2,steps=64) {
    for(let i=0;i<steps;i++) {
      const a=start+(end-start)*i/steps,b=start+(end-start)*(i+1)/steps
      strip(x+Math.cos(a)*rx,z+Math.sin(a)*rz,x+Math.cos(b)*rx,z+Math.sin(b)*rz,width,top,color)
    }
  }
  return {box,part,cylinder,strip,oval,light,lightFixtures,anchor,anchors,batches,
    transformPlace(value){placeTransform=value},owner(value){owner=value},layer(value){layer=value},walkCover(value){walkCover=value},keepClear(value){keepClear=value}}
}

// Share the geometry of repeated façade panels, trees and street furniture.
// Glass colours that light up at night (see the material in modelKit).
export const nightGlass = [
  '#426673', '#446c70', '#445d66', '#466770', '#476672', '#48666a', '#344a54', '#485e67', '#3c515b',
  '#51646a', '#496474', '#4a6772', '#4c6d72', '#4f6a70', '#527077', '#536a70', '#56686b', '#4d6870',
  '#5e7883', '#576b6d', '#576e78', '#5f7880', '#55646f', '#5f6f71', '#516b73', '#5d7680',
  '#5d9470', '#6b7781', '#7d8385', '#527367', '#354d58', '#72ab98', '#adc3bd', '#6c9a96',
  '#839d9e', '#738b94', '#a5b7b8', '#6f8389', '#96a7a9',
]

export function modelKit(scene, onTextureLoad) {
  // A solid spandrel around a pointed opening, open along its bottom edge.
  // Real voids reveal the gallery, glazing or stairs behind the arcade.
  const arch = new THREE.Shape()
  arch.moveTo(-.5,-.5)
  arch.lineTo(-.5,.5)
  arch.lineTo(.5,.5)
  arch.lineTo(.5,-.5)
  arch.lineTo(.40,-.5)
  arch.lineTo(.40,.12)
  arch.quadraticCurveTo(.29,.30,0,.43)
  arch.quadraticCurveTo(-.29,.30,-.40,.12)
  arch.lineTo(-.40,-.5)
  arch.closePath()
  const segment = new THREE.Shape()
  segment.moveTo(-0.5,-0.5)
  segment.lineTo(-0.5,0.5)
  segment.lineTo(0.5,0.5)
  segment.lineTo(0.5,-0.5)
  segment.lineTo(0.414,-0.5)
  segment.lineTo(0.414,0.14)
  segment.quadraticCurveTo(0.38,0.415,0,0.415)
  segment.quadraticCurveTo(-0.38,0.415,-0.414,0.14)
  segment.lineTo(-0.414,-0.5)
  segment.closePath()
  const geometries = {
    pointedOpening: new THREE.ExtrudeGeometry(arch,{depth:1,bevelEnabled:false,curveSegments:6}).translate(0,0,-.5),
    segmentOpening: new THREE.ExtrudeGeometry(segment,{depth:1,bevelEnabled:false,curveSegments:7}).translate(0,0,-.5),
    box: new THREE.BoxGeometry(1, 1, 1),
    cylinder: new THREE.CylinderGeometry(.5, .5, 1, 16),
    round: new THREE.CylinderGeometry(.5, .5, 1, 48),
    cone: new THREE.ConeGeometry(.5, 1, 8),
    crown: new THREE.IcosahedronGeometry(.5, 1),
    bush: new THREE.DodecahedronGeometry(.5),
    vault: new THREE.CylinderGeometry(.5,.5,1,24,1,false,Math.PI/2,Math.PI).rotateX(Math.PI/2),
    dome: new THREE.SphereGeometry(.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    pvModule: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    roofFinish: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    palmFrond: palmFrond(),
  }
  for (const band of terraceBands) geometries[band.name] = terraceSolid(band)
  const material = new THREE.MeshLambertMaterial({color: 0xffffff, flatShading: true})
  // Night windows. Walls, trim and roofs share this material, so a pane is
  // recognised by its exact instance colour: the glass colours the façade
  // builders use (windowBay panes, the Block B, D and J glazing, clinical,
  // admin, hostel and teaching-block glass, context-building windows). Railings,
  // tank ribs, portraits, furniture and metalwork in similar tones are not on
  // the list. Panes glow only on vertical faces whose centre is at least 1 m up.
  // The match runs per vertex, at night only, after the cheap face and height
  // tests; the colour is constant over a part, so fragments only read the result.
  // About 58% light, chosen by a hash of the pane's position so it is stable.
  const nightWindows = {value: 0}
  const windowGlass = {value: nightGlass.map(hex => new THREE.Color(hex))}
  material.onBeforeCompile = shader => {
    shader.uniforms.nightWindows = nightWindows
    shader.uniforms.windowGlass = windowGlass
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float nightWindows;
        uniform vec3 windowGlass[${nightGlass.length}];
        varying float vWindowSeed;
        varying float vGlass;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWindowSeed = 1.0;
        vGlass = 0.0;
        #if defined(USE_INSTANCING) && defined(USE_INSTANCING_COLOR)
          if (nightWindows > 0.001 && instanceMatrix[3].y >= 1.0 && abs(normal.y) < 0.5) {
            vec3 cell = floor(instanceMatrix[3].xyz * 1.7);
            vWindowSeed = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
            for (int i = 0; i < ${nightGlass.length}; i++) {
              if (distance(vColor, windowGlass[i]) < 0.002) { vGlass = 1.0; break; }
            }
          }
        #endif`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float nightWindows;
        varying float vWindowSeed;
        varying float vGlass;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vGlass > 0.5) {
          float lit = step(vWindowSeed, 0.58) * (0.7 + 0.3 * fract(vWindowSeed * 7.31));
          totalEmissiveRadiance += nightWindows * lit * vec3(1.0, 0.72, 0.42) * 0.8;
        }`)
  }
  const panelMap = photovoltaicTexture()
  const panelMaterial = new THREE.MeshLambertMaterial({map: panelMap})
  const leafMaterial = new THREE.MeshLambertMaterial({side: THREE.DoubleSide})
  const concreteMap = new THREE.TextureLoader().load(new URL('../data/media/weathered-concrete.webp', import.meta.url).href, onTextureLoad)
  concreteMap.wrapS = concreteMap.wrapT = THREE.RepeatWrapping
  concreteMap.colorSpace = THREE.SRGBColorSpace
  concreteMap.anisotropy = 4
  const concreteMaterial = new THREE.MeshLambertMaterial({map: concreteMap})
  const brickMap = new THREE.TextureLoader().load(new URL('../data/media/brick-wall.webp', import.meta.url).href, onTextureLoad)
  brickMap.wrapS = brickMap.wrapT = THREE.RepeatWrapping
  brickMap.colorSpace = THREE.SRGBColorSpace
  const masonry = new THREE.MeshLambertMaterial({map:brickMap})
  const surfaces = {brick: masonry, pvModule: panelMaterial, palmFrond: leafMaterial, roofFinish: concreteMaterial}
  for (const band of terraceBands) if (band.weathered) surfaces[band.name] = concreteMaterial
  const canopyGlass = new THREE.MeshLambertMaterial({color:0xffffff,transparent:true,opacity:.34,depthWrite:false,side:THREE.DoubleSide})
  masonry.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_INSTANCING
        float sideWidth = abs(normal.x) > 0.5 ? length(instanceMatrix[2].xyz) : length(instanceMatrix[0].xyz);
        float sideHeight = abs(normal.y) > 0.5 ? length(instanceMatrix[2].xyz) : length(instanceMatrix[1].xyz);
        vMapUv *= vec2(sideWidth,sideHeight) * 0.35;
      #endif`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `vec4 masonryTex = texture2D(map, vMapUv);
      diffuseColor.rgb *= mix(vec3(1.0), masonryTex.rgb * 1.5, 0.52);`)
  }
  const parts = modelParts()
  const { batches, ...operations } = parts
  const meshes = []
  const ownerMeshes = []
  // Heavy batches are split into square cells so the renderer can skip cells
  // outside the view (each cell mesh gets its own bounding sphere), and Walk mode
  // can drop distant ones. Light batches stay whole: splitting them would only
  // add draw calls. Every cell keeps its batch's layer, shape, cover and owners.
  const cellSize = 160, splitAbove = 1200
  // Thin parts (frames, sills, bands, kerb stripes: second-largest side under
  // 25 cm) go in their own cell meshes, so Walk mode can stop drawing them where
  // they would be under a pixel wide and lost in the haze.
  const thin = e => [Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])].sort((a, b) => a - b)[1] < .25
  // Their cells are half the size, so the shorter range trims them closely.
  const cellKey = matrix => {
    const e = matrix.elements, detail = thin(e), size = detail ? cellSize / 2 : cellSize
    return Math.floor(e[12] / size) + ',' + Math.floor(e[14] / size) + (detail ? ':detail' : '')
  }
  function finish() {
    const tint = new THREE.Color()
    for (const {layer,shape,walkCover,instances} of batches.values()) {
      const groups = new Map()
      if (instances.length > splitAbove) {
        for (const instance of instances) {
          const key = cellKey(instance[0])
          if (!groups.has(key)) groups.set(key, [])
          groups.get(key).push(instance)
        }
      } else groups.set(null, instances)
      for (const [cell, members] of groups) {
        const geometry = geometries[{brick:'box',canopyGlass:'box',stair:'box'}[shape] || shape]
        const glass = shape==='canopyGlass'
        const mesh = new THREE.InstancedMesh(geometry,glass ? canopyGlass : surfaces[shape] || material,members.length)
        mesh.userData.layer=layer
        mesh.userData.shape=shape
        if(walkCover)mesh.userData.walkCover=walkCover
        mesh.userData.owners=[]
        mesh.castShadow=!glass && (layer==='trees'||layer==='buildings'||layer==='furniture')
        mesh.receiveShadow=true
        members.forEach(([matrix,color,id],index)=>{
          mesh.setMatrixAt(index,matrix)
          mesh.setColorAt(index,tint.set(color))
          mesh.userData.owners.push(id)
        })
        if (cell !== null) {
          // Bounds per cell, for frustum and distance culling.
          mesh.computeBoundingSphere()
          mesh.computeBoundingBox()
          mesh.userData.cell = cell
          if (cell.endsWith(':detail')) mesh.userData.detail = true
        }
        scene.add(mesh)
        meshes.push(mesh)
        if(mesh.userData.owners.some(Boolean)) ownerMeshes.push(mesh)
      }
    }
    batches.clear()
  }
  function dispose() {
    meshes.forEach(mesh=>{scene.remove(mesh);mesh.dispose()})
    Object.values(geometries).forEach(g=>g.dispose())
    material.dispose(); masonry.dispose(); canopyGlass.dispose(); brickMap.dispose()
    panelMaterial.dispose(); panelMap.dispose(); leafMaterial.dispose()
    concreteMaterial.dispose(); concreteMap.dispose()
  }
  /** 0 by day, 1 at night: how strongly lit windows glow (see the material above). */
  const setNightWindows = value => { nightWindows.value = value }
  return {...operations,finish,meshes,ownerMeshes,dispose,setNightWindows}
}

export function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
}
