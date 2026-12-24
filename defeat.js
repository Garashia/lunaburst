// One held impact frame, a recoil and tuck, then a broken moon and its star trails.
import {drawWitch} from './witch.js?v=3'
import {W,H,clamp,LOSS_TIME} from './battle.js?v=3'
const {sin,cos,round,PI,min,max,hypot}=Math
const ease=(a,b,t)=>{
  const x=clamp((t-a)/(b-a),0,1)
  return x*x*(3-2*x)
}
function layer(w,h){
  const canvas=document.createElement('canvas')
  canvas.width=2*w;canvas.height=2*h
  const ctx=canvas.getContext('2d')
  ctx.scale(2,2)
  ctx.imageSmoothingEnabled=false
  return ctx
}
let frame,pose,moon,owner
const colors=['#fff8a8','#72faff','#ff9ed2','#ffc455','#cab0ff']
function dot(c,x,y,w,h,fill){
  c.fillStyle=fill
  c.fillRect(round(x-w/2),round(y-h/2),w,h)
}
function shine(c,x,y,r,color){
  r=round(r)
  if(r<1)return
  dot(c,x,y,r*2+1,1,color)
  dot(c,x,y,1,r*2+1,color)
  if(r>=3)dot(c,x,y,3,3,color)
  if(r>=5){
    dot(c,x,y,r,3,color)
    dot(c,x,y,3,r,color)
    dot(c,x,y,3,3,'#fff')
  }
}
function light(c,x,y,r,color){
  const glow=c.createRadialGradient(x,y,0,x,y,r)
  glow.addColorStop(0,color+'f5');glow.addColorStop(.4,color+'8a');glow.addColorStop(1,color+'00')
  c.fillStyle=glow;c.fillRect(x-r,y-r,2*r,2*r)
}
function circle(c,r,color,width=1){
  c.beginPath();c.arc(0,0,r,0,2*PI)
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
// Build a bevelled pixel crescent with a hollow center once.
function crescent(){
  const m=layer(80,80)
  for(let y=-35;y<=35;y++)for(let x=-35;x<=35;x++){
    const outer=33-hypot(x,y),inner=hypot(x-13,y+10)-28.7
    const edge=min(outer,inner)
    if(edge< -2)continue
    const color=edge< -1?'#602675':edge<0?'#ff9089':edge<1.5?'#fffde0':
      edge<3?'#ffcd53':x+y>16?'#ff972e':x+y>6?'#ffc534':x+y> -16?'#ffe056':'#fff9af'
    dot(m,40+x,40+y,1,1,color)
  }
  for(const [x,y,r] of [[47,27,9],[61,36,4],[27,48,4],[20,38,2]]){
    shine(m,x,y,r+1,'#ffba54');shine(m,x,y,r,'#fffdea')
  }
  return m.canvas
}
function heroine(c,g,t,k,reduced){
  const h=g.hero
  pose.clearRect(0,0,160,156)
  drawWitch(pose,{...h,x:80,y:133,t:g.t+max(t-.12,0),ko:k})
  const tint=ease(.51,.75,t)
  if(tint>0||t<.12){
    pose.globalCompositeOperation='source-atop'
    pose.globalAlpha=t<.12?(reduced?.14:.44):tint
    pose.fillStyle=t<.12?'#ff89bc':'#fffae4'
    pose.fillRect(0,0,160,156)
    pose.globalCompositeOperation='source-over'
    pose.globalAlpha=1
  }
  c.save()
  const fold=ease(.69,.85,t)
  const scale=1+(reduced?0:.35*ease(.12,.62,t))-.27*fold
  if(!reduced)c.rotate(-.145*h.facing*sin(PI*k))
  c.scale(scale,scale)
  c.globalAlpha=1-fold
  c.drawImage(pose.canvas,-80,-78,160,156)
  c.restore()
}
function recoil(c,t,reduced){
  const s=ease(0,.32,t)
  c.save()
  c.globalAlpha=1-s
  const r=24+54*s
  circle(c,r,'#ffdbe3',2);circle(c,r+5,'#ff608b')
  for(let i=0;i<14;i++){
    const a=2*PI*i/14,d=r+10+17*(i%3)
    c.save()
    c.rotate(a)
    c.fillStyle=i%3?'#ffae87':'#ffe9d4'
    c.beginPath();c.moveTo(d-14,-2);c.lineTo(d+(reduced?3:21),0);c.lineTo(d-14,2);c.fill()
    c.restore()
  }
  c.restore()
}
function gather(c,t,reduced){
  const rise=ease(.18,.75,t)
  c.save()
  c.globalAlpha=ease(.12,.41,t)*(1-ease(.78,1.07,t))
  light(c,0,0,96,'#954dfe')
  circle(c,58+7*rise,'#d3acfa99')
  for(let i=0;i<(reduced?9:23);i++){
    const a=i*2.4+(reduced?0:rise*2.1),d=(reduced?58:90-54*rise)+i%6*4
    shine(c,d*cos(a),d*sin(a),2+(i%4),colors[i%5])
  }
  c.restore()
}
function transform(c,t,reduced){
  const born=ease(.63,.85,t)
  const crack=ease(1.05,1.16,t)
  c.save()
  c.globalAlpha=born*(1-crack)
  const scale=.4+.6*born+sin(PI*born)*.33+.18*crack
  c.scale(scale,scale)
  light(c,0,0,90,'#f074ba')
  circle(c,45,'#fff9bb',1.5)
  circle(c,49,'#febfd6')
  for(let k=0;k<8;k++){
    const a=k*PI/4+(reduced?0:1.7*t)
    shine(c,49*cos(a),49*sin(a),k%2?3:6,colors[k%5])
  }
  c.drawImage(moon,-40,-40,80,80)
  c.restore()
}
function shatter(c,t,reduced){
  const dt=t-1.05
  const count=reduced?9:21
  c.save()
  const flash=1-ease(0,.28,dt)
  c.globalAlpha=flash
  const radius=40+(reduced?17:97)*(1-flash)
  light(c,0,0,86,'#ffdb8b')
  circle(c,radius,'#fffac1',3*flash+.4)
  circle(c,radius+6,'#82f4ff')
  if(!reduced)shine(c,0,0,54*flash,'#fffee5')
  for(let i=0;i<count;i++){
    const a=i*2.39996-.43,sign=i%2?1:-1
    const base=15+(i%6)*3
    const power=reduced?36:130+((i*41)%135)
    const life=.72+.54*((i*13)%17)/16
    if(dt>=life)continue
    const fade=1-ease(.38,life,dt)
    const color=colors[i%5]
    for(let j=reduced?0:8;j>=0;j--){
      const u=dt-j*.016
      if(u<0)continue
      const theta=a+sign*(reduced?.08:.62)*u
      const d=base+power*u*(1.58-.66*u)
      const x=cos(theta)*d,y=sin(theta)*d*.86+(reduced?3:133)*u*u-36*u
      c.globalAlpha=fade*(1-j/9)
      if(j){
        const w=j<3?5:j<6?3:2
        dot(c,x,y,w,w,color)
      }else{
        const size=(5+(i%3)*2)*fade
        light(c,x,y,2.2*size+.01,color)
        shine(c,x,y,size,color)
        shine(c,x,y,size*.53,'#fffef4')
      }
    }
  }
  c.restore()
}
export function drawDefeat(c,g,reduced,drawArena){
  if(!frame){
    frame=layer(W,H);pose=layer(160,156)
    moon=crescent()
  }
  if(owner!==g){
    owner=g
    drawArena(frame,g,true)
  }
  const t=g.lossTime,h=g.hero
  const k=clamp((t-.12)/.68,0,1)
  const glide=ease(0,1,k)
  const sx=h.x,sy=h.y-55
  // Recover the brim and boots quickly when the last hit happens in a corner.
  const inset=ease(0,.215,t)
  const startX=clamp(sx,65,W-65),startY=max(sy,73)
  const x=sx+(startX-sx)*inset+(clamp(sx-h.facing*(reduced?0:41),88,W-88)-startX)*glide
  const lift=reduced?0:min(24,max(0,(startY-82)*.38))
  const y=sy+(startY-sy)*inset+(clamp(sy-(reduced?0:58),99,246)-startY)*glide-lift*sin(PI*k)
  c.save()
  c.drawImage(frame.canvas,0,0,W,H)
  c.globalAlpha=.22+.49*ease(.03,.46,t)+.24*ease(1.54,LOSS_TIME,t)
  c.fillStyle='#0d062d';c.fillRect(0,0,W,H)
  c.globalAlpha=1
  c.translate(round(x),round(y))
  if(t<.34)recoil(c,t,reduced)
  if(t<1.07)gather(c,t,reduced)
  if(t<.85)heroine(c,g,t,k,reduced)
  if(t>.63&&t<1.16)transform(c,t,reduced)
  if(t>=1.05)shatter(c,t,reduced)
  c.restore()
}
