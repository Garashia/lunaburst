// All parts face right. One unit here is one native playfield pixel.
const palette = {
  '#':'#20132f', '%':'#47204d', '&':'#782559',
  V:'#191945', v:'#2b2865', d:'#423e91', b:'#625cc1', B:'#9894ef',
  T:'#116183', t:'#149cbb', a:'#52eee8', A:'#b3ffef',
  R:'#a42969', r:'#e04286', p:'#ff78ae', P:'#ffa7d1', l:'#ffdaed',
  j:'#a94b59', s:'#ee8b78', h:'#ffbd95', f:'#ffe1b7', u:'#fff1d7',
  C:'#994127', c:'#d87235', g:'#ffb93c', y:'#ffe676', Y:'#fff8b8',
  K:'#48233a', k:'#883a3c', n:'#b5573e', i:'#f08d51',
  w:'#9895c8', W:'#dadbf7', '*':'#fffeff'
}

// Parts are cached at their native size to keep all animation frames pixel-sharp.
function cel(x,y,source) {
  const rows = source.trim().split('\n')
  let canvas
  return function (ctx, dx=0, dy=0, bend=null) {
    if (!canvas) {
      canvas = typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(1,1) : document.createElement('canvas')
      canvas.width = Math.max(...rows.map(r => r.length))
      canvas.height = rows.length
      const pixels = canvas.getContext('2d')
      rows.forEach((row,j) => {
        for (let i=0; i<row.length; i++) {
          if (row[i] === '.') continue
          pixels.fillStyle = palette[row[i]]
          pixels.fillRect(i,j,1,1)
        }
      })
    }
    if (!bend) return ctx.drawImage(canvas, x+dx, y+dy)
    for (let i=0; i<rows.length; i++) {
      ctx.drawImage(canvas,0,i,canvas.width,1,x+dx+bend(i),y+dy+i,canvas.width,1)
    }
  }
}

const hair = cel(-25,-38,`
...................############
.................##RppppppppppR#
................#Rpppppppppppprr#
...............#RppppppppprrrrRR#
..............#RpppppppprrrRRRRR#
..............#rppppppprrrR&RRR&#
.............#RppPpppprrrRR&RR&r#
.............#rpPPpppprrrR&&R&rp#
............#RpPPlPpprrrR&&RRrpR#
...........#RrpPPppprrrR&&RrrpR#
...........#rppppppprrR&&RrrpR&#
..........#RpppppprrrR&&RrrpR&#
....##...#RppppprrrrR&RRrrpR&R#
....#r###RppppprrrR&RRrrppR&Rr#
....#RprppppprrrR&&RrrpppR&RpR#
.....#RrppprrrrR&RrrppppR&rpR&#
......#&RrrRrrR&RrrppppR&rpR&#
.......##&RrrR&rrpppppR&rpRR#
.........#RrrRrrppPPpR&rpRr#
........#RrrrrrppPPpR&RrRrpR#
.......#RrrrrrppppR&&RrRrpR&#
......#&RrrrppppR&&RrrRrpR&#
.....#&RrrrpppR&&RrrR&RrR&#
....#&RrrpprR&&RrrR&##R&#
..##RRrrrR&&#&RrrR&#..##
.#&RrrrR&#..#&RrR&#
#RRR&&##...#&RR&#
####.......#&&#
...........##
`)

const coat = cel(-18,-28,`
..........#######..###
.........#bgcyyw###gVV#
........#dvVcgggyyya*y#
........#vVVddvcgV#aTg#
.......#vdvVvdddvvvVvW#
.......#bdvVvvvddvvVvW#
......#dbvVVVvvvdvVgVV#
.....#dvvVVVV%%%%cgggc#
.....#bvVVVvV%kkkgygcK#
....#dvVVVvv%gcVVVccVv#
...#dvVvVvdv%gcVvdVVVvd#
..#dvVvVvdd%gcVvddvVvbd#
.#dbvVVvvd%gcVvddvvVvdbd#
#dbvVvcgv%gcVVddVvVdbvVcg#
#Vvcgggc%gcvVvdvVvcgcgggy#
#gcyywW#cgggcygggygyyW**W#
#cgwWw##Wwyyg**yyW***Www#
.##ww#.#wW**WWwW**Www###
...##...##ww##ww###
..........##..##
`)

const face = cel(-11,-40,`
....###############
...#RrrrppppppppprR#
..#Rpppppppppppppppr#
.#RppppPPppPPpppppppr#
.#rppPPlPpppPPppPpppr#
#RppPPPPpprpPppprpPpr#
#rpPppppprrpPppprrppr#
#rpppppprshrpprphsrpr#
#pppppprshfhprhhfhhrR#
#pppprrshfffshffffffh#
#ppprRshfffuffffufufh#
#pprsshffffuffffufufh#
#pprhshfffffffffffffh#
#pprjshspphffffffpph#
#ppr&s#shfffffffffh#
#ppr&g#V#shfff&%ffh#
#pprgyg#V##shfffhs#
#Rpr&g#..#w######
.#RprR#..#*Whhd#
.#RrR#....#####
..#R#
...#
`)

const eyes = cel(-4,-32,`
.####.....###
##%###...##%##
.*#*#W...*#*#
.W#Ta*...W#Tt
..#aa*...*#aa
..#tA.....#tA
`)
const blink = cel(-4,-29,`
.....#......#.
###%%#...%%##
`)

// The crown bends back into the wind.
const hat = cel(-23,-57,`
............########
.........###ggbbdddb##
.......##gYyVvvvvvdddb##
......#gyc#Vvvvvvvvdddbb#
.....#gc#.#Vvvvvdddddddbb#
.....#c#..#Vvvvddddddddvdb#
.....##..#VVvvdddbbddddvddb#
........#VVvvvvddvddbdddvddb#
.......#VVvvvvvvvvvddbddvdddb#
.......#VVvvvddvvvvvvvddvdddb#
......#VVVVVvvvvvvvvvvvvvvvdbb#
......#VVRRRrRRvvvvvvvvvvvvvdb#
.....#VRrrrprrrrrRRRvvvvvvvvvvv#
.....#RrrrrRRrrrppppprrrRRvvvvv#
.....#RrrRRRRRRrrrrrrrrrrrppprr#...#####
...##VvvvVVVVVVVVRRRRRrrrrrrrcg####dbbyy#
..#VvddvvvvvvvVVVVVVVVVVRRRRRVVvVvdddbdy#
.#Vvddddddvvvvvvvvvvvvvvvvvvvdddbbbbcggc#
#Vcbbbbddvdddddddddddddddddbbbbbcgggygc#
#gggbbbbbbbbbbbbbbbbbbbbbbbbccggyygc###
.#gyyggccbbbbbbbbbbbbbbccgggyygc###
..##cgggggggggggggggggyyygc####
....###VvvvvvvvvvvVVV######
.......######VVV#####
`)
const bow = cel(-22,-50,`
..##........#####
.#rp##.....#gYyg#
.#rPPp#...#gYYg#
.#rrppp#.#gygc#..##
.#Rrrrpp#gyYg#..#pr#
..#RRRrp#yygc####pr#
...#&Rrr#gyycgty#r#
..#rrrRrR#gyYt*Ayg#
.#rpprrRrr#gctatg#
#Rprrr#RppR##cgg#
#rrrR#RppR#..###
#R###RprR#
##.#RrrR#
...#RrR#
...#RR#
....##
`)

const sleeve=cel(-10,-24,`
...#####
..#W***W#
.#W****WW#
.#W***WWww#
#W***WWwWw#
#WWWWwwWWw#
#wwwwWwwdg#
.#wWWwdgyg#
..#wwdggVV#
...##VvvV#
.....####
`)

const gun=cel(2,-9,`
..............##..........####
.............#yy#........#gYgc#
............#ya*y#....###gyycg##
...##........#gg######bggybv#cy#
...#gYggg#####yygggggggggyvv#gy#
...#yycgyygggycbbbbbbbdvgyvv#gy#
...#cggyaatgycVvgyyyVvvVgyvv#gy#
...#gcytAtatgcVyYvvVVyVVgyvv#gt#
....#gyaA*atgcVygvvVyyybgyvv#ya#
.....#gtatatgcVygvvvvyvvgyvv#yA#
.....#gytatgycVvyyygVvvVgyvv#gt#
.....#gcgygggggggggggggggyvv#gy#
.....#cgcVgcVVggcccccgcggybv#gy#
....#gygV#ggkkgg#...#c#.#gyycg##
....#gVc#.##gg##.....#...#gYgc#
...#ggg#....##............####
...####
`)
const glove=cel(-6,-3,`
...######
..#nnkki#
.##kKnkn#
#yiKkKkk#
#gcKkkKk#
#gcKkkn#
.#cKkkK#
..#####
`)

const boot = cel(-4,-6,`
..#####
.#kniin#
.#nngyc#
..#nkk#
..#nkk##
..#nkkni#
.#nnkkknn#
.#kkKKKKK#
.#########
`)
const flash = cel(0,-9,`
...A..........
...aA....A....
....aA..A.....
.....AA*A.....
.....A**A..AA.
..A..A**YAA...
..AAY****A....
aaAY******YAAAA....
AY***********YYAAA
***************YYAAAA
AY**********YAA...
aaAY*****YYAA...
..AAY****A....
..A..A**YAA...
.....A**A..AA.
.....AA*A.....
....aA..A.....
...aA....A....
...A..........
`)

// Knee, ankle joints for one half of the gait; opposite leg is half a cycle apart.
const gait = [
  [6,-10,10,-3], [4,-9, 5,-3], [1,-10, 0,-3], [-3,-10,-7,-3],
  [-5,-11,-13,-5], [-3,-11,-13,-8], [4,-11,-6,-8], [8,-12, 5,-6]
]
function line(ctx,x,y,x2,y2,w,color) {
  const count = Math.max(1, Math.abs(x2-x), Math.abs(y2-y))
  ctx.fillStyle=palette[color]
  for(let i=0; i<=count; i++) {
    ctx.fillRect(Math.round(x+(x2-x)*i/count)-(w>>1),Math.round(y+(y2-y)*i/count)-(w>>1),w,w)
  }
}
function leg(ctx, front, [kx,ky,ax,ay]) {
  for (const [width,color] of [[7,'#'],[5,front?'v':'V'],[2,front?'b':'d']]) {
    line(ctx, front?-2:2,-15,kx,ky,width,color)
    line(ctx,kx,ky,ax,ay,width,color)
  }
  boot(ctx,ax,ay)
}

// Reach out as the barrel turns vertical to keep it clear of her hat and face.
function extension(angle) {
  const vertical = Math.sin(angle)
  // Snap half pixels consistently on both sides of the screen.
  return Math.round(4+1e-8+(vertical<0 ? -13*vertical : 9*vertical*vertical))
}

export function muzzle({x,y,angle=0,facing=1,recoil=0}) {
  const length=34-Math.round(3*recoil)
  return {
    x:x+extension(angle)*facing+length*Math.cos(angle),
    y:y-21+length*Math.sin(angle)
  }
}

export function drawWitch(ctx, {x,y,vx=0,vy=0,grounded=true,angle=0,facing=1,recoil=0,walk=0,t=0}) {
  const running=grounded && Math.abs(vx)>12
  const direction = Math.sign(vx)*facing
  const pose= Math.floor(direction*walk*4/Math.PI)&7
  const bob = running ? [0,1,0,-1,0,1,0,-1][pose] : grounded ? Math.round(Math.sin(t*3)*.65) : -1
  const localAngle = Math.atan2(Math.sin(angle),Math.cos(angle)*facing)
  const kick = Math.round(3*recoil)
  const lean = (running ? direction : 0)-Math.round(recoil*.8)
  const float = Math.sin(t*5)
  ctx.save()
  ctx.imageSmoothingEnabled=false
  ctx.translate(Math.round(x), Math.round(y))
  ctx.scale(facing,1)
  const wind = Math.min(1, Math.abs(vx)/130)*direction
  const lift = Math.round((wind>0 ? 4*wind : 0)+Math.max(-2,Math.min(vy/90,3)))
  hair(ctx,lean,bob-lift,i => {
    const depth=i/28
    return Math.round(depth*(2.6*Math.sin(t*6-depth*4)+2*float-9*wind))
  })
  const front = running ? gait[pose] : grounded ? [-3,-9,-4,-3] :
    vy<0 ? [8,-13,5,-8] : [-3,-12,-12,-7]
  const back = running ? gait[(pose+4)&7] : grounded ? [4,-9,4,-3] :
    vy<0 ? [-2,-10,-10,-4] : [6,-10,8,-3]
  leg(ctx,false,back)
  leg(ctx,true,front)
  coat(ctx,0,bob)
  face(ctx,lean,bob)
  const expression = t%3.7>3.57 ? blink : eyes
  expression(ctx,lean,bob)
  const sway=bob+Math.round(float*.62)
  hat(ctx,lean,sway)
  bow(ctx,lean,sway)
  const reach=extension(angle)
  const handX=Math.round(reach+(8-kick)*Math.cos(localAngle))
  const handY=Math.round(-19+(8-kick)*Math.sin(localAngle))
  for (const [size,shade] of [[7,'#'],[5,'w'],[3,'W']]) {
    line(ctx,-2,-19+bob,handX-3,handY,size,shade)
  }
  sleeve(ctx,Math.round(reach/5-kick/2),bob)
  ctx.save()
  ctx.translate(reach,-21)
  ctx.rotate(localAngle)
  ctx.translate(-kick,0)
  gun(ctx)
  if (recoil>.32) {
    ctx.translate(34,0)
    ctx.scale(recoil,recoil)
    flash(ctx)
  }
  ctx.restore()
  glove(ctx,handX,handY)
  ctx.restore()
  return muzzle({x,y,angle,facing,recoil})
}
