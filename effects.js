// All effects are drawn from the simulation clock. Positive X is the firing axis.
import {muzzle} from './witch.js?v=3'
import {BEAM_TIME} from './battle.js?v=4'
const {sin,cos,PI,abs,round,min,max}=Math
const turn=2*PI
const halos=new Map()
function light(c,x,y,w,h,color,amount=1){
  if(!halos.has(color)){
    const s=document.createElement('canvas')
    s.width=s.height=96
    const k=s.getContext('2d'),g=k.createRadialGradient(48,48,0,48,48,48)
    for(const [a,v] of [[0,'ff'],[.3,'aa'],[.63,'41'],[1,'00']])g.addColorStop(a,color+v)
    k.fillStyle=g;k.fillRect(0,0,96,96)
    halos.set(color,s)
  }
  const opacity=c.globalAlpha
  c.globalAlpha*=amount
  c.drawImage(halos.get(color),x-w,y-h,2*w,2*h)
  c.globalAlpha=opacity
}
function line(c,color,width,x,y,x2,y2){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath()
  c.moveTo(x,y);c.lineTo(x2,y2);c.stroke()
}
function oval(c,x,y,rx,ry,color,width=0,angle=0){
  c.beginPath();c.ellipse(x,y,rx,ry,angle,0,turn)
  if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke()}
  else{c.fillStyle=color;c.fill()}
}
function spark(c,x,y,size,color){
  c.fillStyle=color;c.beginPath()
  for(let i=0;i<8;i++){
    const a=i*PI/4,l=i%2?size*.27:size
    c.lineTo(x+cos(a)*l,y+sin(a)*l)
  }
  c.closePath();c.fill()
}
function shard(c,tail,x,y,r,color){
  c.fillStyle=color
  c.beginPath();c.moveTo(tail,y);c.lineTo(x-r*.5,y-r);c.lineTo(x+r*2,y)
  c.lineTo(x-r*.5,y+r);c.closePath();c.fill()
}
function blade(c,x,w,h,s,col){
  c.fillStyle=col;c.beginPath()
  c.moveTo(x-w,-h)
  c.bezierCurveTo(x+.31*w,-.5*h,x+.31*w,.5*h,x-w,h)
  c.bezierCurveTo(x-s+.27*w,.55*h,x-s+.27*w,-.55*h,x-w,-h)
  c.fill()
}
// Wide, thin pressure fronts with two independently collidable, fading echoes.
function echo(c,b,t){
  const n=b.layer,r=min(30,13+b.age*140)-4*n
  c.globalAlpha=[1,.75,.56][n]
  c.scale(r/30,r/30)
  light(c,-4,0,34,39,n?'#4554ff':'#04ffc7',.59)
  const primary=['#88ffe1','#8ff7ff','#f1b7ff'][n],mid=['#03dcb7','#31b7ff','#b061ff'][n]
  // Vapor spreading out behind the two ends of the crescent.
  for(const side of [-1,1]){
    c.save();c.scale(1,side)
    c.fillStyle=n?'#7363ff70':'#10bad969'
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-2,22,-46,34)
    c.quadraticCurveTo(-18,24,-9,0);c.fill()
    c.beginPath();c.moveTo(-7,8);c.quadraticCurveTo(-12,23,-36,28)
    c.strokeStyle=primary;c.lineWidth=.85;c.stroke()
    if(!n){
      for(let k=0;k<4;k++){
        const d=(t*6+k*.217+side*.125)%1
        const x=-10-d*42,y=8+(k+1)*5+d*3
        line(c,k%2?'#9bffff':'#7dceff',k%2?1:.5,x,y,x+6,y-1)
      }
      spark(c,-23,31+sin(t*25+side)*1.8,3,'#edfaff')
    }
    c.restore()
  }
  blade(c,-3,24,34,10,'#22156a')
  blade(c,0,24,34,10,mid)
  blade(c,1,25,34,6,primary)
  blade(c,1,23,33,3,'#ffffff')
  blade(c,5,17,28,1.4,primary)
  blade(c,-12,15,21,1.5,mid)
  if(!n)spark(c,1,12*sin(t*25),4,'#fffde6')
}
function magnum(c,b,t){
  const span=min(b.age*980,82)
  light(c,-13,0,61,21,'#ff315c',.85)
  for(let i=0;i<8;i++){
    const r=(i*13.17+t*13)%1,s=i%2?1:-1
    shard(c,-span*(.6+.65*r),-2-r*14,(3+r*7)*s,1.4,
      i<4?'#ff3279':'#ffbd62')
  }
  shard(c,-span-6,0,0,9,'#941155')
  shard(c,-span,0,0,8,'#ff5917')
  shard(c,-span*.85,0,0,6,'#ffdd27')
  shard(c,-span*.7,0,0,4,'#ffffee')
  oval(c,1,0,11,7,'#fffedf')
  oval(c,-6,0,5,13,'#ffeb4f',1.7,-.15)
  oval(c,-12,0,4,11,'#fffaaa',.7,-.15)
  spark(c,10,0,7,'#ffffff')
}
export function projectile(c,b,t){
  if(b.delay>0)return
  c.save();c.translate(round(b.x),round(b.y));c.rotate(b.angle)
  if(b.type==='echo')echo(c,b,t)
  else if(b.type==='magnum')magnum(c,b,t)
  else{
    const l=min(27,b.age*702)
    light(c,-6,0,19,8,b.power?'#ff9900':'#44c9ff',.75)
    shard(c,-l-5,0,0,3.4,b.power?'#d44330':'#2847be')
    shard(c,-l,0,0,2.7,b.power?'#ffcd2b':'#1efaff')
    shard(c,-l*.54,1,0,1.45,'#ffffff')
    spark(c,0,0,4.2,b.power?'#fff794':'#e5ffff')
  }
  c.restore()
}
function sigil(c,x,y,s,t){
  c.save();c.translate(x,y);c.scale(.46*s,s);c.rotate(t*2)
  oval(c,0,0,35,35,'#44faff',1.8);oval(c,0,0,32,32,'#f0ffff',1)
  for(let i=0;i<12;i++){
    c.rotate(PI/6)
    const a=i%2===0
    line(c,'#fff5b1',1.5,26,0,31,0)
    if(a){
      line(c,'#ffc34e',1.5,35,0,-17.5,30.31)
      spark(c,36,0,4,'#ffffac')
    }
  }
  c.restore()
}
export function beam(c,g,reduced){
  const l=g.laser
  if(!l)return
  const t=g.t,birth=BEAM_TIME-g.hero.beam
  const s=l.r/16
  c.save();c.translate(l.x,l.y);c.rotate(l.angle)
  c.scale(1,s)
  const width=800
  const aura=c.createLinearGradient(0,-50,0,50)
  for(const [k,a] of [[0,'#a733ff00'],[.26,'#b143ff55'],[.38,'#09bfffcc'],[.5,'#e8ffff'],[.62,'#09bfffcc'],[.74,'#b143ff55'],[1,'#a733ff00']])aura.addColorStop(k,a)
  c.fillStyle=aura;c.fillRect(0,-50,width,100)
  for(let i=0;i<2;i++){
    const d=i===0?1:-1
    for(let j=0;j<23;j++){
      const x=(j*113+t*(j%2?765:440))%740,y=d*(14+abs(sin(j*16.22+t*3))*15)
      shard(c,x-10-j%7*5,x,y,.5+(j%3)*.34,j%2?'#fff8cb':'#49ffff')
    }
    c.beginPath();c.moveTo(0,0)
    for(let x=0;x<width;x+=4){
      const v=sin(x*.17-t*49)+sin(x*.57-t*31)*1.8+cos(x*.061-t*19)*2.4
      c.lineTo(x,d*(12+(reduced?.45:1)*v))
    }
    c.lineTo(width,0);c.closePath();c.fillStyle='#2dfafa';c.fill()
    c.strokeStyle='#93fffe';c.lineWidth=1;c.stroke()
  }
  line(c,'#96ffff',19,0,0,width,0)
  line(c,'#fffefa',13,0,0,width,0)
  for(let j=0;j<2;j++){
    c.beginPath()
    for(let x=0;x<=width;x+=3)c.lineTo(x,sin(.049*x-t*18+j*PI)*16)
    c.strokeStyle=j?'#ffdafc':'#fff49c';c.lineWidth=1.45;c.stroke()
  }
  for(let j=0;j<5;j++){
    const x=(t*420+j*136)%680
    oval(c,x,0,6,22,'#fffdb0',1.45,.15)
    oval(c,x-6,0,4,20,'#ffffff',.7,.15)
  }
  light(c,2,0,61,57,'#4cfbff',.92)
  sigil(c,15,0,1,t)
  oval(c,6,0,17,17,'#defdff')
  spark(c,7,0,24+sin(t*32)*4,'#ffffff')
  if(birth<.28)oval(c,0,0,10+30*birth,20+100*birth,'#ffe274',1.75)
  c.restore()
}
export function muzzleFx(c,h,t){
  if(h.beam||!h.flash)return
  const m=muzzle(h),a=h.angle
  c.save();c.translate(m.x,m.y);c.rotate(a)
  const big=h.blast==='magnum'
  const r=h.flash*(big?2.2:1)
  light(c,0,0,21*r,16*r,big?'#ff9540':'#4afffe',h.flash*.94)
  if(big){
    c.scale(r,r)
    spark(c,5,0,9,'#fff4ad')
    oval(c,4,0,3.7,9,'#ffad3f',.9)
    shard(c,1,15,0,2,'#ffffff')
  }
  c.restore()
}
export function impact(c,f,p){
  const x=f.x,y=f.y,r=f.r*(1-p*p)
  if(f.kind==='ray'){
    line(c,f.color,p*1.65,x,y,x-f.vx*p*.088,y-f.vy*p*.088)
  }else if(f.kind==='step'){
    oval(c,x,y,r,.26*r,f.color,1.6*p+.35)
    oval(c,x,y-1,r*.7,.17*r,'#fffbff',.7*p)
  }else{
    light(c,x,y,1.6*r,1.6*r,'#ff6721',p*.68)
    for(let i=0;i<9;i++){
      const a=i*turn/9+f.x*.1,d=(i%2?.6:.36)*r
      const k=max(.4,f.r*.32*p)
      oval(c,x+cos(a)*d,y+sin(a)*d,k,k,i%2?'#ff732c':'#ffce38')
      oval(c,x+cos(a)*d,y+sin(a)*d,k*.61,k*.61,'#fff8be')
    }
    oval(c,x,y,r,r,f.color,2.8*p+.3)
    oval(c,x,y,.85*r,.85*r,'#fff1a6',1.1*p)
    if(p>.5)spark(c,x,y,f.r*p*.83,'#fffef0')
  }
}
export function warning(c,e){
  if(e.type!=='lancer')return
  const d=-e.side
  c.save();c.translate(e.x,e.y);c.scale(d,1)
  if(e.delay>0){
    c.globalAlpha=.6*e.charge
    c.fillStyle='#fe344b6f';c.fillRect(0,-9,620,18)
    c.globalAlpha=e.charge
    line(c,'#ff3957',2,0,0,640,0)
    for(let i=0;i<16;i++){
      const x=(e.t*180)%39+i*39
      line(c,'#ffe190',1.2,x,-4,x+5,0)
      line(c,'#ffe190',1.2,x+5,0,x,4)
    }
  }else{
    for(let i=0;i<8;i++){
      const k=sin(e.t*26+i*11)
      shard(c,-74+27*k,-13,(i-4)*2.5,2.5,i%2?'#ff4058':'#ff982f')
    }
    light(c,-28,0,58,19,'#ff482d')
  }
  c.restore()
}
