import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import source from '../data/site-geometry.json' with { type: 'json' }
import {randomSequence} from './model-kit.js'

const leafTones=[['#486d48','#6f935d'],['#3f684c','#659068'],['#718652','#93a46b'],['#58785d','#7d9975'],['#5b7a49','#7f9b5a']]
const project=([lon,lat])=>[(lon-81.00008)*99250,(26.95803-lat)*110790]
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

function field(k,p) {
  const {x,z,w,d}=p, rx=w*.48,rz=d*.47
  k.layer('terrain');k.owner(p.id)
  k.box(x,.001,z,w,.1,d,'#a5ae80')
  k.part('round',x,.082,z,rx*2,.075,rz*2,'#bf9980')
  for(let i=1;i<4;i++)k.oval(x,z,rx-i*.82,rz-i*.82,.13,.143,'#e2c5a7')
  k.part('round',x,.116,z,rx*2-6.5,.08,rz*2-6.5,'#73a273')
  k.oval(x,z,rx-5,rz-5,.23,.20,'#dfdec1')
  // Mow alternating turf bands clipped to the oval.
  for(let i=-8;i<=8;i+=2){
    const zz=i/10, band=rz*.099, length=2*(rx-5.6)*Math.sqrt(Math.max(0,1-(Math.abs(zz)+.05)**2))
    k.box(x,.168,z+zz*(rz-5),length,.034,band,'#82ae7c')
  }
  const pw=Math.min(rx*1.22,54),pd=Math.min(rz*1.08,32)
  for(const s of [-1,1]){
    k.strip(x-pw/2,z+s*pd/2,x+pw/2,z+s*pd/2,.22,.21,'#e1e4c8')
    k.strip(x+s*pw/2,z-pd/2,x+s*pw/2,z+pd/2,.22,.21,'#e1e4c8')
    const gx=x+s*pw/2, end=gx-s*pw*.13
    for(const t of [-1,1])k.strip(gx,z+t*pd*.24,end,z+t*pd*.24,.19,.21,'#e1e4c8')
    k.strip(end,z-pd*.24,end,z+pd*.24,.19,.21,'#e1e4c8')
  }
  k.strip(x,z-pd/2,x,z+pd/2,.20,.212,'#e1e4c8')
  k.oval(x,z,pd*.15,pd*.15,.2,.212,'#e1e4c8')
  k.box(x,.207,z,Math.min(20,rx*.61),.066,3.4,'#c3b18a')
  for(const sign of [-1,1]){
    const xx=x+sign*(Math.min(20,rx*.61)*.43)
    k.box(xx,.25,z,.14,.065,3.4,'#efebd5')
    for(let j=-1;j<2;j++)k.cylinder(xx,.57,z+j*.15,.08,.72,.08,'#b78a57')
  }
  k.layer('furniture')
  for(const sign of [-1,1]){
    const gx=x+sign*pw/2
    for(const t of [-1,1])k.cylinder(gx,1.15,z+t*2.8,.14,2.3,.14,'#f0f0dc')
    k.box(gx,2.27,z,.15,.15,5.73,'#f0f0dc')
    k.box(gx+sign*.83,.09,z,.10,.12,5.65,'#d8dece')
  }
  for(const side of [-1,1])for(const end of [-1,1]){
    const xx=x+side*rx*.8,zz=z+end*rz*.82
    k.cylinder(xx,5.1,zz,.27,10.2,.27,'#787e72')
    k.box(xx,10.35,zz,2.85,1.05,.32,'#757c72')
    for(let t=-1;t<2;t++)k.box(xx+t*.87,10.35,zz-end*.2,.73,.71,.14,'#dedec8')
  }
  // Small open bleachers and canopy alongside the athletics oval.
  const bz=z-rz+.8
  for(let i=0;i<3;i++)k.box(x,.36+i*.43,bz-i*.66,rx*.68,.54+i*.5,.75,'#bcbcac')
  for(const s of [-1,1])k.cylinder(x+s*rx*.30,2.1,bz-1.7,.18,4.2,.18,'#7b8276')
  k.box(x,4.2,bz-1.1,rx*.72,.22,3.7,'#b4c0b3',0,-.1)
  k.owner(null)
}

function plantedTree(k,x,z,size,rnd,variant=Math.floor(rnd()*5)) {
  k.layer('trees')
  const tones=leafTones[variant%leafTones.length],h=size
  k.cylinder(x,h*.25,z,h*.105,h*.49,h*.105,'#8a8069')
  if(rnd()<.11){
    // Date palms have a slim trunk and individual arching fronds.
    k.cylinder(x,h*.43,z,h*.062,h*.86,h*.062,'#a79878')
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4+rnd()*.16
      k.part('bush',x+Math.sin(a)*h*.20,h*.83,z+Math.cos(a)*h*.20,h*.13,h*.16,h*.60,j%2?tones[0]:tones[1],a,-.22)
      k.part('bush',x+Math.sin(a)*h*.43,h*.68,z+Math.cos(a)*h*.43,h*.10,h*.09,h*.35,tones[0],a,.6)
    }
  }else if(rnd()<.11){
    for(let j=0;j<3;j++)k.part('cone',x,h*(.56+j*.205),z,h*(.78-j*.15),h*(.85-j*.13),h*(.78-j*.15),j===1?tones[1]:tones[0],rnd()*2)
  }else{
    k.part('crown',x,h*.71,z,h*.91,h*.84,h*.85,tones[0],rnd()*5)
    for(let t=0;t<3;t++){
      const a=t*2.095+rnd()*.35
      k.part('bush',x+Math.cos(a)*h*.23,h*(.64+rnd()*.11),z+Math.sin(a)*h*.23,h*.62,h*.64,h*.62,t===0?tones[1]:tones[0],rnd()*5)
    }
    k.part('crown',x-h*.065,h*.89,z+h*.05,h*.64,h*.57,h*.60,tones[1],rnd()*4)
  }
}
function bench(k,x,z,yaw=0){
  k.layer('furniture')
  const xoff=Math.sin(yaw)*.24,zoff=Math.cos(yaw)*.24
  k.box(x,.52,z,1.9,.16,.55,'#9b7958',yaw)
  k.box(x+xoff,.91,z+zoff,1.9,.48,.13,'#ac8865',yaw)
  for(const s of [-1,1])k.box(x+s*Math.cos(yaw)*.65,.22,z-s*Math.sin(yaw)*.65,.18,.44,.42,'#687267',yaw)
}
function lamp(k,x,z){
  k.layer('furniture')
  k.cylinder(x,2.68,z,.19,5.36,.19,'#687365')
  k.cylinder(x,.30,z,.41,.60,.41,'#8c9184')
  k.box(x+.38,5.31,z,.89,.11,.14,'#687365')
  k.box(x+.82,5.26,z,.68,.23,.38,'#59665b')
  k.box(x+.82,5.13,z,.57,.08,.30,'#e2dfc1')
}
function garden(k,p,rnd){
  const {x,z,w,d}=p
  k.owner(p.id);k.layer('terrain')
  k.box(x,.04,z,w,.13,d,'#b4ba95')
  k.box(x,.12,z,w-2,.09,d-2,'#9daf81')
  const rr=Math.min(w,d)*.23
  k.part('round',x,.16,z,2*rr,.14,2*rr,'#d7cdb4')
  k.part('round',x,.24,z,rr*1.58,.19,rr*1.58,'#9db187')
  k.box(x,.19,z,w*.95,.055,1.9,'#d8cdb5')
  k.box(x,.19,z,1.9,.055,d*.95,'#d8cdb5')
  for(const mx of [-1,1])for(const mz of [-1,1]){
    plantedTree(k,x+mx*w*.36,z+mz*d*.32,Math.min(7,d*.26),rnd)
    k.layer('trees')
    k.box(x+mx*w*.24,.60,z+mz*d*.25,w*.17,1.0,1.15,'#738e60')
    bench(k,x+mx*rr*.92,z+mz*rr*.5,mx*1.57)
  }
  k.layer('furniture')
  k.cylinder(x,.34,z,rr*.96,.40,rr*.96,'#c8c7b1')
  k.cylinder(x,.56,z,rr*.79,.085,rr*.79,'#91ada1')
  k.cylinder(x,1.16,z,.55,1.4,.55,'#c9c5ac')
  k.cylinder(x,1.78,z,1.73,.28,1.73,'#d9d4c1')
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

function contextBuildings(k,scene,places,roads) {
  const raw=[], polygons=[], rnd=randomSequence(2026)
  const used=new Set(places.map(p=>p.footprintId).filter(Boolean))
  for(const b of source.buildings) {
    if(used.has(b.id))continue
    const ring=b.ring.map(project)
    const x=ring.reduce((n,p)=>n+p[0],0)/ring.length, z=ring.reduce((n,p)=>n+p[1],0)/ring.length
    if(Math.abs(x)>350||Math.abs(z)>223)continue
    if(places.some(p=>nearPlace(x,z,p,3)||ring.some(pt=>nearPlace(...pt,p,1.6))))continue
    if(roads.some(s=>pointLineDist(x,z,s.a,s.b)<s.half))continue
    const h=THREE.MathUtils.clamp(b.height||5,3.4,18)*.83
    const shape=new THREE.Shape(ring.map(([px,pz])=>new THREE.Vector2(px,-pz)))
    const geo=new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false})
    geo.rotateX(-Math.PI/2)
    const pos=geo.getAttribute('position'),norm=geo.getAttribute('normal')
    const tint=new THREE.Color(['#c6baa9','#d0c2b0','#c6bdb0','#d2c9b9','#ccbba7'][Math.floor(rnd()*5)])
    const top=new THREE.Color(['#d7d0c1','#cbc5b6','#d0c9b8','#d9cebb'][Math.floor(rnd()*4)])
    const colors=[]
    for(let i=0;i<pos.count;i++){
      const c=norm.getY(i)>.8?top:tint
      colors.push(c.r,c.g,c.b)
    }
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
    raw.push(geo);polygons.push(ring)
    k.layer('context')
    for(let j=0;j<ring.length;j++){
      const a=ring[j],end=ring[(j+1)%ring.length],len=Math.hypot(end[0]-a[0],end[1]-a[1])
      if(len<2.5||len>100)continue
      k.strip(...a,...end,.25,h+.25,'#ded5c2',.42)
      if(len>5 && len<65 && h>4) {
        const yaw=Math.atan2(end[0]-a[0],end[1]-a[1]), count=Math.floor(len/4.2)
        for(let i=0;i<count;i++) {
          const t=(i+.5)/count, px=a[0]+(end[0]-a[0])*t,pz=a[1]+(end[1]-a[1])*t
          k.box(px,h*.58,pz,.25,Math.min(1.35,h*.32),1.55,'#989e95',yaw)
        }
      }
    }
    if(rnd()>.55 && h>5){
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
  return {polygons,dispose(){if(mesh){scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose()}}}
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
  const modeled=paths.flatMap(p=>p.points.slice(1).map((b,i)=>({a:p.points[i],b,half:p.width/2,kind:p.kind})))
  k.layer('terrain')
  const ground = document.createElement('canvas');ground.width=ground.height=256
  const ctx=ground.getContext('2d')
  ctx.fillStyle='#adbea5';ctx.fillRect(0,0,256,256)
  for(let i=0;i<21000;i++){
    ctx.fillStyle=rand()>.5?'rgba(74,91,62,.12)':'rgba(235,224,189,.22)'
    ctx.fillRect(rand()*256,rand()*256,rand()*2.3+.3,rand()*2+.4)
  }
  const turf=new THREE.CanvasTexture(ground)
  turf.wrapS=turf.wrapT=THREE.RepeatWrapping;turf.repeat.set(95,95);turf.colorSpace=THREE.SRGBColorSpace
  const mat=new THREE.MeshLambertMaterial({map:turf})
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(3400,3400),mat)
  plane.rotation.x=-Math.PI/2; plane.position.y=-.16;plane.receiveShadow=true;scene.add(plane)

  for(const road of source.roads){
    const points=road.line.map(project)
    for(let j=1;j<points.length;j++){
      const a=points[j-1],b=points[j]
      if(Math.abs((a[0]+b[0])/2)>440||Math.abs((a[1]+b[1])/2)>305)continue
      const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2
      if(modeled.some(s=>pointLineDist(mx,mz,s.a,s.b)<s.half+2))continue
      if(places.some(p=>nearPlace(mx,mz,p,1.2)))continue
      const w=THREE.MathUtils.clamp(road.width||4,2.5,13)
      segments.push({a,b,half:w/2,kind:'context'})
      k.strip(...a,...b,w+1,.001,'#d4cfbc')
      k.strip(...a,...b,w,.026,road.type==='footway'?'#c9c4b0':'#a5aa9e')
      k.cylinder(...[a[0],.0,a[1]],w,.051,w,'#a5aa9e')
    }
  }
  for(const p of paths){
    const road=p.kind!=='walk', major=p.kind==='external'
    const color=major?'#737d75':road?'#9ca294':'#d6cbb5'
    for(let j=0;j<p.points.length-1;j++){
      const a=p.points[j],b=p.points[j+1],len=Math.hypot(b[0]-a[0],b[1]-a[1])
      if(!len)continue
      k.layer('terrain')
      k.strip(...a,...b,p.width+(road?2.2:.65),.09,'#cbc8ae')
      k.strip(...a,...b,p.width,road?.175:.155,color)
      k.cylinder(a[0],.125,a[1],p.width,road?.102:.063,p.width,color)
      const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
      if(major) {
        for(let t=1;t+2.6<len;t+=7)k.strip(a[0]+dx*t,a[1]+dz*t,a[0]+dx*(t+2.6),a[1]+dz*(t+2.6),.21,.225,'#e0d9be')
        for(const side of [-1,1]) {
          const sx=-dz*side*p.width*.46, sz=dx*side*p.width*.46
          k.strip(a[0]+sx,a[1]+sz,b[0]+sx,b[1]+sz,.13,.225,'#d0ccb7')
        }
      }
      if(len>17)for(let t=11;t<len-4;t+=22){
        const xx=a[0]+dx*t-dz*(p.width/2+.94),zz=a[1]+dz*t+dx*(p.width/2+.94)
        if(places.some(pl=>nearPlace(xx,zz,pl,0)))continue
        if(road)lamp(k,xx,zz);else if(rand()<.25)bench(k,xx,zz,Math.atan2(dz,-dx))
      }
    }
  }
  const allSeg=[...segments,...modeled]
  const ctxBuildings=contextBuildings(k,scene,places,modeled)
  const fitTrees = (x,z,r)=>!places.some(p=>nearPlace(x,z,p,r))&&!allSeg.some(s=>pointLineDist(x,z,s.a,s.b)<s.half+r)
      &&!ctxBuildings.polygons.some(poly=>insidePolygon(x,z,poly)||poly.some((a,i)=>pointLineDist(x,z,a,poly[(i+1)%poly.length])<r))
  // Regular shade-tree avenues and irregular groves give paths distinct character.
  for(const s of modeled){
    const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],len=Math.hypot(dx,dz)
    for(let t=5;t<len-2;t+=10+rand()*3)for(const side of [-1,1]){
      const offset=s.half+2.8+rand()*1.8
      const x=s.a[0]+(dx*t-dz*side*offset)/len,z=s.a[1]+(dz*t+dx*side*offset)/len
      if(fitTrees(x,z,1.15))plantedTree(k,x,z,5.2+rand()*3.5,rand)
    }
  }
  const planted=[]
  for(let i=0;i<1280;i++){
    const x=(rand()-.5)*700,z=(rand()-.5)*440
    if(!fitTrees(x,z,2.8)||planted.some(([px,pz])=>Math.hypot(x-px,z-pz)<5.1))continue
    plantedTree(k,x,z,4.1+rand()*7.4,rand);planted.push([x,z])
  }
  for (const p of places){
    k.transformPlace?.(p)
    if(p.kind==='ground'||p.id==='ground')field(k,p)
    if(p.id==='garden'||p.kind==='garden')garden(k,p,rand)
    if(p.kind==='parking')parking(k,p)
    k.transformPlace?.(null)
  }
  return ()=>{ctxBuildings.dispose();mat.dispose();turf.dispose();plane.geometry.dispose();scene.remove(plane)}
}
