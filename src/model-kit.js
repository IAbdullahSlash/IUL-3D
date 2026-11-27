import * as THREE from 'three'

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

// Share the geometry of repeated façade panels, trees and street furniture.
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
  const geometries = {
    pointedOpening: new THREE.ExtrudeGeometry(arch,{depth:1,bevelEnabled:false,curveSegments:6}).translate(0,0,-.5),
    box: new THREE.BoxGeometry(1, 1, 1),
    cylinder: new THREE.CylinderGeometry(.5, .5, 1, 16),
    round: new THREE.CylinderGeometry(.5, .5, 1, 48),
    cone: new THREE.ConeGeometry(.5, 1, 8),
    crown: new THREE.IcosahedronGeometry(.5, 1),
    bush: new THREE.DodecahedronGeometry(.5),
    vault: new THREE.CylinderGeometry(.5,.5,1,24,1,false,Math.PI/2,Math.PI).rotateX(Math.PI/2),
    dome: new THREE.SphereGeometry(.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
  }
  const material = new THREE.MeshLambertMaterial({color: 0xffffff, flatShading: true})
  const brickMap = new THREE.TextureLoader().load(new URL('../data/media/brick-wall.webp', import.meta.url).href, onTextureLoad)
  brickMap.wrapS = brickMap.wrapT = THREE.RepeatWrapping
  brickMap.colorSpace = THREE.SRGBColorSpace
  const masonry = new THREE.MeshLambertMaterial({map:brickMap})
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
  const transform = new THREE.Object3D()
  const batches = new Map()
  const meshes = []
  const ownerMeshes = []
  let placeTransform = null
  let owner = null
  let layer = 'terrain'
  function part(shape, x, y, z, w, h, d, color, yaw = 0, pitch = 0, roll = 0) {
    if (w <= 0 || h <= 0 || d <= 0) return
    const key = layer + '/' + shape
    if (!batches.has(key)) batches.set(key, {layer, shape, instances: []})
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
  function finish() {
    const tint = new THREE.Color()
    for (const {layer,shape,instances} of batches.values()) {
      const geometry = geometries[{brick:'box',canopyGlass:'box',skylight:'vault'}[shape] || shape]
      const glass = shape==='skylight' || shape==='canopyGlass'
      const mesh = new THREE.InstancedMesh(geometry,glass ? canopyGlass : shape==='brick' ? masonry : material,instances.length)
      mesh.userData.layer=layer
      mesh.userData.owners=[]
      mesh.castShadow=!glass && (layer==='trees'||layer==='buildings'||layer==='furniture')
      mesh.receiveShadow=true
      instances.forEach(([matrix,color,id],index)=>{
        mesh.setMatrixAt(index,matrix)
        mesh.setColorAt(index,tint.set(color))
        mesh.userData.owners.push(id)
      })
      scene.add(mesh)
      meshes.push(mesh)
      if(mesh.userData.owners.some(Boolean)) ownerMeshes.push(mesh)
    }
    batches.clear()
  }
  function dispose() {
    meshes.forEach(mesh=>{scene.remove(mesh);mesh.dispose()})
    Object.values(geometries).forEach(g=>g.dispose())
    material.dispose(); masonry.dispose(); canopyGlass.dispose(); brickMap.dispose()
  }
  return {box,part,cylinder,strip,oval,finish,meshes,ownerMeshes,dispose,
    transformPlace(value){placeTransform=value},owner(value){owner=value},layer(value){layer=value}}
}

export function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
}
