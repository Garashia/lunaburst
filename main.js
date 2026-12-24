import {Battle,W,H,clamp,BEAM_TIME,LOSS_TIME} from './battle.js?v=4'
import {Music} from './music.js?v=3'
import {render,preview} from './scene.js?v=4'
import {drawLogo} from './logo.js?v=3'
import {TouchAssist,slide} from './touch.js?v=4'

const $=id=>document.getElementById(id)
const screen=$('screen'), ctx=screen.getContext('2d',{alpha:false})
ctx.scale(2,2)
ctx.imageSmoothingEnabled=false
const demo=$('demo').getContext('2d')
const music=new Music()
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
let mode='title',game,input,lastTime,accum=0,winTime=0
// Allow one nanosecond of rounding error at tick and pointer boundaries.
const fixed=1/120, epsilon=1e-9
const keys=new Set(), contacts=new Map()
const firePresses=new Set(), jumps=new Set(), beams=new Set()
const controls=['left','right','jump','beam'].map($)
const assist=new TouchAssist()
let assisted=read('assist')!=='0'
let hover=null,helpStart=0,prevDemo=0
const jumpKeys=['Space','ArrowUp','KeyW']
const gameKeys=[...jumpKeys,'ArrowLeft','ArrowRight','KeyA','KeyD']
function read(key){try{return localStorage.getItem('lunaburst.'+key)}catch{return null}}
function write(key,v){try{localStorage.setItem('lunaburst.'+key,v)}catch{}}
let highScore=Number(read('best'))||0
const score=v=>String(v).padStart(6,'0')
$('best').textContent=score(highScore)
const isMobile=()=>document.body.classList.contains('mobile')
document.body.classList.toggle('mobile',matchMedia('(any-pointer: coarse)').matches||navigator.maxTouchPoints>0)
function syncAssist(){
  const el=$('assist')
  el.setAttribute('aria-pressed',assisted)
  el.querySelector('b').textContent=assisted?'ON':'OFF'
  $('aimHint').textContent=assisted?'移動中は自動射撃　狙うときは画面を長押し':'狙う場所を長押しして連射！'
}
syncAssist()
$('assist').onclick=()=>{
  assisted=!assisted
  write('assist',+assisted)
  syncAssist()
  music.fx('select')
}
drawLogo($('logo'))
$('smallLogo').getContext('2d').drawImage($('logo'),0,0)
for(let i=0;i<28;i++){
  const el=document.createElement('i')
  const size=(i%7===0?1.3:.45)+(i%9)*.07
  el.style.cssText='left:'+((i*17.791)%100)+'%;top:'+((i*31.37)%95)+'%;--s:'+(i%3?'#ffffec':'#73feff')+';width:'+size+'vw;height:'+size+'vw;animation-delay:-'+((i*.79)%5)+'s'
  $('sparkles').append(el)
}
function setAudio(value){
  music.enable(value)
  $('sound').setAttribute('aria-pressed',value)
  write('sound',+value)
}
setAudio(read('sound')!=='0')
function unlock(e){
  if(e.pointerType==='touch')document.body.classList.add('mobile')
  if(!music.ctx||music.ctx.state!=='running')music.unlock()
}
window.addEventListener('pointerdown',unlock,true)
window.addEventListener('keydown',unlock,true)
$('sound').onclick=()=>{
  setAudio(!music.enabled)
  if(music.enabled){music.unlock();music.fx('select')}
}
const full=$('expand'), root=document.documentElement
if(!(root.requestFullscreen||root.webkitRequestFullscreen))full.hidden=true
full.onclick=async()=>{
  try{
    if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document)
    else await (root.requestFullscreen||root.webkitRequestFullscreen).call(root)
  }catch{full.hidden=true}
}
function resetControls(){
  contacts.clear()
  firePresses.clear()
  jumps.clear()
  beams.clear()
  game?.cancelFire()
  assist.reset()
  keys.clear()
  hover=null
  input={}
  for(const button of controls)button.classList.remove('down')
}
function wake(){
  lastTime=performance.now()
  accum=0
  music.pause(false)
  if(document.activeElement?.tagName==='BUTTON')document.activeElement.blur()
}
function setMode(name){
  mode=name
  resetControls()
  $('title').hidden=name!=='title'
  $('arena').hidden=name==='title'
  $('dialog').hidden=name==='play'||name==='title'||name==='ending'
  $('dialog').classList.toggle('lost',name==='result'&&game.outcome==='lose')
  $('pause').hidden=name!=='play'
  $('help').hidden=true
  document.body.classList.toggle('playing',name!=='title')
  $('pad').hidden=name!=='play'
  $('portraitGuide').hidden=name!=='play'
  $('assist').hidden=name!=='pause'||!isMobile()
  $('notice').hidden=true
  $('tools').hidden=name==='ending'
  $('result').hidden=$('retry').hidden=name!=='result'
  $('resume').hidden=$('info').hidden=name!=='pause'
  if(name==='play'||name==='title')wake()
}
function start(){
  setMode('play')
  game=new Battle(name=>{
    if(name==='boss')music.track('boss')
    music.fx(name)
  })
  music.track('game');music.fx('start')
  $('notice').textContent=isMobile()?$('aimHint').textContent:'← → 移動　 SPACE ジャンプ　 長押しで連射'
  $('notice').hidden=false
  updateBeam()
  render(ctx,game,input)
}
function pause(){
  if(mode!=='play')return
  setMode('pause')
  music.pause(true)
  $('caption').textContent='PAUSE'
  $('resume').focus({preventScroll:true})
}
function resume(){
  if(mode==='pause'&&$('help').hidden)setMode('play')
}
function finish(){
  setMode('ending')
  winTime=.94
  music.track('silent')
  music.fx(game.outcome)
  const win=game.outcome==='win'
  $('caption').textContent=win?'ALL CLEAR!':'GAME OVER'
  $('result').innerHTML='SCORE　<b>'+score(game.score)+'</b><br>WAVE　<b>'+game.wave+'/5</b>　 BEST CHAIN　<b>'+game.bestCombo+'</b>'
  if(game.score>highScore){
    highScore=game.score;write('best',highScore)
    $('best').textContent=score(highScore)
    $('result').innerHTML+='<br><em>NEW HI-SCORE!</em>'
  }
}
function help(){
  helpStart=performance.now()
  $('help').hidden=false
  $('back').focus({preventScroll:true})
  music.fx('select')
}
function dismiss(){
  $('help').hidden=true
  music.fx('select')
  $(mode==='pause'?'info':'how').focus({preventScroll:true})
}
$('start').onclick=$('retry').onclick=start
$('pause').onclick=pause
$('resume').onclick=resume
$('home').onclick=()=>{setMode('title');music.track('menu');music.fx('select')}
$('info').onclick=$('how').onclick=help
$('back').onclick=dismiss
window.addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)pause()
  music.pause(document.hidden||mode==='pause')
})
// Browser chrome can resize the viewport while both thumbs are held down.
window.addEventListener('orientationchange',resetControls)
window.addEventListener('keydown',e=>{
  const key=e.code
  if(e.ctrlKey||e.metaKey||e.altKey)return
  if(key==='Escape'||key==='KeyP'){
    if(e.repeat)return
    if(!$('help').hidden)dismiss()
    else if(mode==='pause')resume()
    else pause()
    return
  }
  if(!$('help').hidden)return
  if(mode!=='play'){
    if((key==='Enter'||key==='Space')&&!e.repeat&&e.target.tagName!=='BUTTON'){
      e.preventDefault()
      if(mode==='title'||mode==='result')start()
      else resume()
    }
    return
  }
  if(['KeyE','ShiftLeft','ShiftRight'].includes(key)){
    if(!e.repeat)beams.add(key)
    e.preventDefault()
    return
  }
  if(!gameKeys.includes(key))return
  e.preventDefault()
  keys.add(key)
  if(jumpKeys.includes(key)&&!e.repeat)jumps.add(key)
})
window.addEventListener('keyup',e=>keys.delete(e.code))

// Contacts retain their role after dragging off the original control.
function point(e){
  const r=screen.getBoundingClientRect()
  return {x:clamp((e.clientX-r.left)*W/r.width,0,W),y:clamp((e.clientY-r.top)*H/r.height,0,H)}
}
function beginContact(e){
  if(mode!=='play')return
  if(e.button===2&&e.currentTarget===screen){
    beams.add(e.pointerId)
    hover=point(e)
    e.preventDefault()
    return
  }
  if(e.button!==0)return
  e.preventDefault()
  const el=e.currentTarget
  el.setPointerCapture(e.pointerId)
  const role=el===screen?'aim':el.id
  const p={role,y0:e.clientY,x0:e.clientX,touch:e.pointerType==='touch'}
  if(p.touch)hover=null
  if(role==='beam'){
    beams.add(p)
    hover=null
  }
  if(role==='aim'){
    p.target=point(e)
    p.since=e.timeStamp??lastTime
    firePresses.add(p)
    hover=null
  }else if(role==='jump')jumps.add(p)
  contacts.set(e.pointerId,p)
}
function moveContact(e){
  if(mode!=='play')return
  const p=contacts.get(e.pointerId)
  // A second mouse button changes pointer state without a new pointerdown.
  if(e.button===2&&(e.buttons&2)&&e.currentTarget===screen)beams.add(e.pointerId)
  if(p?.role==='beam'&&Math.hypot(e.clientY-p.y0,e.clientX-p.x0)>16){
    p.role='aim'
    p.since=e.timeStamp??lastTime
  }
  if(p?.role==='aim')p.target=point(e)
  else if(p&&(p.role==='left'||p.role==='right')){
    const bounds=$('move').getBoundingClientRect()
    if(slide(p,e.clientX,e.clientY,bounds.left+bounds.width*.5))jumps.add(p)
  }else if(!p&&e.pointerType==='mouse'&&e.target===screen)hover=point(e)
}
function endContact(e){
  if(!contacts.has(e.pointerId))return
  const p=contacts.get(e.pointerId)
  if(e.type==='pointerup'&&e.pointerType==='mouse'&&p.role==='aim')hover=point(e)
  if(e.type!=='pointerup'){
    firePresses.delete(p)
    jumps.delete(p)
    beams.delete(p)
    if(input.fireSource===p)game.cancelFire()
  }
  contacts.delete(e.pointerId)
}
for(const el of [screen,...controls]){
  el.onpointerdown=beginContact
  el.onpointermove=moveContact
  el.onpointerup=el.onpointercancel=el.onlostpointercapture=endContact
  el.oncontextmenu=e=>e.preventDefault()
}
$('beam').onclick=e=>{if(e.detail===0&&mode==='play')beams.add('click')}
screen.onpointerleave=()=>{hover=null}
let display=''
function updateBeam(){
  const h=game.hero,active=h.beam>0,ready=h.meter>=100
  music.beam(active&&mode==='play')
  const pct=active?Math.ceil(100*h.beam/BEAM_TIME):Math.floor(h.meter)
  const status=ready?'READY':active?'FIRE':pct+'%'
  const id=status+pct
  if(display===id)return
  display=id
  const bar=$('beam')
  bar.classList.toggle('ready',ready)
  bar.classList.toggle('active',active)
  bar.setAttribute('aria-disabled',!ready)
  bar.style.setProperty('--charge',pct+'%')
  $('amount').textContent=status
}
function poll(){
  const touches=[...contacts.values()]
  const held=k=>touches.some(p=>p.role===k)
  const aim=touches.findLast(p=>p.role==='aim')
  const moving=touches.some(p=>p.touch&&(p.role==='left'||p.role==='right'||p.role==='jump'))
  for(const el of controls)el.classList.toggle('down',held(el.id))
  return {aim,moving,canAssist:assisted&&isMobile(),
    left:held('left')||keys.has('ArrowLeft')||keys.has('KeyA'),
    right:held('right')||keys.has('ArrowRight')||keys.has('KeyD')}
}
function stepInput(pad,time){
  // A press survives pointerup until one physics tick consumes it. Only a
  // captured pointer can repeat, and never in ticks before its pointerdown.
  const p=firePresses.size?firePresses.values().next().value:pad.aim
  const fireSource=p&&p.since<=time+epsilon*1000?p:null
  const aim=fireSource?.target
  const firePressed=firePresses.delete(fireSource)
  const jump=jumps.size>0,beam=beams.size>0
  jumps.clear()
  beams.clear()
  const auto=pad.canAssist?assist.point(game,pad.moving,jump&&!jumpKeys.some(k=>keys.has(k)),aim||hover):null
  return {left:pad.left,right:pad.right,jump,beam,fireSource,firePressed,
    aim:aim||hover||auto,fire:!!(aim||auto),auto:!!auto}
}
function frame(time){
  requestAnimationFrame(frame)
  if(!$('help').hidden&&time-prevDemo>1000/30){
    prevDemo=time
    const name=preview(demo,reduce.matches?.28:(time-helpStart)/1000,reduce.matches)
    if($('demoName').textContent!==name)$('demoName').textContent=name
  }
  if(mode!=='play'&&mode!=='ending')return
  const dt=clamp((time-lastTime)/1000,0,.1)
  lastTime=time
  const pad=mode==='play'&&poll()
  accum+=dt
  while(accum+epsilon>=fixed){
    accum=Math.max(0,accum-fixed)
    if(mode==='play')input=stepInput(pad,time-accum*1000)
    game.tick(fixed,input)
    if(mode==='play'&&game.outcome)finish()
  }
  updateBeam()
  render(ctx,game,input,reduce.matches)
  if(!$('notice').hidden&&(game.t>(isMobile()?2.4:8)||game.score>0||input.fire))$('notice').hidden=true
  if(mode==='ending'){
    if(game.outcome==='win')winTime-=dt
    if(game.lossTime>=LOSS_TIME||winTime<=0)setMode('result')
  }
}
requestAnimationFrame(frame)
