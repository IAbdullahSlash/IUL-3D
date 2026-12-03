import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { foodLeCafe } from './campus-amenities.js'
import { campusFootprints, campusStreets, inCampus, namedFootprints, siteGroundY, siteOutline } from './campus-site.js'
import { hospitalForecourt, hospitalGarden } from './clinical-layouts.js'
import { hostelLawn } from './hostel-layouts.js'
import {randomSequence} from './model-kit.js'
import { boundaryFence, clippedHedges, columnarTree, fanPavers, frontageLine, inTrussHall, sportsBoard, ironRailing, lantern, gateShelterFootprint, groundSports, hospitalSideParking, paintedTrunk, parkingBayLine, pavedBands, brickPavers, checkerAvenue, stripedCurbs, tiledShelter, twinLamp } from './site-details.js'

const leafTones=[['#486d48','#6f935d'],['#3f684c','#659068'],['#718652','#93a46b'],['#58785d','#7d9975'],['#5b7a49','#7f9b5a']]
function pointLineDist(x,z,a,b) {
  const dx=b[0]-a[0],dz=b[1]-a[1],len=dx*dx+dz*dz
  const t=len?THREE.MathUtils.clamp(((x-a[0])*dx+(z-a[1])*dz)/len,0,1):0
  return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)
}
function localPoint(x,z,p){
  const a=p.rotation||0, dx=x-p.x, dz=z-p.z
  return [dx*Math.cos(a)-dz*Math.sin(a),dx*Math.sin(a)+dz*Math.cos(a)]
}
function nearPlace(x,z,p,extra=0){
  const [a,b]=localPoint(x,z,p)
  return Math.abs(a)<p.w/2+extra && Math.abs(b)<p.d/2+extra
}

// The ground-level panorama shows a broad uninterrupted outfield and a line of
// coloured pennants by the medical frontage. The cricket crease is interpreted.
function field(k,p) {
  const {x,z,w,d}=p
  k.owner(p.id);k.layer('terrain')
  k.box(x,.016,z,w,.14,d,'#88a96f')
  const tones=['#85a66d','#88a96f','#8aab73','#8dad76','#89a970']
  for(let i=0;i<16;i++){
    const zz=z-d/2+(i+.5)*d/16
    k.box(x,.092,zz,w-.18,.04,d/16+.03,tones[i%tones.length])
  }
  // A cricket wicket is much paler than the surrounding outfield. The aerial
  // shows the worn strip across the ground's short axis, west of centre.
  const wx=x-17,wz=z+35
  k.box(wx,.128,wz,3.05,.06,20.12,'#b9b08a')
  for(const end of [-1,1]){
    const zz=wz+end*9
    k.box(wx,.171,zz,3.1,.05,.12,'#e2dfc5')
    for(let i=-1;i<=1;i++)k.cylinder(wx+i*.13,.50,zz+end*.75,.07,.72,.07,'#b08452')
  }
  k.layer('furniture')
  const flags=['#cb6449','#e3ba4b','#529b75','#447f9c','#e5e3c9']
  for(let i=0;i<9;i++){
    const xx=x+(i-4)*9.2, zz=z-d/2+1.4
    k.cylinder(xx,2.55,zz,.10,5.1,.10,'#e6e4d5')
    k.box(xx+.55,4.70,zz,1.1,.60,.05,flags[i%flags.length],-.15)
    k.box(xx+.40,4.29,zz,.79,.26,.05,flags[i%flags.length],-.15)
    k.cylinder(xx+.012,.18,zz,.43,.36,.43,'#a8a69a')
  }
  groundSports(k,p)
  k.owner(null)
}

// Campus reels show slender, often leaning trunks with three or four metres of
// clear stem, forking into a light canopy of separate leaf clusters (neem and
// similar shade trees), tall narrow Ashoka trees, and the odd date palm.
// Each branch draws the same number of random values as before, so every tree
// keeps its place in the generated layout.
function plantedTree(k,x,z,size,rnd,variant=Math.floor(rnd()*5)) {
  k.layer('trees')
  const tones=leafTones[variant%leafTones.length],h=size
  if(rnd()<.11){
    // Date palms have a slim trunk and individual arching fronds.
    k.cylinder(x,h*.25,z,h*.105,h*.49,h*.105,'#8a8069')
    k.cylinder(x,h*.43,z,h*.062,h*.86,h*.062,'#a79878')
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4+rnd()*.16
      k.part('bush',x+Math.sin(a)*h*.20,h*.83,z+Math.cos(a)*h*.20,h*.13,h*.16,h*.60,j%2?tones[0]:tones[1],a,-.22)
      k.part('bush',x+Math.sin(a)*h*.43,h*.68,z+Math.cos(a)*h*.43,h*.10,h*.09,h*.35,tones[0],a,.6)
    }
  }else if(rnd()<.11)ashokaTree(k,x,z,h,[rnd(),rnd(),rnd()])
  else shadeTree(k,x,z,h,tones,Array.from({length:11},()=>rnd()))
}
/** Tall, narrow Ashoka (Polyalthia longifolia) with drooping dark foliage. */
function ashokaTree(k,x,z,size,r){
  const h=size*(1.05+r[0]*.2),w=Math.max(1.1,h*.16)
  k.cylinder(x,h*.1,z,.18,h*.2,.18,'#5f5644')
  k.part('cone',x,h*.5,z,w,h*.72,w,'#2f5a3a',r[1]*2)
  k.part('cone',x,h*.7,z,w*.8,h*.5,w*.8,'#3c6a44',r[2]*2)
  k.part('cone',x,h*.32,z,w*1.08,h*.3,w*1.08,'#2f5a3a',r[1]*3)
}
/** Leaning stem, three forked branches and a broken canopy of flattened clusters. */
function shadeTree(k,x,z,size,tones,r){
  const h=size*.92,bark='#6b6151'
  const rad=Math.max(.11,h*.024),stem=h*(.4+r[0]*.1)
  const lean=(r[1]-.5)*.2,heading=r[2]*Math.PI*2
  // The stem leans from its base; three branches fork from its top.
  const tx=x+Math.sin(heading)*Math.sin(lean)*stem,tz=z+Math.cos(heading)*Math.sin(lean)*stem,ty=Math.cos(lean)*stem
  k.part('cylinder',(x+tx)/2,ty/2,(z+tz)/2,rad*2,stem,rad*2,bark,heading,lean)
  const reach=h*.3, light=tones[1], dark=tones[0]
  const ends=[]
  for(let i=0;i<3;i++){
    const a=heading+i*2.09+(r[3+i]-.5)*.7,tilt=.42+r[6+i]*.28
    const ex=tx+Math.sin(a)*Math.sin(tilt)*reach,ez=tz+Math.cos(a)*Math.sin(tilt)*reach,ey=ty+Math.cos(tilt)*reach
    k.part('cylinder',(tx+ex)/2,(ty+ey)/2,(tz+ez)/2,rad*1.1,reach,rad*1.1,bark,a,tilt)
    ends.push([ex,ey,ez,a])
    const spread=h*(.32+r[6+i]*.08)
    k.part('crown',ex,ey+h*.04,ez,spread,h*(.15+r[3+i]*.04),spread*.92,i===1?light:dark,a)
  }
  // Overlapping clusters fill the gaps between branches and over the fork.
  for(let i=0;i<3;i++){
    const [ax,ay,az]=ends[i],[bx,by,bz]=ends[(i+1)%3]
    k.part('crown',(ax+bx)/2*.7+tx*.3,Math.max(ay,by)+h*.08,(az+bz)/2*.7+tz*.3,h*.26,h*.12,h*.24,i%2?dark:light,r[9+i%2]*5)
  }
  k.part('crown',tx,ty+reach*1.02,tz,h*.3,h*.15,h*.28,light,r[9]*5)
}
// Green slatted benches on dark steel frames, as along the Campus Lawn walk in the
// December 2026 on-site videos (WA0019, WA0020).
function bench(k,x,z,yaw=0){
  k.layer('furniture')
  k.anchor?.('seat',x,.6,z,yaw+Math.PI)
  const c=Math.cos(yaw),s=Math.sin(yaw),at=(a,b)=>[x+c*a+s*b,z-s*a+c*b]
  for(const b of [-.17,0,.17]){const [px,pz]=at(0,b);k.box(px,.5,pz,1.8,.05,.14,'#2f7a46',yaw)}
  for(const y of [.78,.98]){const [px,pz]=at(0,.27);k.box(px,y,pz,1.8,.12,.04,'#2f7a46',yaw)}
  for(const a of [-.72,.72]){
    const [px,pz]=at(a,0);k.box(px,.24,pz,.06,.48,.5,'#2c3330',yaw)
    const [bx,bz]=at(a,.28);k.box(bx,.72,bz,.05,.5,.05,'#2c3330',yaw)
  }
}
// Lawn-local u (fractions of the lawn's width) of the avenue-side bench row.
export const lawnBenchRow=[-.33,-.24,-.15,.15,.24,.33]
function lamp(k,x,z){
  k.layer('furniture')
  k.cylinder(x,2.68,z,.19,5.36,.19,'#687365')
  k.cylinder(x,.30,z,.41,.60,.41,'#8c9184')
  k.box(x+.38,5.31,z,.89,.11,.14,'#687365')
  k.box(x+.82,5.26,z,.68,.23,.38,'#59665b')
  k.box(x+.82,5.13,z,.57,.08,.30,'#e2dfc1')
  k.light?.(x+.82,5.06,z,'street')
}
function lawnPalm(k,x,z,height,phase) {
  k.layer('trees')
  k.cylinder(x,height*.47,z,.50,height*.94,.50,'#91866d')
  // Whitewash and red bands at the base are visible in the lawn photograph.
  for(let i=0;i<4;i++) k.cylinder(x,.23+i*.43,z,.54,.43,.54,i%2?'#ae5947':'#efe9d8')
  for(let i=0;i<12;i++) {
    const angle=i*Math.PI/6+phase,dx=Math.sin(angle),dz=Math.cos(angle)
    const tone=i%3?'#567c4f':'#729258'
    k.part('bush',x+dx*1.55,height+.08,z+dz*1.55,.95,.45,3.6,tone,angle,-.13)
    k.part('bush',x+dx*3.19,height-.90,z+dz*3.19,.67,.24,2.6,tone,angle,.72)
  }
}

// Palm lawn between the domed boys' hostels: grass panels split by a cross path,
// clipped hedge borders and two ranks of palms, as in the reel aerials.
function lawnLocal([u,v]){
  const {center:[cx,cz],yaw:a}=hostelLawn
  return [cx+Math.cos(a)*u+Math.sin(a)*v,cz-Math.sin(a)*u+Math.cos(a)*v]
}
function inHostelLawn(x,z,r){
  const {center:[cx,cz],yaw:a,size:[w,d]}=hostelLawn,dx=x-cx,dz=z-cz
  const u=dx*Math.cos(a)-dz*Math.sin(a),v=dx*Math.sin(a)+dz*Math.cos(a)
  return Math.abs(u)<w/2+r&&Math.abs(v)<d/2+r
}
function hostelPalmLawn(k,rnd){
  const {yaw:a,size:[w,d]}=hostelLawn
  const box=(u,y,v,bw,bh,bd,color)=>{const [x,z]=lawnLocal([u,v]);k.box(x,y,z,bw,bh,bd,color,a)}
  k.layer('terrain')
  box(0,.05,0,w,.12,d,'#c9b9a4')
  for(const side of [-1,1])box(side*(w/4+1),.13,0,w/2-4.4,.12,d-2.4,'#6f9552')
  box(0,.14,0,2.6,.06,d,'#b4705c')
  k.layer('trees')
  for(const side of [-1,1])for(const edge of [-1,1])for(let i=0;i<7;i++){
    const u=side*(3.4+i*(w/2-5)/7+1.6)
    box(u,.55,edge*(d/2-1.6),(w/2-5)/7-.5,.9,.9,'#557a43')
  }
  for(const side of [-1,1])for(let i=0;i<3;i++)for(const rank of [-1,1]){
    const [x,z]=lawnLocal([side*(9+i*(w/2-14)/2),rank*d*.17])
    lawnPalm(k,x,z,5.6+rnd()*1.2,rnd()*.8)
  }
}

function garden(k,p,rnd){
  const {x,z,w,d}=p
  k.owner(p.id);k.layer('terrain')
  // A broad open lawn bordered by brick paving, palm rows and clipped beds.
  k.box(x,.04,z,w,.14,d,'#b68b77')
  k.box(x,.14,z,w-2.45,.17,d-2.45,'#739454')
  for(let i=0;i<5;i++) k.box(x,.228,z+(i-2)*d*.17,w-2.9,.025,d*.087,'#7a9958')
  const bedX=x-w*.22, bedZ=z+d*.11
  k.part('round',bedX,.26,bedZ,6,.24,9,'#918363')
  k.layer('trees')
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8
    k.part('bush',bedX+Math.cos(a)*2.30,.64,bedZ+Math.sin(a)*3.7,1.48,1.26,1.66,'#577045',a)
  }
  k.cylinder(bedX,1.55,bedZ,.38,2.8,.38,'#776f58')
  for(let i=0;i<3;i++) k.part('cone',bedX,1.95+i*1.48,bedZ,3.1-i*.74,3.8-i*.43,3.1-i*.74,'#4d7049')
  // Two ranks leave the central grass panel open as in the aerial.
  for(let i=0;i<4;i++)for(const sign of [-1,1]){
    lawnPalm(k,x+sign*w*.35,z+(i-1.5)*d*.205,7.3+rnd()*1.2,rnd()*.8)
  }
  // Hedge breaks admit the crossing from the main avenue.
  for(const sign of [-1,1]) {
    for(let i=0;i<5;i++){
      const px=x+sign*(w*.12+i*w*.067)
      k.part('bush',px,.93,z-d*.43,2.35,1.55,1.65,'#577747')
    }
  }
  // A row of benches faces the lawn from the avenue-side walk, between the banded
  // palms and clear of the central crossing (videos WA0019, WA0020).
  for(const u of lawnBenchRow)bench(k,x+u*w,z-d*.38,Math.PI)
  k.owner(null)
}
function parking(k,p) {
  const {x,z,w,d}=p
  k.owner(p.id);k.layer('terrain')
  k.box(x,.10,z,w,.16,d,'#959a8e')
  for(const n of [-1,1]){
    const zz=z+n*(d/2-2.8)
    k.box(x,.20,z+n*(d/2-.29),w,.18,.55,'#d4d1be')
    for(let xx=x-w/2+1;xx<=x+w/2-.5;xx+=3.05) k.box(xx,.21,zz,.13,.05,4.55,'#e7e3d0')
  }
  k.owner(null)
}

// Unnamed mapped buildings beside the academic drives are university buildings in
// the Commons photographs: cream plaster, blue floor bands and black water tanks.
// Buildings elsewhere in the cutaway are neighbouring houses and stay plainer.
function contextBuildings(k,scene,places,roads,isCampus=()=>false) {
  const raw=[], polygons=[], solidFootprints=[], rnd=randomSequence(2026)
  for(const b of campusFootprints) {
    const ring=b.ring
    if(b.id===gateShelterFootprint){tiledShelter(k,ring);polygons.push(ring);continue}
    // Food Le Cafe is modeled with the campus amenities.
    if(b.id===foodLeCafe.footprint){polygons.push(ring);solidFootprints.push(ring);continue}
    const x=ring.reduce((n,p)=>n+p[0],0)/ring.length, z=ring.reduce((n,p)=>n+p[1],0)/ring.length
    if(namedFootprints.some(poly=>insidePolygon(x,z,poly)))continue
    if(places.some(p=>nearPlace(x,z,p,3)||ring.some(pt=>nearPlace(...pt,p,1.6))))continue
    if(roads.some(s=>pointLineDist(x,z,s.a,s.b)<s.half))continue
    const h=THREE.MathUtils.clamp(b.height||5,3.4,18)*.83
    const campus=isCampus(x,z,ring)
    const floors=Math.max(1,Math.round(h/3.3)), storey=h/floors
    const shape=new THREE.Shape(ring.map(([px,pz])=>new THREE.Vector2(px,-pz)))
    const geo=new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false})
    geo.rotateX(-Math.PI/2)
    const pos=geo.getAttribute('position'),norm=geo.getAttribute('normal')
    const wallTone=campus?['#ebe9e0','#efede5','#e6e4da','#e9e3d4']:['#c6baa9','#d0c2b0','#c6bdb0','#d2c9b9','#ccbba7']
    const tint=new THREE.Color(wallTone[Math.floor(rnd()*wallTone.length)])
    const top=new THREE.Color(campus?'#c9c6bc':['#d7d0c1','#cbc5b6','#d0c9b8','#d9cebb'][Math.floor(rnd()*4)])
    const colors=[]
    for(let i=0;i<pos.count;i++){
      const c=norm.getY(i)>.8?top:tint
      colors.push(c.r,c.g,c.b)
    }
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
    raw.push(geo);polygons.push(ring);solidFootprints.push(ring)
    k.layer('context')
    for(let j=0;j<ring.length;j++){
      const a=ring[j],end=ring[(j+1)%ring.length],len=Math.hypot(end[0]-a[0],end[1]-a[1])
      if(len<2.5||len>100)continue
      k.strip(...a,...end,.25,h+.25,campus?'#f1efe8':'#ded5c2',.42)
      if(campus){
        k.strip(...a,...end,.3,h+.33,'#5d97b5',.1)
        for(let f=1;f<floors;f++)k.strip(...a,...end,.32,f*storey+.12,'#5d97b5',.24)
      }
      if(len>5 && len<80 && h>4) {
        const yaw=Math.atan2(end[0]-a[0],end[1]-a[1]), count=Math.floor(len/(campus?3.4:4.2))
        for(let f=0;f<(campus?floors:1);f++)for(let i=0;i<count;i++) {
          const t=(i+.5)/count, px=a[0]+(end[0]-a[0])*t,pz=a[1]+(end[1]-a[1])*t
          if(campus){
            const y=f*storey+storey*.55
            k.box(px,y,pz,.22,Math.min(1.5,storey*.46),1.6,'#d6d8d2',yaw)
            k.box(px,y,pz,.3,Math.min(1.32,storey*.4),1.4,'#5d7680',yaw)
            k.box(px,y-Math.min(.75,storey*.23)-.05,pz,.42,.08,1.75,'#f3f1ea',yaw)
          }else k.box(px,h*.58,pz,.25,Math.min(1.35,h*.32),1.55,'#989e95',yaw)
        }
      }
    }
    if(campus && h>5){
      // Stair room and the black PVC water tanks that crown most campus roofs.
      k.box(x,h+1.25,z,3.2,2.5,3.6,'#e4e2d9')
      k.box(x,h+2.58,z,3.5,.16,3.9,'#5d97b5')
      for(let i=0;i<1+Math.floor(rnd()*2);i++)k.cylinder(x+2.4+i*1.6,h+.95,z+1.2,1.35,1.3,1.35,'#2c363d')
    }else if(rnd()>.55 && h>5){
      k.box(x,h+.8,z,2.3,1.6,2,'#c1bba9')
      k.box(x,h+1.65,z,2.55,.17,2.2,'#d5ccb8')
    }
  }
  let mesh
  if(raw.length){
    const geom=mergeGeometries(raw)
    mesh=new THREE.Mesh(geom,new THREE.MeshLambertMaterial({vertexColors:true}))
    mesh.castShadow=mesh.receiveShadow=true
    mesh.userData.layer='context';scene.add(mesh)
    raw.forEach(g=>g.dispose())
  }
  return {polygons,solidFootprints,dispose(){if(mesh){scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose()}}}
}
function insidePolygon(x,z,polygon){
  let inside=false
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j]
    if((a[1]>z)!==(b[1]>z) && x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside
  }
  return inside
}

export function landscape(k,scene,places,paths) {
  const rand=randomSequence(71532),segments=[]
  const pathTop=p=>p.kind==='external'?.196:p.name==='Main avenue'?.178:p.kind!=='walk'?.17:.155
  const modeled=paths.flatMap(p=>p.points.slice(1).map((b,i)=>({a:p.points[i],b,half:(p.segmentWidths?.[i]??p.width)/2,kind:p.kind,top:pathTop(p),name:p.name})))
  // The academic core's own drives and walks, excluding Kursi Road and the hostel lanes.
  const residentialLanes=/^(Hostel road|Hall road|Girls hostel road|Hostel east lane|East gate road)$|Hostel|Hall 4|Barrel/
  const coreSegments=modeled.filter(s=>s.kind!=='external'&&!residentialLanes.test(s.name))
  // The long blocks north of the laundry surround Overture's "MBBS Integral University"
  // listing and share the campus palette in imagery.
  const northCompound=(x,z)=>x>38&&x<118&&z>-130&&z<-74
  const isCampus=(x,z,ring)=>northCompound(x,z)||ring.some(([px,pz])=>coreSegments.some(s=>pointLineDist(px,pz,s.a,s.b)<s.half+16))
  k.layer('terrain')
  // A shallow cutaway base isolates the campus and its road frontage. The
  // outline is a model extent; surveyed boundary markers are deliberately absent.
  scene.background=new THREE.Color('#e9eee6')
  const shape = new THREE.Shape(siteOutline.map(([x,z])=>new THREE.Vector2(x,-z)))
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:1.6,bevelEnabled:false})
  geometry.rotateX(-Math.PI/2);geometry.translate(0,siteGroundY-1.6,0)
  const groundMat=new THREE.MeshLambertMaterial({color:'#a9ba96'})
  const edgeMat=new THREE.MeshLambertMaterial({color:'#a5ab95'})
  // Single vertex-colored material also survives glTF export.
  const normal=geometry.getAttribute('normal'),colors=[]
  for(let i=0;i<normal.count;i++){
    const tint=normal.getY(i)>.9 ? groundMat.color : edgeMat.color
    colors.push(tint.r,tint.g,tint.b)
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  const material=new THREE.MeshLambertMaterial({vertexColors:true})
  const base=new THREE.Mesh(geometry,material)
  base.name='Campus site';base.receiveShadow=true;scene.add(base)
  groundMat.dispose();edgeMat.dispose()

  for(const road of campusStreets){
    const [a,b]=road.points
    const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2
      if(modeled.some(s=>pointLineDist(mx,mz,s.a,s.b)<s.half+2))continue
      if(places.some(p=>nearPlace(mx,mz,p,1.2)))continue
      const w=THREE.MathUtils.clamp(road.width||4,2.5,13)
      segments.push({a,b,half:w/2,kind:'context'})
      k.strip(...a,...b,w+1,.001,'#d4cfbc')
      k.strip(...a,...b,w,.026,road.kind==='footway'?'#c9c4b0':'#a5aa9e')
      k.cylinder(a[0],.0,a[1],w,.051,w,'#a5aa9e')
  }
  const groundPlace=places.find(p=>p.id==='ground')
  const hallAt=(x,z,r=0)=>groundPlace?inTrussHall(...localPoint(x,z,groundPlace),r):false
  const nearBoard=(x,z,r=0)=>{
    if(!groundPlace)return false
    const [u,v]=localPoint(x,z,groundPlace)
    return Math.hypot(u-sportsBoard.x,v-sportsBoard.z)<3.5+r
  }
  // Splits a segment into the runs that lie outside the hall footprint.
  const underHall=(a,b)=>{
    const n=Math.max(2,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.5)), runs=[]
    let start=null
    for(let i=0;i<=n;i++){
      const t=i/n, pt=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t], out=!hallAt(...pt,.3)
      if(out&&!start)start=pt
      if((!out||i===n)&&start){ if(Math.hypot(pt[0]-start[0],pt[1]-start[1])>1.5)runs.push([start,pt]); start=null }
    }
    return runs
  }
  for(const p of paths){
    const road=p.kind!=='walk', major=p.kind==='external'
    const promenade=p.name==='Main avenue'
    // Walks are grey fan pavers in the reels; the Main avenue is mauve-grey brick.
    const color=major?'#747e79':promenade?'#a99590':road?'#a4a699':'#a2aaa8'
    // Keep the roads and their rounded joints at distinct levels where they overlap.
    const top=major?.196:promenade?.178:road?.17:.155
    const jointHeight=road?.102:.063
    for(let j=0;j<p.points.length-1;j++){
      const a=p.points[j],b=p.points[j+1],len=Math.hypot(b[0]-a[0],b[1]-a[1])
      if(!len)continue
      const W=p.segmentWidths?.[j]??p.width
      // The OPD stretch of North drive is the checkerboard avenue in the 2024 tour.
      const avenue=p.name==='North drive'&&W>p.width
      k.layer('terrain')
      k.strip(...a,...b,W+(road?2.2:.65),.09,'#cbc8ae')
      k.strip(...a,...b,W,top,avenue?'#d3cdc0':color)
      k.cylinder(a[0],top-jointHeight/2-.006,a[1],W,jointHeight,W,color)
      const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
      if(promenade) {
        // Small solar lamps line the avenue along the Block B frontage in the labeled aerial.
        for(const side of [-1,1]) {
          const offset=side*(W/2+1)
          const sx=-dz*offset, sz=dx*offset
          const lx=a[0]+sx+dx*len/2, lz=a[1]+sz+dz*len/2
          if(len>26) {
            lamp(k,lx,lz)
            k.box(lx,5.63,lz,1.25,.12,.82,'#536e77',Math.atan2(dx,dz),-.25)
            k.layer('terrain')
          }
        }
      }
      if(major) {
        for(let t=1;t+2.6<len;t+=7)k.strip(a[0]+dx*t,a[1]+dz*t,a[0]+dx*(t+2.6),a[1]+dz*(t+2.6),.21,.225,'#e0d9be')
        for(const side of [-1,1]) {
          const sx=-dz*side*W*.46, sz=dx*side*W*.46
          k.strip(a[0]+sx,a[1]+sz,b[0]+sx,b[1]+sz,.13,.225,'#d0ccb7')
        }
      }
      // The Main avenue keeps banded red and grey pavers; walks use grey fan-pattern pavers.
      if(promenade)brickPavers(k,a,b,W,top)
      else if(avenue)checkerAvenue(k,a,b,W,top)
      else if(!road)fanPavers(k,a,b,W,top)
      const crossesPath=(x,z)=>modeled.some(s=>(s.a!==a||s.b!==b)&&s.kind!=='external'
        &&pointLineDist(x,z,s.a,s.b)<s.half+.45)
      // The reels show black lanterns and a low iron railing along the park-side walk.
      const parkWalk=p.name==='Ground perimeter'
      if(parkWalk&&len>8){
        const off=W/2+.7, sx=-dz*off, sz=dx*off
        // The railing and lanterns stop where the walk passes under the truss hall.
        const cut=underHall([a[0]+sx,a[1]+sz],[b[0]+sx,b[1]+sz])
        for(const [ra,rb] of cut)ironRailing(k,ra,rb,crossesPath)
        for(let t=6;t<len-3;t+=14){
          const lx=a[0]+dx*t-sx, lz=a[1]+dz*t-sz
          if(!hallAt(lx,lz,.5)&&!crossesPath(lx,lz))lantern(k,lx,lz)
        }
        k.layer('terrain')
      }
      if(len>17&&!parkWalk)for(let t=11;t<len-4;t+=22){
        const xx=a[0]+dx*t-dz*(W/2+.94),zz=a[1]+dz*t+dx*(W/2+.94)
        if(crossesPath(xx,zz)||places.some(pl=>nearPlace(xx,zz,pl,0)))continue
        if(road)twinLamp(k,xx,zz,Math.atan2(dx,dz))
      }
    }
  }
  const allSeg=[...segments,...modeled]
  const buildingPlaces=places.filter(p=>!['ground','garden','parking','spot'].includes(p.kind))
  stripedCurbs(k,modeled,(x,z)=>hallAt(x,z,.3)||buildingPlaces.some(p=>nearPlace(x,z,p,.2))||namedFootprints.some(poly=>insidePolygon(x,z,poly)))
  const ctxBuildings=contextBuildings(k,scene,places,modeled,isCampus)
  // Clipped hedges line the drives behind their curbs in the reels.
  const gatesNear=places.filter(p=>p.kind==='gate')
  clippedHedges(k,coreSegments,(x,z)=>!inCampus(x,z)||hallAt(x,z,1.5)||buildingPlaces.some(p=>nearPlace(x,z,p,1))
    ||gatesNear.some(g=>Math.hypot(x-g.x,z-g.z)<16)
    ||namedFootprints.some(poly=>insidePolygon(x,z,poly))||ctxBuildings.polygons.some(poly=>insidePolygon(x,z,poly)))
  // Railing and footpath on the campus side of Kursi Road, Gate 2 to the south approach.
  const frontage=frontageLine(paths)
  const gates=places.filter(p=>p.kind==='gate')
  const openAt=(x,z)=>!inCampus(x,z)||gates.some(g=>nearPlace(x,z,g,2.6))
    ||modeled.some(s=>s.kind!=='external'&&pointLineDist(x,z,s.a,s.b)<s.half+1.6)
    ||places.some(p=>!['ground','garden','spot'].includes(p.kind)&&nearPlace(x,z,p,1))
    ||ctxBuildings.polygons.some(poly=>insidePolygon(x,z,poly))||namedFootprints.some(poly=>insidePolygon(x,z,poly))
  // Cream piers and banner boards along the Kursi Road frontage near Gate 2.
  const gate2=places.find(p=>p.id==='gate-2'), kursi=paths.find(p=>p.kind==='external')
  const nearRoad=(x,z)=>Math.min(...kursi.points.slice(1).map((b,i)=>pointLineDist(x,z,kursi.points[i],b)))
  boundaryFence(k,frontage.fence,openAt,{
    cream:(x,z)=>!!gate2&&Math.hypot(x-gate2.x,z-gate2.z)<75,
    roadward:(x,z,nx,nz)=>nearRoad(x+nx,z+nz)<nearRoad(x-nx,z-nz)?1:-1,
  })
  k.layer('terrain')
  for(let i=1;i<frontage.walk.length;i++)k.strip(...frontage.walk[i-1],...frontage.walk[i],2.2,.12,'#c9c3b2',.1)
  const bayLine=parkingBayLine()
  k.layer('terrain')
  k.strip(...bayLine[0],...bayLine[1],hospitalSideParking.width,.16,'#a9a59c',.08)
  pavedBands(k,bayLine[0],bayLine[1],hospitalSideParking.width,.16)
  // Gate forecourts stay open toward the road, as in the gate photographs.
  const gateClear=(x,z,r)=>gates.some(g=>nearPlace(x,z,{...g,d:g.d+20},r+1))
  // The hospital's west forecourt and garden are modeled with the building.
  const hospitalPlace=places.find(p=>p.id==='hospital')
  const onForecourt=(x,z,r)=>{
    if(!hospitalPlace)return false
    const [u,v]=localPoint(x,z,hospitalPlace), f=hospitalForecourt, g=hospitalGarden
    return (u>f.x0-r&&u<f.x1+r&&v>f.z0-r&&v<f.z1+r)||Math.hypot(u-g.x,v-g.z)<g.r+r
  }
  // The reels show open lawn before the Administration Block's stage and canopy.
  const adminPlace=places.find(p=>p.id==='admin-block')
  const beforeAdmin=(x,z,r)=>{
    if(!adminPlace)return false
    const [u,v]=localPoint(x,z,adminPlace)
    return u>adminPlace.w/2-1&&u<adminPlace.w/2+26+r&&Math.abs(v)<adminPlace.d/2+r
  }
  const fitTrees = (x,z,r)=>inCampus(x,z)&&!hallAt(x,z,r)&&!nearBoard(x,z,r)&&!inHostelLawn(x,z,r)&&!gateClear(x,z,r)&&!onForecourt(x,z,r)&&!beforeAdmin(x,z,r)&&pointLineDist(x,z,...bayLine)>hospitalSideParking.width/2+r&&!frontage.fence.some((a,i)=>i&&pointLineDist(x,z,frontage.fence[i-1],a)<r+.6)&&!namedFootprints.some(poly=>insidePolygon(x,z,poly))&&!places.some(p=>nearPlace(x,z,p,r))&&!allSeg.some(s=>pointLineDist(x,z,s.a,s.b)<s.half+r)
      &&!ctxBuildings.polygons.some(poly=>insidePolygon(x,z,poly)||poly.some((a,i)=>pointLineDist(x,z,a,poly[(i+1)%poly.length])<r))
  // Regular shade-tree avenues and irregular groves give paths distinct character.
  for(const s of modeled){
    const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],len=Math.hypot(dx,dz)
    for(let t=5;t<len-2;t+=10+rand()*3)for(const side of [-1,1]){
      const offset=s.half+2.8+rand()*1.8
      const x=s.a[0]+(dx*t-dz*side*offset)/len,z=s.a[1]+(dz*t+dx*side*offset)/len
      if(!fitTrees(x,z,1.15))continue
      const size=5.2+rand()*3.5
      plantedTree(k,x,z,size,rand)
      if(s.kind==='drive')paintedTrunk(k,x,z,size*.031)
    }
  }
  // A row of columnar conifers stands behind the railing north of Gate 1 in the aerial.
  const gate1=places.find(p=>p.id==='gate')
  if(gate1)for(let i=1;i<frontage.cypress.length;i++){
    const a=frontage.cypress[i-1],b=frontage.cypress[i],len=Math.hypot(b[0]-a[0],b[1]-a[1])
    for(let t=0;t<len;t+=3.6){
      const x=a[0]+(b[0]-a[0])*t/len,z=a[1]+(b[1]-a[1])*t/len,along=Math.hypot(x-gate1.x,z-gate1.z)
      if(z<gate1.z&&along>9&&along<70&&fitTrees(x,z,.7))columnarTree(k,x,z,7.5+rand()*2)
    }
  }
  const planted=[]
  const xs=siteOutline.map(p=>p[0]),zs=siteOutline.map(p=>p[1])
  const [minX,maxX,minZ,maxZ]=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)]
  const scatter=Math.round(1280*(maxX-minX)*(maxZ-minZ)/(700*440))
  for(let i=0;i<scatter;i++){
    const x=minX+rand()*(maxX-minX),z=minZ+rand()*(maxZ-minZ)
    if(!fitTrees(x,z,2.8)||planted.some(([px,pz])=>Math.hypot(x-px,z-pz)<5.1))continue
    plantedTree(k,x,z,4.1+rand()*7.4,rand);planted.push([x,z])
  }
  hostelPalmLawn(k,rand)
  for (const p of places){
    k.transformPlace?.(p)
    if(p.kind==='ground'||p.id==='ground')field(k,p)
    if(p.id==='garden'||p.kind==='garden')garden(k,p,rand)
    if(p.kind==='parking')parking(k,p)
    k.transformPlace?.(null)
  }
  return {
    footprints: ctxBuildings.solidFootprints,
    dispose(){ctxBuildings.dispose();geometry.dispose();material.dispose();scene.remove(base)},
  }
}
