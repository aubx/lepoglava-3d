// Leskovara 072–075. The mature spruces are limbed up above the entrance.
// The thuja have upright leafy sprays and join into a continuous screen.
import {leafCard,leafMaterial,tile} from './foliage.js';
import {tint,unit} from './mesh.js';
import {elevation,randomSequence,TAU} from './site.js';

const needles=12,spray=14;
const leaves=b=>b.materials.leaves??=leafMaterial();
const compact=b=>b.materials.solid.userData.compact;

export function gardenSpruce(b,x,z,h,r,seed,clear=3.013,hue=[.798,.744,2.553]){
  const rand=randomSequence(seed),y=elevation(x,z),phone=compact(b),girth=Math.min(.223,h*.0172);
  const wood=b.materials.bark?'bark':'trim',tone=wood==='bark'?[.77,.7,.62]:0x65594e;
  const stem=t=>[x+t*.111,y+h*t,z-.09*t];
  b.tube(stem(-.026),stem(.36),girth,girth*.69,tone,phone?7:10,wood,false);
  b.tube(stem(.36),stem(.973),girth*.69,.019,tone,6,wood,false);
  if(!leaves(b))return;
  const tiers=phone?14:20;
  for(let i=0;i<tiers;i++){
    const t=i/tiers,height=clear+(h-clear)*t;
    const reach=r*(1-t)**.744,branches=phone?7:9;
    for(let j=0;j<branches;j++){
      if(i<3&&rand()<.16)continue;
      const a=i*1.14+TAU*(j+.41*rand())/branches,c=Math.cos(a),s=Math.sin(a);
      const length=reach*(.73+.37*rand()),drop=.14+rand()*.19;
      const [u,v,w]=stem((height+rand()*.25)/h);
      const branch=p=>[u+c*length*p,v+length*p*(.196*p-drop-.15),w+s*length*p];
      const out=unit([c,-drop,s]),across=[-s,0,c],normal=()=>unit([c,.55,s]);
      if(i<(phone?3:6))b.tube(branch(0),branch(.87),.038,.011,tone,4,wood,false);
      const shade=tint(hue,.73+.33*rand());
      const size=Math.max(.31,length*.372);
      leafCard(b,branch(.41),across,out,size*1.63,length,spray,normal,()=>tint(shade,.65),rand()<.5);
      if(phone||i<6){
        const side=unit([drop*c,1,drop*s]),ink=tint(shade,.783);
        leafCard(b,branch(.51),out,side,length*1.11,size*.591,needles,normal,()=>ink,j%2===0);
      }
      // Short secondary twigs hang in irregular fans below each limb.
      const count=phone?3:5;
      for(let k=0;k<count;k++){
        const p=.22+.69*(k+rand()*.7)/count,side=(k%2?1:-1)*.81;
        const tip=unit([c-s*side,-.75-rand()*.64,s+c*side]);
        const ink=tint(shade,.68+.46*p);
        leafCard(b,branch(p),across,tip,size*(1.025-.4*p),size*1.11,
          k%3?spray:needles,normal,()=>ink,rand()<.5);
        // Sprays turn up at the ends. Their outer faces remain visible
        // from the path, where the parent limb is almost edge-on.
        if(k%2===0||i<6){
          const [a,d,e]=branch(p+.069),r=size*side*.17;
          const pos=[a-s*r,d-size*.061,e+c*r],up=unit([c*.34,.92,s*.34]);
          const n=unit([c-s*side*.64,.21+rand()*.36,s+c*side*.64]);
          const colour=tint(ink,.98+.4*rand());
          leafCard(b,pos,unit([-s+c*side,.204,c+s*side]),up,size*.914,size*(.456+.253*rand()),
            k%3?spray:needles,()=>n,()=>colour,rand()<.5);
        }
      }
    }
  }
  for(const a of [0,Math.PI/2])leafCard(b,stem(.975),[Math.cos(a),0,Math.sin(a)],[0,1,0],
    .932,h*.124,spray,()=>[0,1,0],()=>hue,false);
}

export function thuja(b,x,z,height,width,tips=[1.345,.84,.824]){
  if(!leaves(b))return;
  const rand=randomSequence(Math.round(x*127+z*411)),y=elevation(x,z);
  const count=compact(b)?32:49,phase=rand()*TAU,tone=tint([.915,.854,1.521],.89+.19*rand());
  for(const a of [phase,phase+Math.PI/2]){
    const side=[Math.cos(a),0,Math.sin(a)],ink=tint(tone,.53);
    leafCard(b,[x,y+height*.643,z],side,[0,1,0],width*.631,height*.621,needles,()=>[0,1,0],()=>ink,false);
  }
  // A fan of upright tips gives a ragged silhouette above the cut lower hedge.
  for(let i=0;i<count;i++){
    const t=(i+rand())/count,a=phase+i*2.399963,c=Math.cos(a),s=Math.sin(a);
    const reach=width*.445*(1-t**3.22)*(.87+.25*rand());
    const size=width*(.53-.27*t)*(.81+.36*rand());
    const mid=[x+c*reach,y+.298+t*(height-.66),z+s*reach];
    const colour=tint(tone,(.71+.56*rand())*(.67+.435*t)),up=unit([c*.44,.97,s*.44]);
    const normal=()=>unit([c,.357+t*.32,s]);
    const fan=i%3?colour:tint(tips,.72+.38*t);
    leafCard(b,mid,unit([-s,rand()*.59-.295,c]),up,size,size*1.29,i%3?needles:tile.scales,normal,()=>fan,rand()<.5);
    if(i%2===0)leafCard(b,mid,[c,0,s],up,size*.84,size*1.42,spray,normal,()=>colour,rand()<.5);
    if(t>.79||i%4===0){
      const x=mid[0]+c*size*.186,y=mid[1]+size*.414,z=mid[2]+s*size*.186;
      leafCard(b,[x,y,z],[-s,0,c],up,size*.654,size*.984,spray,normal,()=>colour,rand()<.5);
    }
  }
}

// Flowering geranium heads trail below the troughs. Use the same seasonal
// atlas as the garden borders, including the winter bare flag.
export function trailingFlowers(b,f,u,y,v,width,colours){
  if(!leaves(b))return;
  const rand=randomSequence(Math.round((u+9)*753+y*121)),count=Math.round(width*(compact(b)?6:9));
  const across=[Math.cos(f.yaw),0,-Math.sin(f.yaw)],out=unit([-across[2],.56,across[0]]);
  for(let i=0;i<count;i++){
    const dx=((i+.5)/count-.5)*width;
    const height=y-.135+rand()*.312,size=.366+.166*rand();
    const centre=f(u+dx,height,v+.272+rand()*.061);
    const up=unit([across[0]*.258,1,across[2]*.258]);
    leafCard(b,f(u+dx,height,v+.233),across,up,size*.79,size*1.032,tile.dense,()=>out,()=>[.585,.699,.69],false,1);
    leafCard(b,centre,across,up,size,size*.91,tile.blossom,()=>out,()=>colours[i%colours.length],i%2===0,1);
  }
}

// The rail by the blue house has several tufts of tall, arched blades.
// Use the existing trim batch and keep the blades out of the solid grid.
export function tussock(b,x,z,h,width){
  const y=elevation(x,z)-.069,rand=randomSequence(Math.round(x*133+z*189));
  const previous=b.softVegetation;
  b.softVegetation=true;
  for(let i=0;i<(compact(b)?22:41);i++){
    const a=TAU*rand(),c=Math.cos(a),s=Math.sin(a);
    const r=width*(.19+.45*rand()),height=h*(.68+.54*rand()),w=.013+width*.013;
    const p=(u,v,l)=>[x+c*r*u-s*l,y+height*v,z+s*r*u+c*l];
    const colour=tint(i%5===0?0xc2b873:0x738539,.65+.63*rand());
    const left=p(.51,.683,-w*.61),right=p(.51,.683,w*.61);
    b.quad('trim',p(.21,0,-w),p(.21,0,w),right,left,colour);
    b.face('trim',[left,right,p(1,.77+.28*rand(),0)],tint(colour,1.14),[0,0,1,0,.5,1]);
  }
  b.softVegetation=previous;
}

// A soft mound of fine arching sedge, fuller and thinner-bladed than the
// upright tufts above.
export function sedge(b,x,z,h,width,{tones=[0x7f8f42,0xa39f58,0x667a36]}={}){
  const y=elevation(x,z)-.03,rand=randomSequence(Math.round(x*211+z*97));
  const previous=b.softVegetation;
  b.softVegetation=true;
  for(let i=0;i<(compact(b)?46:120);i++){
    const a=TAU*rand(),c=Math.cos(a),s=Math.sin(a),r=width*.5*(.35+.65*Math.sqrt(rand())),l=h*(.62+.42*rand()),w=.006+.007*rand();
    const p=(u,v,k)=>[x+c*r*u-s*k,y+l*v,z+s*r*u+c*k],colour=tint(tones[i%tones.length],.62+.6*rand());
    const left=p(.55,.86,-w),right=p(.55,.86,w);
    b.quad('trim',p(.12,0,-w),p(.12,0,w),right,left,tint(colour,.8));
    b.face('trim',[left,right,p(1,.55+.35*rand(),0)],colour,[0,0,1,0,.5,1]);
  }
  b.softVegetation=previous;
}

// A ragged band of uncut grass: single blades in drifts of uneven height,
// with some seeded straw. density is in blades per metre of the run.
export function uncut(b,[x,z],[a,c],width,height,density){
  const rand=randomSequence(Math.round(x*173+z*83)),length=Math.hypot(a-x,c-z);
  const nx=(c-z)/length,nz=-(a-x)/length,previous=b.softVegetation;
  const up=[[0,1,0],[0,1,0],[0,1,0],[0,1,0]];
  const count=Math.round(length*density*(compact(b)?.45:1));
  b.softVegetation=true;
  for(let i=0;i<count;i++){
    const s=(i+rand())/count,off=(rand()+rand()-1)*width*.5;
    const u=x+(a-x)*s+nx*off,v=z+(c-z)*s+nz*off,y=elevation(u,v)-.03;
    const drift=.62+.24*Math.sin(s*length*1.7+off*2)+.16*Math.sin(s*length*4.3+x);
    const straw=rand()<.05+.1*Math.max(0,Math.sin(s*length*.6));
    const h=height*drift*(.6+.7*rand())*(straw?1.2:1),turn=TAU*rand(),lean=h*(.12+.5*rand()),w=.004+.006*rand();
    const cx=Math.cos(turn)*lean,cz=Math.sin(turn)*lean,face=TAU*rand(),p=Math.cos(face)*w,q=Math.sin(face)*w;
    const colour=tint(straw?0xb5a878:[0x7d9c42,0x90ad4c,0x69893a][i%3],.8+.45*rand()),foot=tint(colour,.62);
    // One bent sliver, lit from above like the turf around it.
    b.quad('trim',[u-p,y,v-q],[u+p,y,v+q],[u+cx*.54+p,y+h*.58,v+cz*.54+q],[u+cx,y+h*(1-.25*rand()),v+cz],
      colour,undefined,up,[foot,foot,colour,colour]);
  }
  b.softVegetation=previous;
}

export function briar(b,x,z,h){
  if(!leaves(b))return;
  const y=elevation(x,z)-.087,rand=randomSequence(Math.round(x*347+z*161));
  const previous=b.softVegetation;
  b.softVegetation=true;
  for(let i=0;i<7;i++){
    const a=i*2.399963,c=Math.cos(a),s=Math.sin(a),l=h*(.47+.71*rand());
    const at=t=>[x+c*l*.317*t,y+l*t,z+s*l*.317*t];
    const n=unit([c,.739,s]),across=[-s,0,c];
    b.tube(at(0),at(.91),.015,.006,0x8c8059,3,'trim',false);
    for(const t of [.53,.84,.96])leafCard(b,at(t),across,unit([c*.34,1,s*.34]),.37,.46,
      tile.open,()=>n,()=>[1.16,1.09,.877],rand()<.5,1);
    if(i===2||i===5)leafCard(b,at(.99),across,[0,1,0],.22,.19,tile.blossom,()=>n,()=>[1,.49,.42],false,1);
  }
  b.softVegetation=previous;
}
