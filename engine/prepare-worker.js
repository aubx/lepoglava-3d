import {usePacking} from './packing.js';
import {astcLevels} from './astc.js';

// Only immutable launch data reaches this worker. No scene or GL objects
// cross threads. Return ownership of the output buffers with the reply.
self.onmessage=async({data:{id,bytes,pixels,width,height,options,module}})=>{
  try{
    if(bytes){
      const stream=new CompressionStream('deflate');
      const writer=stream.writable.getWriter();
      const output=new Response(stream.readable).arrayBuffer();
      const [buffer]=await Promise.all([output,writer.write(bytes),writer.close()]);
      self.postMessage({id,result:new Uint8Array(buffer)},[buffer]);
    }else{
      if(module)usePacking(module);
      const result=astcLevels(pixels,width,height,options);
      // Release disposable canvas readbacks before processing the next one.
      pixels.buffer.transfer?.(0);
      self.postMessage({id,result},result?.map(level=>level.data.buffer)??[]);
    }
  }catch{self.postMessage({id});}
};
