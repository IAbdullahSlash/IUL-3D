import { places } from './places.js'
import { campusPaths as paths, campusFootprints, campusStreets, namedFootprints, namedFootprintsById, inCampus, siteOutline } from './campus-site.js'
import {
  aisleAngles, balconyFloor, courtyardPalms, frontEdge, frontWing, panelRowSpacing, rearWings,
  solarRuns, stairPavilions, terrace, terraceArc, terraceBands, terraceReturns,
} from './block-b-layout.js'
import {
  blockDArrays, blockDArraySize, blockDDeck, blockDParkedBikes, blockDPlanting,
  blockDPlaza, blockDPorticoRoof, blockDTanks, blockDTower, blockDWings, blockDYaw,
} from './block-d-layout.js'
import {
  blockEArrays, blockELayout, blockERoofRooms, blockEWings,
  blockFArrays, blockFLayout, blockFRoofRooms, blockNLayout, courtWings,
} from './teaching-layouts.js'
import { libraryArrays, libraryLayout, libraryVaults } from './library-layout.js'
import { adminLayout } from './admin-block.js'
import { barrelHall, boysHall4, boysHostelNorth, boysHostelSouth, girlsHostel, girlsOldHostel } from './hostel-layouts.js'
const hostelPlans = {
  'boys-hostel-south': boysHostelSouth, 'boys-hostel-north': boysHostelNorth, 'boys-hall-4': boysHall4,
  'girls-hostel': girlsHostel, 'girls-old-hostel': girlsOldHostel,
}
import {
  hospitalAmbulanceBays, hospitalConnectors, hospitalEast, hospitalLayout, hospitalTower, hospitalWest,
  medicalLayout, outpatientLayout,
} from './clinical-layouts.js'

const refinedBlocks = new Set(['block-a', 'block-b', 'library', 'block-d', 'block-e', 'block-f', 'block-n', 'medical', 'hospital', 'opd'])

const TAU = Math.PI * 2
const initialHeading = -25 * Math.PI / 180
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi))
const at = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]

function randomGenerator(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function local(p, x, z) {
  const angle = p.rotation || 0
  return [p.x + x * Math.cos(angle) + z * Math.sin(angle),
    p.z - x * Math.sin(angle) + z * Math.cos(angle)]
}

function contains(p, x, z, margin = 0) {
  const angle = -(p.rotation || 0)
  const dx = x - p.x, dz = z - p.z
  return Math.abs(dx * Math.cos(angle) + dz * Math.sin(angle)) <= p.w / 2 + margin &&
    Math.abs(-dx * Math.sin(angle) + dz * Math.cos(angle)) <= p.d / 2 + margin
}

function roadDistance(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1]
  const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1)
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz)
}

function rect(p, x, z, w, d) {
  return [[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]].map(([a,b]) => local(p,a,b))
}

function hitPolygon(x, y, points) {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i], [xj, yj] = points[j]
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

export function createCampusPlan(host, {onSelect = () => {}, onCameraChange = () => {}} = {}) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-label', 'Interactive illustrated campus map')
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab'
  host.append(canvas)
  const context = canvas.getContext('2d')
  const backing = document.createElement('canvas')
  const base = backing.getContext('2d')
  let ctx = base

  const corners = siteOutline
  const bounds = [0,1].map(i => [Math.min(...corners.map(p=>p[i])),Math.max(...corners.map(p=>p[i]))])
  const center = bounds.map(([a,b])=>(a+b)/2)
  const [spanX, spanZ] = bounds.map(([a,b])=>Math.max(100,b-a))
  let target = [...center], heading = initialHeading, view = '3d', magnification = 1
  let width = 0, height = 0, ratio = 1, unit = 1, squash = .69, elevation = .72, cos = 1, sin = 0
  let dirty = true, alive = true, raf = 0, lastFrame = -1, selected = null, route = null
  let hitAreas = []
  const layers = {trees:true, buildings:true, traffic:true, students:true, routes:true}
  const isRoad = p => !/walk|pedestrian|foot|trail/i.test(p.kind || '')
  const vegetation = [], random = randomGenerator(52813)
  const streetContext = campusStreets
  const allPaths = [...paths, ...streetContext]
  const contextBuildings = []
  for (const building of campusFootprints) {
    const ring = building.ring.slice()
    const x = ring.reduce((sum, point) => sum + point[0], 0) / ring.length
    const z = ring.reduce((sum, point) => sum + point[1], 0) / ring.length
    if (places.some(p => contains(p,x,z,1) || ring.some(([px,pz])=>contains(p,px,pz,.3)))) continue
    if (ring.reduce((sum,p,i)=>{ const q=ring[(i+1)%ring.length]; return sum + p[0]*q[1]-q[0]*p[1] },0)<0) ring.reverse()
    contextBuildings.push({ring, x, z, h:clamp(building.height || 5, 3.5, 18)*.83})
  }
  const nearBuilding = (x,z) => namedFootprints.some(p=>hitPolygon(x,z,p)) || contextBuildings.some(b=>hitPolygon(x,z,b.ring))
  const intersectPath = (x,z,padding) => allPaths.some(p=>p.points.some((a,i)=>i && roadDistance(x,z,p.points[i-1],a) < (p.width || 5)/2+padding))

  for (let i=0;i<1800 && vegetation.length < 330;i++) {
    const x = center[0]+(random()-.5)*spanX*1.27, z = center[1]+(random()-.5)*spanZ*1.27
    const r = 1.8+random()*2.6
    if (!inCampus(x,z) || nearBuilding(x,z) || places.some(p=>contains(p,x,z,r+1)) || intersectPath(x,z,r+.8)) continue
    vegetation.push({x,z,r,seed:random(),conifer:random()<.15})
  }
  // Trees planted at regular intervals along the main avenues.
  for (const path of paths.filter(isRoad)) {
    for (let i=1;i<path.points.length;i++) {
      const a=path.points[i-1], b=path.points[i], length=Math.hypot(b[0]-a[0],b[1]-a[1])
      for(let n=8;n<length-5;n+=12) {
        const p=at(a,b,n/length), side=n%24<12?1:-1
        const offset=side*((path.width || 5)/2+3.5)
        const x=p[0]-(b[1]-a[1])/length*offset, z=p[1]+(b[0]-a[0])/length*offset
        if (inCampus(x,z) && !nearBuilding(x,z) && !places.some(p=>contains(p,x,z,3)) && !intersectPath(x,z,2))
          vegetation.push({x,z,r:2.7+random(),seed:random(),conifer:false})
      }
    }
  }

  for(const lawn of places.filter(p=>p.kind==='garden')){
    for(const dx of [-.35,.35]){
      for(const dz of [-.3075,-.1025,.1025,.3075]){
        const [x,z]=local(lawn,lawn.w*dx,lawn.d*dz)
        vegetation.push({x,z,r:4.2,seed:random(),palm:true})
      }
    }
  }
  const actors = []
  for (const path of paths) {
    const vehicle = isRoad(path), pace = vehicle?4.3:1.1
    for (let i=1;i<path.points.length;i++) {
      const a = path.points[i-1], b = path.points[i], length=Math.hypot(b[0]-a[0],b[1]-a[1])
      const count=Math.floor(length / (!vehicle?19:path.kind==='external'?46:140))
      for(let j=0;j<count;j++) {
        const dir=random()<.5?-1:1
        actors.push({a,b,length,vehicle,bike:vehicle && path.kind !== 'external',dir,pace:vehicle && j%5===0?0:pace*(.7+random()*.6),
          offset: vehicle ? dir*(path.width||5)*.2 : (random()-.5)*1.3,
          phase:(j+random())/count,color:(vehicle?['#c44940','#f6ece0','#2c505e','#d0aa58','#698795']:['#bb513d','#e9c368','#667fb1','#347265','#704153'])[Math.floor(random()*5)]})
      }
    }
  }

  function camera() {
    cos=Math.cos(heading); sin=Math.sin(heading)
    squash=view==='plan'?1:.68; elevation=view==='plan'?0:.74
    const xs=[], ys=[]
    for(const [x,z] of corners) {
      xs.push(cos*x+sin*z); ys.push((-sin*x+cos*z)*squash)
    }
    const w=Math.max(1,Math.max(...xs)-Math.min(...xs)), h=Math.max(1,Math.max(...ys)-Math.min(...ys))
    unit = Math.min(width*.93/w, height*.85/h)*magnification
  }

  function projectWorld(x,z,y=0) {
    const dx=x-target[0], dz=z-target[1]
    return [width*.5+(dx*cos+dz*sin)*unit,height*.5+((-dx*sin+dz*cos)*squash-y*elevation)*unit]
  }

  function screenPolygon(points, fill, stroke, weight=1) {
    ctx.beginPath()
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y))
    ctx.closePath()
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=weight;ctx.stroke()}
  }
  const poly=(points,h,fill,stroke,line)=>screenPolygon(points.map(([x,z])=>projectWorld(x,z,h)),fill,stroke,line)
  function line(points,h,color,weight,dash) {
    ctx.beginPath()
    points.forEach(([x,z],i)=>{const [a,b]=projectWorld(x,z,h);if(i)ctx.lineTo(a,b);else ctx.moveTo(a,b)})
    ctx.strokeStyle=color; ctx.lineWidth=weight;ctx.setLineDash(dash||[]);ctx.stroke();ctx.setLineDash([])
  }
  function disc(x,z,h,r,fill, yScale=squash) {
    const [a,b]=projectWorld(x,z,h)
    ctx.beginPath();ctx.ellipse(a,b,r*unit,r*unit*yScale,0,0,TAU);ctx.fillStyle=fill;ctx.fill()
  }
  function prism(points,bottom,top,roof,sides,windows=false) {
    const low=points.map(p=>projectWorld(...p,bottom)), high=points.map(p=>projectWorld(...p,top))
    const faces = points.map((p,i)=>{
      const j=(i+1)%points.length, q=points[j]
      return {i,j,depth:(-p[0]*sin+p[1]*cos-q[0]*sin+q[1]*cos)/2}
    }).sort((a,b)=>a.depth-b.depth)
    if (view==='3d') for(const {i,j} of faces) {
      if(high[j][0]>=high[i][0]) continue
      const a=points[i],b=points[j], wallColor=sides[i%2]
      screenPolygon([low[i],low[j],high[j],high[i]],wallColor)
      if (!windows) continue
      const bays = Math.floor(Math.hypot(b[0]-a[0],b[1]-a[1])/3.35)
      const floors=Math.max(1,Math.round((top-bottom)/3.65))
      for(let f=0;f<floors;f++) {
        const y=bottom+(f+.23)*(top-bottom)/floors, windowH=(top-bottom)/floors*.51
        for(let k=0;k<bays;k++) {
          const p=at(a,b,(k+.2)/bays),q=at(a,b,(k+.8)/bays)
          screenPolygon([projectWorld(...p,y),projectWorld(...q,y),projectWorld(...q,y+windowH),projectWorld(...p,y+windowH)],i%2?'#4f7379':'#38575a')
        }
      }
    }
    screenPolygon(high, roof,'rgba(83,91,76,.19)',Math.max(.4,unit*.17))
  }

  const grass = p => p.category==='Grounds' || /ground|court|field|garden|stadium|lawn/i.test(p.kind)
  function ground(p) {
    const d=p.d,w=p.w, kind=p.kind+' '+p.name
    const white='#edf1d5'
    const outline=rect(p,0,0,w,d)
    poly(outline,0,'#a1bb82','#829b72',Math.max(.5,unit))
    if(/garden|lawn/i.test(kind)){
      poly(outline,.01,'#ba9380')
      poly(rect(p,0,0,w-2.4,d-2.4),.03,'#739754')
      const [bx,bz]=local(p,-w*.22,d*.11)
      for(let i=0;i<16;i++){
        const a=i*TAU/16
        const [x,z]=local(p,-w*.22+Math.cos(a)*2.3,d*.11+Math.sin(a)*3.7)
        disc(x,z,.65,.82,'#587746')
      }
      disc(bx,bz,2.2,1.65,'#4c724b')
      if(view==='3d'){
        const [u,v]=projectWorld(bx,bz,4.5)
        screenPolygon([[u,v-unit*1.8],[u-unit*1.05,v+unit],[u+unit*1.05,v+unit]],'#54764b')
      }
      return
    }
    if(/basket|tennis|volley|badminton|court/i.test(kind)) {
      poly(rect(p,0,0,w*.94,d*.94),.1,'#b78068')
      const border=rect(p,0,0,w*.83,d*.84)
      line([...border,border[0]],.2,white,Math.max(.5,unit*.23))
      line([local(p,-w*.41,0),local(p,w*.41,0)],.2,white,Math.max(.5,unit*.23))
      return
    }
    const tones=['#82a36b','#88a76e','#89ad72','#8bae76','#88aa6e']
    for(let i=0;i<16;i++)poly(rect(p,0,-d/2+(i+.5)*d/16,w-.1,d/16+.04),.12,tones[i%tones.length])
    // Cross-ground cricket strip and the courts measured from imagery (see site-details.js).
    poly(rect(p,-17,35,3.05,20.12),.20,'#b9b18c')
    for(const side of [-1,1]){
      line([local(p,-18.5,35+side*9),local(p,-15.5,35+side*9)],.23,white,Math.max(.3,unit*.12))
    }
    poly(rect(p,44,-46,26,40),.15,'#b8ab83')
    poly(rect(p,55,6,32,19),.2,'#b3523f')
    poly(rect(p,55,6,28,15),.22,'#c4653f')
    poly(rect(p,59,50,33,34),.2,'#b5574a')
    for(const row of [-1,1])poly(rect(p,59,50+row*8.4,23.8,11),.22,'#355f98')
    const flags=['#cb6449','#dfbc47','#54976c','#51869e','#e6e4d8']
    for(let i=0;i<9;i++){
      const x=(i-4)*9.2,z=-d/2+1.4
      const foot=local(p,x,z),tip=local(p,x+1.4,z)
      screenPolygon([projectWorld(...foot,.1),projectWorld(...foot,5.1)],null,'#d5d8c9',Math.max(.45,unit*.13))
      screenPolygon([projectWorld(...foot,5.1),projectWorld(...tip,4.65),projectWorld(...foot,4.2)],flags[i%flags.length])
    }

  }

  function architecture(p) {
    if (p.id === 'block-a') {
      const walls = ['#cfcec0', '#e9e7dc']
      prism(rect(p, 0, 0, p.w, p.d), 0.21, p.h, '#c4bdb0', walls, true)
      prism(rect(p, 3.25, 18, 4.45, 5.4), p.h, p.h + 1.94, '#e2ddce', walls)
      return
    }
    if (p.id === 'block-b') {
      drawBlockB(p)
      return
    }
    if (p.id === 'block-d') {
      drawBlockD({ ...p, rotation: p.rotation + blockDYaw })
      return
    }
    if (p.id === 'block-e') {
      const { yaw, deck, tower } = blockELayout
      const model = { ...p, rotation: p.rotation + yaw }
      const towers = [tower, { ...tower, x: -tower.x }]
      drawTeachingCourt(model, blockEWings, deck, towers, blockEArrays, blockERoofRooms, 3.34)
      return
    }
    if (p.id === 'block-f') {
      const { w, d, deck, court } = blockFLayout
      drawTeachingCourt(p, courtWings(w, d, court), deck, [],
        blockFArrays.map(([x, z]) => [x, z, 3.82]), blockFRoofRooms, 2.5)
      return
    }
    if (p.id === 'block-n') {
      drawBlockN(p)
      return
    }
    if (p.id === 'library') {
      drawLibrary(p)
      return
    }
    if (p.id === 'hospital') {
      drawHospital(p)
      return
    }
    if (p.id === 'medical' || p.id === 'opd') {
      drawClinicalWing(p, p.id === 'medical' ? medicalLayout : outpatientLayout)
      return
    }
    const hostel = hostelPlans[p.id]
    if (hostel) {
      const walls = ['#d4d6d1', '#f3f2ec']
      for (const wing of hostel.wings)
        prism(rect(p, wing.x, wing.z, wing.w, wing.d), 0.2, wing.floors * 3.3 + 0.9, '#d6d8d3', walls, true)
      for (const [x, z] of hostel.towers || [])
        prism(rect(p, x, z, 6.4, 6.4), 0.2, hostel.floors * 3.3 + 4.4, '#3a78bf', walls)
      if (hostel.dome) {
        const { x, z, r } = hostel.dome, top = hostel.floors * 3.3 + 0.6
        prism(rect(p, x, z, r * 2, r * 2), top, top + 4.2, '#eef0ee', walls)
        prism(rect(p, x, z, r * 1.5, r * 1.5), top + 4.2, top + 4.2 + r, '#3a78bf', ['#3570b1', '#4a88c8'])
      }
      return
    }
    if (p.id === 'barrel-hall') {
      prism(rect(p, 0, 0, p.w, p.d), 0.2, barrelHall.eaves, '#f2f2ee', ['#cfd3d1', '#e3e5e2'])
      prism(rect(p, 0, 0, p.w * 0.62, p.d), barrelHall.eaves, p.h, '#f4f4f0', ['#dfe2df', '#f1f1ec'])
      return
    }
    if (/parking|plaza/i.test(p.kind)) {
      poly(rect(p,0,0,p.w,p.d),0,'#abafa3')
      for(let x=-p.w*.43;x<p.w*.45;x+=3.5)line([local(p,x,-p.d*.42),local(p,x,-p.d*.15)],.1,'#e7e4cf',Math.max(.4,.15*unit))
      return
    }
    const w=p.w,d=p.d,h=Math.max(1,p.h||7)
    const shade='#b79579',sun='#e2c3a1'
    const footprint=rect(p,0,0,w,d)
    poly(rect(p,0,0,w+3,d+3),.1,'#d0cfb8','#bfc3ac',.5)
    if(/gate|entry/i.test(p.kind)) {
      if (p.id === 'gate') {
        const stone=['#d6d2bd','#f0ecd9']
        for(const x of [-w/2+.95,w/2-.95]){
          prism(rect(p,x,0,1.9,1.86),0,5.34,'#efecd8',stone)
          prism(rect(p,x,0,1.94,1.90),3.9,4.11,'#5691af',['#47708c','#6297af'])
        }
        prism(rect(p,0,0,w,1.64),5.13,6.31,'#f0ecd8',stone)
      } else {
        for (const x of [-w*.43,w*.43])prism(rect(p,x,0,w*.13,d),0,h,'#dccca9',[shade,sun])
        prism(footprint,h*.78,h,'#f4e4c8',[shade,sun])
      }
      return
    }
    if (p.id === 'admin-block') {
      const walls = ['#d6d7d0', '#f4f3ee']
      prism(rect(p, 0, 0, p.w, p.d), 0.2, 15.7, '#d4d5ce', walls, true)
      for (const z of adminLayout.bays) prism(rect(p, p.w / 2 + 1.1, z, 2.2, 6.4), 0.2, 17.2, '#eef0ea', walls)
      const { x, width, height } = adminLayout.avenueEntry
      prism(rect(p, x, -p.d / 2 - 0.52, width + 1.38, 1.45), height + 0.06, height + 0.34, '#f4f3ee', walls)
      const [px, pz] = local(p, p.w / 2, adminLayout.portico.z)
      disc(px, pz, 8.6, adminLayout.portico.r + 0.8, '#eef0ea')
      return
    }
    const civic = /admin|audit/i.test(p.kind)
    const walls=/academic|library|hospital/.test(p.kind)?['#c3c4b9','#ececde']:[shade,sun]
    function wing(x,z,width,depth,height) {
      prism(rect(p,x,z,width,depth),.18,height,'#d9d1be',walls,true)
      prism(rect(p,x,z,width+.65,depth+.65),height-.22,height+.5,'#eee6d4',['#cfbca3','#daccb4'])
      poly(rect(p,x,z,Math.max(.5,width-2),Math.max(.5,depth-2)),height+.52,'#cdc7b7')
      if(width>12 && depth>8){
        prism(rect(p,x-width*.23,z+depth*.12,Math.min(7,width*.24),Math.min(5,depth*.24)),
          height+.6,height+2.1,'#e9dfc9',['#adab9d','#c3bfb0'])
        for(let i=0;i<3;i++)poly(rect(p,x+width*.13+i*1.5,z-depth*.18,1.1,Math.min(6,depth*.27)),height+.55,'#71898d','#acb9b2',.35)
      }
    }
    if(/courtyard|u-wing|u-shape|quad/.test(p.style||'')){
      const parts=[[0,-d*.33,w,d*.34,h],[-w*.37,d*.17,w*.26,d*.66,h-.3],[w*.37,d*.17,w*.26,d*.66,h-.3]]
      if(/court|quad/.test(p.style))parts.push([0,d*.37,w*.49,d*.26,h*.72])
      parts.sort((a,b)=>{const u=local(p,a[0],a[1]),v=local(p,b[0],b[1]);return (v[0]-u[0])*sin+(u[1]-v[1])*cos})
      for(const part of parts)wing(...part)
    } else wing(0,0,w,d,h)
    if(p.kind==='cafe'){
      const r=rect(p,0,0,w+1.4,d+1.4),ridge1=local(p,0,-d/2-.7),ridge2=local(p,0,d/2+.7)
      screenPolygon([projectWorld(...r[0],h+.6),projectWorld(...ridge1,h+2.65),projectWorld(...ridge2,h+2.65),projectWorld(...r[3],h+.6)],'#91c1d0')
      screenPolygon([projectWorld(...r[1],h+.6),projectWorld(...ridge1,h+2.65),projectWorld(...ridge2,h+2.65),projectWorld(...r[2],h+.6)],'#6f9fb1')
    }
    if(civic){
      const [dx,dz]=local(p,0,d*.32)
      const radius=Math.min(w*.16,d*.32)
      const [u,v]=projectWorld(dx,dz,h+.8)
      ctx.beginPath()
      ctx.ellipse(u,v,radius*unit,radius*unit*(view==='plan'?1:.73),0,0,TAU)
      const shine=ctx.createRadialGradient(u-radius*unit*.25,v-radius*unit*.26,0,u,v,radius*unit)
      shine.addColorStop(0,'#e6cfaa');shine.addColorStop(.65,'#d2b997');shine.addColorStop(1,'#b99b76')
      ctx.fillStyle=shine;ctx.fill()
    }

  }

  function drawBlockB(p) {
    const items = []
    function add(x, z, draw) {
      const [wx, wz] = local(p, x, z)
      items.push({ depth: -wx * sin + wz * cos, draw })
    }
    poly(rect(p, 5.8, 26.5, 32, 20), 0.18, '#bfb9a9')
    poly(rect(p, 5.8, 26.5, 28.5, 16.5), 0.24, '#8a9672')
    poly(rect(p, frontWing.x, frontEdge + 1.6, frontWing.w, 4), 0.23, '#c7c0b3')
    add(terrace.x, terrace.z - terrace.rz / 2, () => {
      for (const wing of terraceReturns)
        prism(rect(p, wing.x, wing.z, wing.w, wing.d), 0.13, wing.h, '#b8b2a3', ['#d6d1c2', '#e3dfd4'])
      for (const band of terraceBands) for (const sweep of band.sweeps) {
        const outline = [...terraceArc(band.outer, sweep).reverse(), ...terraceArc(band.inner, sweep)]
        prism(outline.map(([x, z]) => local(p, x, z)), band.bottom, band.top,
          band.weathered ? '#beb4a2' : band.color, ['#c8c0b0', '#ded8c9'])
      }
      for (const angle of aisleAngles) for (const offset of [-0.035, 0.035]) {
        const a = angle + offset
        const cheek = [0.74, 0.95].map(r => local(p, terrace.x + r * terrace.rx * Math.cos(a),
          terrace.z - r * terrace.rz * Math.sin(a)))
        line(cheek, terrace.deck + 1.7, '#eeeae0', Math.max(0.45, unit * 0.21))
      }
    })
    if (layers.trees) for (const [x, z, h] of courtyardPalms) {
      const [wx, wz] = local(p, x, z)
      add(x, z, () => tree({ x: wx, z: wz, r: h * 0.47, seed: 0.44, palm: true }))
    }
    for (const wing of [...rearWings, frontWing]) {
      const { x, z, w, d, h } = wing
      const onRoof = item => Math.abs(item.x - x) < w / 2 && Math.abs(item.z - z) < d / 2
      add(x, z, () => {
        prism(rect(p, x, z, w, d), 0.2, h, '#b9b5a9', ['#c9c9bd', '#eeeae0'], true)
        poly(rect(p, x, z, w, d), h + 0.4, '#b9b5a9', '#eeeae0', Math.max(0.5, unit * 0.35))
        for (const run of solarRuns.filter(onRoof)) for (let i = 0; i < run.rows; i++) {
          const rowZ = run.z + (i + 0.5 - run.rows / 2) * panelRowSpacing
          poly(rect(p, run.x, rowZ, run.w, 1.8), h + 0.65, '#465f88', '#b4bcc1', Math.max(0.2, unit * 0.09))
        }
        for (const head of stairPavilions.filter(onRoof))
          prism(rect(p, head.x, head.z, head.w, head.d), h, h + 2.6, '#cecabd', ['#dbdad0', '#f2efe5'])
        if (wing === frontWing)
          prism(rect(p, x - 0.6, frontEdge + 0.83, 16.5, 2.38), balconyFloor - 0.22, balconyFloor + 0.8,
            '#ccc6b9', ['#4785a5', '#eeeae0'])
      })
    }
    items.sort((a, b) => a.depth - b.depth).forEach(item => item.draw())
  }

  function drawBlockD(p) {
    const { x, z, w, d } = blockDPlaza
    poly(rect(p, x, z, w, d), 0.22, '#b98679', '#d0b1a2', 0.5)
    for (const bed of blockDPlanting)
      poly(rect(p, bed.x, bed.z, bed.w, bed.d), 0.32, '#728752', '#d3d6c0', Math.max(0.5, unit * 0.23))
    const wings = [...[...blockDWings, blockDPorticoRoof].map(wing => ({ ...wing, h: blockDDeck })),
      blockDTower, { ...blockDTower, x: -blockDTower.x }]
    wings.sort((a, b) => {
      const u = local(p, a.x, a.z), v = local(p, b.x, b.z)
      return (v[0] - u[0]) * sin + (u[1] - v[1]) * cos
    })
    const walls = ['#cbccc1', '#ebeadf']
    for (const wing of wings) {
      prism(rect(p, wing.x, wing.z, wing.w, wing.d), 0.23, wing.h, '#d0c9b8', walls, true)
      poly(rect(p, wing.x, wing.z, wing.w, wing.d), wing.h + 0.1, '#c1bcad', '#eeeade', Math.max(0.5, unit * 0.35))
      if (wing.h === blockDDeck) {
        for (const [x, z] of blockDArrays) {
          if (Math.abs(x - wing.x) < wing.w / 2 && Math.abs(z - wing.z) < wing.d / 2)
            poly(rect(p, x, z, blockDArraySize.w, blockDArraySize.d),
              wing.h + 0.65, '#48628a', '#b4bcc1', Math.max(0.3, unit * 0.13))
        }
        for (const [x, z] of blockDTanks) {
          if (Math.abs(x - wing.x) < wing.w / 2 && Math.abs(z - wing.z) < wing.d / 2)
            disc(...local(p, x, z), wing.h + 1.65, 0.78, '#394757')
        }
      }
    }
  }

  function depthOrder(p, a, b) {
    const u = local(p, a.x, a.z), v = local(p, b.x, b.z)
    return (v[0] - u[0]) * sin + (u[1] - v[1]) * cos
  }

  function drawTeachingCourt(p, wings, deck, towers, arrays, rooms, roomHeight) {
    const bodies = [...wings.map(wing => ({ ...wing, h: deck })), ...towers]
    bodies.sort((a, b) => depthOrder(p, a, b))
    for (const { x, z, w, d, h } of bodies) {
      prism(rect(p, x, z, w, d), 0.21, h, '#c1bcad', ['#c6c6b9', '#e8e8df'], true)
      poly(rect(p, x, z, w, d), h + 0.12, '#c7c1b3', '#e5e3d5', Math.max(0.45, unit * 0.32))
      if (h !== deck) continue
      for (const [px, pz, span] of arrays) {
        if (Math.abs(px - x) < w / 2 && Math.abs(pz - z) < d / 2)
          poly(rect(p, px, pz, span, 2.1), h + 0.66, '#536d92', '#aebac0', Math.max(0.27, unit * 0.12))
      }
      for (const [rx, rz, rw, rd] of rooms) {
        if (Math.abs(rx - x) < w / 2 && Math.abs(rz - z) < d / 2)
          prism(rect(p, rx, rz, rw, rd), h, h + roomHeight, '#e1ddd1', ['#c6c3b6', '#e1dfd4'])
      }
    }
  }

  function drawBlockN(p) {
    const { w, d, deck, tower, rooms } = blockNLayout
    const walls = ['#c3b7c4', '#e1d5df']
    prism(rect(p, 0, 0, w, d), 0.26, deck, '#d0c5ca', walls, true)
    for (const [x, z, w, d] of rooms)
      prism(rect(p, x, z, w, d), deck, deck + 3.17, '#e1d6de', walls, true)
    const cores = [tower, { ...tower, x: -tower.x }].sort((a, b) => depthOrder(p, a, b))
    for (const { x, z, w, d, h } of cores)
      prism(rect(p, x, z, w, d), 0.26, h, '#d9cbd6', walls, true)
  }

  function drawLibrary(p) {
    const { w, d, deck, skylight } = libraryLayout
    const walls = ['#ccc9bf', '#eeece3']
    prism(rect(p, 0, 0, w, d), 0.23, deck, '#c7c1b4', walls, true)
    for (const row of libraryArrays)
      poly(rect(p, row.x, row.z, row.w, row.d), deck + 0.64, '#4b6486', '#b3bac0', 0.32)
    const vaults = [...libraryVaults, { ...skylight, base: deck + 0.12, glazed: true }]
      .sort((a, b) => depthOrder(p, a, b))
    for (const { x, z, w, d, base, rise, glazed } of vaults) {
      if (!glazed) prism(rect(p, x, z, w, d), deck, base, '#f0eadc', walls)
      const shades = glazed ? ['#929fa0', '#a9b2af', '#c4cac3'] : ['#87595c', '#9b686a', '#b58280']
      for (let i = 0; i < 8; i++) {
        const a = (i / 8 - 0.5) * w, b = a + w / 8
        const top = dx => base + rise * (1 - Math.abs(dx / (w / 2)) ** 1.53)
        poly([local(p, x + a, z - d / 2), local(p, x + b, z - d / 2),
          local(p, x + b, z + d / 2), local(p, x + a, z + d / 2)], (top(a) + top(b)) / 2,
        shades[Math.min(2, Math.min(i, 7 - i))], '#c9c3b6', Math.max(0.28, unit * 0.13))
      }
    }
  }

  function drawClinicalWing(p, model) {
    const { main, wing, core, entrance } = model
    const opd = p.id === 'opd'
    const color = opd ? '#c8bba6' : '#bbc5c4'
    const walls = opd ? ['#c4b4a1', '#ded3bd'] : ['#c1c7c0', '#e4e3d7']
    const awning = { x: entrance[0], z: entrance[1] + (opd ? 1.51 : -0.78), w: opd ? 15.2 : 7.3, d: opd ? 3.2 : 1.44 }
    poly(rect(p, awning.x, entrance[1], awning.w + 3, awning.d + 2), 0.23, '#c5b7a4')
    const zones = [main, wing].sort((a, b) => depthOrder(p, a, b))
    for (const zone of zones) {
      const { x, z, w, d, h } = zone
      prism(rect(p, x, z, w, d), 0.23, h, color, walls, true)
      if (zone === main) prism(rect(p, core.x, core.z, core.w, core.d), h, core.h, '#d4d1c5', walls)
    }
    prism(rect(p, awning.x, awning.z, awning.w, awning.d), 3.64, 4.02, '#d8d2c6', walls)
  }

  function drawHospital(p) {
    const { porch, entrance, emergency, stairs } = hospitalLayout
    poly(rect(p, porch.x, entrance[1], porch.w + 2, 5.69), 0.22, '#b9ab99')
    poly(rect(p, (emergency.x + emergency.bloodBankX) / 2, emergency.wallZ + 3.6, 26, 7.12), 0.22, '#b9ab99')
    const walls = ['#b7aa99', '#d7ccbd']
    const clusters = [
      { x: hospitalWest[0].x, z: hospitalWest[0].z, tiers: hospitalWest },
      { x: hospitalEast[0].x, z: hospitalEast[0].z, tiers: hospitalEast },
      ...hospitalConnectors, hospitalTower,
      { ...stairs, h: stairs.levels * stairs.rise + 0.6 },
    ]
    for (const area of clusters.sort((a, b) => depthOrder(p, a, b))) {
      if (area.tiers) {
        let bottom = 0.24
        for (const { x, z, w, d, h } of area.tiers) {
          prism(rect(p, x, z, w, d), bottom, bottom + h, '#bdb8ab', walls, true)
          bottom += h
          poly(rect(p, x, z, w + 0.63, d + 0.63), bottom, '#a69b8f', '#c3b6a8', 0.34)
        }
      } else {
        prism(rect(p, area.x, area.z, area.w, area.d), 0.24, area.h, '#c6c3b8', walls, true)
      }
    }
    prism(rect(p, porch.x, porch.z + 1.3, porch.w, 2.6), 3.64, 4.06, '#bd8375', walls)
    const sign = hospitalLayout.sign
    line([local(p, sign.x - sign.w / 2, sign.z), local(p, sign.x + sign.w / 2, sign.z)],
      sign.y, '#365d94', Math.max(0.49, unit * 0.27))
  }

  function tree(t) {
    const {x,z,r,seed}=t
    const tint=Math.floor(seed*3)
    const dark=['#66895a','#6f9163','#5e8559'][tint],medium=['#7c9e68','#83a46e','#74966a'][tint]
    const light=['#98b87e','#a3bc85','#91b27c'][tint]
    if(view==='3d'){
      const foot=projectWorld(x,z), top=projectWorld(x,z,r*1.7)
      ctx.strokeStyle='#8c8068';ctx.lineWidth=Math.max(.7,r*unit*.18);ctx.beginPath();ctx.moveTo(...foot);ctx.lineTo(...top);ctx.stroke()
    }
    const [u,v]=projectWorld(x,z,r*1.86),size=r*unit
    if(t.palm){
      if(view==='3d'){
        for(let j=0;j<4;j++){
          screenPolygon([projectWorld(x,z,j*.42),projectWorld(x,z,(j+1)*.42)],null,
            j%2?'#b0614a':'#ede6d6',Math.max(.65,unit*.55))
        }
      }
      for(let j=0;j<9;j++){
        const a=j/9*TAU+seed
        screenPolygon([[u,v],[u+Math.cos(a-.3)*size*.79,v+Math.sin(a-.3)*size*.58-1],[u+Math.cos(a)*size*1.45,v+Math.sin(a)*size],[u+Math.cos(a+.25)*size*.8,v+Math.sin(a+.25)*size*.58]],j%2?dark:medium)
      }
      return
    }
    if(t.conifer && view==='3d'){
      screenPolygon([[u,v-size*1.7],[u+size*.8,v+size*.55],[u,v+size*.8]],dark)
      screenPolygon([[u,v-size*1.7],[u-size*.83,v+size*.4],[u,v+size*.8]],medium)
      return
    }
    const points = Array.from({length:9},(_,i)=>{
      const a=i/9*TAU+seed*.55, s=size*(.9+Math.sin(3*a+seed)*.1)
      return [u+Math.cos(a)*s,v+Math.sin(a)*s*.88]
    })
    screenPolygon(points,dark)
    const cap=[u-size*.22,v-size*.33]
    for(let i=0;i<9;i++)screenPolygon([cap,points[i],points[(i+1)%9]],i>=4 && i<7?light:i===2||i===1?dark:medium)
  }

  function planOutline(p) {
    if (refinedBlocks.has(p.id)) return namedFootprintsById.get(p.footprintId)
    return rect(p, 0, 0, p.w, p.d)
  }

  function paintBase() {
    ctx=base;camera()
    ctx.setTransform(ratio,0,0,ratio,0,0)
    ctx.fillStyle='#e9eee6';ctx.fillRect(0,0,width,height)
    ctx.lineCap='round';ctx.lineJoin='round'
    prism(siteOutline,-1.8,-.12,'#b6c6a5',['#a4b09a','#a1ad94'])
    for(const p of places)if(grass(p))ground(p)
    for(const p of streetContext) {
      line(p.points,.01,'#bbc1b4',Math.max(.6,(p.width+1.5)*unit))
      line(p.points,.02,'#c8cabd',Math.max(.4,p.width*unit))
    }
    for(const p of paths){
      const road=isRoad(p),w=p.width||4
      line(p.points,.02,road?'#a6aea1':'#b6bcab',(w+1.6)*unit)
      line(p.points,.03,road?'#d4d2c6':'#e5dfcd',(w+.85)*unit)
      line(p.points,.04,p.name==='Main avenue'?'#a99590':road?'#a7aaa2':'#caa796',w*unit)
      // Wider stretches, such as the OPD avenue on North drive, in their own paving.
      p.segmentWidths?.forEach((sw,i)=>{
        if(sw<=w)return
        const seg=[p.points[i],p.points[i+1]]
        line(seg,.02,'#a6aea1',(sw+1.6)*unit)
        line(seg,.03,'#d4d2c6',(sw+.85)*unit)
        line(seg,.04,'#d3cdc0',sw*unit)
      })
      if(p.kind==='external')line(p.points,.05,'#e7e5d4',Math.max(.4,unit*.17),[3.2*unit,4*unit])
    }
    hitAreas=[]
    const solids=layers.buildings?places.filter(p=>!grass(p) && p.kind!=='spot'):[]
    for(const p of solids){
      const offset=(p.h||6)*.38
      const fp=planOutline(p).map(([x,z])=>[x+offset,z+offset*.7])
      poly(fp,0,'rgba(73,89,65,.18)')
    }
    if(layers.trees)for(const t of vegetation)disc(t.x+t.r*.6,t.z+t.r*.4,.04,t.r*1.05,'rgba(76,101,69,.16)')
    const stack=solids.map(p=>({x:p.x,z:p.z,place:p}))
    if(layers.buildings)stack.push(...contextBuildings)
    if(layers.trees)stack.push(...vegetation)
    stack.sort((a,b)=>(b.x-a.x)*sin+(a.z-b.z)*cos)
    const hit=(p,height)=>hitAreas.push({id:p.id,points:planOutline(p).map(([x,z])=>projectWorld(x,z,height))})
    for(const p of places.filter(grass))hit(p,0)
    for(const obj of stack){
      if(obj.place){
        const p=obj.place
        architecture(p)
        const footprint=planOutline(p)
        // Roof and wall hits permit picking the façades in the pitched view.
        if(view==='3d')for(let i=0;i<footprint.length;i++){
          const a=footprint[i],b=footprint[(i+1)%footprint.length]
          hitAreas.push({id:p.id,points:[projectWorld(...a),projectWorld(...b),projectWorld(...b,p.h),projectWorld(...a,p.h)]})
        }
        hit(p,p.h)
      }else if(obj.ring){
        prism(obj.ring,0,obj.h,'#d4cdbb',['#b8ac97','#c2b7a3'])
      }else tree(obj)
    }
    // The route draws over buildings and trees so nothing hides it.
    if(layers.routes && route?.length>1){
      line(route,.11,'#063b33',Math.max(6,3.6*unit));line(route,.11,'#f6fcdf',Math.max(4.5,3.0*unit))
      line(route,.12,'#168264',Math.max(2.6,1.7*unit))
      const [sx,sz]=route[0],[ex,ez]=route.at(-1)
      disc(sx,sz,.13,Math.max(2.2,5/Math.max(unit,.01)),'#ffffff');disc(ex,ez,.13,Math.max(2.2,5/Math.max(unit,.01)),'#e2553a')
    }
    if(selected){
      const p=places.find(p=>p.id===selected)
      if(p){
        const box=refinedBlocks.has(p.id) ? planOutline(p) : rect(p,0,0,p.w+2,p.d+2)
        line([...box,box[0]],grass(p)?0:p.h+.6,'#247e65',Math.max(1.7,.65*unit))
      }
    }
    dirty=false
  }

  function activity(t) {
    if(layers.traffic){
      const blockD = places.find(p => p.id === 'block-d')
      for (const { offset, yaw } of blockDParkedBikes) {
        const [x, z] = local(blockD, ...offset)
        const bike = { x, z, rotation: blockD.rotation + yaw }
        prism(rect(bike, 0, 0, 0.55, 1.86), 0.19, 0.96, '#4c555a', ['#525a57', '#6f4746'])
      }
      const hospital = places.find(p => p.id === 'hospital')
      for (const bay of hospitalAmbulanceBays) {
        const [x, z] = local(hospital, ...bay)
        const van = { x, z, rotation: hospital.rotation + Math.PI / 2 }
        prism(rect(van, 0, 0, 2.15, 4.7), 0.22, 2.15, '#dedbd0', ['#ab9c8a', '#e4dfd4'])
      }
      for(const lot of places.filter(p=>p.kind==='parking')){
        const paints=['#697d83','#bcaa84','#dfddd1','#8a5c51','#54737a']
        for(let i=0;i<Math.floor(lot.w/3.6)-1;i++){
          for(const side of [-1,1]){
            if((i+side)%4===0)continue
            const [x,z]=local(lot,-lot.w*.45+i*3.6,side*(lot.d/2-3))
            const car={x,z,rotation:lot.rotation}, paint=paints[(i+side+5)%5]
            prism(rect(car,0,0,1.8,4),.18,1,paint,['#6d786e',paint])
            prism(rect(car,0,-.07,1.5,2.1),1,1.5,paint,['#587072','#7c8e8b'])
          }
        }
      }
    }
    for(const actor of actors){
      const {a,b,vehicle}=actor
      if(!layers[vehicle?'traffic':'students'])continue
      const u=(actor.phase+t*.001*actor.pace/actor.length)%1
      const p=at(a,b,actor.dir>0?u:1-u)
      const x=p[0]-(b[1]-a[1])/actor.length*actor.offset,z=p[1]+(b[0]-a[0])/actor.length*actor.offset
      if(actor.bike){
        const bike={x,z,rotation:Math.atan2(b[0]-a[0],b[1]-a[1])}
        prism(rect(bike,0,0,.55,1.86),.19,.96,actor.color,['#525a57',actor.color])
      }else if(vehicle){
        const car={x,z,rotation:Math.atan2(b[0]-a[0],b[1]-a[1])}
        prism(rect(car,0,0,1.8,4.1),.15,1,actor.color,['#727b72',actor.color])
        prism(rect(car,0,-.08,1.48,2.18),1,1.55,actor.color,['#536368','#75898a'])
      }else{
        disc(x,z,.63,.37,actor.color,.94);disc(x,z,1.52,.22,'#927053',1)
      }
    }
  }
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)')
  function frame(t){
    raf=0
    if(!alive)return
    if(dirty || t-lastFrame>=90){
      if(dirty)paintBase()
      ctx=context;ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(backing,0,0);ctx.setTransform(ratio,0,0,ratio,0,0)
      activity(reducedMotion.matches ? 0 : t);lastFrame=t
    }
    if(!reducedMotion.matches && (layers.students || layers.traffic))raf=requestAnimationFrame(frame)
  }
  function changed(){
    if(alive && !raf)raf=requestAnimationFrame(frame)
    camera();dirty=true
    onCameraChange({heading:(heading*180/Math.PI+360)%360,view})
  }
  const observer=new ResizeObserver(()=>{
    width=Math.max(1,host.clientWidth);height=Math.max(1,host.clientHeight)
    ratio=Math.min(window.devicePixelRatio||1,2)
    canvas.width=backing.width=Math.round(width*ratio);canvas.height=backing.height=Math.round(height*ratio);changed()
  })
  function zoom(delta){magnification=clamp(magnification*1.2**delta,.48,6);changed()}
  function rotate(angle){heading+=angle;changed()}
  const pointers=new Map()
  let start=null, dragged=false, pinch=0
  function down(e){
    pointers.set(e.pointerId,[e.clientX,e.clientY]);canvas.setPointerCapture(e.pointerId)
    if(pointers.size===1){start=[e.clientX,e.clientY];dragged=false;canvas.style.cursor='grabbing'}
    else{dragged=true;pinch=distance()}
  }
  function distance(){const [a,b]=[...pointers.values()];return Math.hypot(b[0]-a[0],b[1]-a[1])}
  function move(e){
    const prev=pointers.get(e.pointerId);if(!prev)return
    pointers.set(e.pointerId,[e.clientX,e.clientY])
    if(pointers.size>1){
      const current=distance()
      if(pinch && current) magnification=clamp(magnification*current/pinch,.48,6)
      pinch=current;changed();return
    }
    if(!dragged && Math.hypot(e.clientX-start[0],e.clientY-start[1])<3)return
    dragged=true
    const dx=(e.clientX-prev[0])/unit,dy=(e.clientY-prev[1])/unit/squash
    target=[target[0]-dx*cos+dy*sin,target[1]-dx*sin-dy*cos];changed()
  }
  function release(e){
    if(!pointers.has(e.pointerId))return
    pointers.delete(e.pointerId)
    if(!dragged && e.type==='pointerup'){
      const box=canvas.getBoundingClientRect(), x=e.clientX-box.left,y=e.clientY-box.top
      for(let i=hitAreas.length-1;i>=0;i--)if(hitPolygon(x,y,hitAreas[i].points)){onSelect(hitAreas[i].id);break}
    }
    if(!pointers.size){canvas.style.cursor='grab';start=null}
  }
  const wheel=e=>{e.preventDefault();zoom(-clamp(e.deltaY/140,-2,2))}
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move)
  canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release)
  canvas.addEventListener('wheel',wheel,{passive:false})
  reducedMotion.addEventListener('change',changed)
  observer.observe(host);raf=requestAnimationFrame(frame)
  return {
    focus(id){const p=places.find(p=>p.id===id);if(p){selected=id;target=[p.x,p.z];magnification=2.1;changed()}},
    overview(){target=[...center];magnification=1;selected=null;heading=view==='plan'?0:initialHeading;changed()},
    zoom,rotate,north(){heading=0;changed()},
    setView(value){view=value==='plan'?'plan':'3d';heading=view==='plan'?0:initialHeading;changed()},
    setLayer(key,enabled){layers[key]=enabled;changed()},
    setRoute(points){route=points;changed()},
    // Fits the route in view at the current heading, as the 3D map does.
    frameRoute(points){
      if(!points?.length)return
      camera()
      const spread=pts=>{const xs=pts.map(([x,z])=>cos*x+sin*z),ys=pts.map(([x,z])=>(-sin*x+cos*z)*squash);return [Math.max(1,Math.max(...xs)-Math.min(...xs)),Math.max(1,Math.max(...ys)-Math.min(...ys))]}
      const [w,h]=spread(corners),[rw,rh]=spread(points)
      const xs=points.map(p=>p[0]),zs=points.map(p=>p[1])
      target=[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...zs)+Math.max(...zs))/2]
      magnification=clamp(Math.min(w/(rw*1.3+40),h/(rh*1.3+40)),.48,6)
      selected=null;changed()
    },
    project(id){const p=places.find(p=>p.id===id);if(!p)return {x:0,y:0,visible:false};const [x,y]=projectWorld(p.x,p.z,p.h||0);return{x,y,visible:x>=0&&x<width&&y>=0&&y<height}},
    dispose(){alive=false;cancelAnimationFrame(raf);reducedMotion.removeEventListener('change',changed);observer.disconnect();canvas.remove()}
  }
}
