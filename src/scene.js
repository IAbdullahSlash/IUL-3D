import * as THREE from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {modelKit} from './model-kit.js'
import {academicBuilding,gate,mosque} from './architecture.js'
import {landscape} from './landscape.js'
import {createActors} from './actors.js'
import {places,paths} from './places.js'

const byId=new Map(places.map(p=>[p.id,p]))
const homeYaw=.37, homePitch=Math.PI*.258
const distance=820
export function createCampusScene(host,{onCameraChange=()=>{},onSelect=()=>{}}={}) {
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65))
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=THREE.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  renderer.outputColorSpace=THREE.SRGBColorSpace
  renderer.setClearColor('#ccd4bc')
  host.appendChild(renderer.domElement)
  renderer.domElement.style.cssText='display:block;width:100%;height:100%;touch-action:none;'
  renderer.domElement.setAttribute('aria-label','Interactive 3D campus map')
  const world=new THREE.Scene()
  world.fog=new THREE.Fog('#d4dac7',950,1800)
  const camera=new THREE.OrthographicCamera(-220,220,160,-160,80,1700)
  const controls=new OrbitControls(camera,renderer.domElement)
  controls.enableDamping=false
  controls.enablePan=true
  controls.screenSpacePanning=false
  controls.minPolarAngle=.003
  controls.maxPolarAngle=Math.PI*.445
  controls.minZoom=.58;controls.maxZoom=14
  controls.rotateSpeed=.52;controls.zoomSpeed=.86;controls.panSpeed=.87
  const hemi=new THREE.HemisphereLight(0xf3f7ff,0xbdc9c1,1.64)
  const sun=new THREE.DirectionalLight(0xfffcf8,2.30)
  sun.position.set(-180,310,-170)
  sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  Object.assign(sun.shadow.camera,{left:-320,right:320,top:290,bottom:-290,near:1,far:820})
  sun.shadow.normalBias=.26;sun.shadow.bias=-.00036
  world.add(hemi,sun,sun.target)
  let dirty=true
  const markDirty=()=>{dirty=true}
  const kit=modelKit(world,markDirty)
  const releaseLandscape=landscape(kit,world,places,paths)
  places.forEach((p,i)=>{
    kit.transformPlace(p)
    if(p.kind==='gate'||p.id.startsWith('gate'))gate(kit,p)
    else if(p.id==='mosque')mosque(kit,p)
    else if(!['parking','ground','garden','courts','spot'].includes(p.kind)&&!['ground','garden','parking'].includes(p.id))academicBuilding(kit,p,i)
    kit.transformPlace(null)
  })
  kit.finish()
  const actors=createActors(world,{places,paths})
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2()
  const coords=new THREE.Vector3(),offset=new THREE.Vector3()
  const homeCenter=new THREE.Vector3()
  let view='3d', selected=null, modeZoom=1, frame=0, previous=0, width=1,height=1, initial=true
  let movement=null,route=null,routeEnabled=true
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)')
  reducedMotion.addEventListener('change',markDirty)
  const center=new THREE.Vector3()
  const pose=(target,yaw,pitch,zoom)=>{
    controls.target.copy(target)
    camera.position.copy(target).add(offset.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(distance))
    camera.zoom=THREE.MathUtils.clamp(zoom,controls.minZoom,controls.maxZoom)
    camera.updateProjectionMatrix();controls.update();camera.updateMatrixWorld()
  }
  function cameraState(){
    const dir=camera.position.clone().sub(controls.target)
    return {yaw:Math.atan2(dir.x,dir.z),pitch:Math.asin(dir.y/dir.length()),zoom:camera.zoom}
  }
  function report(){
    dirty=true
    const {yaw}=cameraState()
    onCameraChange({heading:(360-THREE.MathUtils.radToDeg(yaw)+360)%360,view})
  }
  function fit(){
    // Fit the campus in its current viewport aspect, including rotated footprints.
    const dots=[]
    for(const p of places) for(const signX of [-1,1])for(const signZ of [-1,1]){
      const a=p.rotation||0,dx=signX*p.w/2,dz=signZ*p.d/2
      dots.push([p.x+dx*Math.cos(a)+dz*Math.sin(a),p.z+dz*Math.cos(a)-dx*Math.sin(a),p.h||0])
    }
    const yaw=view==='plan'?0:homeYaw, pitch=view==='plan'?Math.PI/2-.004:homePitch
    const right=x=>Math.cos(yaw)*x[0]-Math.sin(yaw)*x[1]
    const up=x=>-(Math.sin(yaw)*x[0]+Math.cos(yaw)*x[1])*Math.sin(pitch)+x[2]*Math.cos(pitch)*.42
    const hx=dots.map(right),hy=dots.map(up)
    const lx=Math.min(...hx),rx=Math.max(...hx),ly=Math.min(...hy),ry=Math.max(...hy)
    const flat=(ry+ly)*-.5/Math.sin(pitch),horizontal=(rx+lx)/2
    homeCenter.set(horizontal*Math.cos(yaw)+flat*Math.sin(yaw),0,flat*Math.cos(yaw)-horizontal*Math.sin(yaw))
    const span=Math.max((rx-lx)*1.085*height/width,(ry-ly)*1.11)
    camera.top=span/2;camera.bottom=-span/2;camera.right=span*width/height/2;camera.left=-camera.right
    camera.updateProjectionMatrix()
  }
  function requestPose(target,yaw,pitch,zoom,instant=false){
    const state=cameraState()
    if(instant||window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      movement=null;pose(target,yaw,pitch,zoom);report();return
    }
    movement={start:performance.now(),startTarget:controls.target.clone(),target:target.clone(),from:state,yaw,pitch,zoom}
  }
  function resize(){
    width=Math.max(1,host.clientWidth); height=Math.max(1,host.clientHeight)
    renderer.setSize(width,height,false);fit()
    if(initial||!selected) {
      pose(homeCenter,view==='plan'?0:homeYaw,view==='plan'?Math.PI/2-.004:homePitch,modeZoom)
      initial=false
    }
    report()
  }
  const ro=new ResizeObserver(resize)
  ro.observe(host)
  const updateCamera=()=>{modeZoom=camera.zoom;report()}
  controls.addEventListener('change',updateCamera)
  controls.addEventListener('start',()=>{movement=null})
  function animate(t){
    frame=requestAnimationFrame(animate)
    if(document.hidden){previous=t;return}
    if(!movement && !dirty && (reducedMotion.matches || t-previous<1000/30))return
    if(movement){
      const m=movement, progress=THREE.MathUtils.clamp((t-m.start)/510,0,1),ease=1-(1-progress)**3
      const shortest=THREE.MathUtils.euclideanModulo(m.yaw-m.from.yaw+Math.PI,Math.PI*2)-Math.PI
      center.copy(m.startTarget).lerp(m.target,ease)
      pose(center,m.from.yaw+shortest*ease,THREE.MathUtils.lerp(m.from.pitch,m.pitch,ease),THREE.MathUtils.lerp(m.from.zoom,m.zoom,ease))
      if(progress===1)movement=null
    }
    if(!reducedMotion.matches)actors.update(Math.min(.10,(t-previous)/1000))
    previous=t;dirty=false
    renderer.render(world,camera)
  }
  let down=null
  const start=e=>{down={x:e.clientX,y:e.clientY,time:performance.now()}}
  function pick(e) {
    if(!down||e.button!==0||Math.hypot(e.clientX-down.x,e.clientY-down.y)>5||performance.now()-down.time>600){down=null;return}
    down=null
    const rect=renderer.domElement.getBoundingClientRect()
    pointer.set(2*(e.clientX-rect.left)/width-1,1-2*(e.clientY-rect.top)/height)
    raycaster.setFromCamera(pointer,camera)
    const hits=raycaster.intersectObjects(kit.ownerMeshes.filter(m=>m.visible),false)
    for(const hit of hits){
      const id=hit.object.userData.owners[hit.instanceId]
      if(id){onSelect(id);return}
    }
  }
  renderer.domElement.addEventListener('pointerdown',start)
  renderer.domElement.addEventListener('pointerup',pick)
  function clearRoute(){
    if(!route)return
    world.remove(route);route.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
    route=null
  }
  function setRoute(points){
    dirty=true
    clearRoute()
    if(!points?.length)return
    route=new THREE.Group();route.name='Walking route'
    const tint=new THREE.MeshBasicMaterial({color:'#00836e',depthTest:false})
    for(let i=0;i<points.length;i++){
      const [x,z]=points[i]
      if(i>0){
        const [px,pz]=points[i-1],dx=x-px,dz=z-pz
        const line=new THREE.Mesh(new THREE.BoxGeometry(1.65,.14,Math.hypot(dx,dz)),tint)
        line.position.set((x+px)/2,.50,(z+pz)/2);line.rotation.y=Math.atan2(dx,dz);line.renderOrder=5;route.add(line)
      }
      const dot=new THREE.Mesh(new THREE.CylinderGeometry(i===0||i===points.length-1?2:.825,i===0||i===points.length-1?2:.825,.23,20),tint)
      dot.position.set(x,.51,z);dot.renderOrder=5;route.add(dot)
    }
    route.visible=routeEnabled;world.add(route)
  }
  resize();frame=requestAnimationFrame(animate)
  return {
    model:world,
    focus(id){
      const p=byId.get(id)
      if(!p)return
      selected=id
      const s=cameraState(),target=new THREE.Vector3(p.x,Math.max(0,p.h*.20),p.z)
      const available=Math.min(camera.top*2,camera.right*2)
      requestPose(target,s.yaw,s.pitch,THREE.MathUtils.clamp(available/(Math.max(p.w,p.d)*1.8+19),1.45,5.5))
    },
    overview(){
      selected=null;fit()
      requestPose(homeCenter,view==='plan'?0:homeYaw,view==='plan'?Math.PI/2-.004:homePitch,1)
    },
    zoom(delta){const s=cameraState();requestPose(controls.target,s.yaw,s.pitch,THREE.MathUtils.clamp((movement?.zoom??s.zoom)*1.24**delta,.58,14))},
    north(){const s=cameraState();requestPose(controls.target,0,s.pitch,s.zoom)},
    rotate(delta){const s=cameraState();requestPose(controls.target,(movement?.yaw??s.yaw)+delta,s.pitch,s.zoom)},
    setView(next){
      view=next==='plan'?'plan':'3d';controls.enableRotate=view!=='plan';controls.mouseButtons.LEFT=view==='plan'?THREE.MOUSE.PAN:THREE.MOUSE.ROTATE;fit()
      requestPose(selected?controls.target:homeCenter,view==='plan'?0:homeYaw,view==='plan'?Math.PI/2-.004:homePitch,camera.zoom)
    },
    setLayer(key,enabled){
      dirty=true
      if(key==='students'||key==='traffic'){actors.setLayer(key,enabled);return}
      if(key==='routes'){routeEnabled=enabled;if(route)route.visible=enabled;return}
      kit.meshes.filter(m=>m.userData.layer===key).forEach(m=>{m.visible=enabled})
      renderer.shadowMap.needsUpdate=true
    },
    project(id){
      const p=byId.get(id)
      if(!p)return {x:0,y:0,visible:false}
      coords.set(p.x,Math.max(.6,p.h+1.2),p.z).project(camera)
      return {x:(coords.x+1)*.5*width,y:(1-coords.y)*.5*height,visible:Math.abs(coords.x)<=1&&Math.abs(coords.y)<=1&&coords.z>=-1&&coords.z<=1}
    },
    setRoute,
    dispose(){
      cancelAnimationFrame(frame);ro.disconnect()
      reducedMotion.removeEventListener('change',markDirty)
      renderer.domElement.removeEventListener('pointerdown',start)
      renderer.domElement.removeEventListener('pointerup',pick)
      controls.dispose();actors.dispose();clearRoute();releaseLandscape();kit.dispose()
      sun.shadow.dispose();renderer.dispose();renderer.domElement.remove()
    }
  }
}
