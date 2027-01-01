import {packBlocks as wasmBlocks} from './packing.js';

// A painted sheet costs four bytes a texel on the graphics card and a third
// more for its smaller copies. An iPhone ends a page by its memory, and the
// town wears several hundred such sheets. Its graphics card reads ASTC
// blocks directly: sixteen texels in sixteen bytes, a quarter of the size,
// with no copy unpacked anywhere. The sheets are painted in the page, so
// they are packed in the page too.
//
// Each block of four by four texels stores two colours and, for every texel,
// a place on the line between them. An opaque block has eight places and its
// colours a byte a channel. A block with transparency is tried two ways and
// keeps the closer: eight places on one line through colour and
// transparency together, or four places for the colour and four of its own
// for the transparency. Those are the layouts written here, all of one
// partition.

const places3=[0,9,18,27,37,46,55,64],places2=[0,21,43,64];
const turned3=[0,4,2,6,1,5,3,7],turned2=[0,2,1,3];
const texel=new Uint8Array(64),words=new Uint32Array(texel.buffer),near=new Float32Array(4),far=new Float32Array(4),
  least=new Float32Array(4),most=new Float32Array(4),heldNear=new Float32Array(4),heldFar=new Float32Array(4),
  second=new Uint8Array(16),
  kept=new Uint8Array(16),other=new Float32Array(8),after=[0,2,4,5,7];
let weight=new Uint8Array(16),spare=new Uint8Array(16);
const alphaMask=new Uint32Array(Uint8Array.of(0,0,0,255).buffer)[0];
// Painted patterns repeat in nearby blocks. Keep a fixed scratch table for
// the current sheet, with full word comparison before reusing a result.
const cacheSize=128,cacheAt=new Int32Array(cacheSize),cacheError=new Float64Array(cacheSize),
  cachePixel=new Int32Array(cacheSize);

// A block with transparency has fewer bits for its two colours than a byte a
// channel: 192 steps beside eight places, 48 beside two sets of four. Each
// step is a number of three and a few bits, and stands for a byte by the
// format's own arithmetic. Five threes share eight bits.
let steps48=null,steps192=null,threes=null;
function stepped(bits,factor){
  const byte=new Uint8Array(3<<bits),index=new Uint8Array(256),snap=new Uint8Array(256);
  for(let three=0;three<3;three++)for(let rest=0;rest<1<<bits;rest++){
    const a=rest&1?0x1ff:0,upper=rest>>1;
    const b=bits===4?upper<<6|upper:(upper<<4|upper>>4)&0x1ff;
    byte[three<<bits|rest]=a&0x80|(three*factor+b^a)>>2;
  }
  for(let value=0;value<256;value++){
    let best=0;
    for(let i=1;i<byte.length;i++)if(Math.abs(byte[i]-value)<Math.abs(byte[best]-value))best=i;
    index[value]=best;snap[value]=byte[best];
  }
  return {bits,index,snap};
}
function tables(){
  steps48=stepped(4,22);
  steps192=stepped(6,5);
  threes=new Uint8Array(243).fill(255);
  for(let packed=0;packed<256;packed++){
    let c,t4,t3,t2,t1,t0;
    if((packed>>2&7)===7){c=packed>>3&28|packed&3;t4=t3=2;}
    else{
      c=packed&31;
      if((packed>>5&3)===3){t4=2;t3=packed>>7;}
      else{t4=packed>>7;t3=packed>>5&3;}
    }
    if((c&3)===3){t2=2;t1=c>>4;t0=c>>2&2|c>>2&~(c>>3)&1;}
    else if((c>>2&3)===3){t2=2;t1=2;t0=c&3;}
    else{t2=c>>4;t1=c>>2&3;t0=c&2|c&~(c>>1)&1;}
    const key=t0+3*t1+9*t2+27*t3+81*t4;
    if(threes[key]===255)threes[key]=packed;
  }
}

// The place of each texel between the two colours, and how far off the
// block then is.
function place(count,places){
  const n0=near[0],n1=near[1],n2=near[2],n3=near[3],d0=far[0]-n0,d1=far[1]-n1,d2=far[2]-n2,d3=far[3]-n3;
  const length=d0*d0+d1*d1+d2*d2+d3*d3,scale=length?(count-1)/length:0,top=count-1;
  let error=0;
  for(let i=0,at=0;i<16;i++,at+=4){
    const r=texel[at]-n0,g=texel[at+1]-n1,b=texel[at+2]-n2,a=texel[at+3]-n3;
    let step=Math.round((r*d0+g*d1+b*d2+a*d3)*scale);
    step=step<0?0:step>top?top:step;
    weight[i]=step;
    const part=places[step]/64,e0=d0*part-r,e1=d1*part-g,e2=d2*part-b,e3=d3*part-a;
    error+=e0*e0+e1*e1+e2*e2+e3*e3;
  }
  return error;
}

// The two colours that suit the places chosen, by least squares.
function refit(places,snap){
  let aa=0,ab=0,bb=0,l0=0,l1=0,l2=0,l3=0,h0=0,h1=0,h2=0,h3=0;
  for(let i=0,at=0;i<16;i++,at+=4){
    const b=places[weight[i]]/64,a=1-b,t0=texel[at],t1=texel[at+1],t2=texel[at+2],t3=texel[at+3];
    aa+=a*a;ab+=a*b;bb+=b*b;
    l0+=a*t0;l1+=a*t1;l2+=a*t2;l3+=a*t3;
    h0+=b*t0;h1+=b*t1;h2+=b*t2;h3+=b*t3;
  }
  const scale=aa*bb-ab*ab;
  if(scale<1e-4)return false;
  least[0]=edge((bb*l0-ab*h0)/scale,snap);least[1]=edge((bb*l1-ab*h1)/scale,snap);
  least[2]=edge((bb*l2-ab*h2)/scale,snap);least[3]=edge((bb*l3-ab*h3)/scale,snap);
  most[0]=edge((aa*h0-ab*l0)/scale,snap);most[1]=edge((aa*h1-ab*l1)/scale,snap);
  most[2]=edge((aa*h2-ab*l2)/scale,snap);most[3]=edge((aa*h3-ab*l3)/scale,snap);
  return true;
}
// A byte, or the nearest one the block's steps can say.
const edge=(value,snap)=>{
  value=value<0?0:value>255?255:Math.round(value);
  return snap?snap[value]:value;
};

// Accumulate the means and covariance once. The endpoint fits for both
// transparency layouts use the same observations. Byte products and the
// corrections by sixteenths are represented exactly here.
const stats=new Float64Array(16);
function moments(withAlpha){
  let rSum=0,gSum=0,bSum=0,aSum=0,lowest=255,highest=0;
  let rr=0,rg=0,rb=0,ra=0,gg=0,gb=0,ga=0,bb=0,ba=0,aa=0;
  for(let at=0;at<64;at+=4){
    const r=texel[at],g=texel[at+1],b=texel[at+2];
    rSum+=r;gSum+=g;bSum+=b;
    rr+=r*r;rg+=r*g;rb+=r*b;gg+=g*g;gb+=g*b;bb+=b*b;
    if(withAlpha){
      const a=texel[at+3];
      aSum+=a;ra+=r*a;ga+=g*a;ba+=b*a;aa+=a*a;
      if(a<lowest)lowest=a;
      if(a>highest)highest=a;
    }
  }
  const m0=rSum/16,m1=gSum/16,m2=bSum/16,m3=aSum/16;
  stats[0]=m0;stats[1]=m1;stats[2]=m2;stats[3]=m3;
  stats[4]=rr-rSum*m0;stats[5]=rg-rSum*m1;stats[6]=rb-rSum*m2;
  stats[7]=gg-gSum*m1;stats[8]=gb-gSum*m2;stats[9]=bb-bSum*m2;
  stats[10]=ra-rSum*m3;stats[11]=ga-gSum*m3;stats[12]=ba-bSum*m3;stats[13]=aa-aSum*m3;
  stats[14]=lowest;stats[15]=highest;
}

// One line through all four channels: its two ends in near and far, the
// places in weight.
function line(count,places,snap){
  const m0=stats[0],m1=stats[1],m2=stats[2],m3=stats[3];
  const rr=stats[4],rg=stats[5],rb=stats[6],gg=stats[7],gb=stats[8],bb=stats[9];
  const ra=stats[10],ga=stats[11],ba=stats[12],aa=stats[13];
  // The line the texels lie along: the direction they spread most in.
  let x0,x1,x2,x3;
  if(rr>=gg&&rr>=bb&&rr>=aa){x0=rr;x1=rg;x2=rb;x3=ra;}
  else if(gg>=bb&&gg>=aa){x0=rg;x1=gg;x2=gb;x3=ga;}
  else if(bb>=aa){x0=rb;x1=gb;x2=bb;x3=ba;}
  else{x0=ra;x1=ga;x2=ba;x3=aa;}
  for(let round=0;round<4;round++){
    const y0=rr*x0+rg*x1+rb*x2+ra*x3,y1=rg*x0+gg*x1+gb*x2+ga*x3,y2=rb*x0+gb*x1+bb*x2+ba*x3,y3=ra*x0+ga*x1+ba*x2+aa*x3;
    const size=Math.max(Math.abs(y0),Math.abs(y1),Math.abs(y2),Math.abs(y3));
    if(!size)break;
    x0=y0/size;x1=y1/size;x2=y2/size;x3=y3/size;
  }
  const length=x0*x0+x1*x1+x2*x2+x3*x3;
  let first=Infinity,last=-Infinity;
  for(let at=0;at<64;at+=4){
    const along=(texel[at]-m0)*x0+(texel[at+1]-m1)*x1+(texel[at+2]-m2)*x2+(texel[at+3]-m3)*x3;
    if(along<first)first=along;
    if(along>last)last=along;
  }
  first/=length;last/=length;
  near[0]=edge(m0+x0*first,snap);near[1]=edge(m1+x1*first,snap);near[2]=edge(m2+x2*first,snap);near[3]=edge(m3+x3*first,snap);
  far[0]=edge(m0+x0*last,snap);far[1]=edge(m1+x1*last,snap);far[2]=edge(m2+x2*last,snap);far[3]=edge(m3+x3*last,snap);
  return fit(count,places,snap);
}

function fit(count,places,snap){
  let error=place(count,places);
  // Move the two colours to suit the places, and keep the move if the block
  // comes out closer. A block within a step of a byte is close enough.
  for(let round=0;round<1&&error>64&&refit(places,snap);round++){
    heldNear.set(near);heldFar.set(far);
    const steps=weight;
    weight=spare;spare=steps;
    near.set(least);far.set(most);
    const moved=place(count,places);
    if(moved<error){error=moved;continue;}
    near.set(heldNear);far.set(heldFar);
    spare=weight;weight=steps;
    break;
  }
  return error;
}

// Find the colours at the ends of the principal axis of the RGB samples.
function colourEnds(snap){
  const m0=stats[0],m1=stats[1],m2=stats[2];
  const rr=stats[4],rg=stats[5],rb=stats[6],gg=stats[7],gb=stats[8],bb=stats[9];
  let x0,x1,x2;
  if(rr>=gg&&rr>=bb){x0=rr;x1=rg;x2=rb;}
  else if(gg>=bb){x0=rg;x1=gg;x2=gb;}
  else{x0=rb;x1=gb;x2=bb;}
  for(let round=0;round<4;round++){
    const y0=rr*x0+rg*x1+rb*x2,y1=rg*x0+gg*x1+gb*x2,y2=rb*x0+gb*x1+bb*x2;
    const size=Math.max(Math.abs(y0),Math.abs(y1),Math.abs(y2));
    if(!size)break;
    x0=y0/size;x1=y1/size;x2=y2/size;
  }
  const length=x0*x0+x1*x1+x2*x2;
  let first=Infinity,last=-Infinity;
  for(let at=0;at<64;at+=4){
    const along=(texel[at]-m0)*x0+(texel[at+1]-m1)*x1+(texel[at+2]-m2)*x2;
    if(along<first)first=along;
    if(along>last)last=along;
  }
  if(length){first/=length;last/=length;}else first=last=0;
  near[0]=edge(m0+x0*first,snap);near[1]=edge(m1+x1*first,snap);near[2]=edge(m2+x2*first,snap);
  far[0]=edge(m0+x0*last,snap);far[1]=edge(m1+x1*last,snap);far[2]=edge(m2+x2*last,snap);
}

// The alpha channel of an opaque block is constant. The same calculation
// for RGB needs only a 3×3 covariance matrix, and its fourth endpoint has no
// effect on places, error, or the choice to refit.
function opaqueLine(){
  colourEnds(null);
  near[3]=far[3]=255;
  return fit(8,places3,null);
}

// A line for the colour and one of its own for the transparency, four
// places on each. Returns how far off the block then is.
function apart(snap){
  colourEnds(snap);
  near[3]=snap[stats[14]];far[3]=snap[stats[15]];
  const n0=near[0],n1=near[1],n2=near[2],n3=near[3],d0=far[0]-n0,d1=far[1]-n1,d2=far[2]-n2,d3=far[3]-n3;
  const colour=d0*d0+d1*d1+d2*d2,scale=colour?3/colour:0;
  let error=0;
  for(let i=0,at=0;i<16;i++,at+=4){
    const r=texel[at]-n0,g=texel[at+1]-n1,b=texel[at+2]-n2,a=texel[at+3]-n3;
    let step=Math.round((r*d0+g*d1+b*d2)*scale);
    step=weight[i]=step<0?0:step>3?3:step;
    let clear=d3?Math.round(a/d3*3):0;
    clear=second[i]=clear<0?0:clear>3?3:clear;
    const part=places2[step]/64,e0=d0*part-r,e1=d1*part-g,e2=d2*part-b,e3=d3*places2[clear]/64-a;
    error+=e0*e0+e1*e1+e2*e2+e3*e3;
  }
  return error;
}

// Write a few bits at a place in a block.
function put(out,to,bit,value){
  const at=to+(bit>>3);
  value<<=bit&7;
  out[at]|=value;
  if(value>255)out[at+1]|=value>>8;
}

// The eight ends of a block with transparency in the steps given, from bit
// 17: each one's bits, with the threes of five at a time between them.
function writeEnds(out,to,{bits,index}){
  let bit=17;
  for(let from=0;from<8;from+=5){
    const count=Math.min(5,8-from);
    let key=0;
    for(let i=count-1;i>=0;i--){
      const c=from+i>>1,value=index[from+i&1?far[c]:near[c]];
      key=key*3+(value>>bits);
    }
    const packed=threes[key];
    for(let i=0;i<count;i++){
      const c=from+i>>1,value=index[from+i&1?far[c]:near[c]];
      put(out,to,bit,value&(1<<bits)-1);bit+=bits;
      const wide=i===2||i===4?1:2;
      put(out,to,bit,packed>>after[i]&(1<<wide)-1);bit+=wide;
    }
  }
}

// Pack RGBA bytes into ASTC 4×4 blocks. Rows are read from the last to the
// first when flip is set, as a canvas is sent with its first row on top.
// Where clear is set nothing shows of a fully transparent texel, and beside
// texels that show it takes their colour: the block then keeps its places
// for the edge of the shape. astcBlocks.off is how far off the sheet came
// out, as the mean square of a byte.
export function astcBlocks(source,width,height,flip=false,clear=false){
  return packBlocks(source,width,height,flip,clear,Infinity);
}

function packBlocks(source,width,height,flip,clear,worst){
  if(!threes)tables();
  const packed=wasmBlocks(source,width,height,flip,clear,steps48,steps192,threes);
  if(packed){
    astcBlocks.off=packed.off;
    return packed.off>worst?null:packed.data;
  }
  const across=width+3>>2,down=height+3>>2,out=new Uint8Array(across*down*16);
  const channels=across*down*64,limit=worst*channels;
  // Every block contributes a non-negative error. Check the same division
  // as the final comparison in case the product rounded near the threshold.
  function overLimit(){return off>=limit&&off/channels>worst;}
  const pixels=ArrayBuffer.isView(source)&&source.BYTES_PER_ELEMENT===1&&source.byteOffset%4===0?
    new Uint32Array(source.buffer,source.byteOffset,source.byteLength>>2):null;
  cacheAt.fill(-1);
  let off=0;
  const step=flip?-width:width;
  for(let by=0,to=0;by<down;by++){
    for(let bx=0;bx<across;bx++,to+=16){
      let same=true,opaque=true,origin=-1;
      if(pixels&&bx*4+3<width&&by*4+3<height){
        origin=(flip?height-1-by*4:by*4)*width+bx*4;
        let from=origin;
        const first=pixels[from];
        let alpha=alphaMask,different=0;
        for(let i=0;i<16;i+=4,from+=step){
          const a=pixels[from],b=pixels[from+1],c=pixels[from+2],d=pixels[from+3];
          words[i]=a;words[i+1]=b;words[i+2]=c;words[i+3]=d;
          alpha&=a&b&c&d;
          different|=(a^first)|(b^first)|(c^first)|(d^first);
        }
        opaque=(alpha>>>0)===alphaMask;
        same=different===0;
      }else{
        for(let y=0,at=0;y<4;y++){
          const row=Math.min(by*4+y,height-1),fromRow=(flip?height-1-row:row)*width;
          for(let x=0;x<4;x++,at+=4){
            const from=(fromRow+Math.min(bx*4+x,width-1))*4;
            texel[at]=source[from];texel[at+1]=source[from+1];texel[at+2]=source[from+2];texel[at+3]=source[from+3];
            if(words[at>>2]!==words[0])same=false;
            if(texel[at+3]!==255)opaque=false;
          }
        }
      }
      if(same){
        // A flat block has the same two endpoints and all places are zero.
        const r=texel[0],g=texel[1],b=texel[2],a=texel[3];
        out[to]=opaque?0x53:0x42;
        out[to+1]=opaque?0:0x80;
        out[to+2]=1|r<<1;out[to+3]=r>>7|r<<1;
        out[to+4]=r>>7|g<<1;out[to+5]=g>>7|g<<1;
        out[to+6]=g>>7|b<<1;out[to+7]=b>>7|b<<1;
        out[to+8]=b>>7;
        if(!opaque){
          out[to+8]|=a<<1;out[to+9]=a>>7|a<<1;out[to+10]=a>>7;
        }
        continue;
      }
      let entry=-1;
      if(origin>=0){
        const hash=words[0]^Math.imul(words[5],31)^Math.imul(words[10],127)^Math.imul(words[15],8191);
        entry=(hash^hash>>>7^hash>>>17^hash>>>25)&(cacheSize-1);
        const prior=cacheAt[entry];
        if(prior>=0){
          let i=0;
          let from=cachePixel[entry];
          while(i<16&&words[i]===pixels[from]&&words[i+1]===pixels[from+1]&&
            words[i+2]===pixels[from+2]&&words[i+3]===pixels[from+3]){
            i+=4;
            from+=step;
          }
          if(i===16){
            out.copyWithin(to,prior,prior+16);
            off+=cacheError[entry];
            if(overLimit())return null;
            continue;
          }
        }
        cachePixel[entry]=origin;
        cacheAt[entry]=to;
      }
      if(clear&&!opaque){
        let r=0,g=0,b=0,shown=0;
        for(let at=0;at<64;at+=4)if(texel[at+3]){r+=texel[at];g+=texel[at+1];b+=texel[at+2];shown++;}
        if(shown&&shown<16){
          r=Math.round(r/shown);g=Math.round(g/shown);b=Math.round(b/shown);
          for(let at=0;at<64;at+=4)if(!texel[at+3]){texel[at]=r;texel[at+1]=g;texel[at+2]=b;}
        }
      }
      // 0 is one line with a byte a channel, 1 one line in 192 steps, 2 the
      // colour and the transparency apart.
      let kind=0,error;
      moments(!opaque);
      if(opaque)error=opaqueLine();
      else{
        const split=apart(steps48.snap);
        other.set(near);other.set(far,4);
        kept.set(weight);
        const joined=line(8,places3,steps192.snap);
        error=Math.min(joined,split);
        if(joined<=split)kind=1;
        else{
          kind=2;
          for(let c=0;c<4;c++){near[c]=other[c];far[c]=other[c+4];}
          weight.set(kept);
        }
      }
      off+=error;
      if(overLimit())return null;
      if(entry>=0)cacheError[entry]=error;
      // The second colour is the brighter one. The other order means
      // something else to the decoder.
      if(far[0]+far[1]+far[2]<near[0]+near[1]+near[2]){
        const top=kind===2?3:7;
        for(let c=0;c<4;c++){const swap=near[c];near[c]=far[c];far[c]=swap;}
        for(let i=0;i<16;i++)weight[i]=top-weight[i];
        if(kind===2)for(let i=0;i<16;i++)second[i]=3-second[i];
      }
      // Eleven bits of layout, one partition, the kind of colours, then the
      // colours from bit 17. The places fill the block from its far end
      // backwards.
      const fine=opaque||kind===1;
      out[to]=fine?0x53:0x42;
      out[to+1]=(opaque?0:0x80)|(kind===2?4:0);
      out[to+2]=1;
      if(kind===1)writeEnds(out,to,steps192);
      else if(kind===2){
        writeEnds(out,to,steps48);
        // Two bits below the places say the transparency has its own.
        put(out,to,62,3);
      }else for(let c=0,at=to+2;c<(opaque?3:4);c++){
        out[at]|=near[c]<<1&255;out[++at]|=near[c]>>7;
        out[at]|=far[c]<<1&255;out[++at]|=far[c]>>7;
      }
      if(fine){
        let low=0,high=0;
        for(let i=0;i<8;i++){
          high=high<<3|turned3[weight[i]];
          low=low<<3|turned3[weight[i+8]];
        }
        out[to+10]=low;out[to+11]=low>>>8;out[to+12]=low>>>16;
        out[to+13]=high;out[to+14]=high>>>8;out[to+15]=high>>>16;
      }else for(let i=0;i<16;i+=2){
        out[to+15-(i>>1)]=turned2[weight[i]]<<6|turned2[second[i]]<<4|
          turned2[weight[i+1]]<<2|turned2[second[i+1]];
      }
    }
  }
  astcBlocks.off=off/channels;
  return astcBlocks.off>worst?null:out;
}

// Half the size in each direction. A colour is averaged as light, which is
// how the graphics card makes the smaller copies of an sRGB sheet. An odd
// width or height shares its three texels by how much of each lies within.
let light=null,shade=null;
function curves(){
  light=new Float32Array(256);
  shade=new Uint8Array(4097);
  for(let i=0;i<256;i++){const v=i/255;light[i]=v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}
  for(let i=0;i<=4096;i++){const v=i/4096;shade[i]=Math.round((v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055)*255);}
}
function taps(size,half){
  const share=new Float32Array(half*3);
  for(let i=0;i<half;i++){
    if(size===1)share[i*3]=1;
    else if(size&1){share[i*3]=(half-i)/size;share[i*3+1]=half/size;share[i*3+2]=(i+1)/size;}
    else share[i*3]=share[i*3+1]=.5;
  }
  return share;
}
export function halve(source,width,height,srgb,out=null){
  if(!light)curves();
  const w=Math.max(1,width>>1),h=Math.max(1,height>>1);
  if(!(out?.length>=w*h*4))out=new Uint8Array(w*h*4);
  // An even sheet has exactly four equal shares per output texel.
  if(!(width&1)&&!(height&1)){
    const row=width*4;
    for(let y=0,to=0;y<h;y++)for(let x=0,from=y*row*2;x<w;x++,from+=8,to+=4){
      const below=from+row;
      if(srgb){
        for(let c=0;c<3;c++){
          const i=from+c,j=below+c;
          out[to+c]=shade[Math.round((light[source[i]]+light[source[i+4]]+light[source[j]]+light[source[j+4]])*1024)];
        }
        out[to+3]=(source[from+3]+source[from+7]+source[below+3]+source[below+7]+2)>>2;
      }else{
        for(let c=0;c<4;c++){
          const i=from+c,j=below+c;
          out[to+c]=(source[i]+source[i+4]+source[j]+source[j+4]+2)>>2;
        }
      }
    }
    return {data:out,width:w,height:h};
  }
  const sx=taps(width,w),sy=taps(height,h);
  for(let y=0,to=0;y<h;y++){
    for(let x=0;x<w;x++,to+=4){
      let r=0,g=0,b=0,a=0;
      for(let j=0;j<3;j++){
        const wy=sy[y*3+j];
        if(!wy)continue;
        const row=Math.min(height-1,y*2+j)*width;
        for(let i=0;i<3;i++){
          const share=sx[x*3+i]*wy;
          if(!share)continue;
          const from=(row+Math.min(width-1,x*2+i))*4;
          if(srgb){r+=light[source[from]]*share;g+=light[source[from+1]]*share;b+=light[source[from+2]]*share;}
          else{r+=source[from]*share;g+=source[from+1]*share;b+=source[from+2]*share;}
          a+=source[from+3]*share;
        }
      }
      if(srgb){out[to]=shade[Math.round(r*4096)];out[to+1]=shade[Math.round(g*4096)];out[to+2]=shade[Math.round(b*4096)];}
      else{out[to]=Math.round(r);out[to+1]=Math.round(g);out[to+2]=Math.round(b);}
      out[to+3]=Math.round(a);
    }
  }
  return {data:out,width:w,height:h};
}

// A sheet and, when asked for, its smaller copies down to a single texel.
// Nothing comes back for a sheet that would come out further off than
// worst: one that holds numbers and no picture, or colours no line runs
// through.
export function astcLevels(pixels,width,height,{flip=false,srgb=true,mipmaps=true,clear=false,worst=Infinity}={}){
  const top=packBlocks(pixels,width,height,flip,clear,worst);
  if(!top)return null;
  const levels=[{data:top,width,height}];
  let level={data:pixels,width,height};
  // The smaller copies are worked out in two sheets kept for the purpose,
  // each read from the other.
  for(let turn=0;mipmaps&&(level.width>1||level.height>1);turn^=1){
    level=halve(level.data,level.width,level.height,srgb,worked[turn]);
    worked[turn]=level.data;
    levels.push({data:astcBlocks(level.data,level.width,level.height,flip,clear),width:level.width,height:level.height});
  }
  return levels;
}
const worked=[null,null];
