import {ledges,W,H,floor,MAG_TIME} from './battle.js?v=4'
import {drawMonster} from './monsters.js?v=3'
import {muzzleFx,projectile,impact,beam,warning} from './effects.js?v=4'
import {drawWitch,stampWitch} from './witch.js?v=3'
import {drawDefeat} from './defeat.js?v=4'
const {PI,abs,round,sin,cos}=Math
const ink='#150d37', sun='#fff08a', ice='#68ffff'
const sky=new Image()
const backdrop=document.createElement('canvas')
backdrop.width=W;backdrop.height=H
sky.onload=()=>backdrop.getContext('2d').drawImage(sky,0,0,W,H)
sky.src='assets/moon.webp'
const scenery=document.createElement('canvas')
scenery.width=W;scenery.height=H
const block=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(round(x),round(y),w,h)}
function disk(c,x,y,r,color){
  for(let i=-r;i<=r;i++){
    const half=Math.round(Math.sqrt(r*r-i*i))
    block(c,x-half,y+i,2*half+1,1,color)
  }
}
function glow(c,x,y,r,rgb,alpha=.6){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'rgba('+rgb+','+alpha+')')
  g.addColorStop(1,'rgba('+rgb+',0)')
  block(c,x-r,y-r,2*r,2*r,g)
}
function spark(c,x,y,r,color){
  block(c,x-1,y-r,2,r*2+1,color)
  block(c,x-r,y-1,r*2+1,2,color)
  if(r>4)block(c,x-2,y-2,5,5,'#ffffe6')
}
const starArt=['.....o.....','....oyo....','....oyo....','oooowyyoooo','oyywygyyyyo','.oyyyyyygo.','..oyyyygo..','..oyygygo..','.oyyoooygo.','.ogo...ogo.','.oo.....oo.']
const heartArt=['.ooo...ooo.','opppoooPPPo','opwwppppPPo','opwppppppPo','oppppppppPo','.opppppPPo.','..opppPPo..','...opPPo...','....oPo....','.....o.....']
const tiles=new Map()
function icon(c,x,y,kind,scale=1){
  if(!tiles.has(kind)){
    const v=document.createElement('canvas')
    v.width=v.height=11
    const vc=v.getContext('2d')
    const gray=kind==='empty'||kind==='missing'
    const pal={o:ink,y:'#ffe444',g:'#ff932a',p:'#ff3764',P:'#ca1b4e',w:'#fffce7'}
    const art=kind==='heart'||kind==='missing'?heartArt:starArt
    art.forEach((row,j)=>[...row].forEach((ch,i)=>{if(ch!=='.')block(vc,i,j,1,1,gray&&ch!=='o'?'#524977':pal[ch])}))
    tiles.set(kind,v)
  }
  c.drawImage(tiles.get(kind),round(x-scale*5.5),round(y-scale*5.5),round(11*scale),round(11*scale))
}
function crystal(c,x,y,r=6){
  for(let i=-r;i<=r;i++){
    const h=Math.floor((r-abs(i))*.77)
    block(c,x-h-1,y+i,h*2+3,1,ink)
    block(c,x-h,y+i,h*2+1,1,h>1?(i>1?'#cf6f33':'#ffed90'):'#e18b36')
    if(h>=2)block(c,x-h+2,y+i,h*2-3,1,i>0?'#1597b1':'#8dffff')
  }
}
function architecturalLayer(){
  const c=scenery.getContext('2d')
  let seed=720
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const b=(...args)=>block(c,...args)
  function vine(x,y,n){
    for(let i=0;i<n;i++){
      const dx=round(sin(i*.25)*1.7)
      b(x+dx,y+i,2,2,'#152747')
      if(i%3===1){
        const d=i%2===1?-3:1
        b(x+dx+d,y+i,4,3,'#12254b')
        b(x+dx+d,y+i,3,2,rand()>.5?'#158492':'#21748f')
        b(x+dx+d+(d<0?0:2),y+i,1,1,'#7ceabe')
      }
    }
  }
  function flowers(x,y,n){
    for(let i=0;i<n;i++){
      const h=3+Math.floor(rand()*10)
      b(x+i,y-h,1,h,'#142347')
      b(x+i,y-h,1,h*.5|0,'#256e85')
      if(rand()>.81){
        b(x+i-1,y-h-1,3,3,'#91176a')
        b(x+i-1,y-h-2,3,2,rand()>.4?'#ff809c':'#efb4ff')
        b(x+i,y-h-1,1,1,sun)
      }
    }
  }
  // Ornamental iron balustrade, carved piers and glowing lanterns.
  for(let i=0;i<640;i+=10){
    b(i,287,2,16,'#34205e')
    b(i,289,2,1,'#946a9f')
    b(i-1,292,4,4,'#34205e')
  }
  b(0,285,640,2,'#362153')
  b(0,284,640,1,'#c285b3')
  for(let i=0;i<=640;i+=80){
    b(i-5,282,11,22,'#251955')
    b(i-4,283,7,19,'#553e85')
    b(i-3,285,2,16,'#85579a')
    b(i-7,280,15,4,'#29194e')
    b(i-6,280,13,2,'#ab76ac')
    b(i-3,275,7,5,'#442966')
    b(i-2,274,5,2,'#ec9d8e')
  }
  for(const x of [26,614]){
    b(x-5,265,11,37,ink)
    b(x-3,264,7,36,'#524278')
    b(x-2,264,2,36,'#8268ac')
    for(const y of [295,268,265,248]){
      b(x-9,y,19,4,ink)
      b(x-8,y,16,2,'#aa5237')
      b(x-6,y,11,1,'#ffca66')
    }
    b(x-6,250,13,15,ink)
    b(x-4,251,9,13,'#ff9845')
    b(x-3,252,7,10,'#fff7a6')
    b(x,251,1,12,'#ea9040')
    for(let a=0;a<8;a++)b(x-a,241+a,2*a+1,1,a<3?'#ffcb69':ink)
    b(x,238,1,4,'#ffcb69')
    flowers(x-18,304,40)
  }
  for(const [x,y,w] of ledges){
    const ground=y===floor
    if(ground){
      b(0,y,W,H-y,ink)
      for(let j=0;j<5;j++)for(let i=0;i<=W;i+=32){
        const xx=i-j%2*16,yy=y+6+j*13
        b(xx,yy,31,12,['#31245a','#362961','#29214d'][Math.floor(rand()*3)])
        b(xx+1,yy,29,1,'#554481')
        b(xx,yy+1,2,9,'#413374')
        b(xx+20,yy+4,4,2,'#251946')
      }
      for(let i=0;i<W;i+=80){
        b(i-7,y+6,14,54,'#1e1843');b(i-4,y+6,8,54,'#554079')
        b(i-3,y+6,2,54,'#967097')
        b(i-11,y+8,22,6,ink);b(i-10,y+9,20,2,'#91628f')
        crystal(c,i,y+16,9)
        if(i===0||i===240||i===400||i===560)flowers(i-17,y,35)
      }
      const shade=c.createLinearGradient(0,310,0,360)
      shade.addColorStop(0,'#0b0a3800');shade.addColorStop(1,'#060525de')
      b(0,y+5,W,55,shade)
    }else{
      for(let j=0;j<15;j++){
        const inset=3+Math.floor(j/3)*6
        b(x+inset,y+j+2,w-2*inset,1,ink)
        if(j<12)b(x+inset+3,y+j+2,w-2*inset-6,1,j<9?'#644886':'#382968')
      }
      for(let i=22;i<w-18;i+=24){
        b(x+i,y+7,2,7,ink);b(x+i+2,y+8,1,5,'#9879bd')
      }
      for(const xx of [x+16,x+w-21]){
        vine(xx,y+9,15+round(rand()*13));vine(xx+6,y+9,7+round(rand()*9))
        flowers(xx-8,y+1,17)
      }
      b(x+30,y+13,w-60,2,'#b15d39')
      b(x+32,y+13,w-64,1,'#ffc45a')
      crystal(c,x+w/2,y+13,11)
    }
    b(x,y-1,w,9,ink);b(x+1,y,w-2,2,'#fff0a8')
    b(x+1,y+2,w-2,4,'#bc6445');b(x+1,y+2,w-2,2,'#ffa943')
    b(x+2,y+6,w-4,1,'#673559')
    for(let i=x+1;i<x+w;i+=16){
      b(i,y,1,6,'#773a54');b(i+1,y,1,5,'#ffefa8')
    }
    for(const edge of [x,x+w-4])b(edge,y+2,4,4,'#f7d37e')
    if(ground)for(let i=0;i<35;i++)vine(round(rand()*640),y+5,6+Math.floor(rand()*16))
  }
}
architecturalLayer()
function background(c,t,boss){
  if(sky.complete&&sky.naturalWidth){
    c.imageSmoothingEnabled=true
    c.drawImage(backdrop,0,0)
    c.imageSmoothingEnabled=false
  }else block(c,0,0,W,H,'#332261')
  block(c,0,0,W,H,boss?'#19053860':'#27145522')
  for(let i=1;i<=78;i++){
    const x=(i*59+sin(t*.9+i)*4)%W, y=(i*133+360-t*8%360)%360
    c.globalAlpha=.5+.48*sin(t*2+i*77)
    if(i%11===0)spark(c,x,y,3,'#ffffd8')
    else block(c,x,y,1,1,i%2?'#fff9ab':'#d2ebff')
  }
  c.globalAlpha=1
  c.drawImage(scenery,0,0)
  for(const x of [26,614])glow(c,x,258,23+sin(t*5)*3,'255,149,41')
}
function text(c,value,x,y,size,color='white',align='center'){
  c.font=size+'px Pixel,monospace'
  c.textBaseline='middle';c.textAlign=align
  c.lineWidth=size>=14?4:3;c.lineJoin='round';c.strokeStyle=ink
  c.strokeText(value,round(x),round(y)+1)
  c.fillStyle=color;c.fillText(value,round(x),round(y))
}
function hud(c,g){
  const h=g.hero
  const boss=g.enemies.find(e=>e.type==='boss')
  for(let i=0;i<5;i++)icon(c,19+17*i,18,i<h.hp?'heart':'missing',1.47)
  text(c,'SCORE',113,18,8,sun,'left')
  text(c,String(g.score).padStart(6,'0'),162,18,11,'#fff8ee','left')
  text(c,g.wave===5?'BOSS':'WAVE '+g.wave+'/5',320,18,10,sun)
  if(boss){
    block(c,243,29,154,7,ink);block(c,245,31,150,3,'#463470')
    block(c,245,31,Math.ceil(150*boss.hp/boss.maxHp),3,'#ff4476')
    block(c,245,31,Math.ceil(150*boss.hp/boss.maxHp),1,'#ffbed0')
  }
  if(g.combo>1){
    const combo=g.combo+' HIT'
    text(c,combo,440,18,9,'#aafcff')
    block(c,410,26,round(60*g.streak/2.75),1,ice)
  }
  block(c,243,316,154,19,'#100c3eef')
  block(c,244,316,152,1,'#9674b3')
  text(c,'BURST',278,326,8,h.power?ice:sun)
  if(h.power){
    block(c,313,322,73,6,'#563467')
    block(c,313,322,round(73*h.power/6.5),6,'#1fc9ed')
    block(c,313,322,round(73*h.power/6.5),2,ice)
  }else for(let i=0;i<5;i++)icon(c,318+i*15,325,h.stars>i?'star':'empty',1.2)
  block(c,243,335,154,18,'#100c3eef')
  block(c,244,352,152,1,'#6e5397')
  text(c,'MAGNUM',278,344,8,h.mag?'#d8b6e9':'#ffb54b')
  block(c,313,340,73,6,'#513867')
  block(c,313,340,round(73*(1-h.mag/MAG_TIME)),6,'#f8793c')
  block(c,313,340,round(73*(1-h.mag/MAG_TIME)),2,'#ffe682')
  if(g.banner>0){
    c.globalAlpha=Math.min(1,g.banner*3)
    const label=g.breakTime?'WAVE CLEAR':g.wave===5?'BOSS  CAT KING':'WAVE 0'+g.wave
    text(c,label,320,76-(1-c.globalAlpha)*6,15,g.wave===5?'#ff7ca2':sun)
    c.globalAlpha=1
  }
}
function reticle(c,target,fire){
  const x=round(target.x),y=round(target.y),s=fire?7:9
  c.save();c.translate(x,y)
  for(let i=0;i<4;i++){
    block(c,-2,-s-6,5,7,ink)
    block(c,-1,-s-5,3,5,fire?sun:ice)
    block(c,-s,-s,3,3,ink);block(c,1-s,1-s,2,2,'#fff')
    c.rotate(PI/2)
  }
  block(c,-1,-1,3,3,'#fff')
  c.restore()
}
const trail=Array.from({length:3},()=>{
  const canvas=document.createElement('canvas')
  canvas.width=320;canvas.height=300
  const ctx=canvas.getContext('2d')
  ctx.scale(2,2)
  return {canvas,ctx,t:-1}
})
function drawPlayer(c,g,reduced){
  const h=g.hero,t=g.t
  if(h.grounded)block(c,h.x-16,h.y-1,32,3,'#301341aa')
  if(!reduced)for(const past of trail){
    if(t-past.t>=.13||t<=past.t||past.game!==g)continue
    c.globalAlpha=(1-(t-past.t)/.13)*.29
    c.drawImage(past.canvas,past.x-80,past.y-120,160,150)
  }
  c.globalAlpha=1
  if(h.power||g.laser)glow(c,h.x,h.y-48,56,g.laser?'10,231,255':'255,221,78',.57)
  if(h.inv)c.globalAlpha=reduced?.79:.68+.26*cos(t*21)
  drawWitch(c,{...h,t})
  c.globalAlpha=1
  if(!reduced&&g.ghosts.length&&(!h.grounded||abs(h.vx)>185)&&(trail[0].game!==g||t-trail[0].t>=.036)){
    const past=trail.pop()
    past.game=g;past.t=t;past.x=round(h.x);past.y=round(h.y)
    past.ctx.clearRect(0,0,160,150)
    stampWitch(past.ctx,{x:80,y:120,facing:h.facing})
    past.ctx.globalCompositeOperation='source-atop'
    block(past.ctx,0,0,160,150,h.power?'#ffbd5b9c':'#58c6ff9c')
    past.ctx.globalCompositeOperation='source-over'
    trail.unshift(past)
  }
  muzzleFx(c,h,t)
}
function battlefield(c,g,reduced){
  const h=g.hero,t=g.t
  c.save()
  block(c,0,0,W,H,ink)
  if(!reduced&&g.kick>0){
    const k=g.kick*17
    c.translate(round(-cos(h.angle)*k),round(-sin(h.angle)*k))
  }
  if(!reduced&&g.shake>0)c.translate(round(15*g.shake*sin(t*92)),round(16*g.shake*sin(t*131)))
  background(c,t,g.wave===5)
  if(g.laser)block(c,0,0,W,H,'#13032c4a')
  for(const e of g.enemies)warning(c,e)
  for(const w of g.warnings){
    block(c,w.x-5,41,10,262,'#f2214954')
    for(let j=0;j<20;j++)block(c,w.x-1,40+j*13,2,7,'#ff4565')
    text(c,'!',w.x,48,13,sun)
  }
  for(const item of g.items){
    if(item.ttl<2&&Math.floor(t*9)%2)continue
    const y=item.y+2*sin(t*6+item.x)
    glow(c,item.x,y,15,'255,235,62')
    icon(c,item.x,y,item.kind,1.35)
  }
  for(const e of g.enemies){
    drawMonster(c,{...e,flash:reduced?0:e.flash*(e.type==='boss'?.24:.64)})
    if(e.hp<e.maxHp&&e.type!=='boss'){
      block(c,e.x-9,e.y-e.r-8,18,4,ink);block(c,e.x-8,e.y-e.r-7,Math.ceil(16*e.hp/e.maxHp),2,'#ff5b90')
    }
  }
  for(const b of g.bolts)projectile(c,b,t)
  if(g.outcome!=='lose')drawPlayer(c,g,reduced)
  beam(c,g,reduced)
  for(const b of g.bullets){
    glow(c,b.x,b.y,16,'255,0,70',.7)
    disk(c,b.x,b.y,b.r+2,ink);disk(c,b.x,b.y,b.r+1,'#ffeb9f')
    disk(c,b.x,b.y,b.r,'#fa1042');disk(c,b.x,b.y,b.r-3,'#ffb552')
    block(c,b.x-2,b.y-3,2,2,'#fff')
  }
  for(const f of g.effects){
    const p=f.ttl/f.life
    c.globalAlpha=Math.min(1,p*2)
    if(f.kind==='text')text(c,f.value,f.x,f.y,9,f.color)
    else if(f.kind==='ring'){
      const r=f.r*(1-p*p)
      for(let a=0;a<2*PI;a+=.083)block(c,f.x+r*cos(a),f.y+r*sin(a)*.8,2,2,f.color)
    }else if(['ray','blast','step'].includes(f.kind))impact(c,f,p)
    else if(f.kind==='star')spark(c,f.x,f.y,round(4*p),f.color)
    else block(c,f.x,f.y,2,2,f.color)
  }
  c.restore()
}
export function render(c,g,input,reduced=false){
  if(g.outcome==='lose'){
    drawDefeat(c,g,reduced,battlefield)
    return
  }
  battlefield(c,g,reduced)
  if(g.red&&!reduced)block(c,0,0,W,H,'rgba(255,25,96,'+g.red+')')
  hud(c,g)
  if(input.aim&&!input.auto)reticle(c,input.aim,input.fire)
  else if(input.auto){
    for(const i of [-1,1])for(const j of [-1,1]){
      const x=input.aim.x+17*i,y=input.aim.y+17*j
      block(c,x,y,-i*5,1,'#8fffff');block(c,x,y,1,-j*5,'#8fffff')
    }
  }
}

// An enlarged live sample uses the exact same sprites as combat.
export function preview(c,t,reduced){
  const index=Math.floor(t/2.25)%3
  const u=t%2.25
  const names=['ECHO WAVE','MAGNUM','LUNA BEAM']
  c.save();c.scale(2,2)
  block(c,0,0,204,132,'#180b47')
  if(sky.complete&&sky.naturalWidth){
    c.drawImage(backdrop,218,76,311,236,0,0,204,132)
    block(c,0,0,204,132,'#16052961')
  }
  const x=49,y=115
  const frame=u%(index===0?.57:1.03)
  const h={x,y,t,angle:-.075,vx:index===1?0:196,facing:1,vy:0,grounded:true,
    walk:t*13.5,beam:index===2?2.33-u:0,blast:index?'magnum':'echo',
    recoil:index===2?.53:Math.max(0,(index===1?1.85:1)-frame*12),flash:Math.max(0,1-frame*10)}
  c.drawImage(scenery,0,301,204,24,0,y-2,204,24)
  const tip=drawWitch(c,h)
  muzzleFx(c,h,t)
  if(index===2){
    beam(c,{hero:h,t,laser:{...tip,angle:h.angle,r:14*Math.min(1,u*5,(2.25-u)*7)}},reduced)
  }else{
    for(let i=0;i<(index===0?3:1);i++){
      const age=frame-i*.105
      if(age<0)continue
      const dx=age*(index===1?364:290)
      projectile(c,{x:tip.x+dx,y:tip.y+dx*h.angle,angle:h.angle,layer:i,type:h.blast,age},t)
    }
  }
  c.restore()
  return names[index]
}
