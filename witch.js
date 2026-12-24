// Luna • 2 art pixels per playfield unit, feet anchored at (0,0).
// The parts are drawn to a small pixel raster, keeping the outlines
// hard even at intermediate limb angles. Only the final sprite needs a canvas.
const {sin,cos,atan2,max,min,round,abs,sqrt,hypot,PI}=Math
const clamp=(x,a,b)=>max(a,min(b,x))
const mix=(a,b,f)=>a+(b-a)*f

// Aiming and rendering use the same shoulder line and recoil displacement.
function barrel(angle,facing,recoil){
  const a=atan2(sin(angle),cos(angle)*facing), s=sin(a)
  const reach=round(44-5*clamp(recoil,0,2))
  const side=round(31*max(0,-s)**2+18*max(0,s)**2)
  return {
    a, x:side+cos(a)*reach, y:-110-round(13*max(0,s)**2)+s*reach
  }
}
export function muzzle({x,y,angle=0,facing=1,recoil=0}){
  const b=barrel(angle,facing,recoil)
  return {x:x+.5*facing*(b.x+44*cos(b.a)),y:y+.5*(b.y+44*sin(b.a))}
}

const palette=`
160d2b
070e34 111958 212e85 4146bd 777bef cbdaff
481640 741852 b92768 e04186 f96caf ff98ca ffc6e6 fff2f9
5e1546 901344 c51b58 f13b6c ff8398
793544 b3545e e88880 ffb39c ffd0b4 ffe6cd fff6dc
4d3266 765489 997cb1 bba4d5 dccaf1 f7e8ff ffffff
692539 a4442b da7432 ffac3a ffce5f fff1a0 fffff0
2e132c 552033 773141 a64942 cc654a ef8b62 fbb478
073455 06688f 16b9d4 65f5f1 caffff
2a124f 472070 622895 833ab3`.trim().split(/\s+/).map(hex=>
  (0xff000000 | parseInt(hex.slice(4),16)<<16 | parseInt(hex.slice(2,4),16)<<8 | parseInt(hex.slice(0,2),16))>>>0)
const [ink,
  n0,n1,n2,n3,n4,n5,
  p0,p1,p2,p3,p4,p5,p6,p7,
  r0,r1,r2,r3,r4,
  s0,s1,s2,s3,s4,s5,s6,
  w0,w1,w2,w3,w4,w5,white,
  g0,g1,g2,g3,g4,g5,g6,
  k0,k1,k2,k3,k4,k5,k6,
  a0,a1,a2,a3,a4,
  v0,v1,v2,v3]=palette
const width=296,height=268,origin=133,base=255
const pixels=new Uint32Array(width*height)
let xx=1,xy=0,yx=0,yy=1,tx=origin,ty=base
function pose(x,y,a,paint,sx=1,sy=1){
  const ax=xx,ay=xy,bx=yx,by=yy,cx=tx,cy=ty
  const c=cos(a),s=sin(a)
  tx+=ax*x+bx*y;ty+=ay*x+by*y
  xx=(ax*c+bx*s)*sx;xy=(ay*c+by*s)*sx
  yx=(bx*c-ax*s)*sy;yy=(by*c-ay*s)*sy
  paint()
  xx=ax;xy=ay;yx=bx;yy=by;tx=cx;ty=cy
}
// One slot per potential edge intersection. Our longest path has 42 vertices.
const scanX=new Int16Array(height*48), scanCount=new Uint8Array(height)
function path(points,color,fill,stroke){
  const len=points.length
  let top=height,bottom=0
  for(let i=0;i<len;i+=2){
    const x=points[i],y=points[i+1]
    points[i]=round(tx+xx*x+yx*y)
    const row=points[i+1]=round(ty+xy*x+yy*y)
    if(row<top)top=row
    if(row>bottom)bottom=row
  }
  if(fill){
    // Edge table buckets save retracing every outline on each scanline.
    for(let j=len-2,i=0;i<len;j=i,i+=2){
      const a=points[j+1],b=points[i+1],x0=points[j],dx=points[i]-x0
      const end=max(a,b)
      for(let y=min(a,b);y<end;y++){
        const x=round(x0+dx*(y-a)/(b-a))
        const row=y*48
        let k=row+scanCount[y]++
        while(k>row&&scanX[k-1]>x){scanX[k]=scanX[k-1];k--}
        scanX[k]=x
      }
    }
    for(let y=top;y<bottom;y++){
      const row=y*48,end=row+scanCount[y]
      for(let j=row+1;j<end;j+=2){
        const last=y*width+scanX[j]
        for(let at=y*width+scanX[j-1];at<=last;at++)pixels[at]=color
      }
      scanCount[y]=0
    }
  }
  for(let i=fill?0:2;i<len;i+=2){
    const j=i?i-2:len-2,x=points[j],y=points[j+1]
    const dx=points[i]-x,dy=points[i+1]-y,steps=max(1,abs(dx),abs(dy))
    for(let n=0;n<=steps;n++)pixels[round(y+n*dy/steps)*width+round(x+n*dx/steps)]=stroke
  }
}
function P(color,...points){path(points,color,true,color)}
function O(color,...points){path(points,color,true,ink)}
function L(color,...points){path(points,0,false,color)}
const unitX=Array.from({length:16},(_,i)=>cos(i*PI/8))
const unitY=Array.from({length:16},(_,i)=>sin(i*PI/8))
function E(color,x,y,rx,ry=rx,outline=color){
  const points=[]
  for(let i=0;i<16;i++)points.push(x+rx*unitX[i],y+ry*unitY[i])
  path(points,color,true,outline)
}
function dot(color,x,y){
  pixels[round(ty+xy*x+yy*y)*width+round(tx+xx*x+yx*y)]=color
}
function jewel(x,y,r=4){
  E(g2,x,y,r,r+1,ink)
  E(g5,x,y-.5,r-1,r-.5)
  E(a0,x,y,r-1.5,r-.4)
  E(a2,x+.2,y,r-2,r-2)
  L(a3,x-1,y+1,x,y+2,x+1,y+1)
  L(white,x-2,y-1,x-1,y-2,x,y-2)
}
function moon(x,y,size,a=0){
  pose(x,y,a,()=>{
    O(g3,3,-7,-2,-7,-6,-5,-8,-1,-7,3,-4,6,0,7,4,6,7,3,7,1,5,3,1,4,-2,2,-3,-2,-1,-5)
    P(g4,0,-6,-3,-5,-6,-3,-7,1,-5,4,-2,5,-4,1,-4,-3)
    L(g5,1,-7,-3,-6,-6,-3,-7,0)
    L(g1,-6,4,-3,6,0,7,4,5,6,3)
    dot(g6,-5,-4)
  },size,size)
}
function star(x,y,r,color){
  P(color,x,y-r,x+1,y-1,x+r*.8,y,x+1,y+1,x,y+r,x-1,y+1,x-r*.8,y,x-1,y-1)
}

// Broad-brimmed hat. The underside sits behind the head.
function underside(){
  O(v0,-36,-2,-34,-5,0,-10,28,-7,37,-3,36,2,29,7,13,12,-9,14,-25,12,-33,7)
  P(v1,-35,-2,-20,-1,-10,5,-14,11,-27,9,-33,5)
  P(v2,15,0,34,-2,32,4,25,6,28,3,17,6,22,2)
  L(g2,-35,0,-34,4,-30,8,-25,10,-18,12)
  L(g4,36,0,33,4,28,7,19,10)
}
function hat(){
  O(n1,-22,-3,-19,-9,-14,-15,-12,-22,-13,-26,-18,-28,-23,-26,-32,-16,-31,-23,-26,-33,-19,-37,-11,-37,-2,-34,2,-29,6,-20,14,-15,20,-6,21,-1)
  P(n0,-31,-18,-23,-28,-17,-31,-13,-30,-8,-24,-10,-19,-5,-24,-2,-18,7,-15,13,-10,-12,-5,-19,-7,-13,-19,-12,-26,-17,-29,-21,-28)
  P(n3,-28,-27,-24,-33,-17,-36,-10,-35,-16,-34,-21,-31,-20,-34)
  P(n2,-10,-35,-4,-33,0,-29,3,-21,-2,-23,-6,-29,-4,-23)
  P(n3,3,-22,8,-18,14,-14,17,-9,12,-11,9,-15)
  L(n4,2,-24,4,-20,11,-16,16,-11)
  L(g2,-30,-22,-26,-30,-23,-33,-18,-35)
  L(g4,-29,-24,-26,-30,-23,-32)
  O(r1,-21,-6,-17,-14,-9,-11,3,-10,16,-13,19,-9,16,-4,0,0)
  P(r2,-11,-9,-2,-9,13,-11,7,-8,-4,-6)
  L(r3,-2,-9,8,-10,15,-12)
  O(n1,-36,-2,-32,-6,-20,-5,-11,-4,1,-4,11,-6,21,-9,30,-10,35,-8,37,-4,37,-1,33,-3,29,-3,15,0,6,3,-8,6,-20,6,-31,3)
  P(n2,-30,-5,-17,-4,-13,0,-10,-2,0,-3,9,-4,6,-2,21,-6,28,-8,32,-7,24,-6,10,-1,-6,2,-24,2)
  P(n3,-28,-4,-21,-4,-17,-2,-20,-1,-12,1,-21,0)
  P(n4,18,-5,25,-8,30,-8,24,-6)
  L(g2,-35,-1,-31,2,-20,5,-9,5,7,2,19,-2,30,-4,35,-3,37,0)
  L(g4,-35,-2,-32,0,-24,3,-15,4,-5,3,7,1,20,-3,30,-5,35,-4)
  L(g5,8,1,21,-3,31,-5)
  // Satin bow, brass crescent, turquoise clasp.
  O(r1,-13,-9,-23,-18,-27,-18,-28,-13,-26,-10,-28,-5,-23,-4,-16,-6,-13,-5,-17,-2,-23,0,-27,5,-19,3,-14,5,-9,-5)
  P(r2,-25,-17,-21,-15,-15,-10,-21,-12,-24,-9,-23,-14)
  P(r3,-24,-16,-20,-13,-24,-14)
  P(r2,-27,-6,-20,-9,-14,-8,-20,-6)
  P(r2,-15,-4,-17,1,-24,3,-20,0)
  moon(-8,-12,1.06,.16)
  jewel(-4,-7,3.5)
  star(5,-5,3,g4)
}

// Three-quarter face. Coordinates relative to the bridge of the nose.
function face(blink,gaze,smile,shock=0){
  // Forehead, shadow below bangs and warm reflected light.
  O(s3,-11,-10,-6,-14,6,-14,12,-10,13,-4,12,1,13,3,12,6,8,11,5,12,-3,9,-8,6,-12,0)
  P(s4,-7,-4,-1,-7,11,-7,11,1,12,4,10,7,6,10,2,9,-6,4)
  P(s5,4,-6,9,-6,10,-4,9,1,12,3,11,4,9,4,9,6,6,9,2,8,-1,5,0,1)
  L(s1,-5,7,0,9,5,11,8,10)
  L(s2,-3,4,0,4)
  L(s2,11,4,12,4)
  dot(s1,8,4)
  if(shock>0&&shock<.54){
    O(s0,3,7,4,5,7,5,8,6,7,9,5,9)
    L(r3,5,8,7,8)
    L(white,4,5,7,5)
  }else if(shock){
    L(s0,3,7,5,6,7,6,8,7)
  }else if(smile){
    P(s0,3,6,8,6,6,9,5,9)
    L(r3,5,8,6,8); L(white,5,6,7,6)
  }else L(s0,4,7,6,7,8,6)
  L(p1,-4,-5,0,-5,3,-4)
  L(p1,9,-4,11,-5)
  if(shock>0&&shock<.58){
    // Squeezed eyes relax to closed lashes as she folds in.
    P(ink,-5,-2,4,0,4,1,-4,3,0,1,-3,0)
    P(ink,13,-2,8,0,8,1,13,2,11,0)
    L(ink,-3,-4,1,-3,3,-2)
    L(ink,9,-2,12,-4)
    dot(white,-4,3)
  }else if(!blink){
    P(white,-3,-1,2,-2,4,0,3,3,-1,3)
    P(white,8,0,10,-2,12,-2,11,2,9,2)
    // Dark lashes and blue-green irises.
    E(n0,1,gaze,2.1,2.4)
    P(a1,0,gaze,2,gaze,2,2+gaze,0,2+gaze)
    L(a3,0,2+gaze,2,2+gaze)
    L(n0,10,-2+gaze,10,2+gaze)
    L(a1,11,-1+gaze,11,1+gaze)
    L(a3,10,2+gaze,11,2+gaze)
    L(ink,-5,-3,-3,-1,-1,-2,2,-2,4,-1)
    L(ink,-4,0,-2,-1,2,-1,4,0)
    L(ink,8,-1,10,-2,12,-2,13,-3)
    L(ink,8,0,10,-1,12,-1)
    dot(white,0,gaze); dot(white,10,gaze)
    dot(a4,2,2+gaze); dot(a3,11,2+gaze)
  }else{
    L(ink,-4,0,-2,1,1,2,4,1)
    L(ink,9,1,11,1,13,-1)
  }
  // Sideburn, bangs and earring.
  O(p2,-15,2,-16,-7,-11,-14,0,-17,12,-13,14,-8,16,-4,18,-5,17,-2,13,-3,9,-8,8,-5,10,-3,6,-4,3,-8,4,-4,6,-2,1,-4,-2,-7,-3,-3,-7,0,-6,3,-3,4,-6,5,-10,3,-12,-1)
  P(p4,-14,-3,-13,-10,-9,-13,7,-13,10,-10,4,-11,8,-5,5,-7,2,-11,1,-8,2,-5,-3,-10,-6,-5,-10,-1,-7,-7)
  P(p3,-12,-3,-10,3,-6,4,-9,2,-9,-1,-7,-5)
  P(p5,9,-11,13,-9,14,-5,12,-6)
  L(p6,-13,-5,-10,-8,-10,-6,-7,-9,-7,-7,-4,-9)
  L(p6,-1,-10,1,-8); dot(white,-10,-7)
  L(p6,-11,-7,-9,-8,-10,-6); dot(p6,4,-7)
  E(s3,-10,3,2.2,2.4,p0);dot(s1,-10,3)
  E(g4,-10,5,1)
  moon(-10,9,.46,.65)
  dot(a3,-9,13)
}

function torso(spring){
  // Neck and high ruff, navy waistcoat, brass fasteners.
  O(s3,-5,-30,-3,-51,5,-53,6,-40,13,-35,7,-31)
  P(s1,-3,-49,4,-52,5,-43,0,-42)
  O(n1,-8,-52,-20,-56,-16,-43,-17,-36,-11,-21,-12,-7,10,-7,14,-28,11,-46,4,-44,0,-41)
  P(n3,-18,-53,-11,-50,-4,-42,-14,-46)
  L(g4,-18,-54,-12,-52,-4,-45)
  O(n2,-12,-28,4,-26,14,-26,11,-18,12,-8,0,-6,-13,-8,-10,-16)
  P(n0,-10,-24,-1,-20,-7,-17,1,-18,-5,-12,10,-13,11,-9,-10,-8)
  L(g3,4,-25,5,-11)
  for(let i=-21;i<=-15;i+=6){
    E(g2,1,i,1.5,1.5,g1); dot(g5,1,i-1); E(g4,9,i,1)
  }
  // The pleated shirt follows the body's momentum with a short delay.
  pose(0,spring,0,()=>{
    O(w3,-9,-41,0,-46,11,-44,17,-39,21,-33,20,-28,17,-25,12,-24,6,-25,1,-24,-6,-25,-10,-30)
    P(w4,-8,-39,2,-44,11,-43,16,-39,20,-33,16,-32,15,-30,12,-30,9,-28,3,-26,-3,-27,-7,-31)
    P(w5,-5,-36,0,-40,6,-41,14,-39,19,-34,12,-34,8,-32,7,-34,2,-31,-4,-32)
    P(white,-4,-36,1,-39,7,-39,2,-38,-1,-35)
    P(white,13,-38,15,-37,17,-34,13,-35)
    L(w2,7,-39,10,-35,11,-30,8,-26)
    L(w5,9,-37,11,-34,12,-30,10,-28)
    L(w1,15,-25,11,-25,6,-26,3,-25,-3,-25)
    L(g3,-6,-25,0,-24,6,-26,14,-24)
    L(g5,1,-24,6,-26,10,-25)
  })
  O(n1,-16,-47,-9,-48,-1,-41,-6,-33,-9,-22,-15,-27)
  P(n3,-14,-45,-7,-44,-3,-40,-8,-40,-11,-34)
  L(g4,-15,-48,-10,-47,-1,-40,-5,-34,-9,-24)
  star(-9,-40,3,g4)
  O(w4,-6,-48,-7,-54,-3,-54,-1,-51,2,-53,4,-51,8,-52,8,-45,13,-40,17,-38,14,-36,11,-38,10,-35,7,-37,4,-35,1,-39)
  L(white,-5,-53,-2,-48,2,-47)
  L(w2,3,-51,5,-47,8,-45)
  L(white,5,-41,8,-38,8,-41,12,-38)
  jewel(5,-43,4)
}

function skirt(flow,knee){
  const d=flow,k=knee
  O(w2,-30,-1,-32,12+d,-28,18+d,-23,18+d,-18,21+d,-13,19+d,-8,23,-4,22,2,24,7,22,10,24,17,20-k,22,21-k,24,17-k,28,16-k,19,-2)
  L(w5,-27,16+d,-20,17+d,-18,20+d,-14,18+d,-8,20,-5,19,2,22,7,20,11,21,18,17-k,22,18-k,26,15-k)
  O(n1,-14,-8,-20,-2,-34,8+d,-35,14+d,-24,15+d,-16,18+d,-10,17+d,-3,20,9,21,18,17-k,27,15-k,25,8-k,17,-1,12,-8)
  P(n2,-15,-5,-27,11+d,-20,8+d,-24,14+d,-13,14+d,-7,6,-8,14,2,17,0,7,6,15,14,14-k,10,5,18,11-k,25,12-k,15,0,11,-5)
  P(n3,-10,-2,-21,11+d,-13,8+d,-12,12+d,-6,0)
  P(n4,-9,-2,-17,7+d,-10,4+d)
  P(n3,-3,-1,-6,12,1,13,-2,5,3,6)
  P(n3,7,-4,9,10-k,14,11-k,11,4,17,7-k,12,-1)
  L(g3,-34,12+d,-24,12+d,-16,16+d,-10,15+d,-3,18,9,19,18,15-k,26,13-k)
  L(g5,-12,15+d,-4,17,8,18,13,16-k)
  O(k2,-13,-11,-3,-10,15,-9,16,-3,1,-4,-14,-6)
  L(k5,-11,-9,10,-7)
  O(g4,2,-10,11,-9,10,-3,1,-4)
  P(k1,4,-8,9,-7,8,-5,4,-6)
  dot(g5,5,-7)
  L(g2,-22,1,-19,5,-13,4,-9,-5)
  L(g4,-19,5,-15,4,-12,2)
  star(-20,8,3,g4)
  L(g2,5,15,12,13-k,16,11-k)
  star(11,10-k,2,g4)
  jewel(-9,-6,4)
}

// A lock is composed of tapered ribbons. Its phase trails the moving root.
function lock(x,y,dx,dy,amp,w,phase,dark){
  const up=[],down=[],light=[],shade=[],shine=[],tip=[]
  const nx=-dy/hypot(dx,dy),ny=dx/hypot(dx,dy)
  for(let i=0;i<=20;i++){
    const f=i/20
    const v=sin(phase+f*7)*amp*(.23+f*.84)+f*sin(phase*1.35+f*13)
    const X=x+dx*f+nx*v,Y=y+dy*f+ny*v
    const r=w*(.62+.41*sin(f*PI))*min(1,(1-f)*2.55)
    up.push(X+nx*r,Y+ny*r)
    down.unshift(X-nx*r,Y-ny*r)
    light.push(X+nx*(r-1),Y+ny*(r-1))
    shade.unshift(X-nx*r*(.27+.22*sin(phase+f*8)),Y-ny*r*(.27+.22*sin(phase+f*8)))
    shine.push(X+nx*r*.65,Y+ny*r*.65)
    tip.unshift(X+nx*r*.16,Y+ny*r*.16)
  }
  O(dark?p1:p2,...up,...down)
  P(dark?p2:p3,...light.slice(0,-4),...shade.slice(4))
  P(dark?p3:p4,...shine.slice(0,-6),...tip.slice(6))
  L(dark?p3:p5,...light.slice(8,24))
  L(dark?p2:p4,...light.slice(24,36))
  if(!dark){
    L(p6,...shine.slice(12,18))
    L(p5,...shine.slice(24,30))
    dot(p7,shine[14],shine[15])
  }
}
function hair(t,wind,lift){
  const length=51+wind*12
  const fall=67-lift
  const p=-4.5*t
  lock(-6,0, -length*.65,fall+14,7,10,p+.8,true)
  lock(-6,-2,-length,fall+3,8,8,p+.3,true)
  lock(-8,1,-length*.81,fall+6,6,7,p+.2,false)
  lock(-6,-6,-length*1.04,fall-11,6,9,p+1.32,false)
  lock(-8,-3,-length*.91,fall-19,6,7,p+3.8,true)
  lock(-10,-4,-length,fall-27,5,6,p+3.2,false)
  lock(-11,-6,-length*.67,fall-28,6,3,p+2.4,false)
  lock(-12,-2,-length*.74,fall-9,5,4,p+1,false)
  lock(-6,-3,-length*.57,fall+4,6.5,5,p+2.4,false)
  lock(-13,-2,-length*.45,fall*.72,4,3,p+2.8,false)
}
function cape(wave,lift){
  const y=max(17,45-lift)
  O(n0,-11,-41,-26,-24,-34,-5,-46,y-22,-68,y+1,-52,y-4,-35,y+3,-13,y-7,5,y-18,-6,-28)
  P(r1,-23,-8,-44,y-20,-56,y-4,-40,y-10,-29,y-3,-9,y-15,0,1)
  P(r2,-23,-2,-38,y-22,-34,y-9,-22,y-14,-13,y-22)
  P(r3,-29,y-10,-19,y-21,-25,y-13)
  P(n2,-15,-36,-28,-17,-38,-1,-47,y-19,-64,y-1,-47,y-10,-37,y-19,-28,-1,-18,-3)
  P(n3,-22,-21,-28,-13,-34,-1,-40,y-19,-30,3,-26,-1)
  L(g3,-16,-32,-21,-11,-28,1,-37,y-19,-46,y-11,-60,y-3)
  L(g5,-46,y-11,-51,y-8,-57,y-5)
  moon(-41,y-22,.6,.23+wave*.025)
  star(-50,y-13,2,g3)
}

// Contact, support, push-off and airborne keyframes. The ankle follows
// each keyframe while the knee position is solved from both segment lengths.
const steps=[
  [29,-10,-.24],[9,-9,0],[-12,-9,.05],[-32,-15,.5],[-48,-30,1.04],
  [-49,-47,1.42],[-30,-53,1.1],[-8,-46,.64],[13,-34,.22],[31,-20,-.23]
]
function step(phase,run,air,near,land){
  const f=((phase/(2*PI)%1+1)%1)*steps.length,i=f|0
  const q=steps[i],next=steps[(i+1)%steps.length]
  const rest=[near?-25-4*land:21+5*land,-9,0]
  const jump=near?[-37+air*10,-31+air*11,.8-air*.5]:[25+air*6,-33+air*21,.23-.32*air]
  return air===null ? q.map((value,j)=>mix(rest[j],mix(value,next[j],f-i),run)) : jump
}

function leg(hip,[ax,ay,foot],front){
  const hx=front?-4:5,dx=ax-hx,dy=ay-hip
  const dist=hypot(dx,dy)||1
  const bend=sqrt(max(4,38*38-(dist*.5)**2))
  const kx=hx+dx*.5+dy/dist*bend, ky=hip+dy*.5-dx/dist*bend
  const tint=front?n3:n2, mid=front?n2:n1, leather=front?k3:k2
  pose(hx,hip,-atan2(kx-hx,ky-hip),()=>{
    O(n0,-8,-1,-9,10,-7,20,-5,38,4,39,7,31,9,9,7,-1)
    P(mid,-3,9,-3,17,-2,31,1,37,5,33,7,21,7,12)
    P(tint,1,9,0,20,2,30,5,27,6,14)
    L(front?n4:n3,5,17,3,26)
    L(g2,-6,24,3,23,6,21)
    L(g4,3,23,5,22)
  },1,hypot(kx-hx,ky-hip)/38)
  pose(kx,ky,-atan2(ax-kx,ay-ky),()=>{
    O(n1,-5,0,-6,10,-3,39,4,38,6,11,5,0,1,-3)
    L(tint,1,-1,4,2,3,6)
    O(k1,-7,5,6,3,7,11,4,28,5,37,-5,39,-6,26,-8,15)
    P(leather,-6,8,-5,17,-2,24,-3,34,2,36,1,25,4,10)
    P(front?k4:k3,-2,10,-2,20,0,17,2,20,3,10)
    L(k5,2,12,1,16)
    P(k0,-6,22,-3,26,2,27,-4,27,-1,31,-5,28)
    O(leather,-8,4,-2,4,6,1,8,8,0,11,-8,10)
    L(g3,-8,4,-1,4,6,2)
    L(g4,-4,4,1,3)
    L(g2,-8,9,0,10,7,7)
    E(g3,2,7,1)
  },1,hypot(ax-kx,ay-ky)/38)
  pose(ax,ay,foot,()=>{
    O(k0,-6,-5,4,-6,7,-1,14,2,15,5,14,8,5,8,0,6,-1,8,-6,8)
    P(leather,-5,-4,3,-4,5,0,14,4,13,5,6,5,-2,2,-5,3)
    P(front?k5:k4,5,1,11,3,6,3)
    L(g2,-6,-3,0,-2,4,-4)
    E(g4,1,-2,1.5,1.5,g1)
    L(k2,-3,7,-3,5,7,7,13,7)
  })
}

function blaster(fire,charged){
  // Grip, trigger guard, winged star setting, flared brass bell.
  O(k2,-1,-2,7,0,2,16,-5,16)
  L(g4,-4,14,0,14,5,1)
  E(g2,10,6,7,5,ink); E(n0,10,6,5,3)
  L(g4,9,5,8,7,10,8)
  O(n1,1,-5,14,-7,37,-10,39,10,10,6,0,4)
  P(n2,8,-5,37,-8,36,0,11,-1)
  L(n4,11,-4,34,-6)
  L(g3,4,-5,33,-9,40,-9)
  L(g5,21,-8,32,-9)
  L(g2,5,5,34,8,40,8)
  moon(20,-1,.64)
  star(28,-1,3,g5)
  O(g3,13,-7,14,-13,17,-15,19,-12,18,-8)
  E(a2,16,-12,1.5,1.5,a0)
  dot(white,16,-13)
  O(g3,32,-10,38,-12,43,-12,44,-8,44,10,42,12,36,12,32,9)
  P(g1,33,-5,42,-6,42,8,35,9,33,6)
  P(g4,35,-10,40,-11,40,-7,34,-5)
  L(g5,35,-9,41,-10)
  L(g4,35,-5,35,7,38,10)
  L(g3,41,-6,41,10)
  L(g2,38,-10,38,10)
  L(a3,44,-4,44,4)
  O(g3,-2,3,-8,2,-14,-3,-11,-3,-16,-9,-8,-6,-3,-5,1,-3)
  L(g5,-13,-7,-9,-5,-4,-4,-1,-2)
  L(g1,-10,-3,-5,0,-1,1)
  jewel(3,0,6)
  star(4,0,3,white)
  if(fire>.12){
    pose(44,0,0,()=>{
      P(charged?g4:a2,0,-5,7,-12,8,-6,16,-12,13,-4,25,-5,21,-2,39,0,17,2,27,6,13,5,16,11,7,6,3,12,0,4)
      P(charged?g5:a3,0,-4,7,-8,6,-3,13,-5,11,-2,31,0,12,2,18,5,10,4,12,7,6,4,0,5)
      P(white,0,-3,9,-2,22,0,8,2,0,3)
    },fire,fire)
  }
}
function glove(){
  O(k2,-7,-3,0,-6,6,-5,7,-1,6,2,5,5,1,7,-7,5)
  P(k3,-6,-2,-1,-4,5,-3,0,2,-1,4,-5,3)
  L(k5,-4,-3,-2,-4,4,-4)
  L(k1,-1,-2,6,-2,5,0,0,1,5,2,4,3,0,4)
  L(k4,1,0,5,-1)
  L(k4,1,3,4,2)
}
function openGlove(){
  O(k2,5,-4,-1,-6,-6,-12,-8,-11,-7,-6,-15,-8,-16,-6,-10,-3,-18,-3,-19,0,-11,1,-16,3,-15,5,-8,4,-12,7,-10,8,-3,6,5,5)
  P(k4,3,-3,-2,-4,-7,-10,-5,-5,-12,-6,-6,-2,-16,-2,-7,1,-12,4,-4,2,1,3)
  L(k5,-13,-7,-8,-5,-5,-5)
  L(k5,-16,-3,-9,-2)
  L(k1,-7,6,-2,4,4,4)
}
function arm(sx,sy,x,y,front){
  const dx=x-sx,dy=y-sy,d=hypot(dx,dy)||1
  const reach=front?mix(24,29,clamp((dy-12)/12,0,1)):25
  const bend=sqrt(max(5,reach*reach-(d*.5)**2))
  const ex=sx+dx*.5-dy/d*bend,ey=sy+dy*.5+dx/d*bend
  pose(sx,sy,-atan2(ex-sx,ey-sy),()=>{
    O(s3,-5,2,-5,25,4,25,6,6)
    L(s1,-4,14,-3,23)
    O(w3,-9,2,-8,-4,-4,-7,2,-7,8,-3,10,4,9,11,6,16,7,20,-7,20,-7,15,-10,11,-11,5)
    P(front?w5:w4,-9,5,-7,-2,-3,-5,1,-5,6,-3,8,3,7,10,3,14,5,15,-5,15,-7,10,-4,11,-3,8,-6,7)
    P(white,-6,0,-3,-4,1,-3,4,1,-1,0,-4,5)
    P(w2,-8,5,-4,8,-2,12,-5,10)
    P(w3,7,5,2,11,3,6,-2,10,2,4)
    L(w1,-6,16,-2,17,6,16)
    L(w5,-6,18,1,19,6,18)
    O(n1,-10,-4,-3,-10,2,-10,8,-6,9,1,4,-3,-2,-4,-8,-1)
    P(n3,-6,-6,-2,-9,3,-8,-1,-7,0,-6)
    L(g2,-9,-4,-3,-9,1,-9)
    L(g3,-8,-2,-3,-5,4,-4,8,-1)
    dot(g5,-3,-7)
  },1,hypot(ex-sx,ey-sy)/25)
  pose(ex,ey,-atan2(x-ex,y-ey),()=>{
    O(s2,-4,-2,4,-2,4,15,-4,15)
    E(s2,0,-1,4.2,4.2,s1)
    P(s4,-2,-2,3,-1,2,13,-2,13,-3,1)
    O(k1,-6,8,6,8,4,23,-5,24)
    P(k3,-3,9,4,9,0,15,4,14,1,19,-3,18)
    L(g4,-5,9,0,10,6,8)
    L(k5,-3,10,2,11)
    L(g2,-5,19,4,20)
  },1,hypot(x-ex,y-ey)/25)
}
let image,sprite,context
function smooth(lo,hi,t){
  const f=clamp((t-lo)/(hi-lo),0,1)
  return f*f*(3-2*f)
}
export function drawWitch(ctx,h){
  const {t=0,walk=0,grounded=true,vx=0,vy=0,angle=0,facing=1,recoil=0,land=0,spring=0,beam=0}=h
  if(!sprite){
    sprite=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(width,height):document.createElement('canvas')
    sprite.width=width;sprite.height=height
    context=sprite.getContext('2d')
    image=new ImageData(new Uint8ClampedArray(pixels.buffer),width,height)
  }
  pixels.fill(0)
  const wind=clamp(vx*facing/195,-1,1),run=grounded?abs(wind):0
  const phase=walk*(wind<0?-1:1)
  const air=grounded?null:clamp(.5+vy/460,0,1)
  const bounce=run*(2+3*cos(2*phase-.8))
  let hip=-82+round(land*9+bounce+(grounded?0:1)+max(0,recoil-.95)*2)
  let lean=.055+wind*.13-recoil*.045+land*.1
  const lag=clamp(spring*1.3+run*1.65*sin(walk*2-.8)+sin(t*3-.4)*.75+recoil*.7,-3,3)
  const heightChange=sin(t*3)*.9-run
  const b=barrel(angle,facing,recoil)
  const flow=sin(t*5)+spring
  let lift=6+abs(wind)*20+flow*1.45+vy*.016
  const right=step(phase+PI,run,air,false,land),left=step(phase,run,air,true,land)
  let bx=-23-abs(wind)*(13+4*sin(phase)),by=hip-3-abs(wind)*(14+11*sin(phase-.3))
  let tilt=b.a*.14,hatLift=-12+flow*.35,hatAngle=0,hem=flow-abs(wind)*6,knee=run*7+(!grounded?7:0)
  const k=clamp(h.ko||0,0,1)
  if(k){
    // Impact, recoil and tuck. The boots lag the hands, then the brim
    // settles last. Blend from the actual run/jump frame and firing angle.
    const recoilPose=smooth(0,.31,k),tuck=smooth(.39,.91,k)
    const sweep=smooth(0,.38,k),fold=smooth(.45,.9,k)
    const billow=smooth(.18,.65,k)
    hip=mix(hip,-76-9*tuck,recoilPose)
    lean=mix(lean,-.35+.59*tuck,recoilPose)
    tilt=mix(tilt,-.55+1.16*smooth(.32,.84,k),smooth(0,.25,k))
    hatLift-=13*sin(PI*smooth(.06,.77,k))
    hatAngle=.19*sin(PI*smooth(.1,.55,k))-.16*sin(PI*smooth(.49,.99,k))
    lift=mix(lift,1+38*billow,recoilPose)
    hem=mix(hem,2-9*billow,recoilPose)
    knee=mix(knee,6+5*fold,sweep)
    const ankle=(a,x,y,angle)=>{
      a[0]=mix(a[0],x,sweep)
      a[1]=mix(a[1],hip+y,sweep)
      a[2]=mix(a[2],angle,sweep)
    }
    ankle(right,49-29*fold,47-9*fold,.13+.44*fold)
    ankle(left,8-21*fold,62-34*fold,.85+.35*fold)
    // The magic gun stays in her hand. Pivot around the grip.
    const shoulderX=43*sin(lean),shoulderY=hip-43*cos(lean)+heightChange
    const angle=mix(b.a,-.63+1.22*smooth(.30,.83,k),sweep)
    const gx=shoulderX+37-9*tuck,gy=shoulderY-14+32*tuck
    b.a=angle
    b.x=mix(b.x,gx+9*sin(angle),sweep)
    b.y=mix(b.y,gy-9*cos(angle),sweep)
    bx=mix(bx,mix(shoulderX-33,gx+13,tuck),recoilPose)
    by=mix(by,mix(shoulderY+31,gy+13,tuck),recoilPose)
  }
  const headX=sin(lean)*67,headY=hip-67*cos(lean)+heightChange
  pose(0,hip,lean,()=>cape(flow,lift))
  pose(headX,headY,-.05,()=>{
    hair(t,wind,lift)
  })
  leg(hip,right,false)
  leg(hip,left,true)
  const sx=sin(lean)*43,sy=hip-43*(k?cos(lean):1)+heightChange
  arm(sx+7,sy,bx,by,false)
  pose(bx,by,0,k>.09&&k<.61?openGlove:glove)
  pose(0,hip,lean,()=>{
    pose(0,heightChange,0,()=>torso(lag))
    skirt(hem,knee)
  })
  pose(headX,headY,tilt,()=>{
    pose(0,hatLift,hatAngle,underside)
    if(k){
      E(p2,-2,-8,16,14,ink)
      E(p4,0,-12,12,8)
      L(p6,-9,-17,-6,-18,-2,-19)
    }
    pose(0,-1,0,()=>face(k>0||t%3.8>3.66,round(sin(b.a)*.65),h.flash>.12||beam>0,k),1.08,1.1)
    pose(0,hatLift,hatAngle,hat)
  })
  const gx=b.x-9*sin(b.a),gy=b.y+9*cos(b.a)
  arm(sx-6,sy,gx,gy,true)
  pose(b.x,b.y,b.a,()=>{
    blaster(k?0:min(1,recoil),beam>0||recoil>1)
    pose(0,9,0,glove)
  })
  context.putImageData(image,0,0)
  stampWitch(ctx,h)
  if(k)return {x:h.x+.5*facing*(b.x+44*cos(b.a)),y:h.y+.5*(b.y+44*sin(b.a))}
  return muzzle(h)
}

// Draw the most recently rasterized pose again, for the short afterimage trail.
export function stampWitch(ctx,{x,y,facing=1}){
  if(!sprite)return
  ctx.save()
  ctx.imageSmoothingEnabled=false
  ctx.translate(round(x*2)/2,round(y*2)/2)
  ctx.scale(facing*.5,.5)
  ctx.drawImage(sprite,-origin,-base)
  ctx.restore()
}
