// Only thumb controls start assisted fire. An explicit point always takes precedence.
import { W, H, grip } from './battle.js?v=3'

export class TouchAssist {
  constructor(){ this.reset() }
  reset(){
    this.until=0
    this.lock=null
  }
  point(game,walking,jump,manual){
    const {hero:h,t}=game
    if(walking||jump)this.until=t+.45
    if(manual||t>=this.until||game.outcome){
      this.lock=null
      return null
    }
    // A small lead for the current lock avoids switching on each crossing.
    // A more immediate threat can still take priority.
    let target=null, best=226
    for(const e of game.enemies){
      if(e.hp<=0||e.x<=0||e.x>=W||e.y<=0||e.y>=H)continue
      const d=Math.hypot(e.x-h.x,e.y-h.y+grip)
      const weight=d-(e.id===this.lock?18:0)
      if(weight<best){best=weight;target=e}
    }
    this.lock=target?.id??null
    return target?{x:target.x,y:target.y}:null
  }
}

// Sliding across the center changes direction. Vertical motions are relative
// to the thumb, so a second flick needs no trip back to the button's center.
export function slide(p,x,y,mid){
  if(x<mid-3)p.role='left'
  if(x>mid+3)p.role='right'
  if(p.up){
    p.y0=Math.min(p.y0,y)
    if(y-p.y0>14){p.up=false;p.y0=y}
  }else{
    p.y0=Math.max(p.y0,y)
    if(p.y0-y>=25){p.up=true;p.y0=y;return true}
  }
  return false
}
