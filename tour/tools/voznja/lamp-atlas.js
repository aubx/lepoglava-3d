// The roads cover several kilometres, but most of the hills are unlit.
// Keep the original two-metre sample spacing and a single 4 MiB texture.
// Each 32 m patch gets a one-texel border for hardware interpolation.
// Small patches avoid allocating entire hillsides for a roadside lamp.
// Reserve the top left of the texture for a directory reaching 8,192 m
// in each direction from the square. (0,0) means an unlit patch.
const span=16,stride=span+2,scale=2,half=256;
export const atlasWidth=1024;
const columns=Math.floor(atlasWidth/stride);
const reserved=Math.ceil(2*half/stride);
const address=(u,v)=>4*(u+v*atlasWidth);

export function lampAtlas(){
  const pixels=new Uint8Array(4*atlasWidth**2);
  let next=reserved;
  function tile(i,j){
    const index=address(i+half,j+half);
    if(!pixels[index]&&!pixels[index+1]){
      if(next%columns===0&&next<reserved*columns)next+=reserved;
      if(next>=columns**2)throw Error('Street lighting atlas full');
      pixels[index]=next%columns;
      pixels[index+1]=Math.floor(next/columns);
      next++;
    }
    return address(1+stride*pixels[index],1+stride*pixels[index+1]);
  }
  function pool(x,z,radius,level,channel=0){
    const u=x/scale-.5,v=z/scale-.5,r=radius/scale;
    const min=a=>Math.max(-half,Math.floor((a-r-1)/span));
    const max=a=>Math.min(half-1,Math.floor((a+r+1)/span));
    for(let i=min(u);i<=max(u);i++)for(let j=min(v);j<=max(v);j++){
      const origin=tile(i,j)+channel;
      const a=u-i*span,b=v-j*span;
      for(let p=Math.max(-1,Math.ceil(a-r));p<=Math.min(span,a+r);p++)
        for(let q=Math.max(-1,Math.ceil(b-r));q<=Math.min(span,b+r);q++){
          const d=((p-a)**2+(q-b)**2)/(r*r);
          if(d>1)continue;
          const offset=origin+address(p,q);
          pixels[offset]=Math.min(255,pixels[offset]+level*255*(1-d)**2/(1+d*4.4));
        }
    }
  }
  return {pixels,pool};
}

// The same lookup shades roads, buildings, vehicles and snowy plants.
export function readLampAtlas(name,sampler){
  return `
    vec4 ${name}(vec2 xz){
      vec2 uv=xz/${scale}.;
      vec2 cell=floor(uv/${span}.);
      if(any(greaterThanEqual(abs(cell+.5),vec2(${half}.))))return vec4(0.);
      vec2 page=floor(texelFetch(${sampler},ivec2(cell)+${half},0).rg*255.+.5);
      if(page.x+page.y<.5)return vec4(0.);
      vec2 at=page*${stride}.+1.+(uv-cell*${span}.);
      return texture2D(${sampler},at/${atlasWidth}.);
    }
  `;
}
