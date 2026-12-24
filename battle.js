import {muzzle} from './witch.js'

export const W=640, H=360, floor=303
export const ledges=[[0,floor,W],[58,218,144],[438,218,144],[248,137,144]]
export const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))
const {sin,cos,atan2,hypot,abs,PI}=Math
const decay=(x,dt)=>Math.max(0,x-dt)
const approach=(a,b,s)=>a+clamp(b-a,-s,s)
const foes={bat:[2,12,100],slime:[4,14,160],orb:[6,16,240],boss:[155,36,5000]}
// Relative delays. Uppercase enters from the right, lowercase from the left.
const formations=[
  'bB s B b S bB sB',
  'oS B bS O bs B oB sB',
  'bOB Ss bB o SB ob B sS bO bB',
  'oO bS Bs bB sO bo BS ob bB oB Ss bOB',
  'K'
].map((s,i)=>s.split(' ').flatMap((pair,k)=>[...pair].map((id,j)=>({
  at:k*[1.82,1.74,1.55,1.48,1][i]+j*.31,
  type:({s:'slime',b:'bat',o:'orb',k:'boss'})[id.toLowerCase()],side:id===id.toUpperCase()?1:-1
}))))
function distToLine(x,y,x0,y0,x1,y1){
  const dx=x1-x0,dy=y1-y0
  const t=clamp(((x-x0)*dx+(y-y0)*dy)/(dx*dx+dy*dy||1),0,1)
  return hypot(x0+t*dx-x,y0+t*dy-y)
}

export class Battle{
  constructor(sound=()=>{}){
    this.sound=sound
    this.t=this.score=this.kills=this.serial=this.combo=this.streak=this.bestCombo=this.shake=this.red=0
    this.outcome=''
    this.hero={x:320,y:floor,vx:0,vy:0,walk:0,jumps:1,grounded:true,coyote:.09,buffer:0,
      angle:-.25,facing:1,cd:0,recoil:0,hp:5,inv:0,power:0,stars:0}
    this.enemies=[];this.bolts=[];this.bullets=[];this.items=[];this.effects=[];this.warnings=[]
    this.begin(1)
  }
  begin(wave){
    this.wave=wave
    this.schedule=formations[wave-1]
    this.spawned=0
    this.elapsed=0
    this.breakTime=0
    this.banner=1.4
    if(wave>1)this.sound(wave===5?'boss':'wave')
  }
  burst(x,y,color,n=12,force=115){
    for(let i=0;i<n;i++){
      const angle=i*2.399+this.t, v=force*(.35+.65*((i*17)%31)/30)
      const life=.2+.24*((i*5)%9)/9
      this.effects.push({kind:i%4?'dot':'star',x,y,vx:v*cos(angle),vy:v*sin(angle)-30,
        color:i%3?color:'#fff9db',ttl:life,life})
    }
  }
  label(x,y,value,color){
    this.effects.push({kind:'text',x:clamp(x,42,598),y:Math.max(y,65),value,color,vx:0,vy:-29,ttl:.72,life:.72})
  }
  ring(x,y,color,r=24,life=.26){
    this.effects.push({kind:'ring',x,y,color,r,ttl:life,life,vx:0,vy:0})
  }
  spawn(type,side){
    const [hp,r,points]=foes[type],id=++this.serial
    let x=320+side*(320+r),y=72+(id*61)%120
    if(type==='slime')y=floor-r
    if(type==='boss'){x=320;y=-52}
    if(type==='orb')y=78+(id*47)%86
    const e={type,id,side,x,y,r,points,hp,maxHp:hp,t:0,facing:-side,vx:-side*85,vy:0,
      flash:0,charge:0,attack:0,delay:type==='orb'?2.2:type==='boss'?2.5:1.38,base:y}
    this.enemies.push(e)
    return e
  }
  player(dt,input){
    const h=this.hero
    for(const k of ['cd','inv','buffer','coyote','power'])h[k]=decay(h[k],dt)
    h.recoil=decay(h.recoil,dt*11)
    const axis=(+!!input.right)-(+!!input.left)
    h.vx=approach(h.vx,axis*203,dt*(axis?1500:1950))
    const oldX=h.x
    h.x=clamp(h.x+dt*h.vx,16,W-16)
    if(h.x===oldX)h.vx=0
    if(h.grounded){
      h.coyote=.09
      h.walk+=abs(h.x-oldX)*2*PI/48
    }
    if(input.jump)h.buffer=.12
    if(h.buffer>0 && (h.coyote>0||h.jumps>0)){
      const second=h.coyote===0
      if(second)h.jumps--
      h.vy=second?-394:-434
      h.coyote=h.buffer=0
      this.sound(second?'double':'jump')
      this.burst(h.x,h.y,second?'#70fff6':'#e9d7ff',second?12:6,70)
      if(second)this.ring(h.x,h.y,'#95fff9')
    }
    const oldY=h.y
    h.vy=Math.min(h.vy+dt*900,550)
    h.y+=dt*h.vy
    if(h.y<60){h.y=60;h.vy=Math.max(0,h.vy)}
    const landed=h.grounded
    h.grounded=false
    if(h.vy>=0)for(const [x,y,w] of ledges){
      if(h.x<x-5||h.x>x+w+5||oldY>y||h.y<y)continue
      if(!landed && h.vy>125){
        this.sound('land')
        this.burst(h.x,h.y-2,'#ffdfab',6,52)
      }
      h.y=y;h.vy=0;h.grounded=true;h.jumps=1
    }
    const target=input.aim
    const fire=input.fire&&target
    const dx=target?target.x-h.x:0,dy=target?target.y-h.y+21:0
    if(target && hypot(dx,dy)>3){
      h.angle=atan2(dy,dx)
      if(abs(dx)>.2)h.facing=Math.sign(dx)
    }else if(!target&&axis){
      h.facing=axis;h.angle=axis===1?0:PI
    }
    if(!fire||h.cd>0)return
    this.sound('shot')
    h.cd=h.power>0?.075:.092
    h.recoil=1
    const tip=muzzle(h)
    const a=dx*(target.x-tip.x)+dy*(target.y-tip.y)>0?atan2(target.y-tip.y,target.x-tip.x):h.angle
    for(const offset of h.power>0?[0,-.135,.135]:[0]){
      const speed=568
      this.bolts.push({x:tip.x,y:tip.y,fromX:h.x,fromY:h.y-21,angle:a+offset,
        vx:cos(a+offset)*speed,vy:sin(a+offset)*speed,power:h.power>0})
    }
    this.burst(tip.x,tip.y,h.power?'#ffea63':'#9effff',3,58)
  }
  enemyFire(e,a,speed=115,r=5){
    this.bullets.push({x:e.x,y:e.y+6,vx:speed*cos(a),vy:speed*sin(a),r})
  }
  enemy(e,dt){
    const h=this.hero, rank=this.wave
    const dx=h.x-e.x,dy=h.y-21-e.y, d=hypot(dx,dy)||1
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
        e.x-=e.side*dt*96
        e.y=e.base+sin(t*4)*14
      }else{
        const spd=38+rank*7+sin(t*4)*17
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
        this.enemyFire(e,a,89+rank*7)
        if(rank>=4)for(const offset of [-.36,.36])this.enemyFire(e,a+offset,96,4)
        this.sound('enemy')
        e.delay=3.3-rank*.21
      }
    }
    if(e.type==='boss'){
      const mad=e.hp<=e.maxHp/2
      const k=Math.max(0,t-1.45)
      e.x=320+sin(k*.77)*210
      e.y=approach(e.y,104+sin(k*2)*27,dt*120)
      e.charge=clamp(1-e.delay/.67,0,1)
      if(e.delay<=0){
        const a=atan2(dy-6,dx)
        if(e.attack%3===0){
          const n=mad?3:2
          for(let i=-n;i<=n;i++)this.enemyFire(e,a+i*.29,mad?136:115)
        }else if(e.attack%3===1){
          const gap=mad?83:111
          for(let i=-5;i<=5;i++){
            const x=h.x+i*gap
            if(x>4&&x<636)this.warnings.push({x,ttl:.95+abs(i)*.10})
          }
        }else{
          const n=mad?18:13
          for(let j=0;j<n;j++)this.enemyFire(e,t+j*2*PI/n,96)
          if(mad)this.spawn('bat',e.x>320?-1:1)
        }
        this.sound('enemy')
        e.attack++
        e.delay=mad?1.58:2.06
      }
    }
    if(hypot(h.x-e.x,h.y-20-e.y)<e.r+8 && e.x>0 && e.x<W)this.hurt()
  }
  hurt(){
    const h=this.hero
    if(h.inv>0||this.outcome)return
    h.inv=1.48;h.hp--;this.combo=0
    this.red=.27;this.shake=.19
    this.sound('hurt')
    this.ring(h.x,h.y-21,'#ff9a95',40)
    this.burst(h.x,h.y-21,'#ff486a',16,135)
    if(!h.hp)this.outcome='lose'
  }
  defeat(e){
    const h=this.hero,boss=e.type==='boss'
    this.kills++;this.combo++;this.streak=2.75
    this.bestCombo=Math.max(this.bestCombo,this.combo)
    const points=e.points*Math.min(5,1+Math.floor((this.combo-1)/3))
    this.score+=points
    this.label(e.x,e.y-14,'+'+points,'#fff48f')
    this.sound('kill')
    this.burst(e.x,e.y,'#ffcb46',boss?50:16,boss?215:117)
    this.ring(e.x,e.y,'#ffeb90',boss?100:32)
    if(boss){
      this.outcome='win'
      this.score+=500*h.hp
      this.bullets=[];this.warnings=[];this.enemies=[]
      return
    }
    this.items.push({x:clamp(e.x,20,620),y:e.y,vy:-86,vx:0,kind:'star',ttl:9})
    if(this.kills%13===0 && h.hp<5)this.items.push({x:clamp(e.x,26,586),y:e.y,vy:-140,vx:44,kind:'heart',ttl:10})
  }
  pickup(g,dt){
    const h=this.hero
    const dx=h.x-g.x,dy=h.y-20-g.y,d=hypot(dx,dy)
    if(d<27){
      if(g.kind==='heart'){
        h.hp=Math.min(5,h.hp+1)
        this.sound('heal')
        this.label(h.x,h.y-43,'+1 HP','#ff9abd')
      }else{
        this.score+=30
        if(++h.stars>=5){
          h.stars=0;h.power=6.5
          this.label(h.x,h.y-46,'BURST!','#ffeb52')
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
  tick(dt,input={}){
    this.t+=dt
    this.red=decay(this.red,dt)
    this.shake=decay(this.shake,dt)
    this.effects=this.effects.filter(f=>{
      f.ttl-=dt;f.x+=dt*f.vx;f.y+=dt*f.vy
      if(f.kind==='dot'||f.kind==='star')f.vy+=dt*223
      return f.ttl>0
    })
    if(this.outcome)return
    this.elapsed+=dt
    this.banner=decay(this.banner,dt)
    this.streak=decay(this.streak,dt)
    if(this.streak===0)this.combo=0
    this.player(dt,input)
    while(this.spawned<this.schedule.length&&this.schedule[this.spawned].at<=this.elapsed){
      const s=this.schedule[this.spawned++]
      this.spawn(s.type,s.side)
    }
    const h=this.hero
    this.bolts=this.bolts.filter(b=>{
      const x0=b.fromX??b.x, y0=b.fromY??b.y
      b.fromX=b.fromY=null
      b.x+=dt*b.vx;b.y+=dt*b.vy
      for(const e of this.enemies){
        if(e.hp<=0||e.x<0||e.x>W||e.y<0||distToLine(e.x,e.y,x0,y0,b.x,b.y)>e.r+4)continue
        e.hp--;e.flash=1
        this.burst(b.x,b.y,b.power?'#ffde4d':'#37ffff',4,89)
        if(!e.hp)this.defeat(e)
        else this.sound('hit')
        return false
      }
      return b.x>-10&&b.x<W+10&&b.y>-10&&b.y<H+10
    })
    if(this.outcome)return
    this.enemies=this.enemies.filter(e=>e.hp>0)
    for(const e of this.enemies)this.enemy(e,dt)
    this.warnings=this.warnings.filter(w=>{
      w.ttl-=dt
      if(w.ttl>0)return true
      this.bullets.push({x:w.x,y:0,vx:0,vy:275,r:7})
      return false
    })
    this.bullets=this.bullets.filter(b=>{
      b.x+=dt*b.vx;b.y+=dt*b.vy
      if(hypot(h.x-b.x,h.y-20-b.y)<9+b.r){
        this.hurt()
        return false
      }
      return b.x>-10&&b.x<W+10&&b.y>-10&&b.y<H+10
    })
    if(this.outcome)return
    this.items=this.items.filter(g=>this.pickup(g,dt))
    if(this.spawned===this.schedule.length&&!this.enemies.length){
      if(!this.breakTime){
        this.breakTime=2.5;this.banner=1.4;this.bullets=[]
        this.label(h.x,h.y-43,'CLEAR!','#95fffc')
      }
      this.breakTime=decay(this.breakTime,dt)
      if(!this.breakTime)this.begin(this.wave+1)
    }
  }
}
