// Each pose is painted on an integer pixel grid once, then blitted from a
// per-species atlas. The second atlas row is a bright damage silhouette.
const palette = {
  k:'160e35', n:'231745', d:'342063', v:'51318a', l:'7e4ec3', u:'b583ee', w:'e8c8ff',
  a:'5a164f', b:'912064', c:'cf2e70', p:'fa4583', r:'ff86a4', s:'ffd6bd',
  X:'650f3a', R:'a21545', S:'e62647', T:'ff5345', U:'ff946b',
  h:'8c3b30', o:'d4732c', g:'ffb722', y:'fff072', i:'fffbd3', f:'ffffff',
  C:'fa1ea2', H:'ffdafe', F:'ff7519', B:'293775', J:'4768ac', L:'84a8e4', W:'c6e2ff'
};
const inks = Object.fromEntries(Object.entries(palette).map(([key,hex])=>
  [key, [0,2,4].map(i=>parseInt(hex.slice(i,i+2),16))]));
const round = Math.round;
const tau = Math.PI*2;

function brush(bitmap) {
  const {width,height,data} = bitmap, ox=width>>1,oy=height>>1;
  let direction=1;
  function dot(key,x,y) {
    x=ox+direction*round(x); y+=oy;
    if (x<0||x>=width||y<0||y>=height) return;
    const c=inks[key], j=(x+y*width)*4;
    data[j]=c[0]; data[j+1]=c[1]; data[j+2]=c[2]; data[j+3]=255;
  }
  function box(key,x,y,w=1,h=1) {
    x=round(x); y=round(y);
    for (let j=y;j<y+h;++j) for(let i=x;i<x+w;++i) dot(key,i,j);
  }
  function oval(key,x,y,rx,ry=rx) {
    x=round(x); y=round(y);
    for(let dy=-ry;dy<=ry;++dy) {
      const dx=Math.floor((rx+.36)*Math.sqrt(1-dy*dy/(ry+.36)**2));
      box(key,x-dx,y+dy,dx*2+1);
    }
  }
  // Polylines with a circular pixel brush of radius r.
  function line(key,points,r=0) {
    for (let j=2;j<points.length;j+=2) {
      const x=points[j-2],y=points[j-1],dx=points[j]-x,dy=points[j+1]-y;
      const count=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))));
      for (let i=0;i<=count;++i) {
        const a=round(x+dx*i/count), b=round(y+dy*i/count);
        if(r) oval(key,a,b,r);
        else dot(key,a,b);
      }
    }
  }
  function poly(key,points) {
    let low=Infinity,high=-Infinity;
    for(let p=1;p<points.length;p+=2) {
      low=Math.min(low,points[p]); high=Math.max(high,points[p]);
    }
    for(let j=Math.ceil(low);j<high;++j) {
      const xs=[];
      for(let p=0,q=points.length-2;p<points.length;q=p,p+=2) {
        const a=points[p+1],b=points[q+1];
        if ((a>j)!=(b>j)) xs.push(points[p]+(points[q]-points[p])*(j-a)/(b-a));
      }
      xs.sort((a,b)=>a-b);
      for (let n=0;n+1<xs.length;n+=2) {
        const left=Math.ceil(xs[n]), right=Math.floor(xs[n+1]);
        box(key,left,j,right-left+1);
      }
    }
    line(key,[...points,points[0],points[1]]);
  }
  function both(fn) {
    fn(1); direction=-1; fn(-1); direction=1;
  }
  function grid(x,y,rows) {
    rows.forEach((row,j)=>{
      for(let i=0;i<row.length;i++) if (row[i]!=='.') dot(row[i],x+i,y+j);
    });
  }
  function sparkle(x,y,a=2,key='i') {
    box(key,x-a,y,a*2+1); box(key,x,y-a,1,a*2+1);
    box('f',x,y);
  }
  function gem(x,y,r,core='C') {
    const diamond=(c,a)=>poly(c,[x,y-a-1,x+a,y,x,y+a+1,x-a,y]);
    diamond('k',r+2); diamond('o',r+1); diamond('y',r);
    diamond('b',r-1);
    poly(core,[x,y-r+2,x+r-2,y,x,y+r-2,x-r+2,y]);
    line('H',[x-r+2,y,x,y-r+2]);box('f',x-1,y-1);
  }
  return {box,oval,line,poly,both,grid,sparkle,gem};
}

function bat(p,phase,charge) {
  const {box,oval,poly,line,both,grid}=p;
  const lift=round(Math.sin(phase)*8);
  const toe=round(Math.cos(phase)*1.2);
  both(()=>{
    const tip=-4-lift, joint=-7-round(lift*.68);
    poly('k',[6,1,12,joint+1,16,joint-1,17,joint+1,22,tip,21,tip+5,
      20,tip+10,17,tip+7,15,tip+8,14,tip+11,11,6,7,7]);
    poly('b',[8,1,13,joint+2,16,joint+1,21,tip+1,19,tip+7,17,tip+5,
      15,tip+6,13,tip+8,11,4,9,4]);
    poly('p',[10,2,14,joint+2,16,joint+1,20,tip+2,19,tip+5,16,tip+3,
      13,tip+6]);
    line('r',[11,0,14,joint+2,16,joint+1,20,tip+2]);
    line('a',[16,joint+2,14,tip+7]);
    box('s',15,joint+1,2);
    oval('k',4,10+toe,2,2);box('l',3,10+toe,3);box('u',5,11+toe);
    poly('k',[3,-6,8,-9,9,-13,11,-12,11,-6,8,-1]);
    poly('R',[5,-6,9,-9,10,-12,10,-6,8,-3]);
    line('T',[6,-5,9,-8,10,-10]);box('s',9,-8);
  });
  oval('k',0,1,10,10);oval('d',0,1,9,9);
  oval('v',0,-1,9,7);oval('l',0,-3,8,5);
  poly('u',[-6,-6,-3,-8,1,-8,-3,-7,-5,-5]);
  both(()=>{
    poly('v',[1,0,5,-3,8,-4,7,-2,10,-1,9,4,2,5]);
    poly('k',[1,-1,7,-4,7,2,6,4,3,4,1,2]);
    poly(charge?'p':'g',[2,0,6,-2,6,2,5,3,3,3,2,2]);
    box(charge?'H':'y',3,1,3,2);
    box('k',4,0,1,2);box('i',5,-1);
    box('p',7,4,2);box('l',6,6);
    box('v',3,8,2);box('v',6,7);
  });
  grid(-3,4,charge?
    ['kkk.kkk','kifkfik','akkkkka','.kpppk.','..kkk..']:
    ['..kkk..','kkk.kkk','.if.fi.','.i...i.']);
  box('w',-3,-7,2);
}

function slime(p,phase,charge,pose) {
  const {box,oval,poly,line,both,grid}=p;
  // The crown trails the jelly by a phase, while its feet stay on the floor.
  const h=pose===1?3:pose===2?-3:round(Math.sin(phase)*1.2);
  const y=-7-h, r=14-Math.round(h*.7);
  const k=y+9;
  // Jellies deform by moving the shoulders and the feet independently.
  both(()=>{
    poly('k',[0,y,4,y,8,y+2,r-2,3,r+1,7,r+1,10,r-1,13,r-4,14,0,14]);
    poly('R',[0,y+1,4,y+1,7,y+3,r-3,4,r,7,r,10,r-2,12,r-5,13,0,13]);
    poly('S',[0,y+2,5,y+2,8,y+5,r-4,4,r-1,8,r-1,10,r-4,11,0,11]);
    poly('T',[0,y+1,4,y+1,7,y+3,10,2,10,6,8,8,3,9,0,8]);
    box('p',r-4,11,3);box('r',r-2,10);
  });
  oval('U',-1,y+4,6,2);
  line('s',[-9,y+8,-7,y+5,-5,y+4],1);box('i',-7,y+4,2,2);
  box('s',-10,y+10);box('U',9,y+7,2);
  both(()=>{
    oval('X',5,k,2,3);box('k',4,k-2,3,5);box('i',4,k-2,2,2);
    box('R',7,k+3,3);box('r',8,k+3,2);
    if (charge) line('k',[2,k-1,7,k-4]);
  });
  grid(-2,k+2,charge?['kkkkk','kiiik','kpppk','.kkk.']:['k...k','kkkkk','.kpk.']);
  grid(-6,y-7+round(Math.cos(phase)*1.2),[
    '.....kkk.....','kkk..kyk..kkk','kykkkygykkkyk','kgyggyiyggyok',
    '.kggygcgygok.','.koggypggook.','..kyyyyyyok..','..kkkkkkkkk..'
  ]);
}

function orb(p,phase,charge) {
  const {box,oval,poly,line,both,grid,gem}=p;
  const flap=round(Math.sin(phase)*4),bob=round(Math.cos(phase));
  both(()=>{
    const top=-9-flap;
    poly('k',[8,2,11,-8,16,top-2,21,top-5,21,top+3,19,top+6,20,top+8,
      18,top+12,15,top+14,15,top+17,9,8]);
    poly('c',[10,1,12,-6,20,top-3,19,top+3,16,top+7,19,top+7,16,top+12,
      14,top+12,14,top+15,9,7]);
    poly('r',[11,-2,12,-6,20,top-3,18,top+2,16,top+4,11,4]);
    line('s',[12,-6,18,top,20,top-3]);
    line('a',[11,5,18,top+4]);
    line('p',[11,7,18,top+7]);
  });
  oval('k',0,0,13);oval('o',0,0,12);oval('g',0,-1,11);
  oval('k',0,0,10);oval('d',0,0,9);
  both(()=>{
    line('y',[10,-6,7,-9,3,-11],1);
    line('i',[11,-4,9,-7,7,-9]);
    poly('v',[0,-4,5,-6,8,-4,4,-7,0,-8]);
    poly('k',[0,0,4,-5,9,-5,8,1,4,5,0,6]);
    poly('w',[0,0,4,-4,8,-4,6,1,3,4,0,5]);
    poly('i',[0,0,4,-3,7,-3,5,1,3,3,0,3]);
    line('l',[0,8,3,7,5,6]);
    grid(10,-3,['.kkk.','kyygk','kgpgk','koook','.kkk.']);
  });
  oval('k',1,0,4,5);oval(charge?'C':'c',1,0,3,4);
  box(charge?'i':'k',1,-3,1,7);box('r',2,2,2);box('f',-1,-2,2,2);
  gem(0,-12-bob,4,charge?'i':'C');
  gem(0,13+bob,4,charge?'i':'C');
}

// A blade-beaked phoenix. As it launches it folds its feet, sweeps both
// wings back and angles the flame crest flat against its helmet.
function lancer(p,phase,charge,dash) {
  const {box,oval,line,poly,sparkle}=p;
  const wave=Math.sin(phase), flick=round(Math.cos(phase)*2);
  const wing=dash?-9+round(wave*2):round(-5-wave*12);
  const crest=dash?-8:-13+flick;
  const flame=charge||dash?'g':'F';

  // Three tongues of fire make the tail.
  for(const j of [-1,1,0]) {
    const y=j*7+round(Math.sin(phase+j)*2);
    const x=(dash?-27:-25)+Math.abs(j)*4+flick;
    poly('X',[-7,-4,x+9,y-3,x,y,x+10,y+3,-9,6]);
    poly('T',[-8,-2,x+8,y-2,x+2,y,x+10,y+2,-9,4]);
    line(flame,[-9,0,x+6,y],1); line('y',[-9,0,x+9,y]);
  }
  // Far wing and curled talons.
  const back=round(wing*.85)-2;
  poly('k',[0,3,-13,back,-10,back-3,0,back+2,5,-3]);
  poly('R',[0,0,-10,back,-9,back-2,0,back+4,3,-3]);
  if(!dash) {
    for(const toe of [-5,2]) {
      const y=10+round(wave);
      line('k',[toe-2,5,toe,y,toe+4,y,toe+5,y+2],1);
      line('g',[toe-2,5,toe,y,toe+4,y,toe+5,y+2]);
      box('y',toe,y,3);
    }
  }
  // Breastplate and collar.
  oval('k',-1,1,14,dash?7:9);
  oval('X',-1,1,12,dash?6:8);
  oval('S',0,0,12,dash?5:7);
  poly('T',[-5,1,10,-2,10,3,5,6,0,6]);
  line('g',[-4,1,2,5,8,5,12,2],1);
  line('i',[1,5,6,5,9,4]);
  poly('B',[-2,0,12,-1,8,3,2,3]);
  // Face and the long, faceted lance.
  oval('k',6,-2,9,7);
  poly('k',[9,-4,17,-3,27,0,12,4,9,3]);
  poly('o',[11,-3,17,-2,24,0,12,2,10,2]);
  poly('g',[12,-3,18,-1,24,0,12,0]);
  line('i',[12,-2,18,-1,24,0]);
  line('h',[13,1,19,1]);
  // Swept crest and visor.
  poly('k',[-1,2,-5,-5,-12,crest,-3,crest+3,-6,crest-2,6,-10,13,-7,15,-4,8,-3,5,1]);
  poly('S',[0,0,-2,-5,-9,crest+2,1,crest+5,-3,crest,6,-9,12,-6,13,-5,8,-4,4,-1]);
  poly(flame,[-1,-6,-2,crest+2,6,-8,11,-6,8,-6,4,-5]);
  line('y',[3,-7,7,-7,11,-6]);box('i',6,-7,2);
  poly('k',[2,-5,7,-3,13,-3,10,3,5,2]);
  poly(charge?'i':'g',[4,-3,8,-2,12,-2,10,1,7,1]);
  box('i',7,-1,4,2);box('k',10,-2,1,3);box('f',11,-2);
  if(charge) sparkle(9,-2,3);

  // Fan out the primaries on the downbeat. In flight they become three
  // closely stacked blades, exposing the orange tips of the tail.
  for(let j=2;j>=0;--j) {
    const x=(dash?-24:-18)+j*2, y=wing+j*(dash?5:4);
    const base=-3+j*3;
    poly('k',[0,base-2,-5,base-4,x+7,y+1,x,y,x+4,y+5,-7,base+3,-2,base+3]);
    poly(j===2?'R':'S',[-1,base-1,-5,base-3,x+7,y+2,x+2,y+1,x+5,y+4,-6,base+2]);
    line(j===0?'g':'T',[-3,base-2,-6,base-2,x+4,y+2]);
    line('T',[-3,base,-7,base,x+6,y+3]);
    if(!j) line('i',[-4,base-3,-6,base-3,x+6,y+2]);
  }
  oval('k',-3,0,5);oval('o',-3,0,4);oval('y',-3,-1,3);
  oval('R',-3,0,2);box(flame,-4,-1,2,2);box('i',-4,-1);
  if(dash||charge) sparkle(18+flick,-1,2);
}

function golem(p,phase,charge,walking) {
  const {box,line,poly,oval,sparkle}=p;
  const step=walking?round(3*Math.cos(phase)):0;
  const lift=walking?round(4*Math.sin(phase)):0;
  const bob=walking?-round(Math.abs(lift)*.5):round(Math.sin(phase)*.6);
  const heat=charge?'y':'F';

  // Lift one plate boot at a time and always keep the other sole at +27.
  for(const side of [1,-1]) {
    const x=side*(10+step), y=27-Math.max(0,side*lift);
    line('k',[side*8,9,x,y-5],5);line('B',[side*8,9,x,y-5],3);
    poly('k',[x-7,y-10,x+4,y-12,x+6,y-7,x+9,y-4,x+9,y,x-7,y]);
    poly('B',[x-6,y-9,x+4,y-10,x+5,y-6,x+8,y-4,x+8,y-2,x-6,y-2]);
    line('J',[x-4,y-8,x+4,y-9,x+4,y-6,x+7,y-4],1);
    line('L',[x,y-8,x+4,y-9,x+4,y-6,x+7,y-4]);
    box('k',x-6,y-5,9);box('g',x-5,y-7,7);box('i',x-1,y-7,3);
    for(const offset of [-2,3]) {
      poly('k',[x+offset,y-4,x+offset+3,y-4,x+offset+5,y-7,x+offset+4,y-2]);
      line('W',[x+offset+1,y-3,x+offset+4,y-5]);
    }
    box('n',x-6,y-1,14);box('J',x-5,y-1,4);
  }
  // The gauntlets swing opposite the planted foot.
  for(const side of [-1,1]) {
    const x=side*(18-round(step*.55)), y=bob+8+round(lift*side*.45);
    line('k',[side*16,bob-6,x,y],6); line('B',[side*16,bob-6,x,y],4);
    oval('k',x,y,7,8);oval('B',x,y,6,7);
    box('J',x-5,y-3,10,5);box('L',x-5,y-1,2,3);
    box('k',x-6,y-5,13,3);box('g',x-5,y-4,11);box('i',x-4,y-4,3);
    for(const k of [-4,0,4]) {
      box('k',x+k-2,y+1,5,6);
      box('J',x+k-1,y+2,3,3);box('L',x+k-1,y+2,2);box('B',x+k-1,y+5,3);
    }
  }
  const y=bob;
  // Flared shoulders with gilded raised edges and steel spikes.
  p.both(()=>{
    poly('k',[8,y-13,15,y-20,22,y-16,26,y-7,25,y-2,13,y,7,y-4]);
    poly('B',[9,y-12,15,y-19,21,y-15,25,y-7,24,y-3,14,y-1,9,y-5]);
    poly('J',[10,y-12,15,y-18,20,y-15,23,y-9,16,y-10]);
    line('L',[11,y-13,15,y-18,20,y-15]);
    line('g',[13,y-4,17,y-6,24,y-5],1);line('y',[17,y-7,24,y-6]);
    box('i',20,y-7,2);
    poly('k',[15,y-12,23,y-22,22,y-12,19,y-9]);
    poly('J',[16,y-12,22,y-20,21,y-12,19,y-10]);
    line('W',[16,y-12,22,y-20]);box('L',18,y-12,2,2);
  });
  // Helm, narrow glowing visor and gold face guard.
  oval('k',1,y-15,12,11);oval('B',1,y-15,11,10);
  oval('J',1,y-19,9,6);
  line('L',[-7,y-20,-4,y-23,3,y-24,7,y-22],1);
  poly('k',[-7,y-17,5,y-19,12,y-18,11,y-12,5,y-10,-6,y-12]);
  line(heat,[-3,y-15,6,y-16,10,y-16],1);
  const eye=6+round(2*Math.sin(phase));
  box('y',eye-2,y-17,4,3);box('f',eye-1,y-17,2,3);
  poly('k',[1,y-25,4,y-28,6,y-26,6,y-19,4,y-17,1,y-19]);
  poly('g',[2,y-25,4,y-27,5,y-26,5,y-20,4,y-19,2,y-20]);
  box('i',2,y-24,1,5);
  line('o',[-7,y-17,4,y-19,11,y-18]);box('y',-4,y-18,5);
  // Breastplate wraps the exposed crystal at the firing point.
  poly('k',[-16,y-9,-11,y-14,-2,y-10,10,y-13,15,y-10,14,y+10,9,y+16,-9,y+16,-15,y+10]);
  poly('B',[-15,y-8,-10,y-12,-2,y-8,10,y-11,14,y-9,13,y+9,8,y+14,-8,y+14,-14,y+9]);
  p.both(()=>{
    poly('J',[6,y-7,10,y-11,14,y-8,11,y+3,12,y+9,7,y+12,9,y+4]);
    line('L',[8,y-9,11,y-11,14,y-8]);
    line('g',[3,y-7,11,y-10,14,y-7],1);line('i',[6,y-9,11,y-11]);
    line('o',[13,y+7,8,y+13,0,y+13],1);line('y',[12,y+7,8,y+12,0,y+12]);
    line('k',[12,y-3,11,y+2],1);box(heat,12,y-3,1,4);
  });
  const cy=y+2;
  oval('k',0,cy,11,10);oval('o',0,cy,10,9);oval('g',0,cy-1,10,8);
  oval('k',0,cy,9,8);oval('R',0,cy,8,7);
  p.both(()=>{
    poly('S',[0,cy-8,7,cy,0,cy+8]);
    poly(heat,[0,cy-7,6,cy,0,cy+6]);
    line('y',[0,cy-7,6,cy]);
    box('i',9,cy-2,2,3);
  });
  poly(charge?'f':'y',[0,cy-5,3,cy,0,cy+5,-3,cy]);
  box('f',-2,cy-2,2,3);
  if(charge) {
    sparkle(0,cy,7+round(Math.cos(phase)*2));
    p.both(()=>sparkle(10,cy-1,2));
  }
}

function wings(p,phase,enraged) {
  const {box,poly,line,oval,both,gem}=p;
  const apex=-20-round(Math.sin(phase)*14), tip=-18-round(Math.sin(phase-.48)*24);
  const end=68+round(4*Math.cos(phase)), elbow=end-17;
  const lower=tip+31-round(Math.sin(phase-.5)*2), mid=round((lower+apex)/2)+12;
  both(()=>{
    const top=[17,6,35,apex+10,elbow-3,apex-1,elbow+2,apex-3,elbow+9,apex,
      end-7,tip-1,end,tip-6,end-2,tip+4,end-6,tip+10,end-3,tip+20,end-2,lower];
    // Scallops, leading edge, and tapered ribs all follow the wing joints.
    const scallop=[end-8,lower-7,end-14,lower-9,end-17,lower-8,end-20,lower-4,
      end-22,lower+2,end-25,mid,end-29,mid-3,34,mid-1,30,mid+5,27,mid+10,19,16];
    poly('k',[...top,...scallop]);line('k',[...top,...scallop],1);
    poly('a',[...top,...scallop]);
    poly('b',[24,6,37,apex+10,elbow+1,apex+2,end-6,tip+2,end-3,tip,
      end-9,tip+11,end-5,lower-5,...scallop]);
    poly(enraged?'S':'c',[elbow,apex+2,end-6,tip+2,end-2,tip,end-10,tip+10,
      end-7,lower-12,end-12,lower-16,end-18,lower-14,end-21,lower-8,
      elbow-6,mid-6,32,mid-5,22,8]);
    poly(enraged?'T':'p',[elbow,apex+3,end-11,tip+4,end-10,tip+10,end-10,lower-16,
      end-15,lower-22,end-20,lower-17,elbow-6,mid-9,31,6]);
    line('r',[elbow,apex+3,end-8,tip+1,end-3,tip-1]);
    const spine=[21,4,36,apex+10,elbow,apex-1,elbow+10,apex+2,end-6,tip,end,tip-6];
    line('k',spine,2);
    line('v',spine,1);
    line('u',[25,-3,36,apex+8,elbow,apex-2,elbow+10,apex+1,end-6,tip-1,end,tip-7]);
    line('k',[elbow,apex+2,end-20,lower-12,end-22,lower],1);
    line('v',[elbow,apex+2,end-20,lower-12,end-22,lower]);
    line('a',[elbow-1,apex+2,elbow-10,apex+10,34,mid-1]);
    line('r',[elbow+2,apex+6,end-18,lower-14]);
    poly('k',[elbow-5,apex,elbow-3,apex-8,elbow+3,apex-12,elbow+1,apex-6,
      elbow+3,apex-1]);
    poly('g',[elbow-3,apex,elbow-2,apex-7,elbow+1,apex-10,elbow,apex-4,
      elbow+2,apex-1]);
    line('i',[elbow-3,apex-1,elbow-2,apex-7,elbow,apex-9]);
    oval('k',elbow,apex+1,5);oval('o',elbow,apex+1,4);oval('y',elbow,apex,3);
    oval('R',elbow,apex+1,2);box('p',elbow-1,apex,2,2);box('i',elbow-1,apex);
    line('k',[34,mid,34,mid+8],1);
    line('g',[34,mid,34,mid+7]);box('i',34,mid+1);
    gem(34,mid+8,3);
  });
}

function tails(p,phase) {
  const {line,oval,poly,both}=p;
  both(sign=>{
    const arc=phase+sign*.45;
    const tip=42+round(Math.sin(arc)*5), y=14+round(Math.cos(arc)*9);
    const loop=45+round(Math.sin(arc-.55)*4),outer=52+round(Math.sin(arc-.15)*6);
    const base=33+round(Math.sin(arc-1.35)*6);
    const path=[12,15,19,base-8,25,base-2,32,base+1,loop-5,base+2,loop+1,base,outer-1,
      base-6,outer,base-11,outer-2,y+3,tip+4,y+1,tip,y+3];
    line('k',path,4);line('d',path,2);
    line('v',path,1);line('l',path);
    line('l',[29,base+3,32,base+4,loop-5,base+5,loop+1,base+3,outer-2,base-4]);
    line('u',[33,base+4,loop-5,base+5]);
    line('u',[outer-2,y,tip+4,y-2]);
    const x=outer-1;
    line('k',[x-3,base-9,x+3,base-7],2);
    line('g',[x-3,base-9,x+3,base-7],1);oval('i',x+2,base-8,1);
    poly('k',[tip+4,y+1,tip+7,y+9,tip,y+6,tip-7,y+10,tip-4,y,tip+1,y-6]);
    poly('c',[tip+3,y+2,tip+5,y+7,tip,y+4,tip-5,y+7,tip-3,y,tip,y-4]);
    line('r',[tip-4,y+4,tip-3,y,tip,y-3]);
  });
}

function crown(p,phase,charge) {
  const {box,line,poly,both,oval,gem,sparkle}=p;
  const y=-31+round(2*Math.sin(phase+1.4));
  both(()=>{
    const side=[0,y-16,4,y-8,9,y-12,10,y-6,16,y-9,12,y+1,9,y+3,0,y+4];
    poly('k',side);line('k',side,1);
    poly('o',side);
    poly('g',[0,y-16,4,y-7,9,y-12,10,y-6,15,y-8,10,y,0,y]);
    line('y',[0,y-15,4,y-6,9,y-10,10,y-5,15,y-9],1);
    poly('h',[2,y-1,12,y-4,11,y+1,0,y+3]);
    line('g',[0,y+1,11,y-1]);line('y',[4,y+1,10,y]);
    box('k',7,y-3,3,3);box('p',8,y-2);box('s',8,y-3);
    oval('k',16,y-10,2);oval('g',16,y-10,1);box('i',16,y-11);
  });
  gem(0,y-5,5,charge?'i':'C');
  sparkle(-8,y-9,2);
}

function boss(p,phase,charge,enraged) {
  const {box,oval,line,poly,both,grid,gem,sparkle}=p;
  const foot=round(Math.sin(phase-1)*2);
  wings(p,phase,enraged);
  tails(p,phase);
  // Velvet ruff and curled-up paws.
  both(()=>{
    oval('k',13,24,10,10);oval('d',13,24,8,8);
    oval('v',15,27,6,4);line('l',[10,32,14,32,18,30]);
    const ruff=[0,5,24,3,30,12,25,11,29,21,21,18,20,25,9,25,0,32];
    poly('k',ruff);line('k',ruff,1);
    poly('R',ruff);
    poly('c',[0,11,27,10,23,10,26,18,17,15,19,23,8,20,0,28]);
    poly('p',[0,12,19,12,17,15,19,18,8,16,0,22]);
    line('o',[0,20,20,14],1);line('y',[0,19,20,13]);
    oval('k',21,21+foot,8,8);oval('d',21,21+foot,7,6);
    oval('v',21,20+foot,6,5);
    line('l',[17,17+foot,20,16+foot,24,16+foot,26,18+foot]);
    line('u',[22,16+foot,24,16+foot,26,18+foot]);
    for(let j=0;j<3;j++) {
      const x=17+j*4,y=23+foot-(j===2?1:0);
      poly('k',[x-2,y,x+2,y,x,y+5,x-1,y+5]);
      poly('w',[x-1,y,x+1,y,x,y+3]);box('i',x,y);
    }
  });
  gem(0,22,8,charge?'i':enraged?'T':'C');
  if (charge) sparkle(0,22,5);
  // Large tufted ears, then their inner pink fur.
  both(()=>{
    const ear=[8,-18,20,-29,28,-34,28,-24,31,-27,29,-16,26,-3,8,-14];
    poly('k',ear);line('k',ear,1);
    poly('d',ear);
    poly('v',[11,-18,21,-29,28,-34,26,-30,17,-18]);
    line('u',[15,-23,21,-29,27,-33]);
    line('l',[28,-32,27,-22,30,-25,29,-18]);
    poly('a',[14,-17,25,-29,26,-18,24,-9]);
    poly('c',[16,-18,24,-27,24,-15,21,-13]);
    poly('p',[18,-18,23,-25,22,-16]);
    line('r',[24,-17,25,-20,25,-15]);
    line('k',[27,-15,30,-14],2);
    line('g',[27,-15,30,-14],1);box('i',28,-16,2);
  });
  oval('k',0,-3,28,21);oval('n',0,-3,26,19);
  oval('d',0,-5,25,17);oval('v',0,-11,21,11);
  both(()=>{
    const fluff=[16,-10,26,-8,32,-11,29,-3,25,0,32,1,24,8,14,12];
    poly('k',fluff);line('k',fluff,1);
    poly('d',[17,-10,26,-6,30,-8,26,-2,22,0,29,2,21,8,12,8]);
    poly('v',[19,-11,26,-6,29,-7,25,-3,21,-2,26,2,17,2]);
    line('l',[21,-12,25,-7,28,-7]);line('l',[22,1,26,3]);
    line('u',[26,-6,30,-8,28,-5]);
    line('l',[29,2,21,8,15,11]);
    line('l',[17,9,21,8,19,12]);
    poly('d',[2,-7,9,-17,8,-12,16,-18,15,-13,22,-13,20,-6]);
    poly('l',[0,-22,6,-21,14,-19,8,-19,6,-17,6,-19,1,-17]);
    line('k',[20,4,32,3]);line('k',[20,6,29,9]);
    line('c',[17,3,21,2]);line('p',[18,4,20,3]);
    // Heavy black eye sockets around slit pupils.
    const eyes=[3,-6,13,-8,20,-12,18,-6,20,-8,17,-1,15,1,9,2,5,0];
    poly('k',eyes);line('k',eyes,1);
    poly(charge?'p':enraged?'S':'o',[4,-5,12,-6,17,-9,16,-3,13,0,8,0,5,-2]);
    poly(charge?'i':enraged?'r':'y',[5,-4,12,-5,16,-7,15,-3,13,-1,8,-1]);
    poly('k',[9,-5,11,-6,11,-2,10,0,9,-2]);
    box('i',13,-5,2,2);box('f',14,-6,2);
    line('l',[4,-9,14,-13,17,-15]);
    if(Math.cos(phase)>.9) sparkle(14,-6);
  });
  gem(0,-15,5,charge?'i':enraged?'T':'C');
  grid(-2,1,['kkkkk','.prp.','..k..']);
  if (charge) {
    oval('k',0,9,9,5);oval('a',0,9,7,4);oval('p',0,11,4,2);
    both(()=>poly('i',[4,5,7,5,5,9]));
    sparkle(0,-15,4);
  } else {
    both(()=>{
      poly('k',[0,4,4,6,9,4,6,11,3,9]);
      line('k',[0,4,3,6,7,6,10,3],1);
      poly('i',[4,7,7,7,6,10]);
    });
  }
  crown(p,phase,charge);
}

const species = {
  bat:   {paint:bat,   w:50, h:40, frames:12, rate:3.6, radius:16},
  slime: {paint:slime, w:40, h:42, frames:10, rate:2.1, radius:17},
  orb:   {paint:orb,   w:48, h:48, frames:14, rate:2.4, radius:20},
  lancer:{paint:lancer,w:68, h:50, frames:12, rate:3.9, radius:19},
  golem: {paint:golem, w:64, h:70, frames:16, rate:1.5, radius:28},
  boss:  {paint:boss,  w:156,h:116,frames:24, rate:1.35,radius:42}
};
const sheets = new Map();

function blit(ctx,type,pose,frame,charge,flash) {
  const {paint,w,h,frames}=species[type];
  const key=type+pose+charge;
  let sheet=sheets.get(key);
  if(!sheet) {
    const image=document.createElement('canvas');
    image.width=w*frames;image.height=h*2;
    sheet={image,ctx:image.getContext('2d'),ready:new Set()};
    sheets.set(key,sheet);
  }
  const x=w*frame;
  if(!sheet.ready.has(frame)) {
    const bitmap=sheet.ctx.createImageData(w,h);
    paint(brush(bitmap),frame/frames*tau,charge,pose);
    sheet.ctx.putImageData(bitmap,x,0);
    const data=bitmap.data;
    for(let i=0;i<data.length;i+=4) {
      if(!data[i+3]) continue;
      const edge=data[i]<30&&data[i+1]<20;
      data[i]=edge?126:255;
      data[i+1]=edge?40:206+(data[i+1]>>3);
      data[i+2]=edge?102:241;
    }
    sheet.ctx.putImageData(bitmap,x,h);
    sheet.ready.add(frame);
  }
  ctx.drawImage(sheet.image,x,0,w,h,-w/2,-h/2,w,h);
  if(flash>0) {
    const alpha=ctx.globalAlpha;
    ctx.globalAlpha*=Math.min(flash*1.5,1);
    ctx.drawImage(sheet.image,x,h,w,h,-w/2,-h/2,w,h);
    ctx.globalAlpha=alpha;
  }
}

// Bright points spiral in toward the firing enemy to telegraph an attack.
function gather(ctx,t,charge,radius) {
  const count=radius>30?10:5;
  for(let i=0;i<count;i++) {
    const travel=(t*1.8+i*.381966)%1;
    const theta=t*3+i*tau/count, r=radius*(1.45-travel*.76);
    const x=round(Math.cos(theta)*r), y=round(Math.sin(theta)*r);
    const d=round((1-travel)*charge*3);
    ctx.fillStyle='#ff458b';
    ctx.fillRect(x-1-d,y-1,3+d*2,3);ctx.fillRect(x-1,y-1-d,3,3+d*2);
    ctx.fillStyle='#fffbd3';
    ctx.fillRect(x-d,y,1+d*2,1);ctx.fillRect(x,y-d,1,1+d*2);
  }
}

export function drawMonster(ctx,{type,x,y,t=0,facing=1,flash=0,charge=0,vx=0,vy=0,hp=1,maxHp=1}) {
  const {frames,rate,radius}=species[type];
  const pose=type==='boss'?+(hp*2<=maxHp)
    :type==='lancer'?+(Math.abs(vx)>180)
    :type==='golem'?+(Math.abs(vx)>1)
    :type==='slime'?(vy<-45?1:vy>80?2:0):0;
  const frame=Math.floor(((t*rate)%1+1)%1*frames);
  ctx.save();
  ctx.translate(round(x),round(y));
  // The boss faces the camera. Avoid snapping the tails and flapping wings
  // left-right when the player crosses its center line.
  if(facing<0 && type!=='boss') {ctx.translate(1,0);ctx.scale(-1,1);}
  ctx.imageSmoothingEnabled=false;
  blit(ctx,type,pose,frame,+(charge>.44),flash);
  if(charge>.03) gather(ctx,t,charge,radius);
  ctx.restore();
}
