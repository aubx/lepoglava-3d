import {paintSurface,surface} from './mesh.js';
import {elevation,randomSequence,TAU} from './site.js';

// Cast covers and gratings for every street share one sheet and one finish,
// so a neighbourhood needs a single draw for all of them.
export const iron='roadPaint struka iron';
const grate=0,silt=1,slots=2,split=3,doors=4,hatch=5,round=6,plate=7;
export const tiles={grate,silt,slots,split,doors,hatch,round,plate};

// One opaque sheet. The narrow highlights, dark reveals and debris in the
// slots are baked here so even a pair of gratings takes only two quads.
function sheet(){
  const rand=randomSequence(5864);
  const map=paintSurface(512,256,c=>{
    function rect(ink,x,y,w,h){
      c.fillStyle=ink;
      c.fillRect(x,y,w,h);
    }
    function disc(ink,x,y,r){
      c.fillStyle=ink;
      c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
    }
    function recess(x,y,w,h){
      rect('#d0b59b',x,y+1.6,w,h);
      rect('#191815',x,y,w,h);
      rect('#44342b',x+1,y+h*.54,w-2,h*.46);
    }
    for(let i=0;i<8;i++){
      c.save();
      c.translate(i%4*128+8,Math.floor(i/4)*128+8);
      rect('#39332d',-8,-8,128,128);
      rect('#c4b8a4',1,1,110,110);
      rect('#57483b',2,2,109,109);
      rect('#201e1c',3,3,106,106);
      if(i<=split){
        // Three rows alongside the gutter on Štruka. The two upper
        // catch basins on the spur have transversely divided slots.
        rect('#aa8b70',5,5,102,102);
        rect('#87664f',6,6,100,100);
        c.save();
        if(i>=slots){c.translate(112,0);c.rotate(Math.PI/2);}
        const cols=i===slots?1:3,step=99/cols;
        for(let x=0;x<cols;x++)for(let y=0;y<11;y++){
          const a=8+step*x,b=8+8.8*y;
          recess(a,b,step-4,5.9);
          if(i<=silt)for(let j=1;j<=3;j++)rect('#766352',a+7*j,b,1.3,6);
        }
        c.restore();
        // Windblown grit collects along the kerb side of the iron.
        const n=i===silt?370:36;
        for(let j=0;j<n;j++){
          const x=2+rand()**2*(i===silt?67:30),y=4+rand()*103;
          const ink=j%4?'#b9a177af':'#e0d4b8cf';
          disc(ink,x,y,.35+rand()*1.8);
          rect(ink,x-.9,y,rand()*3.7,rand()*1.8);
        }
      }else if(i===round){
        // Concentric cast rings, traction bosses and opposed key holes.
        for(const [r,ink] of [[56,'#1c1c19'],[54,'#aba291'],[52,'#2f2927'],[50,'#785849'],
          [38,'#47342d'],[36,'#886659'],[23,'#503a32'],[21,'#896855'],[10,'#483834'],[8,'#ad8e75']])
          disc(ink,56,56,r);
        for(const [r,count] of [[15,10],[29,19],[44,28]])for(let k=0;k<count;k++){
          const t=k*TAU/count+r,x=56+Math.cos(t)*r,y=56+Math.sin(t)*r;
          disc('#453632',x,y+.8,2.7);disc('#b7977d',x,y-.8,2.2);
        }
        for(const x of [12,92])recess(x,53,8,5);
      }else{
        const pair=i===doors;
        rect(i===plate?'#858178':'#955f50',2,2,108,108);
        if(pair)rect('#865548',2,2,108,54);
        // Rolled chequer plate, with a transverse seam between leaves.
        c.save();c.translate(56,56);c.rotate(Math.PI/4);
        for(let y=-13;y<14;y++)for(let x=-13;x<14;x++){
          if(Math.abs(x)+Math.abs(y)>12)continue;
          const across=(x+y)%2===0;
          rect('#422d2477',6*x,6*y+1,across?4:1,across?1:4);
          rect('#e8d5c459',6*x,6*y,across?4:1,across?1:4);
        }
        c.restore();
        if(pair){
          rect('#472f2b',2,55,108,1.3);rect('#c39880',2,56.3,108,.8);
        }
        for(const y of pair?[27,82]:[54])for(const x of [12,94])recess(x,y,6,3);
      }
      // Broken oxide blooms and scattered chips. Each cell has eight
      // pixels of padding for the smaller mip levels.
      for(let j=0;j<50;j++){
        const x=5+rand()*102,y=5+rand()*102;
        const ink=j%2?'#f7d8ac16':'#291d181f';
        for(let k=0;k<6;k++)disc(ink,x+rand()*8-4,y+rand()*8-4,rand()*5);
      }
      for(let j=0;j<620;j++)rect(j%2?'#f7d8ac50':'#291d1844',rand()*110,rand()*110,rand()*2,rand()*2);
      c.restore();
    }
  });
  return surface(map,{roughness:.9,metalness:.09,polygonOffset:true,polygonOffsetFactor:-.5,polygonOffsetUnits:-1},false);
}

const square=[[-1,-1],[1,-1],[1,1],[-1,1]];
const circle=Array.from({length:16},(_,i)=>[Math.cos(i*TAU/16),Math.sin(i*TAU/16)]);

export function castings(g){
  g.materials[iron]??=typeof document==='undefined'?g.materials.roadPaint:sheet();
}

// One casting as a single flat face, `length` along `yaw`. It is paint, so a
// wheel keeps the road, walk or kerb below it.
export function casting(g,[x,z],yaw,tile,width,length=width,level=.046,ink=[.30,.52,.80]){
  castings(g);
  const c=Math.cos(yaw),s=Math.sin(yaw),shape=tile===tiles.round?circle:square;
  g.face(iron,shape.map(([i,j])=>{
    const a=j*length/2,b=i*width/2,X=x+c*a-s*b,Z=z+s*a+c*b;
    return [X,elevation(X,Z)+level,Z];
  }),ink,shape.flatMap(([i,j])=>[(tile%4*128+64+i*56)/512,1-(Math.floor(tile/4)*128+64+j*56)/256]));
}
