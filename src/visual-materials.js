import {
  BufferAttribute, BufferGeometry, CanvasTexture, Euler, Matrix3, Matrix4, Mesh, Quaternion, MeshStandardMaterial, Vector3,
  RepeatWrapping, SRGBColorSpace, TextureLoader,
} from 'three';

// Use local metres for UVs, as in Tour. Each 512px diffuse map takes about
// 1.33 MiB including mipmaps. Limit concurrent image decodes on phones.
const scales = {
  asphalt_02: 5.3, asphalt_04: 4, bark_brown_02: 1.8, concrete_pavement: 3.2,
  grass_ground: 3.3, white_plaster_02: 3.7, clay_roof_tiles_02: 3.1,
};

export async function surfaceMaps(light) {
  const maps = {};
  if (light) return maps;
  const loader = new TextureLoader();
  const names = Object.keys(scales);
  async function load() {
    while (names.length) {
      const name = names.shift();
      const url = new URL('./res/' + name + '_diff_mobile.jpg', import.meta.url);
      const map = await loader.loadAsync(url.href).catch(() => null);
      if (!map) continue;
      map.colorSpace = SRGBColorSpace;
      map.wrapS = map.wrapT = RepeatWrapping;
      map.repeat.setScalar(1 / scales[name]);
      map.anisotropy = 4;
      if (name === 'asphalt_02') {
        // Fade the deep fissures in the Tour scan into the lighter, worn
        // aggregate at Dom kulture. One texture replaces the source.
        const finish=paint(512,512,ctx=>{
          ctx.drawImage(map.image,0,0,512,512);
          ctx.fillStyle='rgba(137,134,126,.61)';
          ctx.fillRect(0,0,512,512);
        });
        finish.wrapS=finish.wrapT=RepeatWrapping;
        finish.repeat.copy(map.repeat);
        finish.anisotropy=4;
        maps[name]=finish;
      } else if (name === 'white_plaster_02') {
        // Keep the mineral grain, but reduce large stains on the repainted
        // gallery. Blend around the original scan's average sRGB colour.
        const finish = paint(512, 512, (ctx) => {
          ctx.drawImage(map.image, 0, 0);
          ctx.fillStyle = 'rgba(142,136,123,0.48)';
          ctx.fillRect(0, 0, 512, 512);
        });
        finish.wrapS = finish.wrapT = RepeatWrapping;
        finish.repeat.copy(map.repeat);
        finish.anisotropy = 4;
        maps[name] = finish;
      } else maps[name] = map;
    }
  }
  await Promise.all([load(), load(), load()]);
  return maps;
}

export function paint(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function matte(color, map, tint) {
  const m = new MeshStandardMaterial({ color, roughness: 0.9 });
  if (map) {
    m.map = map;
    m.color.setRGB(...tint);
    m.userData.metric = true;
  }
  return m;
}

// Repeated trim never needs its own scene node. Store only its local
// transform until batch() visits the parent, then reuse one scratch matrix.
const primitives = new WeakMap();
export function staticPart(parent,geometry,material,x,y,z,w,h,d) {
  let list=primitives.get(parent);
  if (!list) primitives.set(parent,list=[]);
  const part={geometry,material,parent,position:new Vector3(x,y,z),scale:new Vector3(w,h,d),rotation:new Euler()};
  list.push(part);
  return part;
}

// Copy each static vertex directly into its final buffer. Keep shared
// quad corners indexed and reuse the same scratch vectors for all facades.
function mergeStatic({material,parts,vertices,indices}, compact) {
  const geo=new BufferGeometry();
  // Use Tour lean.js's normalized bytes directly on phones. Avoid an
  // extra full-sized float copy during upload of the Dom and first block.
  const positions=new Float32Array(vertices*3);
  const normals=compact?new Int8Array(vertices*3):new Float32Array(vertices*3);
  // The gutter and soffit shade have an alpha gradient at each corner.
  const channels=parts[0].geometry.attributes.color?.itemSize??3;
  const byteColor=compact&&material.vertexColors&&channels===3&&parts.every(part=>{
    const {r,g,b}=part.material.color;
    return !part.geometry.attributes.color && Math.min(r,g,b)>=0 && Math.max(r,g,b)<=1;
  });
  const colors=material.vertexColors?new (byteColor?Uint8Array:Float32Array)(vertices*channels):null;
  const uv=material.map?new Float32Array(vertices*2):null;
  const order=vertices>65535?new Uint32Array(indices):new Uint16Array(indices);
  const point=new Vector3(),normal=new Vector3(),transform=new Matrix3();
  const local=new Matrix4(),spin=new Quaternion();
  let first=0,write=0;
  for(const object of parts){
    const {geometry,material:source}=object;
    const matrixWorld=object.matrixWorld ?? local
      .compose(object.position,spin.setFromEuler(object.rotation),object.scale)
      .premultiply(object.parent.matrixWorld);
    const {attributes:a,index}=geometry;
    const count=a.position.count;
    if(colors&&a.color)colors.set(a.color.array,first*channels);
    transform.getNormalMatrix(matrixWorld);
    for(let i=0;i<count;i++){
      const v=first+i;
      point.fromBufferAttribute(a.position,i).applyMatrix4(matrixWorld).toArray(positions,v*3);
      if(a.normal){
        normal.fromBufferAttribute(a.normal,i).applyNormalMatrix(transform);
        if(compact){
          normals[v*3]=Math.round(normal.x*127);
          normals[v*3+1]=Math.round(normal.y*127);
          normals[v*3+2]=Math.round(normal.z*127);
        }else normal.toArray(normals,v*3);
      }
      if(byteColor){
        colors[v*3]=Math.round(source.color.r*255);
        colors[v*3+1]=Math.round(source.color.g*255);
        colors[v*3+2]=Math.round(source.color.b*255);
      }else if(colors&&!a.color)source.color.toArray(colors,v*channels);
      if(!uv)continue;
      if(source.userData.metric&&!object.userData?.unwrapped){
        const flat=Math.abs(normal.y)>.7;
        uv[v*2]=flat||Math.abs(normal.x)<=.7?point.x:point.z;
        uv[v*2+1]=flat?-point.z:point.y;
      }else if(a.uv){
        uv[v*2]=a.uv.getX(i);
        uv[v*2+1]=a.uv.getY(i);
      }
    }
    const length=index?.count??count;
    for(let i=0;i<length;i++)order[write++]=first+(index?index.getX(i):i);
    first+=count;
  }
  geo.setAttribute('position',new BufferAttribute(positions,3));
  geo.setAttribute('normal',new BufferAttribute(normals,3,compact));
  if(colors)geo.setAttribute('color',new BufferAttribute(colors,channels,byteColor));
  if(uv)geo.setAttribute('uv',new BufferAttribute(uv,2));
  geo.setIndex(new BufferAttribute(order,1));
  return geo;
}

export function batch(parent, destination, shadows = false, compact = false) {
  parent.updateMatrixWorld(true);
  const groups = new Map();
  // Repeated window and railing parts share a finish. Resolve its batch
  // once instead of allocating a new array and key for every instance.
  const byMaterial = new Map();
  function collect(object) {
    const {material:source,geometry}=object;
    let group = byMaterial.get(source);
    if (!group) {
      group = groupFor(source);
      byMaterial.set(source, group);
    }
    group.parts.push(object);
    group.vertices+=geometry.attributes.position.count;
    group.indices+=geometry.index?.count??geometry.attributes.position.count;
  }
  function groupFor(source) {
    const cast = shadows && !source.userData.ground && !source.transparent;
    const key = source.isMeshStandardMaterial
      ? [source.map?.id, source.side, source.roughness, source.metalness, cast].join('/')
      : source;
    if (!groups.has(key)) {
      const material = source.clone();
      if (source.isMeshStandardMaterial) {
        material.color.set(0xffffff);
        material.vertexColors = true;
      }
      groups.set(key, { material, cast, parts: [], vertices:0, indices:0 });
    }
    return groups.get(key);
  }
  parent.traverse(object => {
    if (object.isMesh) collect(object);
    const list=primitives.get(object);
    if (!list) return;
    for (const part of list) collect(part);
    primitives.delete(object);
  });
  for (const group of groups.values()) {
    const mesh = new Mesh(mergeStatic(group, compact), group.material);
    group.parts.length = 0;
    mesh.castShadow = group.cast;
    mesh.receiveShadow = shadows && group.material.isMeshStandardMaterial;
    destination.add(mesh);
  }
  parent.clear();
}
