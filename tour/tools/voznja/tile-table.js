// Which items reach each tile of a grid, without a list object for every
// tile and without a map to find it: the items of a tile are the numbers
// from starts[tile] up to starts[tile+1] in list, in the order the items
// were given. spans holds four whole numbers for each item: its first and
// last column, then its first and last row.
export class TileTable{
  constructor(spans){
    const count=spans.length>>2;
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(let i=0;i<spans.length;i+=4){
      left=Math.min(left,spans[i]);right=Math.max(right,spans[i+1]);
      top=Math.min(top,spans[i+2]);bottom=Math.max(bottom,spans[i+3]);
    }
    const across=count?right-left+1:0,tiles=count?across*(bottom-top+1):0;
    const starts=new Uint32Array(tiles+1);
    for(let i=0;i<spans.length;i+=4)for(let v=spans[i+2];v<=spans[i+3];v++){
      const at=(v-top)*across-left+1;
      for(let u=spans[i];u<=spans[i+1];u++)starts[at+u]++;
    }
    for(let tile=0;tile<tiles;tile++)starts[tile+1]+=starts[tile];
    const list=new (count>65535?Uint32Array:Uint16Array)(starts[tiles]),next=starts.slice(0,tiles);
    for(let i=0;i<spans.length;i+=4)for(let v=spans[i+2];v<=spans[i+3];v++){
      const at=(v-top)*across-left;
      for(let u=spans[i];u<=spans[i+1];u++)list[next[at+u]++]=i>>2;
    }
    Object.assign(this,{left,right,top,bottom,across,starts,list});
  }
  // The tile at a column and row, or -1 off the grid. Anything that is not
  // a number is off the grid as well.
  tile(u,v){
    return u>=this.left&&u<=this.right&&v>=this.top&&v<=this.bottom?(v-this.top)*this.across+u-this.left:-1;
  }
  // The items of the tile at a column and row for a reader that is in no
  // hurry, or nothing where the tile is empty.
  items(u,v){
    const tile=this.tile(u,v);
    return tile<0||this.starts[tile]===this.starts[tile+1]?undefined:this.list.subarray(this.starts[tile],this.starts[tile+1]);
  }
}
