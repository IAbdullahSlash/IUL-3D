import {randomSequence} from './model-kit.js'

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
  k.box(x,.01,z,w+3,.24,d+3,'#c9c0aa')
  const isCampusBlock=/block-[abdefn]|library|hospital|medical/.test(p.id)
  if(isCampusBlock) {
    style.body=p.id==='block-n'?'#e4c8cb':'#e9e9df'
    style.band='#c1cacc';style.accent=p.id==='block-n'?'#a4767d':'#8da6b0'
    style.surround='#c1c3b8';style.brick=false;style.fins=false;style.ribbon=true
  }
  if(p.id==='block-b'){
    style.floors=2
    style.accent='#6a96b7'
    const wingD=d*.27,wingW=w*.12,level=h-1.3
    for(const sign of [-1,1]){
      const wz=z+sign*(d-wingD)/2
      wing(k,x,wz,w,wingD,level,style,rnd)
      solarField(k,x,wz,w*.80,wingD*.62,level+.75)
      k.box(x,level+.44,wz,w+.51,.22,wingD+.82,'#76a5c4')
      const wx=x+sign*(w-wingW)/2
      wing(k,wx,z,wingW,d-2*wingD,level,style,rnd)
      solarField(k,wx,z,wingW*.67,(d-2*wingD)*.72,level+.75)
    }
    porteCochere(k,x,z+d/2,Math.min(13,w*.22),4.4,style)
    k.box(x,.15,z,w-wingW*2-.75,.17,d-wingD*2-.75,'#a3b08c')
    k.owner(null);return
  }
  if(p.id==='library'){
    style.floors=6
    wing(k,x,z,w,d,h,style,rnd)
    for(const side of [-1,1]){
      const tx=x+side*w*.34,tw=w*.14
      k.box(tx,h*.54,z+d*.491,tw,h*1.06,4.7,'#edece3')
      k.box(tx,h*.49,z+d*.491+2.43,tw*.39,h*.79,.16,'#89999a')
      k.part('vault',tx,h*1.076,z+d*.491-1,tw+1,tw*1.1,8.0,'#986b6e')
      k.part('vault',tx,h+.73,z-d*.27,tw,tw*.9,8,'#a47a79')
    }
    k.part('vault',x,h+.73,z-d*.08,w*.48,w*.27,d*.54,'#a1abaa')
    for(let j=-3;j<=3;j++)k.part('vault',x,h+.77,z-d*.08+j*d*.076,w*.484,w*.27,.18,'#b9c2be')
    k.box(x,h*.42,z+d/2+.16,w*.31,h*.72,.78,'#9e7779')
    for(let i=-2;i<3;i++)k.box(x+i*w*.065,h*.42,z+d/2+.64,.35,h*.70,.2,'#ddd9ce')
    porteCochere(k,x,z+d/2,Math.min(10,w*.29),4.1,style)
    k.owner(null);return
  }
  if(p.id==='block-d'){
    style.floors=4
    wing(k,x,z,w,d,h,style,rnd)
    for(const side of [-1,1]){
      const xx=x+side*w*.33
      k.box(xx,h*.53,z+d*.49,w*.13,h*1.04,4.0,'#e2e4d9')
      for(let y=0;y<4;y++){
        k.box(xx,h*(y+.47)/4,z+d*.49+2.04,w*.085,h*.135,.13,'#64767a')
        k.part('dome',xx,h*(y+.47)/4+h*.067,z+d*.49+2.04,w*.085,h*.12,.15,'#65767a')
      }
      solarField(k,xx,z-d*.18,w*.22,d*.44,h+.68)
    }
    porteCochere(k,x,z+d/2,Math.min(w*.45,20),4.2,style)
    k.owner(null);return
  }
  if(p.id==='cafeteria'){
    style.body='#d4d4bc';style.floors=1
    wing(k,x,z,w,d,h*.68,style,rnd)
    k.part('vault',x,h*.70,z,w+1,w*.38,d+1.4,'#78b1c5')
    for(let i=0;i<6;i++)k.part('vault',x,h*.70+.07,z-d*.46+i*d*.18,w+1.1,w*.382,.12,'#9abccb')
    for(const s of [-1,1])k.box(x+s*w*.49,h*.47,z,.32,.26,d,'#739d99')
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

// A prayer hall with a central dome, a sheltered arcade and corner minarets.
export function mosque(k,p) {
  const {x,z,w,d,h}=p
  const wallHeight = Math.max(4.2,h*.5), r=Math.min(w*.24,d*.36)
  k.layer('buildings');k.owner(p.id)
  k.box(x,.25,z,w+1.5,.5,d+1.4,'#c2b8a4')
  k.box(x,wallHeight/2+.42,z,w,wallHeight,d,'#e9dcc1')
  k.box(x,wallHeight+.55,z,w+.75,.52,d+.75,'#ddc49d')
  parapet(k,x,wallHeight+.68,z,w+.62,d+.62)
  k.part('round',x,wallHeight+1.55,z,r*1.82,1.7,r*1.82,'#d8cbb5')
  k.part('dome',x,wallHeight+2.35,z,r*2.03,r*2.12,r*2.03,'#b3c5b2')
  const peak=wallHeight+2.35+r*1.06
  k.cylinder(x,peak+.45,z,.19,1.25,.19,'#907d4a')
  for(const sign of [-1,1]){
    const xx=x+sign*(w*.47),zz=z+d*.44
    k.cylinder(xx,h*.49+.2,zz,1.32,h*.98,1.32,'#e7d7bc')
    k.cylinder(xx,h*.85,zz,2.02,.63,2.02,'#d6b894')
    k.cylinder(xx,h+.18,zz,1.64,.42,1.64,'#b5c5b3')
    k.part('dome',xx,h+.37,zz,1.85,2.15,1.85,'#a9bca6')
    k.cylinder(xx,h+1.48,zz,.15,.68,.15,'#8b805d')
  }
  for(let i=-2;i<=2;i++){
    const xx=x+i*w*.15,zf=z+d*.50
    k.box(xx,wallHeight*.30,zf+.04,w*.10,wallHeight*.5,.21,'#87948b')
    k.part('dome',xx,wallHeight*.55,zf+.06,w*.10,wallHeight*.41,.24,'#87948b')
  }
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
