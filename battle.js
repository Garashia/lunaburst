import {muzzle} from './witch.js?v=3'

export const W=640,H=360,floor=303,grip=55
export const ledges=[[0,floor,W],[58,218,144],[438,218,144],[248,137,144]]
export const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))
export const BEAM_TIME=2.4, MAG_TIME=1.5
export const LOSS_TIME=2.35
const {sin,cos,atan2,hypot,abs,PI}=Math
const decay=(x,dt)=>Math.max(0,x-dt)
const approach=(a,b,s)=>a+clamp(b-a,-s,s)
const foes={bat:[3,12,100],slime:[6,14,160],orb:[9,16,240],lancer:[5,16,260],golem:[26,24,480],boss:[615,36,5000]}
// Each group is one beat. Uppercase enters from the right.
const formations=[
  'bB bBs SB bbB sS lB Bbs bB Ssb BLb BsB',
  'bbO bSB Lbs Bbo sB Ssl ObB sbL bSb Ool Sbs bBL',
  'gBb lO bBsO Lb Blb sbG oBl bBLS bbO ol bSBb lOB bLs',
  'BboG lBs ObL bBSb oLb gBS Ool bLb SsbB oBGL sbB olb BbgL ssOb lbB',
  'K'
].map((s,i)=>s.split(' ').flatMap((pair,k)=>[...pair].map((id,j)=>({
  at:k*[1.12,1.06,1.01,.95,1][i]+j*.165,
  type:({s:'slime',b:'bat',o:'orb',l:'lancer',g:'golem',k:'boss'})[id.toLowerCase()],side:id===id.toUpperCase()?1:-1
}))))
function distToLine(x,y,x0,y0,x1,y1){
  const dx=x1-x0,dy=y1-y0
  const t=clamp(((x-x0)*dx+(y-y0)*dy)/(dx*dx+dy*dy||1),0,1)
  return hypot(x0+t*dx-x,y0+t*dy-y)
}
function touchesHero(x,y,r,h){
  // The hat, trailing fabric and weapon never hurt the player.
  return distToLine(x,y,h.x,h.y-12,h.x,h.y-57)<r+7
}
const colors={echo:'#5affdb',magnum:'#ffad48',beam:'#9fffff',star:'#67faff'}
export class Battle{
  constructor(sound=()=>{}){
    this.sound=sound
    this.t=this.score=this.kills=this.serial=this.combo=this.streak=this.bestCombo=this.shake=this.red=0
    this.freeze=this.kick=this.ghostTime=0
    this.outcome=''
    this.lossTime=0
    this.hero={x:320,y:floor,vx:0,vy:0,walk:0,jumps:1,grounded:true,coyote:.09,buffer:0,
      angle:-.25,facing:1,cd:0,recoil:0,hp:5,inv:0,power:0,stars:0,land:0,spring:0,springV:0,
      beam:0,meter:0,rounds:0,mag:0,flash:0,blast:'star',fireBuffer:0}
    this.enemies=[];this.bolts=[];this.bullets=[];this.items=[];this.effects=[];this.warnings=[]
    this.ghosts=[]
    this.begin(1)
  }
  begin(wave){
    this.wave=wave
    this.schedule=formations[wave-1]
    this.spawned=0
    this.elapsed=0
    this.breakTime=0
    this.banner=1.1
    if(wave>1)this.sound(wave===5?'boss':'wave')
  }
  burst(x,y,color,n=12,force=115){
    for(let i=0;i<n;i++){
      const angle=i*2.399+this.t, v=force*(.35+.65*((i*17)%31)/30)
      const life=.16+.23*((i*5)%9)/9
      this.effects.push({kind:i%4?'dot':'star',x,y,vx:v*cos(angle),vy:v*sin(angle)-30,
        color:i%3?color:'#fff9db',ttl:life,life})
    }
  }
  rays(x,y,color,n=8,force=240,dir=0,width=PI){
    for(let i=0;i<n;i++){
      const angle=dir+sin(i*7.78+this.t*31)*width,v=force*(.4+.6*((i*5+1)%11)/10)
      const life=.09+.18*((i*17)%19)/19
      this.effects.push({kind:'ray',x,y,vx:v*cos(angle),vy:v*sin(angle),
        color:i%4?color:'#fffaff',ttl:life,life})
    }
  }
  label(x,y,value,color){
    x=clamp(x,54,586)
    y=clamp(y,65,285)
    // Keep popups legible when a piercing attack wipes out a whole formation.
    const near=this.effects.filter(f=>f.kind==='text'&&abs(f.x-x)<(f.value.length+value.length)*4.5+4)
    for(const offset of [0,-15,15,-30,30,-45,45,60,-60]){
      const line=y+offset
      if(line>=65&&line<=285&&near.every(f=>abs(f.y-line)>=13)){y=line;break}
    }
    this.effects.push({kind:'text',x,y,value,color,vx:0,vy:-29,ttl:.66,life:.66})
  }
  ring(x,y,color,r=24,life=.26,kind='ring'){
    this.effects.push({kind,x,y,color,r,ttl:life,life,vx:0,vy:0})
  }
  spawn(type,side){
    const [hp,r,points]=foes[type],id=++this.serial
    let x=320+side*(320+r),y=72+(id*61)%120
    if(type==='slime')y=floor-r
    if(type==='golem')y=floor-27
    if(type==='lancer')y=clamp(this.hero.y-36,68,floor-21)
    if(type==='boss'){x=320;y=-52}
    if(type==='orb')y=72+(id*47)%96
    const e={type,id,side,x,y,r,points,hp,maxHp:hp,t:0,facing:-side,vx:-side*124,vy:0,
      flash:0,charge:0,attack:0,delay:({orb:1.6,boss:1.75,golem:1.94,lancer:1.08})[type]||.99,base:y}
    this.enemies.push(e)
    return e
  }
  player(dt,input){
    const h=this.hero
    const lastVy=h.vy
    for(const k of ['cd','inv','buffer','coyote','power','mag','beam','fireBuffer'])h[k]=decay(h[k],dt)
    h.recoil=decay(h.recoil,dt*14)
    h.land=decay(h.land,dt*7.5)
    h.flash=decay(h.flash,dt*10)
    const axis=(+!!input.right)-(+!!input.left)
    h.vx=approach(h.vx,axis*248,dt*(axis?2220:2530))
    const oldX=h.x
    h.x=clamp(h.x+dt*h.vx,17,W-17)
    if(h.x===oldX)h.vx=0
    if(h.grounded){
      h.coyote=.09
      h.walk+=abs(h.x-oldX)*2*PI/84
    }
    if(input.jump)h.buffer=.12
    if(h.buffer>0 && (h.coyote>0||h.jumps>0)){
      const second=h.coyote===0
      if(second)h.jumps--
      h.vy=second?-456:-491
      h.coyote=h.buffer=h.land=0
      this.sound(second?'double':'jump')
      this.burst(h.x,h.y,second?'#70fff6':'#e9d7ff',second?12:6,95)
      this.ring(h.x,h.y,second?'#95fff9':'#fff5b1',second?42:26,.21,'step')
      if(second)this.rays(h.x,h.y-4,'#adf8ff',13,240,PI/2,1.4)
    }
    const oldY=h.y
    h.vy=Math.min(h.vy+dt*1140,590)
    h.y+=dt*h.vy
    if(h.y<98){h.y=98;h.vy=Math.max(0,h.vy)}
    const landed=h.grounded
    h.grounded=false
    if(h.vy>=0)for(const [x,y,w] of ledges){
      if(h.x<x-5||h.x>x+w+5||oldY>y||h.y<y)continue
      if(!landed && h.vy>125){
        h.land=clamp(h.vy/415,.35,1)
        this.sound('land')
        this.burst(h.x,h.y-2,'#ffdfab',8,72)
        this.ring(h.x,h.y,'#9afff6',27,.17,'step')
      }
      h.y=y;h.vy=0;h.grounded=true;h.jumps=1
    }
    // Short, damped secondary motion driven by changes in vertical velocity.
    h.springV-=(h.vy-lastVy)*.126
    h.springV-=(h.spring*580+24*h.springV)*dt
    h.spring=clamp(h.spring+h.springV*dt,-2.4,2.4)
    this.aim(dt,input,axis)
    this.ghostTime-=dt
    if(this.ghostTime<=0&&(!h.grounded||abs(h.vx)>185)){
      this.ghostTime=.0375
      this.ghosts.unshift({facing:h.facing,t:this.t})
      this.ghosts.length=Math.min(this.ghosts.length,3)
    }
  }
  charge(value){
    const h=this.hero
    if(h.beam>0||h.meter>=100)return
    h.meter=Math.min(100,h.meter+value)
    if(h.meter===100){
      this.sound('ready')
      this.label(h.x,h.y-92,'BEAM READY','#7afffa')
    }
  }
  cancelFire(){
    this.hero.fireBuffer=0
    this.hero.wasHeld=false
  }
  trigger(input){
    const h=this.hero
    const firing=!!(input.fire&&input.aim)
    // A new press can follow a release without an idle tick between them.
    // Only manual fire needs buffering. Assist rechecks its target every tick.
    if(firing&&!input.auto&&(input.firePressed||!h.wasHeld)&&!h.beam){
      h.fireBuffer=.12
      h.lastAim={...input.aim}
    }
    h.wasHeld=firing
    return firing
  }
  aim(dt,input,axis){
    const h=this.hero
    if(input.beam&&h.meter===100&&!h.beam){
      h.beam=BEAM_TIME;h.meter=0;h.recoil=.72
      this.sound('beam')
      this.kick=.18
      this.ring(h.x,h.y-grip,'#6efffc',90,.32)
      h.beamTick=0
    }
    const firing=this.trigger(input)
    let target=h.fireBuffer&&!h.beam&&(!firing||input.auto)?h.lastAim:input.aim
    // A button-only beam can acquire a target. A held touch always takes priority.
    if(h.beam&&!target){
      let nearest=Infinity
      for(const e of this.enemies){
        if(e.x<0||e.x>W||e.y<0)continue
        const d=hypot(e.x-h.x,e.y-h.y+grip)
        if(d<nearest){nearest=d;target=e}
      }
    }
    const dx=target?target.x-h.x:0,dy=target?target.y-h.y+grip:0
    if(target&&hypot(dx,dy)>2){
      h.angle=atan2(dy,dx)
      if(abs(dx)>.04)h.facing=Math.sign(dx)
    }else if(!target&&axis&&!h.beam){
      h.facing=axis;h.angle=axis===1?0:PI
    }
    const trajectory=tip=>target&&dx*(target.x-tip.x)+dy*(target.y-tip.y)>0?
      atan2(target.y-tip.y,target.x-tip.x):h.angle
    this.laser=null
    if(h.beam>0){
      h.recoil=.58+.09*sin(this.t*61)
      const tip=muzzle(h),a=trajectory(tip)
      const thickness=Math.min(1,h.beam*6,.22+(BEAM_TIME-h.beam)*10)
      this.laser={...tip,angle:a,r:16*thickness,ex:tip.x+800*cos(a),ey:tip.y+800*sin(a)}
      h.beamTick-=dt;h.fireBuffer=0
      return
    }
    if(!(firing||h.fireBuffer)||h.cd>0)return
    h.fireBuffer=0
    const power=h.power>0,mag=!h.mag
    h.rounds++
    const echo=!mag&&h.rounds%5===0
    const mode=mag?'magnum':echo?'echo':'star'
    this.sound(mode==='star'?'shot':mode)
    h.cd=mag?.105:power?.055:.065
    h.recoil=mag?1.85:echo?1:.76
    h.flash=1;h.blast=mode
    if(mag){
      h.mag=MAG_TIME;h.springV+=14
      this.kick=.14
    }
    const tip=muzzle(h),a=trajectory(tip)
    const spawnShot=(type,angle,damage,speed,delay=0,layer=0)=>{
      this.bolts.push({type,delay,age:0,layer,damage,x:tip.x,y:tip.y,sx:tip.x,sy:tip.y,
        fromX:h.x,fromY:h.y-grip,angle,vx:cos(angle)*speed,vy:sin(angle)*speed,
        power,hit:type==='echo'?new Set():null})
    }
    if(mag){
      spawnShot(mode,a,14,980)
      this.ring(tip.x,tip.y,'#ffee8e',30,.17)
    }else if(echo){
      // All three blades retrace the original path, even if the gun has since turned.
      for(let i=0;i<3;i++)spawnShot(mode,a,i===0?4:1,505,i*.068,i)
    }else spawnShot('star',a,1,702)
    if(power)for(const offset of [-.15,.15])spawnShot('star',a+offset,1,684)
    this.rays(tip.x,tip.y,colors[mode],mag?14:echo?6:2,mag?340:157,a,mag?1.3:.85)
  }
  enemyFire(e,a,speed=115,r=5){
    this.bullets.push({x:e.x,y:e.y+6,vx:speed*cos(a),vy:speed*sin(a),r})
  }
  enemy(e,dt){
    const h=this.hero, rank=this.wave
    const dx=h.x-e.x,dy=h.y-36-e.y, d=hypot(dx,dy)||1
    e.t+=dt;e.delay-=dt
    e.flash=decay(e.flash,dt*16)
    e.facing=dx<0?-1:1
    const t=e.t
    if(e.type==='slime'){
      const rest=e.y>=floor-e.r
      e.charge=rest?clamp(1-e.delay/.32,0,1):0
      if(rest && e.delay<=0){
        e.vy=-(abs(dx)<170?340:224)
        e.vx=e.facing*(97+rank*10)
        e.delay=1.05+(e.id%3)*.19
      }
      if(rest&&e.vy>=0)e.vx=approach(e.vx,e.facing*(46+rank*7),dt*300)
      e.vy+=dt*704
      e.y+=e.vy*dt;e.x+=e.vx*dt
      if(e.y>=floor-e.r){e.y=floor-e.r;e.vy=0}
      if(e.t>.42)e.x=clamp(e.x,12,628)
    }
    if(e.type==='bat'){
      if(e.delay>0){
        e.x-=e.side*dt*141
        e.y=e.base+sin(t*4)*14
      }else{
        const spd=58+rank*10+sin(t*5)*22
        e.vx=approach(e.vx,dx/d*spd+sin(t*3+e.id)*27,dt*170)
        e.vy=approach(e.vy,dy/d*spd+cos(t*4+e.id)*30,dt*170)
        e.x+=dt*e.vx;e.y+=dt*e.vy
      }
    }
    if(e.type==='orb'){
      e.x=approach(e.x,320+e.side*(148+sin(t*1.4+e.id)*58),dt*116)
      e.y=e.base+sin(t*2)*17
      e.charge=clamp(1-e.delay/.64,0,1)
      if(e.delay<=0){
        const a=atan2(dy-6,dx)
        this.enemyFire(e,a,110+rank*8)
        if(rank>=4)for(const offset of [-.36,.36])this.enemyFire(e,a+offset,96,4)
        this.sound('enemy')
        e.delay=2.57-rank*.19
      }
    }
    if(e.type==='lancer'){
      e.facing=-e.side
      if(e.delay>0){
        e.vx=0
        e.x=approach(e.x,320+e.side*289,dt*164)
        e.charge=clamp(1-e.delay/.86,0,1)
      }else{
        if(!e.attack){
          e.attack=1
          this.sound('rush')
          this.ring(e.x,e.y,'#ffab69',26)
        }
        e.charge=0
        e.vx=-e.side*(320+rank*13)
        e.x+=e.vx*dt
        if(e.side*(e.x-320)<-360)e.hp=0
      }
    }
    if(e.type==='golem'){
      e.charge=clamp(1-e.delay/.82,0,1)
      e.vx=e.charge||abs(dx)<49?0:e.facing*54
      e.x+=e.vx*dt
      if(e.delay<=0){
        const a=atan2(dy-3,dx)
        for(const offset of [-.29,0,.29])this.enemyFire(e,a+offset,138,6)
        this.sound('enemy')
        this.ring(e.x,e.y+2,'#ffc767',30)
        e.delay=1.98
      }
    }
    if(e.type==='boss'){
      const mad=e.hp<=e.maxHp/2
      const k=Math.max(0,t-1.12)
      e.x=320+sin(k*.77)*210
      e.y=approach(e.y,104+sin(k*2)*27,dt*120)
      e.charge=clamp(1-e.delay/.67,0,1)
      if(e.delay<=0){
        const a=atan2(dy-6,dx)
        if(e.attack%3===0){
          const n=mad?3:2
          for(let i=-n;i<=n;i++)this.enemyFire(e,a+i*.29,mad?159:135)
        }else if(e.attack%3===1){
          const gap=mad?83:111
          for(let i=-5;i<=5;i++){
            const x=h.x+i*gap
            if(x>4&&x<636)this.warnings.push({x,ttl:.95+abs(i)*.10})
          }
        }else{
          const n=mad?18:13
          for(let j=0;j<n;j++)this.enemyFire(e,t+j*2*PI/n,96)
          this.spawn(mad?'lancer':'bat',e.x>320?-1:1)
        }
        this.sound('enemy')
        e.attack++
        e.delay=mad?1.09:1.42
      }
    }
    if(touchesHero(e.x,e.y,e.r,h) && e.x>0 && e.x<W)this.hurt()
  }
  hurt(){
    const h=this.hero
    if(h.inv>0||this.outcome||h.beam>BEAM_TIME-.25)return
    h.inv=1.48;h.hp--;this.combo=0
    if(!h.hp){
      // Stop on the exact final frame. The coda has its own clock.
      this.outcome='lose'
      h.beam=h.flash=h.fireBuffer=0
      this.laser=null
      this.bolts=[];this.effects=[];this.warnings=[]
      this.kick=this.shake=this.red=this.freeze=this.banner=0
      return
    }
    this.red=.27;this.shake=.19
    this.sound('hurt')
    this.ring(h.x,h.y-39,'#ff9a95',40)
    this.burst(h.x,h.y-39,'#ff486a',16,135)
  }
  defeat(e){
    const h=this.hero,boss=e.type==='boss'
    this.charge(4);this.kills++;this.combo++;this.streak=2.75
    this.bestCombo=Math.max(this.bestCombo,this.combo)
    const points=e.points*Math.min(5,1+Math.floor((this.combo-1)/3))
    this.score+=points
    this.label(e.x,e.y-14,'+'+points,'#fff48f')
    this.sound('kill')
    if(e.type==='golem'||boss){
      this.freeze=Math.max(this.freeze,boss?.095:.03)
      this.shake=Math.max(this.shake,boss?.32:.13)
      this.rays(e.x,e.y,'#ffbc53',boss?46:19,boss?480:300)
      this.ring(e.x,e.y,'#ff8663',boss?115:52,.32,'blast')
    }
    this.burst(e.x,e.y,'#ffcb46',boss?50:16,boss?215:117)
    this.ring(e.x,e.y,'#ffeb90',boss?100:32)
    if(boss){
      this.outcome='win'
      this.score+=500*h.hp
      this.bullets=[];this.warnings=[];this.enemies=[]
      return
    }
    this.items.push({x:clamp(e.x,20,620),y:e.y,vy:-86,vx:0,kind:'star',ttl:9})
    if(this.kills%19===0 && h.hp<5)this.items.push({x:clamp(e.x,26,586),y:e.y,vy:-140,vx:44,kind:'heart',ttl:10})
  }
  pickup(g,dt){
    const h=this.hero
    const dx=h.x-g.x,dy=h.y-20-g.y,d=hypot(dx,dy)
    if(d<27){
      if(g.kind==='heart'){
        h.hp=Math.min(5,h.hp+1)
        this.sound('heal')
        this.label(h.x,h.y-90,'+1 HP','#ff9abd')
      }else{
        this.score+=30;this.charge(3)
        if(++h.stars>=5){
          h.stars=0;h.power=6.5
          this.label(h.x,h.y-90,'BURST!','#ffeb52')
          this.ring(h.x,h.y-20,'#fff28c',60)
          this.sound('power')
        }
      }
      this.burst(g.x,g.y,'#fff899',7,74)
      return false
    }
    if(d<68||g.attract){
      g.attract=true
      g.x+=dx/d*dt*290;g.y+=dy/d*dt*290
    }else{
      g.x+=g.vx*dt;g.vx*=1-2*dt
      g.vy+=384*dt;g.y+=g.vy*dt
      if(g.y>floor-12){g.y=floor-12;g.vy=g.vy>80?g.vy*-.29:0}
    }
    g.ttl-=dt
    return g.ttl>0
  }
  strike(e,damage,type,angle){
    if(this.outcome||e.hp<=0)return
    if(e.type==='boss'&&type==='beam')damage*=.84
    e.hp=Math.max(0,e.hp-damage);e.flash=1
    if(type!=='beam')this.charge(damage*.93)
    const x=e.x-cos(angle)*e.r*.72,y=e.y-sin(angle)*e.r*.72
    this.rays(x,y,colors[type],type==='star'?4:7,188,angle+PI,.88)
    if(e.hp<=0)this.defeat(e)
    else this.sound('hit')
  }
  magnumHit(x,y,primary,a){
    this.freeze=Math.max(this.freeze,.033)
    this.shake=Math.max(this.shake,.15)
    this.ring(x,y,'#ff952d',57,.28,'blast')
    this.rays(x,y,'#ffab36',23,355)
    this.burst(x,y,'#ff62af',10,135)
    for(const e of this.enemies){
      if(e!==primary && e.x>0 && e.x<W && hypot(e.x-x,e.y-y)<e.r+49)this.strike(e,6,'magnum',a)
    }
    this.bullets=this.bullets.filter(b=>hypot(b.x-x,b.y-y)>52)
  }
  projectiles(dt){
    const h=this.hero,l=this.laser
    if(l){
      const aligned=b=>distToLine(b.x,b.y,l.x,l.y,l.ex,l.ey)<l.r+b.r||
        distToLine(b.x,b.y,h.x,h.y-grip,l.x,l.y)<b.r+l.r
      this.bullets=this.bullets.filter(b=>{
        if(!aligned(b))return true
        this.rays(b.x,b.y,'#ffe5ef',7,157)
        this.score+=10
        return false
      })
      if(h.beamTick<=0){
        h.beamTick+=1/15
        this.rays(l.x,l.y,'#b6fff8',6,287,l.angle,1.95)
        for(const e of this.enemies){
          if(e.x>0&&e.x<W&&e.y>0&&aligned(e))this.strike(e,6,'beam',l.angle)
        }
      }
    }
    this.bolts=this.bolts.filter(b=>{
      if(this.outcome)return false
      const travel=dt-b.delay
      b.delay=decay(b.delay,dt)
      if(travel<=0)return true
      const x0=b.fromX??b.x,y0=b.fromY??b.y
      b.fromX=b.fromY=null
      b.age+=travel;b.x+=travel*b.vx;b.y+=travel*b.vy
      const slash=b.type==='echo',heavy=b.type==='magnum'
      const size=slash?Math.min(30,13+b.age*140)-b.layer*4:heavy?9:4
      const touches=e=>distToLine(e.x,e.y,x0,y0,b.x,b.y)<e.r+size
      for(const e of this.enemies){
        if(e.hp<=0||e.x<0||e.x>W||e.y<0||b.hit?.has(e.id)||!touches(e))continue
        this.strike(e,b.damage,b.type,b.angle)
        if(heavy)this.magnumHit(e.x,e.y,e,b.angle)
        if(!slash)return false
        b.hit.add(e.id)
      }
      if(slash&&!b.layer){
        this.bullets=this.bullets.filter(s=>{
          if(!touches(s))return true
          this.burst(s.x,s.y,'#b5fff2',4,86)
          return false
        })
      }
      return b.x>-36&&b.x<W+36&&b.y>-36&&b.y<H+36
    })
  }
  tick(dt,input={}){
    if(this.outcome==='lose'){
      this.lossTime=Math.min(LOSS_TIME,this.lossTime+dt)
      return
    }
    // Capture short gestures even while a strong impact briefly holds the frame.
    if(this.freeze>0){
      this.freeze=decay(this.freeze,dt)
      if(input.jump)this.hero.buffer=.12
      if(input.beam)this.queuedBeam={aim:input.aim&&{...input.aim}}
      this.trigger(input)
      return
    }
    this.t+=dt
    this.red=decay(this.red,dt)
    this.shake=decay(this.shake,dt)
    this.kick=decay(this.kick,dt)
    this.ghosts=this.ghosts.filter(p=>this.t-p.t<.13)
    this.effects=this.effects.filter(f=>{
      f.ttl-=dt;f.x+=dt*f.vx;f.y+=dt*f.vy
      if(f.kind==='dot'||f.kind==='star')f.vy+=dt*223
      return f.ttl>0
    })
    if(this.effects.length>480)this.effects.splice(0,this.effects.length-480)
    if(this.outcome)return
    this.elapsed+=dt
    this.banner=decay(this.banner,dt)
    this.streak=decay(this.streak,dt)
    if(this.streak===0)this.combo=0
    this.player(dt,this.queuedBeam?{...input,beam:true,aim:input.aim??this.queuedBeam.aim}:input)
    this.queuedBeam=null
    while(this.spawned<this.schedule.length&&this.schedule[this.spawned].at<=this.elapsed){
      const s=this.schedule[this.spawned++]
      this.spawn(s.type,s.side)
    }
    const h=this.hero
    this.projectiles(dt)
    if(this.outcome)return
    this.enemies=this.enemies.filter(e=>e.hp>0)
    for(const e of this.enemies){
      this.enemy(e,dt)
      if(this.outcome)return
    }
    this.warnings=this.warnings.filter(w=>{
      w.ttl-=dt
      if(w.ttl>0)return true
      this.bullets.push({x:w.x,y:0,vx:0,vy:301,r:7})
      return false
    })
    this.bullets=this.bullets.filter(b=>{
      b.x+=dt*b.vx;b.y+=dt*b.vy
      if(touchesHero(b.x,b.y,b.r,h)){
        this.hurt()
        return false
      }
      return b.x>-10&&b.x<W+10&&b.y>-10&&b.y<H+10
    })
    if(this.outcome)return
    this.items=this.items.filter(g=>this.pickup(g,dt))
    if(this.spawned===this.schedule.length&&!this.enemies.length){
      if(!this.breakTime){
        this.breakTime=1.55;this.banner=1.05;this.bullets=[]
        if(!h.beam)this.charge(10)
      }
      this.breakTime=decay(this.breakTime,dt)
      if(!this.breakTime)this.begin(this.wave+1)
    }
  }
}
