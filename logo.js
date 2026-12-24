// Each row in the logo is rasterized on an integer grid before applying the bevel.
const glyphs={
 L:['1111.....','1111.....','1111.....','1111.....','1111.....','1111.....','1111.....','1111.....','111111111','111111111','111111111'],
 U:['1111...1111','1111...1111','1111...1111','1111...1111','1111...1111','1111...1111','1111...1111','1111...1111','11111111111','.111111111.','..1111111..'],
 N:['1111...111','11111..111','11111..111','111111.111','111111.111','111.111111','111.111111','111..11111','111..11111','111...1111','111...1111'],
 A:['..1111111..','.111111111.','11111111111','1111...1111','1111...1111','1111...1111','11111111111','11111111111','1111...1111','1111...1111','1111...1111'],
 B:['111111111.','1111111111','1111...111','1111...111','111111111.','111111111.','1111...111','1111...111','1111...111','1111111111','111111111.'],
 R:['111111111.','1111111111','1111111111','1111...111','1111...111','1111111111','111111111.','11111111..','1111.1111.','1111.11111','1111..1111'],
 S:['.111111111','1111111111','111111111.','1111......','111111111.','.111111111','......1111','......1111','.111111111','1111111111','111111111.'],
 T:['1111111111','1111111111','1111111111','...1111...','...1111...','...1111...','...1111...','...1111...','...1111...','...1111...','...1111...']
}
export function drawLogo(canvas){
  const c=canvas.getContext('2d')
  const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  const dark='#120c43'
  // The lunar arc behind the first line.
  for(let y=0;y<=70;y++)for(let x=0;x<74;x++){
    const a=Math.hypot(x-38,y-36), b=Math.hypot(x-51,y-29)
    if(a<34&&b>32)box(x,y,1,1,a>32||b<34?dark:a>30?'#fffce2':a>27?'#ffeb6b':a>24?'#ffbb26':'#e76a17')
  }
  function line(word,ox,oy,scale,colors){
    const points=[],seen=new Set()
    let pen=ox
    for(const l of word){
      const rows=glyphs[l]
      for(let y=0;y<33;y++)for(let i=0;i<rows[0].length*scale;i++){
        if(rows[Math.floor(y/3)][Math.floor(i/scale)]!=='1')continue
        const x=pen+i+Math.floor((33-y)*.16)
        points.push([x,y])
        seen.add(y*240+x)
      }
      pen+=rows[0].length*scale+4
    }
    for(const [offset,r,col] of [[5,4,dark],[3,4,'#8a5aec'],[2,4,dark],[0,3,dark],[0,2,colors[6]],[0,1,colors[5]]]){
      for(const [x,y] of points)box(x-r,oy+y-r+offset,2*r+1,2*r+1,col)
    }
    for(const [x,y] of points){
      const id=240*y+x
      const hi=!seen.has(id-240)||!seen.has(id-1)
      const low=!seen.has(id+240)||!seen.has(id+1)
      const col=hi?'#ffffff':low?colors[5]:y<4?colors[0]:y<14?colors[1]:y<16?colors[2]:y<22?colors[4]:colors[3]
      box(x,oy+y,1,1,col)
    }
  }
  line('LUNA',28,14,4,['#fffdd4','#fff59c','#fffac2','#ffbc28','#ff9c17','#eb601a','#882047'])
  line('BURST',22,52,3,['#ffeffd','#ffbade','#fff2ff','#ff528b','#ff2469','#cb1268','#6f1b79'])
  function star(x,y,r,col){
    for(let i=-r;i<=r;i++){
      const size=Math.floor((1-Math.abs(i/r))**4*r*.8)
      box(x-size,y+i,2*size+1,1,col)
      if(size>1)box(x-size+2,y+i,2*size-3,1,'white')
    }
  }
  for(const [x,y,r] of [[24,13,9],[61,10,4],[194,49,10],[16,72,6],[202,62,4],[131,85,6],[83,52,6]])star(x,y,r,'#fff695')
}
