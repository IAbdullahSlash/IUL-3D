import * as THREE from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {modelKit} from './model-kit.js'
import {createBuildingView} from './building-view.js'
import {gateTwoStations} from './architecture.js'
import {assembleCampus} from './campus-model.js'
import {createActors,createWalkAvatar} from './actors.js'
import {places,doorStretchStart} from './places.js'
import {campusPaths as paths,siteGroundY,siteOutline} from './campus-site.js'
import {addCampusSigns, facadeViews, localPosition} from './campus-signs.js'
import {setWalkSolid,walkSpaceFromScene} from './walk-space.js'
import {createWalkingView} from './walking.js'
import {createWalkSignposts} from './walk-signposts.js'
import {walkedFraction} from './walk-guidance.js'
import {routePieces} from './route-pieces.js'
import {createWalkAtmosphere} from './walk-atmosphere.js'
import {createBikeNotice,createWalkAudio} from './walk-audio.js'
import {createWalkTiming} from './walk-timing.js'
import {createWalkQuality,initialWalkQuality,qualityProfile,renderPixelRatio} from './walk-quality.js'
import {replayBearing,replayPoint} from './walk-viewpoints.js'
import {walkInteriorAt} from './walk-travel.js'
import {createFrameMetrics,createWalkDebug} from './walk-debug.js'
import {angleDelta} from './walk-motion.js'
import {createBlockBInteriorWorld} from './interior-world.js'
import {chooseRoomEntrance} from './block-b-navigation.js'
import {createWorldTransition} from './world-transition.js'
import {createWalkSession} from './walk-session.js'
import {createContactShadows,nearestFigures} from './walk-shadows.js'
import {campusNpcs} from './campus-npcs.js'
import {createNpcPresenter,createNpcSimulation} from './walk-npcs.js'
import {createInteractionFocus,selectInteractable} from './walk-interactions.js'
import {createEscortTalk} from './walk-escort.js'
import {seatFromAnchor} from './walk-seats.js'
import {planWalkPath,routeToApproach} from './walk-navigation.js'
import {characterIds,characterPack,walkOutfits} from './character-pack.js'
import {createAnimatedCharacter,loadCharacterPack,loadFigureLooks} from './walk-character.js'
import {createCrowdCharacters} from './crowd-characters.js'
import {createWalkRenderer,selectVisibleCells} from './walk-world-budget.js'
import {indoorStops,planIndoorStop} from './indoor-stops.js'

const byId=new Map(places.map(p=>[p.id,p]))
const homeYaw=.37, homePitch=Math.PI*.258
const distance=820
const overviewNear=80

function direction(yaw,pitch) {
  return new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
}

function walkEntry(place, points) {
  const origin = points?.[0] ?? place.entrance
  if (points?.length > 1) {
    const next = points.find(p => Math.hypot(p[0] - origin[0], p[1] - origin[1]) > 0.1)
    if (next) {
      const dx = next[0] - origin[0], dz = next[1] - origin[1]
      const t = Math.min(0.7, 2.1 / Math.hypot(dx, dz))
      return { point: [origin[0] + dx * t, origin[1] + dz * t], yaw: Math.atan2(dx, -dz) }
    }
  }
  if (place.kind === 'gate') {
    const lane = place.id === 'gate-2' ? gateTwoStations().mainCenter : 0
    const start = localPosition(place, lane, 0, -5.5)
    return { point: [start.x, start.z], yaw: Math.PI - place.rotation }
  }
  if (place.kind === 'ground') {
    const dx = place.x - origin[0], dz = place.z - origin[1]
    return { point: [origin[0] + 0.25 * dx, origin[1] + 0.25 * dz], yaw: Math.atan2(dx, -dz) }
  }
  const approach = paths.find(p => p.kind === 'walk' && p.name === `${place.shortName} approach`)
  // Block A's approach stops at the court: start near its door, not by the avenue.
  const nearDoor = doorStretchStart(place)
  if (nearDoor) return nearDoor
  if (approach?.points.length > 2) {
    const point = approach.points.at(-2)
    return { point, yaw: Math.atan2(origin[0] - point[0], point[1] - origin[1]) }
  }
  const front = approach?.points[0] ?? origin
  const dx = front[0] - origin[0], dz = front[1] - origin[1]
  const length = Math.hypot(dx, dz)
  const facade = facadeViews[place.id]
  // A short approach starts on its pavement, inside the roadside curb.
  if (facade && (length >= 6 || !approach)) {
    const building = byId.get(facade.building ?? place.id)
    const c = Math.cos(building.rotation), s = Math.sin(building.rotation)
    const dx = origin[0] - building.x, dz = origin[1] - building.z
    const x = c * dx - s * dz, z = s * dx + c * dz
    const alongSide = Math.abs(x) > Math.abs(z)
    const nx = alongSide ? c * Math.sign(x) : s * Math.sign(z)
    const nz = alongSide ? -s * Math.sign(x) : c * Math.sign(z)
    const offset = length ? THREE.MathUtils.clamp(length, 6, 10) : 10
    return { point: [origin[0] + offset * nx, origin[1] + offset * nz], yaw: Math.atan2(-nx, nz) }
  }
  const t = length ? Math.min(1, 8 / length) : 0
  const point = [origin[0] + dx * t, origin[1] + dz * t]
  return { point, yaw: length > 0.75 ? Math.atan2(-dx, dz) : Math.atan2(place.x - point[0], point[1] - place.z) }
}

export function createCampusScene(host,{onCameraChange=()=>{},onSelect=()=>{},onWalkAt,onWalkPosition=()=>{},onWalkInspect,onWalkInteract=()=>{},onWalkTalk,onWalkUnlock,onAutoStatus=()=>{},onNpcSpeech=()=>{},onBikeNotice=()=>false,onGyroStatus,onWalkChange=()=>{},onWorldChange=()=>{},onFirstFrame=()=>{},joystick}={}) {
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})
  const touchDevice=window.matchMedia('(any-pointer: coarse)').matches || navigator.maxTouchPoints>0
  const initialLevel=initialWalkQuality({touch:touchDevice,memory:navigator.deviceMemory,cores:navigator.hardwareConcurrency})
  const quality=createWalkQuality({initialLevel})
  let qualityMode='auto'
  const graphics=()=>qualityProfile(qualityMode,quality.level)
  const timing=createWalkTiming(undefined,()=>performance.memory?.usedJSHeapSize)
  const pixelRatio=()=>Math.max(.25,quality.scale*renderPixelRatio(graphics(),window.devicePixelRatio||1,host.clientWidth||1,host.clientHeight||1))
  renderer.setPixelRatio(pixelRatio())
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=graphics().level===0 ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  renderer.outputColorSpace=THREE.SRGBColorSpace
  renderer.setClearColor('#ccd4bc')
  host.appendChild(renderer.domElement)
  renderer.domElement.style.cssText='display:block;width:100%;height:100%;touch-action:none;'
  renderer.domElement.setAttribute('aria-label','Interactive 3D campus map')
  const world=new THREE.Scene()
  world.fog=new THREE.Fog('#d4dac7',950,1800)
  const camera=new THREE.OrthographicCamera(-220,220,160,-160,overviewNear,1700)
  const controls=new OrbitControls(camera,renderer.domElement)
  controls.enableDamping=false
  controls.enablePan=true
  controls.screenSpacePanning=false
  controls.minPolarAngle=.003
  controls.maxPolarAngle=Math.PI*.445
  controls.minZoom=.58;controls.maxZoom=24
  // Camera zoom the route line was last sized for (0: size it again).
  let routeZoom=0
  controls.rotateSpeed=.52;controls.zoomSpeed=.86;controls.panSpeed=.87
  const hemi=new THREE.HemisphereLight(0xf3f7ff,0xbdc9c1,1.64)
  const sun=new THREE.DirectionalLight(0xfffcf8,2.30)
  // Fit the shadow frustum to the site, which now reaches the residential quarter.
  const siteX=siteOutline.map(p=>p[0]),siteZ=siteOutline.map(p=>p[1])
  const siteCenter=new THREE.Vector3((Math.min(...siteX)+Math.max(...siteX))/2,0,(Math.min(...siteZ)+Math.max(...siteZ))/2)
  const siteRadius=Math.max(...siteOutline.map(([x,z])=>Math.hypot(x-siteCenter.x,z-siteCenter.z)))+12
  sun.position.copy(siteCenter).add(new THREE.Vector3(-180,310,-170))
  sun.target.position.copy(siteCenter)
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(Math.min(siteRadius>380?4096:2048,graphics().shadowSize))
  Object.assign(sun.shadow.camera,{left:-siteRadius,right:siteRadius,top:siteRadius,bottom:-siteRadius,near:1,far:820})
  sun.shadow.normalBias=.26;sun.shadow.bias=-.00036
  world.add(hemi,sun,sun.target)
  let dirty=true
  const markDirty=()=>{dirty=true}
  const kit=modelKit(world,markDirty)
  const grounds=assembleCampus(kit,world)
  kit.finish()
  const renderCampusWalk=createWalkRenderer(renderer,world,kit.meshes)
  // Building signs draw dozens of canvas textures. They follow the first frame.
  let signage={boards:[],dispose(){}}
  const actors=createActors(world,{places,paths})
  actors.setStudentPopulation(graphics().students)
  // The crowd and distant NPCs switch from box figures to student figures
  // (crowd-figures.js) once those load; nearby students animate in Walk mode.
  // The download starts now; the swap waits for the first frame, so it never
  // disposes materials the first shader compile is still using.
  let figureLooks=null, crowdCharacters=null
  const figureLooksLoading=loadFigureLooks()
  function useFigureLooks(){
    figureLooksLoading.then(looks=>{
      if(!looks||disposed)return
      figureLooks=looks
      actors.useFigureLooks(looks,characterPack.crowd)
      npcView?.useFigureLooks(looks)
      markDirty()
    })
  }
  const walkTargetGroup=new THREE.Group()
  walkTargetGroup.userData.excludeFromExport=true
  const walkTarget=new THREE.Mesh(new THREE.RingGeometry(.29,.44,30).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({color:'#a6f2d3',side:THREE.DoubleSide,depthWrite:false}))
  walkTarget.name='Walk tap target'
  walkTarget.visible=false
  walkTargetGroup.add(walkTarget)
  world.add(walkTargetGroup)
  const pickingMeshes=kit.meshes.filter(mesh=>['terrain','buildings','furniture'].includes(mesh.userData.layer))
  pickingMeshes.push(world.getObjectByName('Campus site'))
  const hitNormal=new THREE.Vector3(), hitMatrix=new THREE.Matrix4(), normalMatrix=new THREE.Matrix3()
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2()
  const groundPlane=new THREE.Plane(new THREE.Vector3(0,1,0),-siteGroundY)
  const coords=new THREE.Vector3()
  const homeCenter=new THREE.Vector3()
  let view='3d', selected=null, modeZoom=1, frame=0, previous=0, width=1,height=1
  let mapWidth=0,mapHeight=0
  let movement=null,route=null,routeEnabled=true,buildingView=null
  const atmosphere=createWalkAtmosphere({world,renderer,sun,hemi,siteCenter,siteRadius,
    fixtures:kit.lightFixtures,invalidate:markDirty,setNightWindows:kit.setNightWindows})
  const contactShadows=createContactShadows(world)
  const tierEffects=()=>{
    atmosphere.setLampBudget(graphics().lamps)
    contactShadows.setLimit(graphics().contactShadows)
  }
  tierEffects()
  const walkAudio=createWalkAudio(paths,byId.get('cafeteria'))
  const bikeNotice=createBikeNotice()
  const walkSigns=createWalkSignposts(world,places)
  let walkDestination=null, walkFlight=null, replay=null, activeCover=null
  const session=createWalkSession()
  // Walk-mode distance culling of campus cells: re-evaluated after moving 8 m,
  // and lifted whenever another camera (flight, preview, replay) or the map draws.
  let cullX, cullZ, cullingOn=false
  function cullCells(pose){
    if(!pose){
      if(cullingOn){selectVisibleCells(kit.meshes,null,0);cullingOn=false;cullX=undefined}
      return
    }
    if(cullingOn && cullX!==undefined && Math.hypot(pose.x-cullX,pose.z-cullZ)<8)return
    cullX=pose.x;cullZ=pose.z;cullingOn=true
    selectVisibleCells(kit.meshes,pose,graphics().drawRange,graphics().detailRange)
  }
  let walkAvatar=null, charactersRequested=false, disposed=false
  let characterModels=null, outfit=characterPack.player
  function attachPlayer(player,id){
    const host=activeWorld==='block-b' && blockBInterior.scene ? blockBInterior.scene : world
    player.group.userData.outfit=id
    player.group.visible=false
    host.add(player.group)
    walkAvatar.useCharacter(player)
    outfit=id
    markDirty()
  }
  function setWalkOutfit(id){
    if(!walkOutfits.some(option=>option.id===id))return false
    if(id===outfit)return true
    const model=characterModels?.get(id)
    if(!model || !walkAvatar || disposed)return false
    attachPlayer(createAnimatedCharacter(model,{name:'Walk character'}),id)
    return true
  }
  // Animated characters load after the first walk starts; until then, and if
  // they fail, the procedural figures stay. Shaders compile before they show.
  function loadCharacters(){
    if(charactersRequested)return
    charactersRequested=true
    loadCharacterPack([...characterIds,...characterPack.crowd]).then(async models=>{
      if(disposed)return
      crowdCharacters=createCrowdCharacters(world,models,{limit:()=>graphics().animatedCrowd,groundAt:(x,z)=>walking.groundHeight([x,z])})
      const make=(id,name)=>models.get(id) ? createAnimatedCharacter(models.get(id),{name}) : null
      const player=make(characterPack.player,'Walk character')
      const byNpc=new Map()
      for(const npc of npcSim?.npcs ?? []){
        const character=make(characterPack.npcs[npc.id],`NPC ${npc.name}`)
        if(character)byNpc.set(npc,character)
      }
      // compileAsync takes `world` as the scene they will join (for its lights),
      // so the group is never drawn at the origin while shaders compile.
      const warm=new THREE.Group()
      for(const character of [player,...byNpc.values()].filter(Boolean))warm.add(character.group)
      await renderer.compileAsync(warm,walking.camera,world).catch(()=>{})
      for(const character of [player,...byNpc.values()].filter(Boolean))warm.remove(character.group)
      if(disposed){for(const character of [player,...byNpc.values()])character?.dispose();crowdCharacters?.dispose();return}
      // A walk that is already inside Block B gets its character there.
      characterModels=models
      if(player)attachPlayer(player,characterPack.player)
      npcView?.attachCharacters(byNpc,()=>graphics().animatedNpcs)
      markDirty()
    })
  }
  // Campus NPCs appear on the first walk, once the walk space can place them.
  let npcSim=null, npcView=null, interactable=null, conversationId=null, npcChase=null, preview=null
  let nearStudents=[], nearNext=0
  const seats=kit.anchors.filter(anchor=>anchor.kind==='seat').map((anchor,i)=>seatFromAnchor(anchor,'seat-'+i))
  const focusTarget=createInteractionFocus()
  const seatTargets=seats.map(seat=>({...seat,y:seat.seatHeight-.6,kind:'seat',seat}))
  function ensureNpcs(){
    if(npcSim)return
    // A shared link can start the visitor inside Block B. The cast always
    // lives outdoors, so its stops and floor heights use campus coordinates.
    const campus=walking.campusSpace
    npcSim=createNpcSimulation(campusNpcs,{snap:point=>campus.spawn(point,3),
      space:campus,trafficNear:pose=>actors.obstaclesNear(pose),
      groundAt:(x,z,y)=>campus.supportAt(x,z,y)?.y ?? campus.spawn([x,z],0)?.y,
      plan:(from,to)=>planWalkPath(from,{point:to},(target,start)=>walking.canReach(target,start))?.points ?? null,
      canPair:(npc,spot,ahead,walker)=>{
        const crowd=[...actors.obstaclesNear(walker),...npcSim.obstaclesNear(walker)]
        return campus.clearPassage(npc,[spot,ahead],crowd) && campus.clearPassage(walker,[spot],crowd)
      },
      snapBehind:spotBehind})
    npcView=createNpcPresenter(world,npcSim,{canSee:(a,b)=>walking.canSee(a,b)})
    if(figureLooks)npcView.useFigureLooks(figureLooks)
  }
  // A spot on the walker's own floor about two metres behind them (or beside
  // them), for a companion catching up.
  function spotBehind(pose){
    const fx=Math.sin(pose.heading), fz=-Math.cos(pose.heading)
    for(const [back,side] of [[2,0],[1.6,1],[1.6,-1],[2.8,0],[1,1.4],[1,-1.4]]){
      const spot=walking.supportNear([pose.x-fx*back-fz*side,pose.z-fz*back+fx*side],pose.y)
      if(spot && walking.reachesAtHeight([spot.x,spot.z],spot.y))return spot
    }
    return null
  }
  // What a guide or companion says on the way (walk-escort.js).
  const escortTalk=createEscortTalk(places)
  function updateEscortTalk(dt){
    for(const {type,npc} of npcSim.drainEvents()){
      // The route session announces arrival when the walker reaches the
      // destination. A faster guide getting there first is not an arrival.
      if(type==='gave-up')onAutoStatus(`${npc.name} waited a while, then headed back.`)
      if(type==='home' && escortTalk.speaker===npc)escortTalk.end()
    }
    const npc=npcSim.escort
    // No remarks while you are talking to someone.
    if(conversationId)return
    if(!npc){escortTalk.end();return}
    const line=escortTalk.update(npc,dt)
    if(line)onNpcSpeech({id:npc.id,name:npc.name,line})
  }
  const standing={kind:'stand',id:'stand'}
  // The walker can talk to an NPC ahead, sit on a bench in reach, or stand up.
  function inReach(pose,target){
    const seat=target.seat
    const eye={x:pose.x,y:pose.y+1.5,z:pose.z}
    const aim={x:target.x,y:target.y+(seat ? 1 : 1.4),z:target.z}
    if(!walking.canSee(eye,aim,.12))return false
    if(!seat)return walking.reachesAtHeight([target.x,target.z],target.y)
    const floor=walking.supportNear(seat.approach,pose.y)
    return !!floor && walking.reachesAtHeight(seat.approach,floor.y)
  }
  function nearestInteractable(pose,time){
    if(walking.seated)return standing
    const near=seatTargets.filter(seat=>Math.abs(seat.x-pose.x)<2 && Math.abs(seat.z-pose.z)<2)
    if(npcSim)near.push(...npcSim.npcs)
    const target=focusTarget(pose,near,time,{visible:candidate=>inReach(pose,candidate)})
    return target?.seat ?? target
  }
  function setInteractable(next){
    if(next===interactable)return
    interactable=next
    if(!next){focusTarget(null,[],0);return onWalkInteract(null)}
    if(next.kind==='stand')return onWalkInteract({kind:'stand',id:'stand'})
    if(next.seatHeight!==undefined)return onWalkInteract({kind:'seat',id:next.id})
    onWalkInteract({kind:'npc',id:next.id,name:next.name,role:next.role})
  }
  let walkContact, contactUntil=0
  const walkDebug=import.meta.env.DEV ? createWalkDebug(world) : null
  const frameMetrics=import.meta.env.DEV ? createFrameMetrics() : null
  if(walkDebug && new URLSearchParams(location.search).get('walkDebug')==='1')walkDebug.setEnabled(true)
  const walkCovers=kit.meshes.filter(mesh=>mesh.userData.walkCover)
  const flyCamera=new THREE.PerspectiveCamera()
  const flyLook=new THREE.Vector3()
  const syncCover=key=>{
    if(activeCover===key)return
    activeCover=key
    for(const mesh of walkCovers)mesh.layers.set(key && mesh.userData.walkCover===key ? 1 : 0)
    dirty=true
  }
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)')
  const blockBInterior=createBlockBInteriorWorld()
  const worldTransition=createWorldTransition({host,reducedMotion})
  let activeWorld='campus'
  const attachWalkExtras=targetScene=>{
    // The animated Walk character goes too: it is the figure you see once loaded.
    for(const name of ['Walk avatar','Walk bike','Walk character','Walk collision overlay']){
      const obj=world.getObjectByName(name) || blockBInterior.scene?.getObjectByName(name)
      if(obj && obj.parent!==targetScene)targetScene.add(obj)
    }
  }
  let lastMotion
  const walking=createWalkingView({
    onMotion:import.meta.env.DEV ? sample=>{lastMotion=sample} : undefined,
    canvas:renderer.domElement,host,joystick,invalidate:markDirty,onChange:onWalkChange,onInspect:inspectWalkSign,onUnlock:onWalkUnlock,onWalkTarget:walkTowardTap,onAutoStatus,onGyroStatus,
    createSpace:()=>walkSpaceFromScene(siteOutline,kit.meshes,grounds.footprints,byId.get('block-b')),
    createAvatar:()=>walkAvatar=createWalkAvatar(world),reducedMotion,
  })
  async function enterBlockB(portal){
    if(worldTransition.transitioning || activeWorld==='block-b')return
    const resume=walking.onAutoEnter
    // The campus NPCs stand still while you are inside: a guide goes back to
    // their stop now; a companion waits and catches up when you come out.
    const escort=npcSim?.escort
    if(escort?.escort.kind==='guide'){npcSim.dismiss(escort.id);escortTalk.end();onAutoStatus(`${escort.name} headed back.`)}
    walking.resetInput()
    walkAudio.silence()
    walkSigns.hide()
    walkTarget.visible=false
    await worldTransition.run({
      label:'Academic Block B',
      onSwitch:async ()=>{
        const instance=await blockBInterior.activate()
        activeWorld='block-b'
        attachWalkExtras(instance.scene)
        walking.switchWorld({
          space:instance.space,
          spawn:portal.interior.spawn,
          heading:portal.interior.heading,
          interior:'block-b-interior',
        })
        renderer.shadowMap.needsUpdate=true
        dirty=true
        onWorldChange({world:'block-b',portalId:portal.id,zone:blockBInterior.zoneLabel(walking.pose)})
        resume?.()
      },
    })
  }
  // Score both front doors including their indoor legs. Never send the
  // campus follower a coordinate in the separate interior world.
  function planRoom(code,stairsFree){
    const pose=walking.pose
    if(!pose)return null
    const stop=indoorStops.find(s=>s.code===code)
    if(stop){
      if(activeWorld!=='block-b')return planIndoorStop(walking,stop,stairsFree)
      const best=planExit({stairsFree,point:stop.point})
      return best ? {...best.leg,exit:best.door} : null
    }
    if(activeWorld==='block-b')return blockBInterior.navigation.route(pose,code,stairsFree)
    const canReach=(to,from)=>stairsFree ? walking.isStepFree(from??[pose.x,pose.z],to,!from) : walking.canReach(to,from)
    const choice=chooseRoomEntrance(blockBInterior.navigation,code,door=>{
      const {exitSpawn,triggerCenter}=door.exterior
      if(!canReach(triggerCenter,exitSpawn))return null
      const outside=planWalkPath([pose.x,pose.z],{point:exitSpawn},canReach,
        {stairsFree,stepFreeEdge:(a,b)=>walking.stepFreeEdge(a,b)})
      if(!outside)return null
      return {...outside,points:[...outside.points,triggerCenter],
        distance:outside.distance+Math.hypot(exitSpawn[0]-triggerCenter[0],exitSpawn[1]-triggerCenter[1])}
    },stairsFree)
    return choice ? {...choice.outside,door:choice.door} : null
  }
  function planExit({stairsFree=false,placeId,point}={}){
    const pose=walking.pose
    if(!pose || activeWorld!=='block-b')return null
    const campus=walking.campusSpace
    let best=null
    for(const door of blockBInterior.portals){
      const {exitSpawn,triggerCenter}=door.exterior
      if(stairsFree && !campus.isStepFree(triggerCenter,exitSpawn))continue
      const leg=blockBInterior.navigation.route(pose,door.id,stairsFree)
      if(!leg)continue
      const outside=(placeId||point) && planWalkPath(exitSpawn,{placeId,point},
        (to,from)=>campus.traverse(from??exitSpawn,to)!==null,
        {stairsFree,stepFreeEdge:(a,b)=>walking.stepFreeEdge(a,b)})
      if((placeId||point) && !outside)continue
      const cost=leg.distance+(outside?.distance??0)
      if(!best || cost<best.cost)best={cost,door,leg}
    }
    return best
  }
  function walkToExit(onExit,options){
    const best=planExit(options)
    if(!best)return null
    return walking.followPath(best.leg.points,{endHeight:best.leg.endHeight,onExit}) ? best.door : null
  }
  async function exitBlockB(portal){
    if(worldTransition.transitioning || activeWorld==='campus')return
    const resume=walking.onAutoExit
    walking.resetInput()
    walkAudio.silence()
    await worldTransition.run({
      label:'Integral University Campus',
      onSwitch:()=>{
        blockBInterior.deactivate()
        activeWorld='campus'
        attachWalkExtras(world)
        const ext=portal.exterior
        walking.switchWorld({
          space:null,
          spawn:{x:ext.exitSpawn[0],y:.24,z:ext.exitSpawn[1]},
          heading:ext.exitHeading,
          interior:null,
        })
        atmosphere.update(walking.pose,false,true)
        updateWalkSigns(walking.pose)
        syncCover(walking.interior)
        renderer.shadowMap.needsUpdate=true
        dirty=true
        onWorldChange({world:'campus',portalId:portal.id,zone:null})
        resume?.()
      },
    })
  }
  reducedMotion.addEventListener('change',markDirty)
  const onVisibility=()=>{
    timing.interrupt()
    quality.reset()
    if(document.hidden)walkAudio.silence()
    else{
      previous=performance.now()
      markDirty()
    }
  }
  document.addEventListener('visibilitychange',onVisibility)
  const center=new THREE.Vector3()
  const pose=(target,yaw,pitch,zoom,near=camera.near)=>{
    controls.target.copy(target)
    camera.position.copy(target).addScaledVector(direction(yaw,pitch),distance)
    camera.zoom=THREE.MathUtils.clamp(zoom,controls.minZoom,controls.maxZoom)
    camera.near=near
    camera.updateProjectionMatrix()
    controls.update()
    camera.updateMatrixWorld()
  }
  function cameraState(){
    const dir=camera.position.clone().sub(controls.target)
    return {yaw:Math.atan2(dir.x,dir.z),pitch:Math.asin(dir.y/dir.length()),zoom:camera.zoom,near:camera.near}
  }
  function report(){
    dirty=true
    const {yaw}=cameraState()
    onCameraChange({heading:(360-THREE.MathUtils.radToDeg(yaw)+360)%360,view})
  }
  function fit(){
    // Fit the campus in its current viewport aspect, including rotated footprints.
    const dots=siteOutline.map(([x,z])=>[x,z,0])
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
    const span=Math.max((rx-lx)*1.075*height/width,(ry-ly)*1.12)
    camera.top=span/2;camera.bottom=-span/2;camera.right=span*width/height/2;camera.left=-camera.right
    camera.updateProjectionMatrix()
  }
  function requestPose(target,yaw,pitch,zoom,near=camera.near){
    const state=cameraState()
    if(reducedMotion.matches) {
      movement=null;pose(target,yaw,pitch,zoom,near);report();return
    }
    movement={start:performance.now(),startTarget:controls.target.clone(),target:target.clone(),from:state,yaw,pitch,zoom,near}
  }
  function resize(){
    width=Math.max(1,host.clientWidth); height=Math.max(1,host.clientHeight)
    // Metres per pixel change with the viewport: resize the route line again.
    routeZoom=0
    renderer.setPixelRatio(pixelRatio())
    renderer.setSize(width,height,false)
    quality.reset()
    walking.resize(width,height)
    if(walkFlight || replay){
      flyCamera.aspect=walking.camera.aspect
      flyCamera.updateProjectionMatrix()
    }
    if(walking.active){markDirty();return}
    if(width!==mapWidth||height!==mapHeight){
      mapWidth=width;mapHeight=height
      fit()
      if(!selected) {
        pose(homeCenter,view==='plan'?0:homeYaw,view==='plan'?Math.PI/2-.004:homePitch,modeZoom)
      }
    }
    report()
  }
  const ro=new ResizeObserver(resize)
  ro.observe(host)
  const updateCamera=()=>{modeZoom=camera.zoom;report()}
  controls.addEventListener('change',updateCamera)
  controls.addEventListener('start',()=>{movement=null})
  function applyGraphics(){
    const profile=graphics()
    renderer.setPixelRatio(pixelRatio())
    renderer.setSize(width,height,false)
    renderer.shadowMap.type=profile.level===0 ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap
    sun.shadow.map?.dispose()
    sun.shadow.map=null
    sun.shadow.mapSize.setScalar(Math.min(siteRadius>380?4096:2048,profile.shadowSize))
    renderer.shadowMap.needsUpdate=true
    actors.setStudentPopulation(profile.students)
    tierEffects()
    cullX=undefined
    quality.reset()
    frameMetrics?.reset()
    markDirty()
  }
  function syncWalkTarget(){
    const target=walking.autoTarget
    walkTarget.visible=!!target
    if(target)walkTarget.position.set(target.x,target.y+.026,target.z)
  }
  function animate(t){
    frame=requestAnimationFrame(animate)
    if(document.hidden || !ready){previous=t;return}
    if(walking.active){
      const measuring=session.owner==='walk' && !walking.paused && !worldTransition.transitioning
      if(!measuring)timing.interrupt()
      if(session.owner==='replay' && replay && renderWalkReplay(t)){quality.reset();contactShadows.hide();previous=t;return}
      if(session.owner!=='walk')cullCells(null)
      if(session.owner==='flight' && preview){renderPreview(t);previous=t;return}
      if(session.owner==='flight' && walkFlight){
        quality.reset()
        const flight=walkFlight
        const t01=THREE.MathUtils.clamp((t-flight.started)/1050,0,1)
        if(t01===1){
          walkFlight=null
          finishWalkJump(flight)
        }else{
          const smooth=t01*t01*(3-2*t01)
          const arc=Math.sin(Math.PI*t01)
          flyCamera.position.lerpVectors(flight.from,flight.to,smooth)
          flyCamera.position.y+=flight.height*arc
          flyLook.lerpVectors(flight.lookFrom,flight.lookTo,smooth)
          flyCamera.lookAt(flyLook)
          atmosphere.update(flyCamera.position,true)
          renderer.render(world,flyCamera)
          previous=t
          return
        }
      }
      cullCells(walking.pose)
      // The walker's rig owns the camera: follow pause and the end of an arrival.
      if(walking.paused)session.transition('paused')
      else if(conversationId)session.transition('conversation')
      else if(walking.seated)session.transition('seated')
      else session.transition(walking.arriving ? 'arriving' : 'exploring')
      // With reduced motion a still walker needs no new frames, unless a guide or companion is moving.
      const still=reducedMotion.matches && !walking.moving && !npcSim?.escort
      if(!measuring || still)quality.reset()
      if(!dirty && (walking.paused || still) && !walkContact && !worldTransition.transitioning){
        timing.interrupt()
        if(!walking.paused)onWalkPosition(walking.pose,t,false,activeWorld==='block-b'?blockBInterior.zoneLabel(walking.pose):null)
        if(walking.paused)walkAudio.silence()
        else walkAudio.update(walking.pose,walking.interior,walking.riding,!!conversationId)
        previous=t
        return
      }
      // Frames are delivered at the tier's target rate (30 or 60 fps). The 4 ms of
      // slack lets 120/144 Hz displays reach the target instead of skipping to every
      // third refresh. The Block B interior renders every frame.
      const profile=graphics(), targetFps=profile.fps
      if(activeWorld!=='block-b' && !dirty && t-previous<1000/targetFps-4)return
      const interval=t-previous
      const dt=THREE.MathUtils.clamp(interval/1000,0,.24)
      const updateStart=frameMetrics ? performance.now() : 0
      if(worldTransition.transitioning){
        walking.update(0,[])
        setInteractable(null)
      }else if(activeWorld==='block-b'){
        walking.update(dt,[],walkDebug?.enabled ? contact=>{
          walkContact=contact
          contactUntil=t+600
        } : undefined)
        if(!reducedMotion.matches)blockBInterior.update(dt)
        setInteractable(null)
        const walkPose=walking.pose
        if(!walking.paused){
          onWalkPosition(walkPose,t,false,blockBInterior.zoneLabel(walkPose))
          walkAudio.update(walkPose,walking.interior,walking.riding)
          const exitPortal=!worldTransition.coolingDown && blockBInterior.checkInteriorExit(walkPose)
          if(exitPortal)exitBlockB(exitPortal)
        }
        if(walking.paused)walkAudio.silence()
      }else{
        walking.update(dt,[...actors.obstaclesNear(walking.pose),...(npcSim?.obstaclesNear(walking.pose)??[])],walkDebug?.enabled ? contact=>{
          walkContact=contact
          contactUntil=t+600
        } : undefined)
        const walkPose=walking.pose
        if(!walking.paused){
          onWalkPosition(walkPose,t,false,null)
          walkAudio.update(walkPose,walking.interior,walking.riding,!!conversationId)
          if(!reducedMotion.matches){
            const bike=actors.update(Math.min(dt,.12),walkPose,walking.actorCanStand,npcSim?.escort,npcSim?.npcs)
            if(bike && !conversationId && !walking.interior && bikeNotice(bike,walkPose,t,walking.canSee,onBikeNotice))walkAudio.bikeBell()
          }
          // With reduced motion only a guide or companion moves: the walker asked for them.
          npcSim?.update(Math.min(dt,.12),walkPose,{escortsOnly:reducedMotion.matches,hour:atmosphere.hour})
          if(npcSim)updateEscortTalk(Math.min(dt,.12))
          npcView?.update(walkPose,t)
          // Who is near changes slowly: rank the crowd five times a second.
          if(t>=nearNext){nearNext=t+200;nearStudents=actors.studentsNear(walkPose,40)}
          // A student handed to (or back from) an animated stand-in is redrawn at
          // once, so neither shows twice nor vanishes for a frame.
          if(crowdCharacters?.update(nearStudents,Math.min(dt,.12)))actors.redraw()
          setInteractable(conversationId ? null : nearestInteractable(walkPose,t))
          chaseNpc(t)
          const walker={x:walkPose.x,y:walkPose.y,z:walkPose.z,radius:walkPose.radius+.06}
          const nearby=[...actors.figures(walkPose),...(npcSim?.figures(walkPose)??[])]
          contactShadows.update([walker,...nearestFigures(walkPose,nearby,graphics().contactShadows-1)],atmosphere.daylight)
          const entryPortal=!worldTransition.coolingDown && blockBInterior.checkExteriorEntry(walkPose)
          if(entryPortal)enterBlockB(entryPortal)
        }else setInteractable(null)
        if(walking.paused)walkAudio.silence()
        atmosphere.update(walkPose)
        updateWalkSigns(walkPose)
        syncWalkTarget()
        syncCover(walking.interior)
      }
      if(walkDebug?.enabled){
        if(t>=contactUntil)walkContact=null
        walkDebug.update(walking.pose,walking.debugNearby,walkContact)
      }
      previous=t;dirty=false
      const shadowPass=renderer.shadowMap.needsUpdate
      const submitStart=frameMetrics ? performance.now() : 0
      const activeScene=activeWorld==='block-b' && blockBInterior.scene ? blockBInterior.scene : world
      if(activeScene===world)renderCampusWalk(walking.camera)
      else renderer.render(activeScene,walking.camera)
      frameMetrics?.record({interval,update:submitStart-updateStart,submit:performance.now()-submitStart,
        calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,actors:actors.drawnCount,shadow:shadowPass})
      if(!shown)firstFrame()
      if(measuring)timing.frame(t,qualityMode,profile.name,quality.scale)
      if(qualityMode==='auto' && measuring && !still){
        const lastLevel=quality.level
        if(quality.sample(t,targetFps)){
          if(lastLevel!==quality.level)applyGraphics()
          else { renderer.setPixelRatio(pixelRatio());markDirty() }
        }
      }
      return
    }
    if(!movement && !dirty && (buildingView || reducedMotion.matches || t-previous<1000/30))return
    if(movement){
      const m=movement, progress=THREE.MathUtils.clamp((t-m.start)/510,0,1),ease=1-(1-progress)**3
      const shortest=THREE.MathUtils.euclideanModulo(m.yaw-m.from.yaw+Math.PI,Math.PI*2)-Math.PI
      center.copy(m.startTarget).lerp(m.target,ease)
      const lerp=THREE.MathUtils.lerp
      pose(center,m.from.yaw+shortest*ease,lerp(m.from.pitch,m.pitch,ease),lerp(m.from.zoom,m.zoom,ease),lerp(m.from.near,m.near,ease))
      if(progress===1)movement=null
    }
    if(!buildingView&&!reducedMotion.matches)actors.update(Math.min(.10,(t-previous)/1000))
    previous=t;dirty=false
    sizeRouteForZoom()
    renderer.render(buildingView?.scene || world,camera)
    if(!shown)firstFrame()
  }
  // The first frame skips the shadow pass so the map appears sooner. Signs, then
  // one shadow pass covering them, follow in the next task.
  let ready=false, shown=false, followUp=0
  renderer.shadowMap.needsUpdate=false
  function firstFrame(){
    shown=true
    onFirstFrame()
    followUp=setTimeout(()=>{
      signage=addCampusSigns(world,places)
      useFigureLooks()
      renderer.shadowMap.needsUpdate=true
      quality.reset()
      dirty=true
      // Lets `npm run export:model` wait until the model is complete.
      if(import.meta.env?.DEV&&window.__atlasDebug)window.__atlasDebug.complete=true
    },0)
  }
  let down=null, pendingGroundPick=0
  const cancelGroundPick=()=>clearTimeout(pendingGroundPick)
  const start=e=>{
    cancelGroundPick()
    if(!walking.active)down={x:e.clientX,y:e.clientY,time:performance.now()}
  }
  function rayAt(e, viewCamera=camera){
    const rect=renderer.domElement.getBoundingClientRect()
    pointer.set(2*(e.clientX-rect.left)/width-1,1-2*(e.clientY-rect.top)/height)
    raycaster.setFromCamera(pointer,viewCamera)
  }
  function walkTowardTap(event){
    if(!walking.active || walking.paused || activeWorld==='block-b')return
    rayAt(event,walking.camera)
    raycaster.near=walking.camera.near
    raycaster.far=41
    const hit=raycaster.intersectObjects(pickingMeshes.filter(mesh=>mesh.visible),false)[0]
    if(hit?.face){
      const mesh=hit.object
      if(mesh.isInstancedMesh){
        mesh.getMatrixAt(hit.instanceId,hitMatrix)
        hitMatrix.premultiply(mesh.matrixWorld)
      }else hitMatrix.copy(mesh.matrixWorld)
      normalMatrix.getNormalMatrix(hitMatrix)
      if(hitNormal.copy(hit.face.normal).applyNormalMatrix(normalMatrix).y>.62 &&
          walking.autoWalkTo(hit.point))return
    }
    onAutoStatus('Double-tap a nearby open path.')
  }
  // A direct click/tap on someone's body overrides a neighbouring prompt.
  const lower=new THREE.Vector3(),upper=new THREE.Vector3()
  function pointedPerson(e) {
    const pose=walking.pose
    if(!pose || !npcSim || walking.seated)return null
    rayAt(e,walking.camera)
    let best=null,nearest=Infinity
    for(const npc of npcSim.npcs){
      if(Math.hypot(npc.x-pose.x,npc.z-pose.z)>3)continue
      lower.set(npc.x,npc.y+.28,npc.z)
      upper.set(npc.x,npc.y+1.48,npc.z)
      const gap=raycaster.ray.distanceSqToSegment(lower,upper)
      if(gap>.32**2 || gap>=nearest)continue
      if(!selectInteractable(pose,pose.heading,[npc],{cone:Math.PI,visible:target=>inReach(pose,target)}))continue
      best=npc
      nearest=gap
    }
    return best
  }
  function inspectWalkSign(e) {
    if(activeWorld==='block-b')return false
    const person=e && pointedPerson(e)
    if(person && onWalkTalk){onWalkTalk(person.id);return true}
    const tap=e && e.pointerType!=='mouse'
    if(tap && inspectSignAt(e))return true
    if(interactable && (!e || tap)){
      if(interactable.kind==='stand')walking.standUp()
      else if(interactable.seatHeight!==undefined)walking.sitOn(interactable)
      else if(onWalkTalk)onWalkTalk(interactable.id)
      return true
    }
    return !tap && inspectSignAt(e)
  }
  function inspectSignAt(e) {
    if(!onWalkInspect)return false
    if(e)rayAt(e,walking.camera)
    else raycaster.setFromCamera(pointer.set(0,0),walking.camera)
    raycaster.near=0
    raycaster.far=35
    const signs=[...signage.boards,...walkSigns.labels]
    const hits=raycaster.intersectObjects([...signs,...kit.ownerMeshes].filter(m=>m.visible),false)
    // The first opaque building surface limits interaction to the visible sign.
    const hit=hits[0]
    const id=hit?.object.userData.placeId
    if(!id || !byId.has(id) || !signs.includes(hit.object))return false
    onWalkInspect(id,{x:hit.point.x,y:hit.point.y,z:hit.point.z})
    return true
  }
  function pick(e) {
    if(!down||e.button!==0||Math.hypot(e.clientX-down.x,e.clientY-down.y)>5||performance.now()-down.time>600){down=null;return}
    down=null
    if(buildingView||walking.active)return
    rayAt(e)
    raycaster.near=camera.near
    raycaster.far=camera.far
    const hits=raycaster.intersectObjects([...kit.ownerMeshes,...signage.boards].filter(m=>m.visible),false)
    for(const hit of hits){
      const id=hit.object.userData.placeId || hit.object.userData.owners?.[hit.instanceId]
      if(!id)continue
      // Leave the camera in place for a second click on a named outdoor surface.
      if(e.pointerType==='mouse' && hit.object.userData.layer==='terrain')
        pendingGroundPick=setTimeout(()=>onSelect(id),300)
      else onSelect(id)
      return
    }
  }
  function walkAt(e){
    if(buildingView||walking.active||e.button!==0||!onWalkAt)return
    cancelGroundPick()
    rayAt(e)
    if(raycaster.ray.intersectPlane(groundPlane,coords))onWalkAt([coords.x,coords.z],-cameraState().yaw)
  }
  renderer.domElement.addEventListener('pointerdown',start)
  renderer.domElement.addEventListener('pointerup',pick)
  renderer.domElement.addEventListener('dblclick',walkAt)
  const arrowShape=new THREE.Shape()
  arrowShape.moveTo(-.23,-.85);arrowShape.lineTo(.23,-.85);arrowShape.lineTo(.23,.1)
  arrowShape.lineTo(.65,.1);arrowShape.lineTo(0,.86);arrowShape.lineTo(-.65,.1)
  arrowShape.lineTo(-.23,.1);arrowShape.closePath()
  const arrowMaterial=new THREE.MeshBasicMaterial({color:'#f5d66f',side:THREE.DoubleSide})
  const walkArrow=new THREE.Mesh(new THREE.ShapeGeometry(arrowShape).rotateX(-Math.PI/2),arrowMaterial)
  walkArrow.name='Walk turn arrow';walkArrow.visible=false;walkArrow.userData.excludeFromExport=true
  world.add(walkArrow)
  function setWalkTurn(turn){
    walkArrow.visible=!!turn
    if(turn){
      walkArrow.position.set(turn.point[0],.64,turn.point[1])
      walkArrow.rotation.y=-turn.heading
    }
    dirty=true
  }
  function updateWalkSigns(pose){
    walkSigns.update(pose,walkDestination,point=>walking.groundHeight(point)??.24,walking.camera)
  }
  function setWalkDestination(id){
    walkDestination=id
    if(walking.active)updateWalkSigns(walking.pose)
    dirty=true
  }
  function clearRoute(){
    if(!route)return
    world.remove(route);route.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
    route=null
  }
  // The route as pieces with a dark casing under a bright line, and distinct start
  // and end markers. On the map the line keeps a minimum width on screen at any
  // zoom. In walk mode it is rebuilt to follow the ground: a piece ends wherever the
  // surface under it changes height, and sits just above the highest point under it.
  const ROUTE_PIECE=12, ROUTE_WIDTH=1.65, ROUTE_MIN_PX=6, CASING_MIN_PX=10, HEIGHT_STEP=.04
  function setRoute(points){
    dirty=true
    clearRoute()
    routeZoom=0
    if(!points?.length)return
    buildRoute(points,walking.active ? point=>walking.groundHeight(point) : null)
    route.visible=routeEnabled;world.add(route)
    groundRoute(walking.active)
  }
  function buildRoute(points,heightAt){
    route=new THREE.Group();route.name='Walking route'
    route.userData.excludeFromExport=true
    route.userData.points=points
    route.userData.grounded=!!heightAt
    const tint=new THREE.MeshBasicMaterial({color:'#00a184',depthTest:false})
    const casing=new THREE.MeshBasicMaterial({color:'#063b33',depthTest:false})
    const white=new THREE.MeshBasicMaterial({color:'#ffffff',depthTest:false})
    const finish=new THREE.MeshBasicMaterial({color:'#e2553a',depthTest:false})
    let station=0
    const piece=(px,pz,x,z,length,top,material,width,order,kind)=>{
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(width,.14,length),material)
      mesh.position.set((x+px)/2,.50,(z+pz)/2);mesh.rotation.y=Math.atan2(x-px,z-pz)
      mesh.userData.segment={px,pz,x,z,length,station,top}
      mesh.userData.kind=kind
      mesh.renderOrder=order;route.add(mesh)
    }
    for(const {a,b,length,station:at,top} of routePieces(points,heightAt,{maxPiece:ROUTE_PIECE,heightStep:HEIGHT_STEP})){
      station=at
      piece(a[0],a[1],b[0],b[1],length,top,casing,ROUTE_WIDTH*1.7,4,'casing')
      piece(a[0],a[1],b[0],b[1],length,top,tint,ROUTE_WIDTH,5,'line')
    }
    const ground=p=>heightAt?.(p)??.24
    // Rounded joints so corners stay solid, then the start and end markers.
    let joint=0
    for(let i=0;i<points.length;i++){
      const [x,z]=points[i]
      if(i>0)joint+=Math.hypot(x-points[i-1][0],z-points[i-1][1])
      const end=i===0||i===points.length-1
      for(const [radius,material,order,kind] of end
        ? [[2.6,casing,6,'marker'],[2.1,i===0?white:finish,7,'marker'],[1.05,i===0?tint:white,8,'marker']]
        : [[ROUTE_WIDTH*.85,casing,4,'joint-casing'],[ROUTE_WIDTH*.5,tint,5,'joint']]){
        const dot=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,.23,24),material)
        dot.position.set(x,.51,z);dot.renderOrder=order
        dot.userData.station=joint
        dot.userData.kind=kind
        dot.userData.radius=radius
        dot.userData.top=heightAt ? ground([x,z]) : null
        route.add(dot)
      }
    }
  }
  /** Keeps the overview line at least a few pixels wide however far out the map is zoomed. */
  function sizeRouteForZoom(){
    if(!route||walking.active||camera.zoom===routeZoom)return
    routeZoom=camera.zoom
    const metresPerPixel=(camera.right-camera.left)/camera.zoom/Math.max(1,width)
    const line=Math.max(ROUTE_WIDTH,ROUTE_MIN_PX*metresPerPixel)/ROUTE_WIDTH
    const outline=Math.max(ROUTE_WIDTH*1.7,CASING_MIN_PX*metresPerPixel)/(ROUTE_WIDTH*1.7)
    for(const part of route.children){
      const kind=part.userData.kind
      const k=kind==='casing'||kind==='joint-casing'?outline:kind==='marker'?Math.max(1,line*.8):line
      if(part.userData.segment)part.scale.set(k,1,1)
      else part.scale.set(k,1,k)
    }
  }
  /** Fits the camera to `points` in the current view, with room around them. */
  function frameRoute(points){
    if(!points?.length)return
    cancelGroundPick()
    closeBuildingView()
    const s=cameraState(),yaw=view==='plan'?0:s.yaw,pitch=view==='plan'?Math.PI/2-.004:s.pitch
    const right=([x,z])=>Math.cos(yaw)*x-Math.sin(yaw)*z
    const up=([x,z])=>-(Math.sin(yaw)*x+Math.cos(yaw)*z)*Math.sin(pitch)
    const hx=points.map(right),hy=points.map(up)
    const lx=Math.min(...hx),rx=Math.max(...hx),ly=Math.min(...hy),ry=Math.max(...hy)
    const flat=(ry+ly)*-.5/Math.sin(pitch),horizontal=(rx+lx)/2
    const target=new THREE.Vector3(horizontal*Math.cos(yaw)+flat*Math.sin(yaw),0,flat*Math.cos(yaw)-horizontal*Math.sin(yaw))
    const zoom=THREE.MathUtils.clamp(Math.min((camera.right-camera.left)/((rx-lx)*1.3+36),(camera.top-camera.bottom)/((ry-ly)*1.45+36)),controls.minZoom,6)
    requestPose(target,yaw,pitch,zoom,overviewNear)
  }
  function groundRoute(active){
    if(!route)return
    routeZoom=0
    // Entering or leaving walk mode rebuilds the pieces for the ground (or the map).
    if(active!==route.userData.grounded){
      const points=route.userData.points,visible=route.visible
      world.remove(route);route.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
      buildRoute(points,active ? point=>walking.groundHeight(point) : null)
      route.visible=visible;world.add(route)
    }
    for(const part of route.children){
      part.material.depthTest=active
      const line=part.userData.segment
      if(active){
        const top=(line ? line.top : part.userData.top)??.24
        const outline=part.userData.kind==='casing'||part.userData.kind==='joint-casing'
        part.position.y=top+(outline ? .045 : .06)
        if(line)part.scale.set(.32,.24,1)
        else part.scale.set(.36,.24,.36)
      }else{
        part.position.y=line ? .50 : .51
        part.scale.setScalar(1)
      }
    }
    if(!active)sizeRouteForZoom()
    setWalkRouteProgress(0)
  }
  function setWalkRouteProgress(progress, arrived=false){
    if(!route)return
    const active=walking.active
    for(const part of route.children){
      const segment=part.userData.segment
      if(!segment){
        part.visible=!active || (!arrived && part.userData.station>=progress)
        continue
      }
      const {px,pz,x,z,length,station}=segment
      const fraction=active ? walkedFraction(progress,station,length) : 0
      part.visible=!active || (!arrived && fraction<1)
      part.scale.z=1-fraction
      const center=(1+fraction)/2
      part.position.x=THREE.MathUtils.lerp(px,x,center)
      part.position.z=THREE.MathUtils.lerp(pz,z,center)
    }
    dirty=true
  }

  function renderWalkReplay(t){
    const dt=THREE.MathUtils.clamp((t-previous)/1000,0,.25)
    replay.elapsed+=dt*1000
    const fraction=Math.min(1,replay.elapsed/replay.duration)
    if(fraction===1){stopWalkReplay();return false}
    const easing=fraction*fraction*(3-2*fraction)
    const traveled=easing*replay.recording.distance
    const pose=replayPoint(replay.recording,traveled)
    const ahead=replayPoint(replay.recording,traveled+3.5)
    const interior=walkInteriorAt(pose)
    const eye=pose.y+1.62
    const ceiling=pose.y+walking.replayHeight(pose,reducedMotion.matches?1.62:4.15)
    const desired=interior || walkInteriorAt(ahead) ? eye : ceiling
    replay.y=THREE.MathUtils.clamp(THREE.MathUtils.damp(replay.y??desired,desired,7,dt),Math.min(eye,ceiling),ceiling)
    const bearing=replayBearing(replay.recording,traveled,replay.heading??pose.heading)
    replay.heading??=bearing
    replay.heading+=angleDelta(bearing,replay.heading)*(1-Math.exp(-9*dt))
    const pitch=-.08-Math.max(0,replay.y-eye)*.085
    replay.pitch=THREE.MathUtils.damp(replay.pitch??pitch,pitch,7,dt)
    flyCamera.position.set(pose.x,replay.y,pose.z)
    flyCamera.rotation.set(replay.pitch,-replay.heading,0,'YXZ')
    syncCover(interior)
    atmosphere.update(pose)
    renderer.render(world,flyCamera)
    return true
  }
  function startWalkReplay(recording,onEnd){
    if(!walking.active || replay || walkFlight || !recording || activeWorld==='block-b')return false
    walking.setPaused(true)
    walking.hideAvatar()
    walkAudio.silence()
    walkSigns.hide()
    walkDebug?.hide()
    syncWalkTarget()
    flyCamera.copy(walking.camera)
    session.transition('replaying')
    replay={recording,onEnd,elapsed:0,showArrow:walkArrow.visible,
      duration:THREE.MathUtils.clamp(recording.distance*145,4500,24000)}
    if(route)route.visible=false
    walkArrow.visible=false
    previous=performance.now()
    return true
  }
  function stopWalkReplay(){
    if(!replay)return
    const {onEnd,showArrow}=replay
    replay=null
    session.transition('exploring')
    if(route)route.visible=routeEnabled
    walkArrow.visible=showArrow
    walking.setPaused(false)
    syncCover(walking.interior)
    atmosphere.update(walking.pose)
    onEnd()
  }

  function finishWalkJump({spawn,yaw,onArrival}){
    walking.placeWalker(spawn,yaw)
    walking.setPaused(false)
    session.transition('exploring')
    syncCover(walking.interior)
    updateWalkSigns(walking.pose)
    onArrival()
  }

  function jumpWalk(id,onArrival){
    const place=byId.get(id)
    if(!walking.active || !place || walkFlight || replay || worldTransition.transitioning)return false
    if(activeWorld==='block-b'){
      blockBInterior.deactivate()
      activeWorld='campus'
      attachWalkExtras(world)
      walking.switchWorld({space:null,spawn:{x:place.entrance[0],y:.24,z:place.entrance[1]},heading:0,interior:null})
      onWorldChange({world:'campus',zone:null})
    }
    const {point,yaw}=walkEntry(place)
    const spawn=walking.findSpawn(point,9)
    if(!spawn)return false
    walkAudio.silence()
    const {x,y,z}=spawn
    const camera=walking.camera
    const from=camera.position.clone()
    const distance=Math.hypot(from.x-x,from.z-z)
    // Comfort view and reduced motion cut straight to the destination.
    if(walking.steadyCamera || distance<8){
      finishWalkJump({spawn,yaw,onArrival})
      return true
    }
    session.transition('traveling')
    walking.setPaused(true)
    syncCover(null)
    flyCamera.copy(camera)
    const heading=new THREE.Vector3(Math.sin(yaw),0,-Math.cos(yaw))
    const to=new THREE.Vector3(x,y+2,z).addScaledVector(heading,-3.5)
    const lookFrom=camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(10).add(from)
    const lookTo=new THREE.Vector3(x,y+1.4,z).addScaledVector(heading,8)
    // Check the arc against the campus: raise it if it clips a building, and
    // cut straight to the destination if no arc up to 140 m is clear.
    const arcClear=height=>{
      const at=t=>new THREE.Vector3().lerpVectors(from,to,t*t*(3-2*t)).add(new THREE.Vector3(0,height*Math.sin(Math.PI*t),0))
      for(let i=0;i<12;i++)if(!walking.canSee(at(i/12),at((i+1)/12)))return false
      return true
    }
    let height=THREE.MathUtils.clamp(distance*.27,16,90)
    while(height<=140 && !arcClear(height))height+=25
    if(height>140){
      session.transition('exploring')
      walking.setPaused(false)
      finishWalkJump({spawn,yaw,onArrival})
      return true
    }
    walkFlight={spawn,yaw,onArrival,from,to,lookFrom,lookTo,started:performance.now(),height}
    return true
  }

  // Place previews: the camera rises on an arc (14 m plus 0.3 m per metre
  // travelled) to a view looking at the destination, holds, and returns along
  // the same arc. Comfort view and reduced motion cut instead.
  const previewGoal=new THREE.Vector3(), previewMid=new THREE.Vector3(), previewLook=new THREE.Vector3()
  function previewFrame(from,to,lookFrom,lookTo,u){
    const t=u*u*(3-2*u)
    previewMid.addVectors(from,to).multiplyScalar(.5)
    previewMid.y+=14+.3*from.distanceTo(to)
    flyCamera.position.copy(from).multiplyScalar((1-t)*(1-t)).addScaledVector(previewMid,2*(1-t)*t).addScaledVector(to,t*t)
    previewLook.lerpVectors(lookFrom,lookTo,t)
    flyCamera.lookAt(previewLook)
  }
  function renderPreview(t){
    const p=preview
    const u=p.duration ? THREE.MathUtils.clamp((t-p.started)/p.duration,0,1) : 1
    if(p.returning)previewFrame(p.to,p.from,p.lookTo,p.lookFrom,u)
    else previewFrame(p.from,p.to,p.lookFrom,p.lookTo,u)
    atmosphere.update(walking.pose,true)
    renderer.render(world,flyCamera)
    if(p.returning && u===1){
      preview=null
      walking.setPaused(false)
      session.transition('exploring')
      p.onDone?.()
    }
  }
  function previewPoint([x,z],y=0){
    if(!walking.active || preview || walkFlight || replay)return false
    const camera=walking.camera, pose=walking.pose
    const target=new THREE.Vector3(x,y+2,z)
    let dx=pose.x-x, dz=pose.z-z
    const length=Math.hypot(dx,dz)||1
    dx/=length;dz/=length
    // Look from the walker's side, rising until the view of the place is clear.
    let height=16
    previewGoal.set(x+dx*24,y+height,z+dz*24)
    while(height<64 && !walking.canSee(previewGoal,target)){height+=8;previewGoal.y=y+height}
    flyCamera.copy(camera)
    const lookFrom=camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(10).add(camera.position)
    preview={from:camera.position.clone(),to:previewGoal.clone(),lookFrom,lookTo:target,started:performance.now(),
      duration:walking.steadyCamera ? 0 : 1600,returning:false}
    walking.setPaused(true)
    walkAudio.silence()
    session.transition('previewing')
    markDirty()
    return true
  }
  function endPreview(onDone){
    if(!preview){onDone?.();return}
    // Going back mid-flight starts from the camera's current pose, not the goal.
    if(!preview.returning){preview.to=flyCamera.position.clone();preview.lookTo=previewLook.clone()}
    Object.assign(preview,{returning:true,started:performance.now(),duration:walking.steadyCamera ? 0 : 1200,onDone})
    markDirty()
  }
  // Walking to a person: aim 2 m short of them and re-plan about once a second
  // if they have moved more than 1.5 m.
  const chaseLimit=8
  function walkToNpc(id,canReach,onArrive,options,replans=0,tried=[],avoid=[]){
    const npc=npcSim?.byId.get(id), pose=walking.pose
    if(!npc || !pose)return false
    // Try each side of them until one can be reached (stairs-free, say).
    const route=routeToApproach([npc.x,npc.z],[pose.x,pose.z],point=>walking.findSpawn(point,1),
      point=>planWalkPath([pose.x,pose.z],{point},canReach,options),1.8,tried,avoid)
    // A side that stalls or ends out of reach is not tried again on this walk,
    // nor any route back through the place where it stalled.
    const another=(stall)=>replans<chaseLimit && walkToNpc(id,canReach,onArrive,options,replans+1,
      [...tried,[route.spot.x,route.spot.z]],stall ? [...avoid,stall] : avoid)
    if(!route || !walking.followPath(route.points,{stopShort:.3,onArrive(){
      npcChase=null
      const here=walking.pose
      if(activeWorld==='campus' && here && Math.hypot(npc.x-here.x,npc.z-here.z)<=3 && inReach(here,npc)){
        onArrive?.()
      }else if(!another()){
        onAutoStatus(`${npc.name} is out of reach. Move closer to talk.`)
      }
    },onBlocked(){
      npcChase=null
      const here=walking.pose
      if(another(here && [here.x,here.z]))return true
      onAutoStatus(`${npc.name} is out of reach. Move closer to talk.`)
      return true
    }}))return false
    npcChase={id,canReach,onArrive,options,replans,last:[npc.x,npc.z],next:performance.now()+1200}
    return true
  }
  function chaseNpc(t){
    if(!npcChase)return
    if(!walking.autoWalking){npcChase=null;return}
    if(t<npcChase.next)return
    const npc=npcSim.byId.get(npcChase.id)
    npcChase.next=t+1200
    if(Math.hypot(npc.x-npcChase.last[0],npc.z-npcChase.last[1])<=1.5)return
    // A person who keeps moving away is followed for a while, then left be.
    const {id,canReach,onArrive,options,replans}=npcChase
    if(replans>=chaseLimit){npcChase=null;walking.stopAutoWalk();onAutoStatus(`${npc.name} keeps moving. Walk up to them yourself.`);return}
    if(!walkToNpc(id,canReach,onArrive,options,replans+1))npcChase=null
  }

  function closeBuildingView(){
    if(!buildingView)return
    buildingView.dispose()
    buildingView=null
    dirty=true
  }

  resize();frame=requestAnimationFrame(animate)
  // Compile shaders off the main thread where the browser supports it.
  const showMap=()=>{if(!ready){ready=true;dirty=true}}
  renderer.compileAsync(world,camera).then(showMap,showMap)
  // Development-only camera handle for comparing the model with reference photos.
  if(import.meta.env?.DEV)window.__atlasDebug={world,camera,walking,renderer,renderCampusWalk,activeWorld:()=>activeWorld,seats,
    motion(){
      const pose=walking.pose
      if(!pose)return null
      const action=conversationId?'talk':walking.seated?'sit':walking.paused?'pause':lastMotion?.action
      return {...lastMotion,action,world:activeWorld,floor:activeWorld==='block-b'?blockBInterior.zoneLabel(pose):'Campus',height:pose.y}
    },
    metrics:()=>frameMetrics.summary(),metricsReset:()=>frameMetrics.reset(),cullState:()=>({cullX,cullZ,cullingOn,owner:session.state}),renderInfo:()=>({...renderer.info.memory}),quality:()=>({mode:qualityMode,...graphics()}),
    pose(x,y,z,yaw,pitch,zoom){movement=null;pose(new THREE.Vector3(x,y,z),yaw,pitch,zoom);report()}}
  return {
    model:world,
    walking,planRoom,walkToExit,jumpWalk,startWalkReplay,stopWalkReplay,
    get activeWorld(){return activeWorld},
    /** The walker's pose and camera with the world it is in, for saving or sharing a viewpoint. */
    get walkView(){
      const snapshot=walking.snapshot
      return snapshot && (activeWorld==='campus' ? snapshot : {...snapshot,world:activeWorld})
    },
    get roomDirectory(){return blockBInterior.portals},
    setWalkDebug(enabled){
      walkDebug?.setEnabled(enabled)
      walkContact=null
      markDirty()
    },
    setWalkHour(hour){atmosphere.setHour(hour,walking.pose)},
    /** 'auto', 'low', 'standard', 'high' or 'battery'. Returns the applied tier's name. */
    setGraphicsQuality(mode){
      qualityMode=mode
      quality.restoreScale()
      timing.interrupt()
      applyGraphics()
      return graphics().name
    },
    timing,
    get graphicsQuality(){return {mode:qualityMode,tier:graphics().name,scale:quality.scale}},
    setWalkOutfit,
    get walkOutfit(){return outfit},
    playCheckIn(){walkAudio.checkIn()},
    setWalkSound(enabled){return walkAudio.setEnabled(enabled)},
    get walkSession(){return session.state},
    /** The NPC turns to the walker and the view turns to the NPC; endConversation releases both. */
    beginConversation(id){
      const npc=npcSim?.beginConversation(id)
      if(!npc)return null
      conversationId=id
      // Choose the free side once so the controls never move under a tap
      // as the camera eases towards the speaker.
      const speakerX=coords.set(npc.x,npc.y+1.4,npc.z).project(walking.camera).x
      walking.faceToward({x:npc.x,z:npc.z})
      setInteractable(null)
      return {npc,speakerX}
    },
    endConversation(id){
      npcSim?.endConversation(id)
      if(conversationId===id){conversationId=null;walking.faceToward(null)}
    },
    /** A guide walks ahead along route points [[x, z]…] to `placeId`, waiting for the walker. */
    startGuide(id,points,placeId,stairsFree){
      const canJoin=(to,from)=>stairsFree ? walking.isStepFree(from,to) : walking.canReach(to,from)
      const options=stairsFree ? {stairsFree:true,stepFreeEdge:(a,b)=>walking.stepFreeEdge(a,b)} : undefined
      const npc=npcSim?.startGuide(id,points,placeId,canJoin,
        (from,to)=>planWalkPath(from,{point:to},(target,start)=>canJoin(target,start??from),options)?.points)
      if(npc)escortTalk.begin(npc,placeId)
      return npc
    },
    /** The NPC walks with the walker until sent home; one at a time. */
    startCompanion(id){
      const npc=npcSim?.startCompanion(id)
      if(npc)escortTalk.begin(npc)
      return npc
    },
    sendHome(id){
      npcSim?.sendHome(id)
      if(escortTalk.speaker?.id===id)escortTalk.end()
    },
    /** { id, kind: 'guide' | 'follow', placeId } for whoever is escorting the walker, or null. */
    get escort(){
      const npc=npcSim?.escort
      return npc ? {id:npc.id,kind:npc.escort.kind,placeId:npc.escort.placeId ?? null,
        waiting:npc.escort.behind>.75 || npc.escort.blocked>.75 || !!npc.escort.arrived} : null
    },
    previewPoint,endPreview,walkToNpc,interact:()=>inspectWalkSign(),
    get npcs(){return npcSim?.npcs ?? []},
    npc(id){return npcSim?.byId.get(id)},
    /** Ends an arrival or quick-travel flight at once, landing where it was heading. */
    cancelCameraTransition(){
      walking.skipArrival()
      if(walkFlight){
        const flight=walkFlight
        walkFlight=null
        finishWalkJump(flight)
      }
      markDirty()
    },
    setWalkTurn,setWalkDestination,setWalkRouteProgress,
    startWalk({placeId='gate', point, yaw, points, view}={}){
      cancelGroundPick()
      const start=view ? null : point ? {point,yaw} : walkEntry(byId.get(placeId),points)
      const radius=point?2.5:9
      const indoors=view?.world==='block-b'
      if(indoors){
        // A saved spot inside Block B opens there, at its own floor: the interior
        // must have room for the walker at that exact position.
        const wasCampus=activeWorld!=='block-b'
        const instance=blockBInterior.activateNow()
        if(!walking.startViewIn(view,{space:instance.space,interior:'block-b-interior'})){
          if(wasCampus)blockBInterior.deactivate()
          return false
        }
        if(wasCampus){
          const escort=npcSim?.escort
          if(escort?.escort.kind==='guide'){npcSim.dismiss(escort.id);escortTalk.end()}
          walkSigns.hide()
          walkTarget.visible=false
        }
        activeWorld='block-b'
        attachWalkExtras(instance.scene)
        renderer.shadowMap.needsUpdate=true
        onWorldChange({world:'block-b',zone:blockBInterior.zoneLabel(walking.pose)})
      }else if(activeWorld==='block-b'){
        // Leave the interior only once the outdoor start is known to be clear, so a
        // failed start keeps the walker, the view and collisions in Block B.
        const campus=walking.campusSpace
        if(!(view ? walking.canStartView(view) : campus.spawn(start.point,radius)))return false
        walking.useCampusSpace()
        blockBInterior.deactivate()
        activeWorld='campus'
        attachWalkExtras(world)
        onWorldChange({world:'campus',zone:null})
      }
      if(indoors){
        // Already placed in Block B above.
      }else if(view){
        if(!walking.startView(view))return false
      }else if(!walking.start(start.point,start.yaw,radius))return false
      walkFlight=null
      walking.setPaused(false)
      // A restored viewpoint keeps its exact camera; other starts settle in.
      ensureNpcs()
      npcView.setVisible(true)
      loadCharacters()
      if(!view)walking.beginArrival()
      session.transition(view ? 'exploring' : 'arriving')
      walkContact=null
      walkDebug?.hide()
      quality.reset()
      walkAudio.silence()
      if(movement){
        const {target,yaw,pitch,zoom,near}=movement
        movement=null
        pose(target,yaw,pitch,zoom,near)
      }
      controls.enabled=false
      atmosphere.start(walking.pose)
      groundRoute(true)
      syncCover(walking.interior)
      updateWalkSigns(walking.pose)
      previous=performance.now()
      return true
    },
    stopWalk(){
      walkFlight=null
      stopWalkReplay()
      if(activeWorld==='block-b'){
        blockBInterior.deactivate()
        activeWorld='campus'
        attachWalkExtras(world)
        onWorldChange({world:'campus',zone:null})
      }
      walking.stop()
      timing.stop()
      if(quality.scale!==1){quality.restoreScale();renderer.setPixelRatio(pixelRatio())}
      cullCells(null)
      contactShadows.hide()
      npcView?.setVisible(false)
      npcSim?.resetEscorts()
      escortTalk.end()
      // Students handed back from their animated stand-ins are drawn again now:
      // with reduced motion nothing else would redraw them before a download.
      if(crowdCharacters?.active){crowdCharacters.clear();actors.redraw()}
      setInteractable(null)
      conversationId=null
      npcChase=null
      preview=null
      session.transition('overview')
      walkDebug?.hide()
      quality.reset()
      syncWalkTarget()
      syncCover(null)
      walkSigns.hide()
      setWalkTurn(null)
      controls.enabled=true
      walkAudio.silence()
      atmosphere.stop()
      groundRoute(false)
      report()
    },
    inspect(id, mode){
      cancelGroundPick()
      const facade=facadeViews[id]
      if(!facade)return
      const detail=facade[mode] ?? facade
      const p=byId.get(facade.building || id)
      const bearing=detail.keyRotation ?? facade.keyRotation
      const keyRotation=bearing===undefined ? 0 : p.rotation+bearing
      if(buildingView?.building!==p.id){
        closeBuildingView()
        buildingView=createBuildingView(p,[...kit.ownerMeshes,...actors.buildingMeshes],signage.boards,keyRotation)
        renderer.shadowMap.needsUpdate=true
      }else if(buildingView.setKeyRotation(keyRotation)){
        renderer.shadowMap.needsUpdate=true
      }
      selected=id
      view='3d'
      controls.enableRotate=true
      controls.mouseButtons.LEFT=THREE.MOUSE.ROTATE
      const roof=mode==='roof'
      const defaultRoof=roof && !facade.roof
      // Buildings with their own section view (OPD) clip through it like the library.
      const section=(mode==='atrium'||mode==='interior') && facade[mode]
      const atrium=mode==='atrium' && !section
      const target=defaultRoof ? new THREE.Vector3(p.x,p.h*.46,p.z)
        : atrium ? localPosition(p,0,11,-2) : localPosition(p,detail.x,detail.y,detail.z)
      const span=defaultRoof ? Math.max(p.w,p.d)*1.42 : atrium ? 44 : detail.width
      const verticalSpan=defaultRoof ? Math.max(p.w,p.d)*1.12 : atrium ? 33
        : (detail.height ?? (id==='auditorium' ? 17 : Math.max(18,p.h*1.59)))
      const zoom=Math.min(camera.right*2/span,camera.top*2/verticalSpan)
      const yaw=p.rotation+(atrium?.13:detail.yaw)
      const pitch=roof?(facade.roof?.pitch??1.21):atrium?.32:(detail.pitch??.26)
      requestPose(target,yaw,pitch,zoom,atrium?distance-3:section?distance-(section.section??3):overviewNear)
    },
    focus(id){
      cancelGroundPick()
      closeBuildingView()
      const p=byId.get(id)
      if(!p)return
      selected=id
      const s=cameraState(),target=new THREE.Vector3(p.x,Math.max(0,p.h*.20),p.z)
      const available=Math.min(camera.top*2,camera.right*2)
      requestPose(target,s.yaw,s.pitch,THREE.MathUtils.clamp(available/(Math.max(p.w,p.d)*1.8+19),1.45,5.5),overviewNear)
    },
    frameRoute,
    overview(){
      cancelGroundPick()
      closeBuildingView()
      selected=null;fit()
      requestPose(homeCenter,view==='plan'?0:homeYaw,view==='plan'?Math.PI/2-.004:homePitch,1,overviewNear)
    },
    zoom(delta){const s=cameraState();requestPose(controls.target,s.yaw,s.pitch,(movement?.zoom??s.zoom)*1.24**delta)},
    north(){const s=cameraState();requestPose(controls.target,0,s.pitch,s.zoom)},
    rotate(delta){const s=cameraState();requestPose(controls.target,(movement?.yaw??s.yaw)+delta,s.pitch,s.zoom)},
    setView(next){
      cancelGroundPick()
      closeBuildingView()
      view=next==='plan'?'plan':'3d';controls.enableRotate=view!=='plan';controls.mouseButtons.LEFT=view==='plan'?THREE.MOUSE.PAN:THREE.MOUSE.ROTATE;fit()
      requestPose(selected?controls.target:homeCenter,view==='plan'?0:homeYaw,view==='plan'?Math.PI/2-.004:homePitch,camera.zoom,overviewNear)
    },
    setLayer(key,enabled){
      dirty=true
      if(key==='students'||key==='traffic'){actors.setLayer(key,enabled);return}
      if(key==='routes'){routeEnabled=enabled;if(route)route.visible=enabled;return}
      kit.meshes.filter(m=>m.userData.layer===key).forEach(m=>{m.visible=enabled;m.userData.layerOn=enabled;setWalkSolid(m,enabled)})
      cullX=undefined
      walking.clearAccessibleEdges()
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
      cancelAnimationFrame(frame);ro.disconnect();clearTimeout(followUp)
      cancelGroundPick()
      reducedMotion.removeEventListener('change',markDirty)
      document.removeEventListener('visibilitychange',onVisibility)
      disposed=true
      walkAudio.dispose();atmosphere.dispose();contactShadows.dispose();npcView?.dispose();crowdCharacters?.dispose()
      walkTarget.geometry.dispose();walkTarget.material.dispose();walkDebug?.dispose()
      renderer.domElement.removeEventListener('pointerdown',start)
      renderer.domElement.removeEventListener('pointerup',pick)
      renderer.domElement.removeEventListener('dblclick',walkAt)
      walkSigns.dispose();walkArrow.geometry.dispose();arrowMaterial.dispose()
      walking.dispose();controls.dispose();closeBuildingView();actors.dispose();signage.dispose();clearRoute();grounds.dispose();kit.dispose()
      blockBInterior.dispose();worldTransition.dispose()
      sun.shadow.dispose();renderer.dispose();renderer.domElement.remove()
    }
  }
}
