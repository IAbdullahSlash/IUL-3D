import {randomSequence} from './model-kit.js'
import {landmarkBuilding} from './landmark-buildings.js'
import {canteenLayout} from './canteen-layout.js'

const sandstone = ['#e8ccb0','#ead9bb','#dfc7a4','#e3c7ae','#ebd9bc']
const brick = ['#b76b52','#ac614b','#bc7960','#a86450']
const glazing = ['#738b94','#a5b7b8','#576e78','#6f8389','#96a7a9']
const concrete = '#e5decb', trim = '#eee2c8', coping = '#f3e7ce'
const roof = '#b7b8ad'
const rgb = '#657476'

function parapet(k,x,y,z,w,d) {
  k.box(x,y+.28,z-d/2,w,.57,.42,coping)
  k.box(x,y+.28,z+d/2,w,.57,.42,coping)
  k.box(x-w/2,y+.28,z,.42,.57,d,coping)
  k.box(x+w/2,y+.28,z,.42,.57,d,coping)
}

function rooftop(k,x,z,w,d,h,rnd) {
  const sx=x+w*.25, sz=z-d*.19
  k.box(sx,h+1.05,sz,Math.min(4.8,w*.28),2.1,Math.min(4,d*.35),'#cfbfa4')
  k.box(sx,h+2.16,sz,Math.min(5.2,w*.3),.2,Math.min(4.4,d*.38),trim)
  for(let i=0;i<Math.min(4,Math.floor(w/8));i++){
    const gx=x-w*.36+i*2.5, gz=z-d*.25
    k.box(gx,h+.45,gz,1.7,.9,1.32,'#c6c4b6')
    k.cylinder(gx,h+.93,gz,.86,.11,.86,'#737a75')
  }
  if(w>14&&d>9&&rnd()>.4) {
    for(let i=0;i<3;i++){
      const lx=x-w*.15+i*1.6
      k.box(lx,h+.42,z+d*.14,1.45,.15,2.6,'#617781',0,-.16)
      k.box(lx,h+.67,z+d*.14,.055,.055,2.6,'#bac1b6',0,-.16)
    }
  }
}

// A complete wing, including the rear elevation. Glazing sits inside stone surrounds.
function wing(k,x,z,w,d,h,style,rnd) {
  const floors=style.floors||Math.max(1,Math.round(h/3.75))
  const floor=h/floors
  k.box(x, .28,z,w+1,.55,d+1,'#b9b3a1')
  k.part(style.brick?'brick':'box',x,h/2+.46,z,w,h,d,style.body)
  k.box(x,h+.43,z,w+.65,.38,d+.65,roof)
  parapet(k,x,h+.62,z,w+.62,d+.62)
  for(let n=0;n<floors;n++){
    const y=.46+n*floor
    if(n>0) k.box(x,y,z,w+.25,.17,d+.25,style.band)
    for(const side of [-1,1]){
      const bays=Math.max(1,Math.floor(w/3.25)), gap=w/bays, front=z+side*(d/2+.025)
      for(let i=0;i<bays;i++){
        const cx=x-w/2+gap*(i+.5),ww=gap*(style.ribbon?.83:.61),wh=floor*.56
        k.box(cx,y+floor*.53,front,ww+.27,wh+.25,.12,style.surround)
        k.box(cx,y+floor*.53,front+side*.085,ww,wh,.1,glazing[Math.floor(rnd()*glazing.length)])
        k.box(cx,y+floor*.53,front+side*.15,.095,wh,.06,'#b9bbbb')
        k.box(cx,y+floor*.53-wh/2,front+side*.19,ww+.32,.14,.45,trim)
        if(style.fins && i%2===0) k.box(cx+gap*.48,y+floor*.51,front,.42,floor,.7,style.accent)
      }
      const sbays=Math.max(1,Math.floor(d/3.4)),sgap=d/sbays,face=x+side*(w/2+.04)
      for(let i=0;i<sbays;i++){
        const cz=z-d/2+sgap*(i+.5)
        k.box(face,y+floor*.53,cz,.16,floor*.59,sgap*.63,style.surround)
        k.box(face+side*.1,y+floor*.53,cz,.09,floor*.51,sgap*.55,glazing[Math.floor(rnd()*glazing.length)])
      }
    }
  }
  rooftop(k,x,z,w,d,h+.65,rnd)
}

function porteCochere(k,x,z,w,h,style) {
  const d=Math.min(w*.58,4.2)
  k.box(x,.35,z+d*.45,w+.8,.7,d+.5,'#c9bda3')
  for(let i=0;i<3;i++) k.box(x,.12+i*.085,z+d+(.8-i*.25),w+.7,.22+i*.17,.45,'#ccbea4')
  for(const side of [-1,1]) {
    k.box(x+side*(w*.44),h/2,z+d*.88,.65,h,.65,style.accent)
    k.box(x+side*(w*.44),.5,z+d*.88,.93,.7,.93,'#c6b899')
  }
  k.box(x,h,z+d*.45,w+.9,.48,d+.75,trim)
  k.box(x,h+.33,z+d*.45,w+.55,.22,d+.45,style.accent)
  k.box(x,1.79,z+.09,w*.55,2.88,.2,'#475d68')
  k.box(x,1.7,z+.23,.14,2.9,.16,trim)
}

function civicEntrance(k,x,z,w,d,h,style) {
  const r=Math.min(w*.24,d*.46,6.2), cz=z+d*.36
  k.part('round',x,h*.49+.48,cz,r*2,h*.98,r*2,style.accent)
  const floors=Math.max(2,Math.round(h/3.8))
  for(let f=0;f<floors;f++) {
    for(let j=0;j<9;j++){
      const a=(j/8-.5)*Math.PI*.97
      k.box(x+Math.sin(a)*(r+.12),(f+.55)*h/floors+.5,cz+Math.cos(a)*(r+.12),r*.26,h/floors*.6,.18,'#687e85',a)
    }
    k.part('round',x,(f+1)*h/floors+.48,cz,r*2+.42,.24,r*2+.42,trim)
  }
  k.part('round',x,h+.95,cz,r*1.86,1.2,r*1.86,trim)
  k.part('dome',x,h+1.53,cz,r*1.96,r*.99,r*1.96,'#c5a27d')
  k.cylinder(x,h+1.68+r*.28,cz,.22,1.7,.22,'#857e66')
}

function glassFront(k,x,z,w,d,h) {
  const width=Math.min(w*.32,9.5)
  k.box(x,h*.53,z+d/2+.32,width,h*.99,1.05,'#617d86')
  for(let i=-2;i<=2;i++) k.box(x+i*width*.2,h*.53,z+d/2+.91,.14,h*.99,.17,'#d0d0bf')
  for(let y=2.1;y<h;y+=2.1) k.box(x,y,z+d/2+.91,width,.12,.17,'#b6c1ba')
  k.box(x,h+1.01,z+d/2+.3,width+.78,.34,1.8,trim)
}

// Central Canteen from 2026 campus reels (@integral_university_): a single-storey
// pavilion with a white dado, green-tinted glazing in aluminium frames, a blue
// ribbed fascia under a curved blue metal roof, and a navy INTEGRAL UNIVERSITY
// CENTRAL CANTEEN board over open glass doors and red-tiled steps flanked by
// potted conifers. The north gable also opens onto the avenue footpath.

function canteen(k,p) {
  const {x,z,w,d}=p, L=canteenLayout
  const box=(lx,y,lz,bw,bh,bd,c,yaw=0)=>k.box(x+lx,y,z+lz,bw,bh,bd,c,yaw)
  const white='#eeefea', alu='#c9cfcd', glassUp='#72ab98', glassLow='#adc3bd', blue='#3b7dbf'
  const floor = 0.22
  box(0,floor/2,0,w+3,floor,d+3,'#c4beb1')
  box(0,floor+.017,0,w-.25,.034,d-.25,'#d6cbb7')
  const faces=[
    [w/2,0,Math.PI/2,d,{...L.sideDoor, u:-L.sideDoor.z}],
    [-w/2,0,-Math.PI/2,d],
    [0,d/2,0,w],
    [0,-d/2,Math.PI,w,{...L.northDoor,u:-L.northDoor.x}],
  ]
  for(const [fx,fz,yaw,span,door] of faces){
    const c=Math.cos(yaw), s=Math.sin(yaw)
    const at=(u,y,v,bw,bh,bd,col,angle=0)=>box(fx+c*u+s*v,y,fz-s*u+c*v,bw,bh,bd,col,yaw+angle)
    const bays=door
      ? [[-span/2,door.u-door.width/2],[door.u+door.width/2,span/2]]
      : [[-span/2,span/2]]
    for(const [start,end] of bays){
      const length=end-start, center=(start+end)/2
      at(center,L.dado/2,-.02,length,L.dado,.24,white)
      at(center,L.dado+.03,.08,length,.06,.1,'#9ea5a3')
      const count=Math.max(1,Math.round(length/2.25)), bay=length/count
      for(let i=0;i<count;i++){
        const u=start+(i+.5)*bay
        at(u,2.575,-.1,bay,1.45,.08,glassUp)
        at(u,1.43,-.1,bay,.86,.08,glassLow)
      }
      for(let i=0;i<=count;i++)at(start+i*bay,(L.dado+3.3)/2,-.04,.09,3.3-L.dado,.1,alu)
      for(const y of [1.86,3.25])at(center,y,-.04,length,.07,.1,alu)
    }
    if(door){
      const {u,width,height}=door, head=floor+height
      at(u,(head+3.3)/2,-.08,width,3.3-head,.1,glassUp)
      at(u,head,.015,width+.15,.12,.14,alu)
      for(const side of [-1,1]){
        const jamb=u+side*width/2
        const leaf=width/2-.08
        at(jamb,floor+height/2,0,.11,height,.2,alu)
        at(jamb-side*.07,floor+height/2,-leaf/2,.085,height-.12,leaf,alu)
        at(jamb-side*.07,floor+height/2,-leaf/2,.07,height-.3,leaf-.16,glassLow)
        at(jamb-side*.15,floor+1.05,-leaf+.23,.1,.26,.09,'#607371')
      }
    }
    // Blue ribbed fascia.
    at(0,(3.3+L.eaves)/2,.02,span+.3,L.eaves-3.3,.12,blue)
    const ribs=Math.round(span/.45)
    for(let i=0;i<=ribs;i++)at(-span/2-.15+i*(span+.3)/ribs,(3.3+L.eaves)/2,.1,.06,L.eaves-3.3,.05,'#2f6aa6')
  }
  // Curved blue metal roof across the short span, with seams down the length.
  k.part('vault',x,L.eaves,z,w+.5,L.rise*2,d+.5,blue)
  const seams=Math.round(d/2.4)
  for(let i=0;i<=seams;i++)k.part('vault',x,L.eaves+.04,z-d/2-.2+i*(d+.4)/seams,w+.62,L.rise*2+.1,.1,'#5b95cc')
  // Red steps and potted conifers on the Block D side.
  const ex=w/2, ez=L.sideDoor.z
  const landing=L.dado-.2, insideStep=landing-.28, stepColor='#b4473d'
  // Continue the landing through the doorway with a tread down to the interior floor.
  box(ex-.08,landing/2,ez,.56,landing,L.sideDoor.width,stepColor)
  box(ex-.58,insideStep/2,ez,.5,insideStep,L.sideDoor.width,stepColor)
  for(let i=0;i<3;i++){
    const h=landing-i*.28
    if(h<=0)continue
    box(ex+.45+i*.45,h/2,ez,.5,h,3.6,stepColor)
    box(ex+.66+i*.45,h-.015,ez,.08,.03,3.62,'#f2f1ea')
  }
  for(const sd of [-1,1])pottedFicus(k,x+ex+.9,z+ez+sd*2.6)
  // Red interlocking pavers along the entrance side.
  box(ex+3.2,.13,0,4.2,.04,d+2,'#b05a4a')
  for(let i=0;i<Math.round(d/1.2);i++)box(ex+3.2,.155,-d/2+i*1.2,4.2,.01,.06,'#994b3e')
  lucknowCanteenFront(k,p,box)
  canteenInterior(k,p,box)
  // A lamp post north of the canteen carries navy CANTEEN and WORKSHOP finger
  // signs above yellow and red banners, as in a 2026 reel. Its spot is interpreted.
  const [fx,fz]=canteenLayout.fingerPost
  k.cylinder(x+fx,.25,z+fz,.45,.5,.45,'#a8a69a')
  k.cylinder(x+fx,3.0,z+fz,.16,6,.16,'#6f7672')
  box(fx,6.05,fz,.9,.12,.12,'#6f7672')
  k.light?.(x+fx+.35,5.96,z+fz,'street')
  k.light?.(x+L.northDoor.x,3.29,z-d/2+.35,'building')
  box(fx,4.05,fz+.75,.06,.36,1.5,'#26386e')
  box(fx-.75,3.6,fz,1.5,.36,.06,'#26386e')
  box(fx,2.35,fz+.3,.04,1.5,.55,'#e8b92e')
  box(fx,2.35,fz-.3,.04,1.5,.55,'#c9363a')
}


// Terracotta pot with a clipped ficus standard, as at both canteen doors in the
// December 2026 on-site photographs (references/onsite/photos/01).
function pottedFicus(k,x,z,h=2.2){
  k.cylinder(x,.32,z,.72,.64,.72,'#c24a2e')
  k.cylinder(x,.66,z,.8,.08,.8,'#a83f27')
  k.cylinder(x,.68+h*.3,z,.07,h*.6,.07,'#6d5a44')
  k.part('crown',x,.68+h*.68,z,.95,.8,.95,'#4f7f3f')
  k.part('crown',x+.18,.68+h*.88,z-.1,.7,.6,.7,'#5d8f49')
}

// North gable of the canteen as photographed in December 2026: a teal fascia board
// lettered THE LUCKNOW CANTEEN with a round TLC badge (lettering in campus-signs.js),
// two steps with red Coca-Cola risers to the open doors, a pink cake poster on the
// glazing, potted ficus either side and an anti-ragging notice board on a post.
function lucknowCanteenFront(k,p,box){
  const {x,z,w,d}=p, L=canteenLayout, nz=-d/2
  box(0,(3.3+L.eaves)/2,nz-.2,w-.6,L.eaves-3.3+.1,.16,'#1d9a94')
  box(0,3.32,nz-.29,w-.6,.05,.04,'#13756f')
  k.part('cylinder',x+(-w/2+1.25),3.72,z+nz-.33,1.15,.08,1.15,'#f6f6f2',0,Math.PI/2)
  k.part('cylinder',x+(-w/2+1.25),3.72,z+nz-.31,1.28,.06,1.28,'#2c2c2c',0,Math.PI/2)
  // Steps: the plinth edge is the upper tread; a lower tread sits in front.
  const sw=4.4, edge=nz-1.5
  box(0,.055,edge-.26,sw,.11,.52,'#9c2f2a')
  // Riser faces sit just inside each tread's front edge. A facing proud of the tread
  // is a 3 cm wall the walker cannot step onto, which stalled arrivals at the door.
  for(const [y,zz] of [[.11,edge+.016],[.055,edge-.504]])box(0,y,zz,sw,y===.11?.22:.11,.03,'#d1302c')
  box(0,.225,edge+.3,sw,.01,.6,'#a8352f')
  for(const sd of [-1,1])pottedFicus(k,x+sd*3.3,z+nz-.95)
  for(const [u,v,h] of [[5.4,-1.2,1.8],[6.4,-.9,1.5],[6.9,-1.9,1.6],[7.8,-1.3,1.4]])pottedFicus(k,x+u,z+nz+v-1.2,h)
  // Cake poster and small notices on the glazing.
  box(-4.6,1.95,nz-.17,1.7,1.9,.02,'#efd2d6')
  box(-4.6,2.55,nz-.18,1.5,.45,.01,'#c23a4a')
  box(-7.2,1.6,nz-.17,.6,.85,.02,'#2c3e63')
  box(2.9,1.55,nz-.17,.4,.55,.02,'#f4f1e6')
  // Anti-ragging notice board on two posts east of the door.
  for(const sd of [-1,1])box(8.2+sd*.55,1.0,nz-3.2,.07,2.0,.07,'#3b3b3b')
  box(8.2,1.55,nz-3.2,1.3,1.4,.05,'#f6f5ef')
  box(8.2,2.15,nz-3.23,1.2,.18,.01,'#1d3a64')
}

// Canteen hall (on-site photographs 02 and 05, December 2026): white floor tiles,
// a grid ceiling with fans, steel tables with green lattice chairs, serving counters
// with pink tile fronts along the west wall under a band of red, green, yellow and
// teal food posters, a menu board and a red drinks panel on the south wall, and a
// wooden shelf island by the counter. Aisles stay clear from both doors.
function canteenInterior(k,p,box){
  const {w,d}=p, floor=.22+.034
  const hw=w/2, hd=d/2, inner=.2
  box(0,floor+.006,0,w-.5,.012,d-.5,'#eceae4')
  for(let u=-hw+1.2;u<hw-.3;u+=1.2)box(u,floor+.014,0,.03,.004,d-.6,'#cfccc4')
  for(let v=-hd+1.2;v<hd-.3;v+=1.2)box(0,floor+.014,v,w-.6,.004,.03,'#cfccc4')
  // False ceiling with tile seams, light panels and fans.
  const ceil=3.45
  box(0,ceil,0,w-.3,.06,d-.3,'#f1f0eb')
  for(let v=-hd+2.4;v<hd-1;v+=2.4)box(0,ceil-.035,v,w-.4,.012,.04,'#d7d6cf')
  for(const u of [-4.5,0,4.5])box(u,ceil-.035,0,.04,.012,d-.4,'#d7d6cf')
  for(const [u,v] of [[-4.5,-14],[4.5,-14],[-4.5,0],[4.5,0],[-4.5,14],[4.5,14]]){
    box(u,ceil-.04,v,.6,.02,.6,'#f8f8f2')
  }
  for(const v of [-12,2,14])k.light?.(p.x,ceil-.1,p.z+v,'building')
  for(const [u,v] of [[-2.2,-16],[2.6,-16],[-2.2,-9],[2.6,-9],[-2.2,-1],[2.6,-1],[-2.2,7],[2.6,7],[-2.2,15],[2.6,15]]){
    box(u,ceil-.35,v,.06,.6,.06,'#7b7b78')
    box(u,ceil-.66,v,.22,.1,.22,'#7b7b78')
    for(let i=0;i<3;i++)box(u,ceil-.66,v,1.15,.02,.14,'#6f716e',i*Math.PI*2/3)
  }
  // Serving counters along the west wall, with pink tiles behind and below.
  const cx=-hw+inner+.45
  box(cx,.5+floor/2,8.25,.9,.95,21.5,'#c98a78')
  box(cx+.02,floor+.97,8.25,.98,.05,21.6,'#2f3133')
  box(-hw+inner+.02,1.1,8.25,.04,1.7,21.6,'#c79483')
  for(const v of [-1.2,3.6,8.4,13.2,18])box(-hw+inner+.03,2.0,v,.03,.7,1.9,'#fafaf6')
  box(cx,1.6,1.2,.1,1.2,.9,'#2f3133')
  // Food poster band around the hall above the glazing.
  const posters=['#d8322f','#2f9a49','#f0c22a','#2bb3c0','#d8322f','#e6608a','#2f9a49','#f0c22a']
  for(let i=0;i*1.25<d-1.5;i++){
    const v=-hd+1.1+i*1.25
    box(-hw+inner+.04,2.95,v,.03,.85,1.12,posters[i%posters.length])
    box(hw-inner-.04,2.95,v,.03,.85,1.12,posters[(i+3)%posters.length])
  }
  for(let i=0;i*1.25<w-1.5;i++)box(-hw+1.1+i*1.25,2.95,-hd+inner+.04,1.12,.85,.03,posters[(i+5)%posters.length])
  // South wall: menu board, a yellow banner and a red drinks panel.
  box(-2.4,2.95,hd-inner-.04,6.4,.85,.03,'#f2c52b')
  box(-2.4,2.0,hd-inner-.05,6.6,1.0,.04,'#f7f6f0')
  for(let i=0;i<12;i++)box(-5.3+i*.53,2.0,hd-inner-.08,.42,.75,.01,['#f2a7a0','#f6d48c','#a9d7c4','#a7c6e8'][i%4])
  box(3.6,1.5,hd-inner-.1,2.4,2.2,.16,'#d22f2b')
  box(3.6,1.5,hd-inner-.2,1.5,1.0,.02,'#f6f3ee')
  box(-7.4,1.4,hd-inner-.1,1.6,2.2,.16,'#2e3f7a')
  // Shelf island by the counter's north end and a cashier's stool.
  box(-6.5,.75+floor/2,-10,.6,1.5,1.5,'#c9a77c')
  for(const y of [.55,1.05])box(-6.5,y+floor,-10,.62,.03,1.52,'#e8e2d4')
  box(-6.5,floor+1.52,-10,.66,.04,1.56,'#f0efe9')
  // Steel tables, each with four green lattice chairs.
  const cols=[-4.6,-2.0,2.4,5.4], rows=[-17.6,-15,-12.4,-1.6,1,3.6,6.2,8.8,11.4,14,16.6]
  const green='#5fd14a'
  for(const u of cols)for(const v of rows){
    box(u,floor+.74,v,1.2,.04,.8,'#a9adae')
    box(u,floor+.74,v,1.14,.02,.74,'#6b6f73')
    for(const s of [-1,1])box(u+s*.5,floor+.36,v,.05,.72,.7,'#9da1a2')
    for(const s of [-1,1])for(const t of [-.28,.28]){
      const cv=v+s*.72
      for(const e of [-.19,.19])box(u+t+e,floor+.22,cv,.04,.44,.42,green)
      box(u+t,floor+.47,cv,.44,.05,.44,green)
      box(u+t,floor+.78,cv+s*.2,.42,.58,.05,green)
    }
  }
}

export function academicBuilding(k,p,index) {
  const {x,z,w,d,h}=p
  const rnd=randomSequence(913+index*1237), v=index%5
  const text=(p.id+' '+(p.style||'')+' '+(p.kind||'')).toLowerCase()
  const civic=/administr|main-block|main-building|academic-a|block-a/.test(text)
  const style={
    body: sandstone[v],band: v%2?trim:'#d8bc9c', accent:brick[index%4],
    surround:v%3?'#b69b85':'#ccb99b',ribbon:v===2,fins:v===0||v===2
  }
  if(/brick|library|block-d|block-f/.test(text)){style.brick=true;style.body='#d2a98f';style.surround='#b69983';style.band=trim}
  k.owner(p.id);k.layer('buildings')
  const isCampusBlock=/block-[abdefn]|library|hospital|medical/.test(p.id)
  if(isCampusBlock) {
    style.body=p.id==='block-n'?'#e4c8cb':'#e9e9df'
    style.band='#c1cacc';style.accent=p.id==='block-n'?'#a4767d':'#8da6b0'
    style.surround='#c1c3b8';style.brick=false;style.fins=false;style.ribbon=true
  }
  if(landmarkBuilding(k,p)) {
    k.owner(null)
    return
  }
  k.box(x,.01,z,w+3,.24,d+3,'#c9c0aa')
  if(p.id==='cafeteria'){
    canteen(k,p)
    k.owner(null);return
  }
  const shape=/courtyard|quadrangle/.test(text)?'court':/u-shape|u-wing/.test(text)?'u':/l-shape|l-wing/.test(text)?'l':null
  if(w>17&&d>13&&(shape==='court'||shape==='u'||(!shape&&index%4===1))) {
    const wingD=Math.max(5,d*.37),wingW=Math.max(5,w*.25)
    wing(k,x,z-d/2+wingD/2,w,wingD,h,style,rnd)
    for(const sign of [-1,1]) wing(k,x+sign*(w-wingW)/2,z+wingD/2,wingW,d-wingD,h-.65,style,rnd)
    if(shape==='court') wing(k,x,z+(d-wingD*.68)/2,w-2*wingW,wingD*.68,h-2,style,rnd)
    porteCochere(k,x,z-d/2+wingD,Math.min(7,w*.32),3.4,style)
    k.box(x,.17,z+d*.17,w-wingW*2-.25,.13,d*.48,'#c2bf9d')
  } else if(w>16&&d>13&&(shape==='l'||(!shape&&index%4===3))){
    const wingW=Math.max(5,w*.31), wingD=Math.max(5,d*.43)
    wing(k,x,z-d/2+wingD/2,w,wingD,h,style,rnd)
    wing(k,x-w/2+wingW/2,z+wingD/2,wingW,d-wingD,h-1,style,rnd)
    porteCochere(k,x+w*.15,z-d/2+wingD,Math.min(6,w*.27),3.4,style)
  } else {
    wing(k,x,z,w,d,h,style,rnd)
    if(w>40 && d>18) {
      const tw=w*.38, td=d*.42
      k.box(x-w*.12,h+1.74,z-d*.04,tw,2.18,td,'#d4d9d2')
      k.box(x-w*.12,h+2.92,z-d*.04,tw+.5,.25,td+.5,'#a9b5ae')
      for(let j=-1;j<2;j++)k.cylinder(x+w*.30+j*2.4,h+1.65,z+d*.22,1.9,1.95,1.9,'#8a958e')
      if(p.id==='hospital'||p.id==='opd') {
        for(let j=0;j<3;j++){
          const xx=x+w*.18+j*3.3,zz=z-d*.22
          k.box(xx,h+1.25,zz,2.8,1.35,3.3,'#a8b3ac')
          for(const s of [-1,1])k.cylinder(xx,h+1.97,zz+s*.8,1.23,.16,1.23,'#788580')
        }
        glassFront(k,x+w*.20,z,w*.76,d,h)
      } else solarField(k,x+w*.21,z-d*.16,w*.18,d*.32,h+.68)
    }
    if(civic&&!isCampusBlock)civicEntrance(k,x,z,w,d,h,style)
    else if(index%3===1||/library|engineer|medical/.test(text))glassFront(k,x,z,w,d,h)
    if(!civic)porteCochere(k,x,z+d/2,Math.min(8,w*.44),Math.min(4.1,h*.65),style)
  }
  k.owner(null)
}

export function gate(k,p) {
  const {x,z,w,h}=p
  k.layer('buildings'); k.owner(p.id)
  if (p.id === 'gate') {
    gateOne(k,p)
    k.owner(null)
    return
  }
  if (p.id === 'gate-2') {
    gateTwo(k,p)
    k.owner(null)
    return
  }
  if (p.id === 'gate-3') {
    gateThree(k,p)
    k.owner(null)
    return
  }
  const span=Math.max(w,11), height=Math.max(4.7,h*.8)
  for(const s of [-1,1]) {
    const tx=x+s*span*.42
    k.part('brick',tx,height*.48,z,2.35,height*.96,2.7,'#c49371')
    k.box(tx,.32,z,2.95,.64,3.35,'#bbab90')
    k.box(tx,height-.24,z,2.85,.46,3.05,trim)
    k.box(tx,height+.22,z,2.4,.5,2.85,'#a77256')
    k.box(tx,height*.49,z+1.38,1.26,height*.72,.15,'#dac2a0')
  }
  k.box(x,height-.78,z,span*.86,1.36,1.95,'#b0876a')
  k.box(x,height-.09,z,span*.88,.18,2.27,trim)
  k.box(x,height-.86,z+1.01,span*.60,.53,.1,'#5c655a')
  k.part('brick',x+span*.65,1.35,z,3,2.7,3.5,'#d9c6a7')
  k.box(x+span*.65,1.67,z+1.79,1.9,.82,.15,rgb)
  k.box(x+span*.65,2.80,z,3.7,.2,4.2,trim)
  k.owner(null)
}

function solarField(k,x,z,w,d,h){
  const nx=Math.max(2,Math.floor(w/2.7)),nz=Math.max(1,Math.floor(d/2.9))
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const xx=x-w*.5+(i+.5)*w/nx,zz=z-d*.5+(j+.5)*d/nz
    k.box(xx,h+.45,zz,w/nx-.1,.17,d/nz-.17,'#617f9b',0,-.105)
    k.box(xx,h+.56,zz,.055,.055,d/nz-.19,'#9aabb3',0,-.105)
  }
}

// Gate 1 from the university campus film (0:01-0:03), the 2016 admissions film and
// the official aerial. A single white pillar carries the lettered beam to a guard
// house on the south side. Blue bands ring the pillar, the guard house has a blue
// arched hood, teal grille leaves swing inward and a low wing wall steps down to the
// railing. Gate-local metres: +x runs north along Kursi Road, +z points into campus.
export const gateOneLayout = { opening: 9.4, beamBottom: 5.05, beamHeight: 1.45, beamDepth: 0.95, pillar: 1.35, house: [4.6, 4.8, 3.5] }

function gateOne(k,p) {
  const {x,z}=p, L=gateOneLayout
  const at=(lx,lz)=>[x+lx,z+lz]
  const box=(lx,y,lz,w,h,d,c,yaw=0,pitch=0,roll=0)=>k.box(x+lx,y,z+lz,w,h,d,c,yaw,pitch,roll)
  const white='#f4f3ed', blue='#3c7fbd', teal='#3e8f8c', sky='#7fb2d6'
  const half=L.opening/2, px=half+L.pillar/2, top=L.beamBottom+L.beamHeight
  // Paved apron with banded pavers through the opening.
  box(0,.12,0,L.opening+1,.16,9,'#b9b3a5')
  for(let i=-3;i<=3;i++)box(0,.205,i*1.3,L.opening+.8,.02,.6,'#b4685c')
  // North pillar, stepped at the top, with blue bands under the beam and near its foot.
  box(px,top/2,0,L.pillar,top,L.pillar,white)
  box(px,.3,0,L.pillar+.25,.6,L.pillar+.25,'#d9d7cf')
  box(px,.95,0,L.pillar+.06,.32,L.pillar+.06,blue)
  box(px,L.beamBottom-.45,0,L.pillar+.18,.42,L.pillar+.18,blue)
  box(px,L.beamBottom-.95,0,L.pillar+.3,.5,L.pillar+.3,white)
  // Wing wall stepping down to the railing, with a sloping blue coping.
  const wx=px+L.pillar/2
  box(wx+1.6,1.2,.2,3.2,2.4,.42,white)
  box(wx+1.6,1.85,-.03,3.25,.2,.47,blue,0,0,-.22)
  box(wx+3.9,.75,.2,1.6,1.5,.42,white)
  box(wx+3.9,1.52,-.03,1.65,.16,.47,blue)
  // Guard house on the south side; the beam's south end bears on its upper storey.
  const [hw,hd,hh]=L.house, hx=-(half+hw/2)
  box(hx,.2,0,hw+.4,.4,hd+.4,'#d4d1c7')
  box(hx,hh/2+.3,0,hw,hh,hd,white)
  box(hx,2.95,0,hw+.08,.24,hd+.08,blue)
  box(hx,hh+.31,0,hw-.1,.06,hd-.1,'#c9c6bc')
  for(const s of [-1,1]){
    box(hx+s*hw/2,hh+.75,0,.3,.5,hd+.25,white); box(hx,hh+.75,s*hd/2,hw+.25,.5,.3,white)
    box(hx+s*hw/2,hh+1.03,0,.36,.08,hd+.35,blue); box(hx,hh+1.03,s*hd/2,hw+.35,.08,.36,blue)
  }
  // Raised parapet carrying the beam, with the arched cut-out seen in the 2016 film.
  const parapet=L.beamDepth+.1
  box(hx+.7,top-.8,0,hw-1.4,top-hh-.6+.8,parapet,white)
  k.part('segmentOpening',x+hx+.7,hh+1.55,z+parapet/2+.04,1.6,1.1,.08,sky)
  // Window and blue arched hood facing the road; door on the campus side.
  box(hx,1.75,-hd/2-.03,1.8,1.25,.06,'#516b73')
  for(let i=1;i<4;i++)box(hx-.9+i*.45,1.75,-hd/2-.07,.04,1.25,.04,'#c9cdc6')
  k.part('vault',x+hx,2.55,z-hd/2-.35,2.5,1.5,.7,blue)
  box(hx,1.2,hd/2+.03,1.0,2.1,.06,'#7a8a8c')
  // The lettered beam, from the pillar's outer face into the guard house.
  const beamA=px+L.pillar/2, beamB=hx-hw/2+.6, beamC=(beamA+beamB)/2, beamW=beamA-beamB
  box(beamC,L.beamBottom+L.beamHeight/2,0,beamW,L.beamHeight,L.beamDepth,white)
  box(beamC,top+.04,0,beamW+.06,.08,L.beamDepth+.06,'#dcdbd3')
  box(beamC,L.beamBottom-.04,0,beamW-.2,.08,L.beamDepth-.1,'#e1e0d9')
  // Camera housing on top of the beam.
  box(2.2,top+.32,0,.55,.5,.45,'#8c9290')
  k.cylinder(x+2.42,top+.95,z,.04,.9,.04,'#5c6260')
  // Teal grille leaves standing open against the inside of the opening.
  for(const side of [-1,1]){
    const hinge=side*(half-.15), leaf=half-.25
    box(hinge,1.0,leaf/2+.4,.07,1.9,leaf,teal)
    for(let i=0;i<=8;i++)box(hinge,1.0,.4+i*leaf/8,.06,1.9,.05,'#5aa6a2')
    for(const y of [.2,1.0,1.9])box(hinge,y,leaf/2+.4,.1,.08,leaf,teal)
  }
  // Twin-arm lamp just inside the pillar, as in the 2016 film.
  k.layer('furniture')
  twinLampAt(k,...at(px+2.8,3.2),Math.PI/2)
  k.layer('buildings')
}

function twinLampAt(k,x,z,yaw){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  k.cylinder(x,.42,z,.5,.84,.5,'#a3a69a')
  k.cylinder(x,4.3,z,.2,8.6,.2,'#7c837d')
  for(const side of [-1,1]){
    k.box(x+c*side*.75,8.78,z-s*side*.75,1.5,.09,.09,'#7c837d',yaw,0,side*.18)
    k.box(x+c*side*1.55,8.86,z-s*side*1.55,.72,.2,.34,'#5d6762',yaw)
    k.light?.(x+c*side*1.55,8.67,z-s*side*1.55,'street')
  }
}

// Gate 2, the hospital entrance, from photographs supplied by a campus member.
// Cream rusticated pillars with stepped caps and tan plinths carry a dark-grey
// gantry with red raised lettering. A central island of low wall, black iron
// railing with gilt spear tips and a grey INTEGRAL HOSPITAL panel divides two
// openings. Gate-local metres: +x runs north-east along Kursi Road, +z points
// into campus, and x = 0 is the middle of the whole gate.
export const gateTwoLayout = {
  pillar: 1.1, main: 6.8, island: 4.8, side: 4.5,
  pillarTop: 4.3, beamBottom: 5.55, beamHeight: 1.0, beamDepth: 0.36,
}
export function gateTwoStations(L = gateTwoLayout) {
  // Pillar centres from the south-west end, then shifted so the gate is centred.
  const p = L.pillar, xs = []
  let cursor = p / 2
  xs.push(cursor); cursor += p / 2 + L.main + p / 2
  xs.push(cursor); cursor += p / 2 + L.island + p / 2
  xs.push(cursor); cursor += p / 2 + L.side + p / 2
  xs.push(cursor)
  const shift = (xs[0] + xs[3]) / 2
  const pillars = xs.map(x => x - shift)
  return {
    pillars, length: xs[3] - xs[0] + p,
    mainCenter: (pillars[0] + pillars[1]) / 2, islandCenter: (pillars[1] + pillars[2]) / 2, sideCenter: (pillars[2] + pillars[3]) / 2,
  }
}

function gateTwo(k,p) {
  const {x,z}=p, L=gateTwoLayout, S=gateTwoStations(L)
  const box=(lx,y,lz,w,h,d,c,yaw=0,pitch=0,roll=0)=>k.box(x+lx,y,z+lz,w,h,d,c,yaw,pitch,roll)
  const cream='#e6dcc4', groove='#cfc2a6', tan='#d2b48c', tanDark='#bf9f78', iron='#25292a', gilt='#c9a64a', grey='#565b5d'
  // Red brick paving across the frontage.
  box(0,.11,0,S.length+3,.14,8,'#b9786a')
  for(let i=-3;i<=3;i++)box(0,.19,i*1.15,S.length+2.8,.02,.08,'#9e6458')
  for(const px of S.pillars){
    const w=L.pillar
    box(px,.62,0,w+.24,1.24,w+.24,tan)
    box(px,1.28,0,w+.32,.1,w+.32,tanDark)
    // White quatrefoil medallion on the plinth's road face.
    box(px,.66,-(w+.24)/2-.02,.5,.5,.04,'#f1eee6',0,0,Math.PI/4)
    box(px,.66,-(w+.24)/2-.03,.26,.26,.04,'#e0dccf',0,0,Math.PI/4)
    // Rusticated shaft: courses of cream block separated by recessed joints.
    const courses=6, base=1.33, h=L.pillarTop-base
    box(px,base+h/2,0,w,h,w,groove)
    for(let c=0;c<courses;c++)box(px,base+(c+.5)*h/courses,0,w+.06,h/courses-.07,w+.06,cream)
    // Stepped cornice cap.
    box(px,L.pillarTop+.1,0,w+.2,.2,w+.2,cream)
    box(px,L.pillarTop+.3,0,w+.42,.2,w+.42,'#ddd0b4')
    box(px,L.pillarTop+.5,0,w+.3,.2,w+.3,cream)
    // Steel posts carrying the gantry.
    for(const s of [-1,1])box(px+s*.3,(L.pillarTop+.6+L.beamBottom)/2,0,.1,L.beamBottom-L.pillarTop-.6,.1,'#3a3f41')
  }
  // Gantry beam spanning the whole gate.
  const beamY=L.beamBottom+L.beamHeight/2
  box(0,beamY,0,S.length+.6,L.beamHeight,L.beamDepth,grey)
  box(0,L.beamBottom+L.beamHeight+.03,0,S.length+.7,.06,L.beamDepth+.08,'#6c7173')
  // Central island: low tan wall, iron railing with gilt spear tips, hospital panel.
  const ix=S.islandCenter, iw=L.island
  box(ix,.6,0,iw,1.2,.42,tan)
  for(const dx of [-1.2,1.2])box(ix+dx,.62,-.23,1.6,.7,.04,'#c9aa82')
  box(ix,1.24,0,iw+.06,.08,.48,tanDark)
  railing(box,ix,iw,1.28,3.05,iron,gilt)
  const panelW=iw-.5
  box(ix,2.75,-.42,panelW,2.3,.1,'#4f5456')
  box(ix,2.75,-.36,panelW+.12,2.42,.06,'#3d4143')
  for(const dx of [-1.2,0,1.2]){
    const r=dx?.34:.42
    k.cylinder(x+ix+dx,3.52,z-.5,r*2,.05,r*2,'#f4f1ea',0,Math.PI/2)
    k.cylinder(x+ix+dx,3.52,z-.53,r*1.6,.04,r*1.6,dx?'#c53a35':'#b5373a',0,Math.PI/2)
    k.cylinder(x+ix+dx,3.52,z-.56,r*1.15,.04,r*1.15,'#f4f1ea',0,Math.PI/2)
  }
  for(const dx of [-iw/2,iw/2])box(ix+dx,2.1,-.2,.08,1.8,.08,'#3d4143')
  // Gates: the main opening stands open, the side opening is closed.
  const leaf=L.main/2-.1
  for(const s of [-1,1]){
    const hinge=S.mainCenter+s*(L.main/2-.08)
    gateLeaf(box,hinge,leaf/2+.25,leaf,0,iron,gilt,true)
  }
  gateLeaf(box,S.sideCenter,0,L.side-.15,0,iron,gilt,false)
}

function railing(box,cx,width,bottom,top,iron,gilt){
  const bars=Math.round(width/.14)
  box(cx,bottom+.08,0,width,.06,.05,iron)
  box(cx,top-.35,0,width,.06,.05,iron)
  for(let i=0;i<bars;i++){
    const bx=cx-width/2+(i+.5)*width/bars
    box(bx,(bottom+top)/2-.05,0,.03,top-bottom-.1,.03,iron)
    box(bx,top,0,.07,.16,.07,gilt,0,0,Math.PI/4)
  }
  // Scrolled crest over the railing, as in the photographs.
  for(let i=0;i<9;i++){
    const a=(i/8-.5)*Math.PI*.8
    box(cx+Math.sin(a)*width*.42,top+.1+Math.cos(a)*.18,0,width*.1,.04,.04,iron,0,0,-a*.4)
  }
}

// Gate 3 from 2026 campus reels (@integral_university_, @integraltalkss): peach
// pillars carry a pale beam with raised green INTEGRAL UNIVERSITY letters, two
// slatted steel leaves in a brown frame with a gold lattice band and a gold
// monogram square meet in the middle, and a peach gatehouse with a salmon arched
// hood stands on the right as seen from the hostel road. Gate-local metres:
// +x runs along the frontage, -z faces the hostel road.
export const gateThreeLayout = { opening: 7.2, pillar: 0.95, beamBottom: 3.55, beamHeight: 1.05, beamDepth: 0.5, beamZ: -0.32, house: [4.4, 3.4, 4.6] }

function gateThree(k,p) {
  const {x,z}=p, L=gateThreeLayout
  const box=(lx,y,lz,w,h,d,c,yaw=0,pitch=0,roll=0)=>k.box(x+lx,y,z+lz,w,h,d,c,yaw,pitch,roll)
  const peach='#ebd3bd', salmon='#d79f8a', cap='#f3e3d2', frame='#5b3a32', slat='#efeee8', gold='#c9a34b'
  const half=L.opening/2, px=half+L.pillar/2, top=L.beamBottom+L.beamHeight
  // Worn concrete apron through the opening.
  box(0,.1,0,L.opening+2,.12,7,'#bdb6aa')
  // Pillars with salmon bands and stepped caps.
  for(const s of [-1,1]){
    const cx=s*px
    box(cx,top/2,0,L.pillar,top,L.pillar,peach)
    box(cx,.35,0,L.pillar+.18,.7,L.pillar+.18,salmon)
    box(cx,top+.12,0,L.pillar+.2,.24,L.pillar+.2,cap)
    box(cx,top+.34,0,L.pillar-.1,.2,L.pillar-.1,salmon)
  }
  // Beam: pale panel, dark lower edge and a round emblem at the left end.
  // The beam sits proud of the pillar faces on the road side.
  const bz=L.beamZ
  box(0,L.beamBottom+L.beamHeight/2,bz,L.opening+L.pillar*2+.3,L.beamHeight,L.beamDepth,'#e3e5df')
  box(0,L.beamBottom+.05,bz,L.opening+L.pillar*2+.34,.1,L.beamDepth+.04,'#2f4a3d')
  box(0,top+.04,bz,L.opening+L.pillar*2+.34,.08,L.beamDepth+.04,'#2f4a3d')
  k.cylinder(x+px+.05,L.beamBottom+L.beamHeight/2,z+bz-L.beamDepth/2-.03,.72,.06,.72,'#f4f4ef',0,Math.PI/2)
  // Swing the slatted leaves inward so the road remains walkable in the atlas.
  for(const s of [-1,1]){
    const w=half-.08, h=2.75
    const leaf=(lx,y,lz,bw,bh,bd,color,roll=0)=>box(s*(half+lz),y,half/2-s*lx,bw,bh,bd,color,s*Math.PI/2,0,roll)
    for(const fx of [-w/2,w/2])leaf(fx,h/2,0,.09,h,.09,frame)
    for(const fy of [.08,h])leaf(0,fy,0,w,.09,.09,frame)
    for(const fy of [1.18,1.82])leaf(0,fy,0,w,.07,.08,frame)
    for(let i=0;i<5;i++){
      leaf(0,.28+i*.18,0,w-.1,.09,.04,slat)
      leaf(0,1.98+i*.15,0,w-.1,.08,.04,slat)
    }
    leaf(0,1.5,.01,w-.1,.56,.02,'#3d3430')
    for(let i=0;i<7;i++){
      const lx=-w/2+(i+.5)*w/7
      leaf(lx,1.5,.03,.04,.62,.02,gold,.7)
      leaf(lx,1.5,.03,.04,.62,.02,gold,-.7)
    }
    if(s<0){
      const tip=w/2-.5
      leaf(tip,1.5,-.07,.9,.9,.05,gold)
      leaf(tip,1.5,-.1,.62,.62,.03,'#3d3430')
      leaf(tip,1.5,-.12,.08,.5,.02,gold)
    }
  }
  // Gatehouse on the -x side with a pedestrian doorway under a salmon arched hood.
  const [hw,hh,hd]=L.house, hx=-(px+L.pillar/2+hw/2)
  box(hx,hh/2,hd/2-.5,hw,hh,hd,peach)
  box(hx,hh+.15,hd/2-.5,hw+.3,.3,hd+.3,cap)
  box(hx,hh+.5,hd/2-.5,hw+.1,.4,hd+.1,peach)
  box(hx,hh+.74,hd/2-.5,hw+.2,.08,hd+.2,salmon)
  box(hx,.3,hd/2-.5,hw+.1,.6,hd+.1,salmon)
  const door=hx+hw*.18
  box(door,1.15,-.52,1.5,2.3,.06,'#5d4a40')
  k.part('pointedOpening',x+door,1.5,z-.56,2.1,3.0,.2,salmon)
  box(door,2.95,-.75,2.3,.14,.5,cap)
  // Window bay with an arched head facing the road.
  box(hx-hw*.28,1.75,-.52,1.0,1.1,.06,'#6f8a8c')
  k.part('segmentOpening',x+hx-hw*.28,1.85,z-.56,1.4,1.5,.12,cap)
  // Flag on the roof.
  k.cylinder(x+hx+hw*.3,hh+2.2,z+hd/2-.5,.06,3.6,.06,'#d8d8d2')
  box(hx+hw*.3+.55,hh+3.55,hd/2-.5,1.0,.22,.03,'#e6893a')
  box(hx+hw*.3+.55,hh+3.33,hd/2-.5,1.0,.22,.03,'#f4f4ef')
  box(hx+hw*.3+.55,hh+3.11,hd/2-.5,1.0,.22,.03,'#3f8d4a')
  // Low peach wing wall stepping down on the far side, with potted plants.
  const wx=px+L.pillar/2
  box(wx+2.2,1.1,0,4.4,2.2,.35,peach)
  box(wx+2.2,2.25,0,4.5,.12,.45,cap)
  box(wx+5.2,.7,0,1.6,1.4,.35,peach)
  box(wx+5.2,1.45,0,1.7,.12,.45,cap)
  for(const ox of [.8,2.2,3.6]){
    k.cylinder(x+wx+ox,.3,z-.6,.55,.6,.55,'#b0563a')
    k.part('crown',x+wx+ox,.95,z-.6,.8,.85,.8,'#5f8f4d')
  }
}

function gateLeaf(box,cx,cz,length,yaw,iron,gilt,open){
  const h=2.6, bars=Math.round(length/.16)
  if(open){
    // Swung inward, perpendicular to the frontage.
    box(cx,.15,cz,.06,.06,length,iron); box(cx,h-.25,cz,.06,.06,length,iron); box(cx,1.1,cz,.05,.05,length,iron)
    for(let i=0;i<bars;i++){
      const bz=cz-length/2+(i+.5)*length/bars
      box(cx,h/2,bz,.03,h-.2,.03,iron); box(cx,h+.02,bz,.07,.15,.07,gilt,0,Math.PI/4)
    }
  }else{
    box(cx,.15,cz,length,.06,.06,iron); box(cx,h-.25,cz,length,.06,.06,iron); box(cx,1.1,cz,length,.05,.05,iron)
    for(let i=0;i<bars;i++){
      const bx=cx-length/2+(i+.5)*length/bars
      box(bx,h/2,cz,.03,h-.2,.03,iron); box(bx,h+.02,cz,.07,.15,.07,gilt,0,0,Math.PI/4)
    }
  }
}
