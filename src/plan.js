import { places, paths, projectGeo } from './places.js'
import site from '../data/site-geometry.json' with { type: 'json' }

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

  const corners = places.flatMap(p => rect(p, 0, 0, p.w || 10, p.d || 10))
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
  const occupied = new Set(places.map(p => p.footprintId).filter(Boolean))
  const streetContext = site.roads.map(p => ({
    points:p.line.map(point => projectGeo(...point)), width:p.width || 3, kind:p.type, name:p.name
  }))
  const allPaths = [...paths, ...streetContext]
  const contextBuildings = []
  for (const building of site.buildings) {
    if (occupied.has(building.id)) continue
    const ring = building.ring.map(point => projectGeo(...point))
    const x = ring.reduce((sum, point) => sum + point[0], 0) / ring.length
    const z = ring.reduce((sum, point) => sum + point[1], 0) / ring.length
    if (places.some(p => contains(p,x,z,1) || ring.some(([px,pz])=>contains(p,px,pz,.3)))) continue
    if (ring.reduce((sum,p,i)=>{ const q=ring[(i+1)%ring.length]; return sum + p[0]*q[1]-q[0]*p[1] },0)<0) ring.reverse()
    contextBuildings.push({ring, x, z, h:clamp(building.height || 5, 3.5, 18)*.83})
  }
  const nearBuilding = (x,z) => contextBuildings.some(b=>hitPolygon(x,z,b.ring))
  const intersectPath = (x,z,padding) => allPaths.some(p=>p.points.some((a,i)=>i && roadDistance(x,z,p.points[i-1],a) < (p.width || 5)/2+padding))

  for (let i=0;i<1800 && vegetation.length < 330;i++) {
    const x = center[0]+(random()-.5)*spanX*1.27, z = center[1]+(random()-.5)*spanZ*1.27
    const r = 1.8+random()*2.6
    if (nearBuilding(x,z) || places.some(p=>contains(p,x,z,r+1)) || intersectPath(x,z,r+.8)) continue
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
        if (!nearBuilding(x,z) && !places.some(p=>contains(p,x,z,3)) && !intersectPath(x,z,2))
          vegetation.push({x,z,r:2.7+random(),seed:random(),conifer:false})
      }
    }
  }

  for(const lawn of places.filter(p=>p.kind==='garden')){
    for(const dx of [-.38,-.17,.17,.38]){
      for(const dz of [-.34,.34]){
        const [x,z]=local(lawn,lawn.w*dx,lawn.d*dz)
        vegetation.push({x,z,r:3.2,seed:random(),palm:true})
      }
    }
  }
  const actors = []
  for (const path of paths) {
    const vehicle = isRoad(path), pace = vehicle?4.3:1.1
    for (let i=1;i<path.points.length;i++) {
      const a = path.points[i-1], b = path.points[i], length=Math.hypot(b[0]-a[0],b[1]-a[1])
      const count=Math.floor(length / (vehicle?46:19))
      for(let j=0;j<count;j++) {
        const dir=random()<.5?-1:1
        actors.push({a,b,length,vehicle,dir,pace:vehicle && j%5===0?0:pace*(.7+random()*.6),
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
    unit = Math.min(width*(width<650?.98:.93)/w, height*(width<650?.76:.85)/h)*magnification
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
      poly(rect(p,0,0,w*.96,d*.95),.01,'#8db27d')
      poly(rect(p,0,0,w*.96,1.8),.02,'#e3d6b9')
      poly(rect(p,0,0,1.8,d*.95),.02,'#e3d6b9')
      disc(p.x,p.z,.08,Math.min(d,w)*.15,'#deceb1')
      disc(p.x,p.z,.1,Math.min(d,w)*.115,'#a7bcaa')
      disc(p.x,p.z,.18,Math.min(d,w)*.074,'#8daaa1')
      return
    }
    if(/basket|tennis|volley|badminton|court/i.test(kind)) {
      poly(rect(p,0,0,w*.94,d*.94),.1,'#b78068')
      const border=rect(p,0,0,w*.83,d*.84)
      line([...border,border[0]],.2,white,Math.max(.5,unit*.23))
      line([local(p,-w*.41,0),local(p,w*.41,0)],.2,white,Math.max(.5,unit*.23))
      return
    }
    const oval=(sx,sz)=>Array.from({length:96},(_,i)=>local(p,Math.cos(i/96*TAU)*sx,Math.sin(i/96*TAU)*sz))
    poly(oval(w*.49,d*.48),.1,'#b7826c')
    for(let n=0;n<4;n++){const ring=oval(w*(.485-n*.008),d*(.475-n*.008));line([...ring,ring[0]],.12,'#e1c7ae',Math.max(.4,unit*.16))}
    poly(oval(w*.453,d*.445),.13,'#9ab779')
    for(let i=-7;i<=7;i+=2){
      const v=i*.054
      const span=Math.sqrt(1-((Math.abs(v)+.027)/.445)**2)*w*.88
      poly(rect(p,0,d*v,span,d*.054),.14,'#a4be82')
    }
    const pw=Math.min(w*.55,55), pd=Math.min(d*.48,34)
    const pitch=rect(p,0,0,pw,pd)
    line([...pitch,pitch[0]],.19,white,Math.max(.4,unit*.23))
    line([local(p,0,-pd/2),local(p,0,pd/2)],.19,white,Math.max(.4,unit*.23))
    const ring=oval(pd*.16,pd*.16)
    line([...ring,ring[0]],.19,white,Math.max(.4,unit*.23))
    poly(rect(p,0,0,Math.min(20,w*.4),3.2),.21,'#cbbb91')
    for(const side of [-1,1]){
      line([local(p,side*8.6,-1.6),local(p,side*8.6,1.6)],.22,white,Math.max(.35,unit*.18))
      const a=local(p,side*pw*.5,-2.75),b=local(p,side*pw*.5,2.75)
      line([a,b],2.15,'#f0eddd',Math.max(.5,unit*.25))
      for(const post of [a,b])screenPolygon([projectWorld(...post),projectWorld(...post,2.15)],null,'#f0eddd',Math.max(.5,unit*.2))
      for(const end of [-1,1]){
        const lamp=local(p,w*.40*side,d*.40*end)
        screenPolygon([projectWorld(...lamp),projectWorld(...lamp,9)],null,'#778179',Math.max(.5,unit*.25))
        prism(rect(p,w*.40*side,d*.40*end,2.4,.5),8.5,9.5,'#dddac6',['#a9ae9c','#979e91'])
      }
    }
    for(let row=0;row<3;row++)prism(rect(p,0,-d*.455-row*.9,w*.27,1.3),0,.65+row*.53,'#c7c5ac',['#999f90','#a5aa99'])
    prism(rect(p,0,-d*.46-1,w*.29,4.0),3.7,4,'#bac7b8',['#9ba69a','#a3ad9e'])

  }

  function architecture(p) {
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
      for (const x of [-w*.43,w*.43])prism(rect(p,x,0,w*.13,d),0,h,'#dccca9',[shade,sun])
      prism(footprint,h*.78,h,'#f4e4c8',[shade,sun])
      return
    }
    const civic = /admin|audit|mosque/i.test(p.kind)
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
    if(p.id==='block-b'||p.id==='block-d'){
      for(const side of [-1,1]){
        for(let i=-4;i<=4;i++){
          poly(rect(p,w*i*.09,d*side*.36,w*.084,d*.135),h+1.5,'#546f92','#b5c1c6',Math.max(.35,unit*.18))
          line([local(p,w*(i*.09-.041),d*side*.36),local(p,w*(i*.09+.041),d*side*.36)],h+1.52,'#98a7b7',Math.max(.25,unit*.14))
        }
      }
    }
    if(p.id==='library'){
      for(const dx of [-.35,.35]){
        const tw=w*.19, td=d*.27, z=d*.24
        prism(rect(p,w*dx,z,tw,td),h+.5,h+3,'#e6dbc4',['#c7c4b6','#e1dfcf'])
        for(let strip=0;strip<6;strip++){
          const a=strip*Math.PI/6,b=(strip+1)*Math.PI/6
          const q1=z+Math.cos(a)*td/2,q2=z+Math.cos(b)*td/2
          const top1=h+3+Math.sin(a)*3.4,top2=h+3+Math.sin(b)*3.4
          screenPolygon([projectWorld(...local(p,w*dx-tw/2,q1),top1),projectWorld(...local(p,w*dx+tw/2,q1),top1),
            projectWorld(...local(p,w*dx+tw/2,q2),top2),projectWorld(...local(p,w*dx-tw/2,q2),top2)],
            ['#96645c','#a16b60','#bc8678','#d09e90','#be8f83','#a8736a'][strip])
        }
      }
    }
    if(p.kind==='cafe'){
      const r=rect(p,0,0,w+1.4,d+1.4),ridge1=local(p,0,-d/2-.7),ridge2=local(p,0,d/2+.7)
      screenPolygon([projectWorld(...r[0],h+.6),projectWorld(...ridge1,h+2.65),projectWorld(...ridge2,h+2.65),projectWorld(...r[3],h+.6)],'#91c1d0')
      screenPolygon([projectWorld(...r[1],h+.6),projectWorld(...ridge1,h+2.65),projectWorld(...ridge2,h+2.65),projectWorld(...r[2],h+.6)],'#6f9fb1')
    }
    if(civic){
      const mosque=p.kind==='mosque'
      const [dx,dz]=local(p,0,mosque?0:d*.32)
      const radius=Math.min(w*(mosque?.26:.16),d*.32)
      const [u,v]=projectWorld(dx,dz,h+.8)
      ctx.beginPath()
      ctx.ellipse(u,v,radius*unit,radius*unit*(view==='plan'?1:.73),0,0,TAU)
      const shine=ctx.createRadialGradient(u-radius*unit*.25,v-radius*unit*.26,0,u,v,radius*unit)
      shine.addColorStop(0,mosque?'#b5cead':'#e6cfaa');shine.addColorStop(.65,mosque?'#86aa8e':'#d2b997');shine.addColorStop(1,mosque?'#678d78':'#b99b76')
      ctx.fillStyle=shine;ctx.fill()
      if(mosque)for(const sx of [-1,1])for(const sz of [-1,1]){
        const x=w*sx*.425,z=d*sz*.42,a=rect(p,x,z,1.7,1.7)
        prism(a,h,h+4,'#e6d8bd',walls)
        const [mx,mz]=local(p,x,z);disc(mx,mz,h+4.4,1.23,'#83a58b')
      }
    }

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

  function paintBase() {
    ctx=base;camera()
    ctx.setTransform(ratio,0,0,ratio,0,0)
    ctx.fillStyle='#e6e9dc';ctx.fillRect(0,0,width,height)
    ctx.lineCap='round';ctx.lineJoin='round'
    const pseudo = randomGenerator(319)
    // Muted field parcels extend beyond the site, with varied edges and vegetation.
    const cell=40,greens=['#dce3ce','#d8e1cb','#dce4d0','#d5dfc7','#e0e6d6','#e2e5d4']
    const extent=Math.max(spanX,spanZ)*1.8
    for(let x=-extent;x<extent;x+=cell)for(let z=-extent;z<extent;z+=cell){
      const a=center[0]+x,b=center[1]+z
      const u=2+pseudo()*3
      poly([[a+u,b+1],[a+cell-1,b+1],[a+cell-1,b+cell-1],[a+1,b+cell-1]],0,greens[Math.floor(pseudo()*greens.length)])
    }
    const meadow={x:center[0],z:center[1],rotation:0}
    poly(rect(meadow,0,0,spanX*1.1,spanZ*1.13),0,'#cbd9bc','#bdcbb1',unit*.6)
    for(const p of places)if(grass(p))ground(p)
    for(const p of streetContext) {
      line(p.points,.01,'#bbc1b4',Math.max(.6,(p.width+1.5)*unit))
      line(p.points,.02,'#c8cabd',Math.max(.4,p.width*unit))
    }
    for(const p of paths){
      const road=isRoad(p),w=p.width||4
      line(p.points,.02,road?'#a6aea1':'#b6bcab',(w+1.6)*unit)
      line(p.points,.03,road?'#d4d2c6':'#e5dfcd',(w+.85)*unit)
      line(p.points,.04,road?'#a7aaa2':'#e8e1d2',w*unit)
      if(road && w>5)line(p.points,.05,'#e7e5d4',Math.max(.4,unit*.17),[3.2*unit,4*unit])
    }
    if(layers.routes && route?.length>1){
      line(route,.11,'#f6fcdf',Math.max(5,3.2*unit));line(route,.12,'#168264',Math.max(2.6,1.7*unit),[4*unit,2.6*unit])
    }
    hitAreas=[]
    const solids=layers.buildings?places.filter(p=>!grass(p) && p.kind!=='spot'):[]
    for(const p of solids){
      const offset=(p.h||6)*.38
      const fp=rect(p,0,0,p.w,p.d).map(([x,z])=>[x+offset,z+offset*.7])
      poly(fp,0,'rgba(73,89,65,.18)')
    }
    if(layers.trees)for(const t of vegetation)disc(t.x+t.r*.6,t.z+t.r*.4,.04,t.r*1.05,'rgba(76,101,69,.16)')
    const stack=solids.map(p=>({x:p.x,z:p.z,place:p}))
    if(layers.buildings)stack.push(...contextBuildings)
    if(layers.trees)stack.push(...vegetation)
    stack.sort((a,b)=>(b.x-a.x)*sin+(a.z-b.z)*cos)
    const hit=(p,height)=>hitAreas.push({id:p.id,points:rect(p,0,0,p.w,p.d).map(([x,z])=>projectWorld(x,z,height))})
    for(const p of places.filter(grass))hit(p,0)
    for(const obj of stack){
      if(obj.place){
        const p=obj.place
        architecture(p)
        const footprint=rect(p,0,0,p.w,p.d)
        // Roof and wall hits permit picking the façades in the pitched view.
        if(view==='3d')for(let i=0;i<4;i++){
          const a=footprint[i],b=footprint[(i+1)%4]
          hitAreas.push({id:p.id,points:[projectWorld(...a),projectWorld(...b),projectWorld(...b,p.h),projectWorld(...a,p.h)]})
        }
        hit(p,p.h)
      }else if(obj.ring){
        prism(obj.ring,0,obj.h,'#d4cdbb',['#b8ac97','#c2b7a3'])
      }else tree(obj)
    }
    if(selected){
      const p=places.find(p=>p.id===selected)
      if(p){
        const box=rect(p,0,0,p.w+2,p.d+2)
        line([...box,box[0]],grass(p)?0:p.h+.6,'#247e65',Math.max(1.7,.65*unit))
      }
    }
    dirty=false
  }

  function activity(t) {
    if(layers.traffic){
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
      if(vehicle){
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
    project(id){const p=places.find(p=>p.id===id);if(!p)return {x:0,y:0,visible:false};const [x,y]=projectWorld(p.x,p.z,p.h||0);return{x,y,visible:x>=0&&x<width&&y>=0&&y<height}},
    dispose(){alive=false;cancelAnimationFrame(raf);reducedMotion.removeEventListener('change',changed);observer.disconnect();canvas.remove()}
  }
}
