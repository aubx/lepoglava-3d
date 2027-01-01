import {gridNormals,terrainBlocks} from './terrain-grid.js';

// One job per launch. Permanently dense cells use the same array in all
// three tiers, so transfer each buffer just once.
self.onmessage=({data:{pos,xs,zs,keepDetail,roads}})=>{
  const normals=gridNormals(pos,xs.length);
  const blocks=terrainBlocks(pos,xs,zs,keepDetail,roads,pos.length/3>65535?Uint32Array:Uint16Array);
  const buffers=new Set([pos.buffer,normals.buffer]);
  for(const block of blocks)for(const indices of block.options)if(indices)buffers.add(indices.buffer);
  self.postMessage({pos,normals,blocks},[...buffers]);
  self.close();
};
