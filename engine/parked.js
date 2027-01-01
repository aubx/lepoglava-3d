import * as THREE from 'three';
import {regional} from './areas.js';
import {parkedMini} from './parked-mini.js';
import {damagedVehicleMaterial,emptyDent,recordDent} from './fleet-damage.js';

const casterTile = 192;
const detail = 0;
const reduced = 1;
const distant = 2;
export const parkedShadowLayer = 1;

function makePaint(material, length, contact) {
    const paint = material.clone();
    const tone = paint.userData.paintTone ?? .70;
    paint.envMapIntensity = .63;
    if (paint.normalMap) paint.normalScale.multiplyScalar(.57);
    paint.onBeforeCompile = shader => {
        shader.uniforms.paintTone = { value:tone };
        shader.uniforms.paintLimits = { value:new THREE.Vector3(contact.front,contact.rear,length) };
        shader.uniforms.paintGlassGuard = { value:tone < .21 ? 1 : 0 };
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>
                attribute float paintEnabled;
                varying float vPaintEnabled;
                varying vec3 vPaintPosition;
            `)
            .replace('#include <color_vertex>', `#include <color_vertex>
                vPaintEnabled = paintEnabled;
                vPaintPosition = position;
            `);
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>
                uniform float paintTone;
                uniform vec3 paintLimits;
                uniform float paintGlassGuard;
                varying float vPaintEnabled;
                varying vec3 vPaintPosition;
            `)
            .replace('#include <color_fragment>', `
                float nearEnd = smoothstep(paintLimits.z * .37,paintLimits.z * .43,abs(vPaintPosition.z));
                float aboveBumper = smoothstep(.41,.54,vPaintPosition.y)
                    * (1.0-smoothstep(.81,.97,vPaintPosition.y));
                float outboard = smoothstep(.48,.66,abs(vPaintPosition.x));
                float luma = dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
                float paintCoverage = diffuseColor.a;
                float chroma = max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))
                    - min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b));
                float lamp = nearEnd * aboveBumper * outboard * smoothstep(.34,.72,luma)
                    * (1.0-smoothstep(.06,.22,chroma));
                #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
                    vec3 painted = vColor.rgb * clamp(sqrt(max(luma,.002)) / paintTone,.25,1.30);
                    float axleDistance = min(abs(vPaintPosition.z-paintLimits.x),abs(vPaintPosition.z-paintLimits.y));
                    float byAxle = 1.0-smoothstep(.28,.42,axleDistance);
                    float low = 1.0-smoothstep(.49,.63,vPaintPosition.y);
                    float wheel = byAxle * low * smoothstep(.64,.81,abs(vPaintPosition.x));
                    float window = smoothstep(1.02,1.14,vPaintPosition.y)
                        * (1.0-smoothstep(1.60,1.70,vPaintPosition.y)) * paintGlassGuard;
                    float outerTrim = 1.0-smoothstep(.20,.37,vPaintPosition.y);
                    float finish = (1.0-max(wheel,max(window,outerTrim))) * diffuseColor.a;
                    diffuseColor.rgb = mix(diffuseColor.rgb,painted,vPaintEnabled * finish * (1.0-lamp));
                #endif
                diffuseColor.rgb *= 1.0 - lamp * .25;
                diffuseColor.a = 1.0;
            `)
            .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
                roughnessFactor = min(mix(roughnessFactor,.39,paintCoverage*.62) + lamp * .17,1.0);
            `)
            .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
                metalnessFactor = mix(metalnessFactor,.25,paintCoverage*.45);
            `);
    };
    paint.customProgramCacheKey = () => 'parked-vehicle-paint';
    return paint;
}

export function contactMaterial() {
    return new THREE.ShaderMaterial({
        uniforms:THREE.UniformsUtils.merge([
            THREE.UniformsLib.fog,
            { groundShade:{value:new THREE.Color(0x151515)} },
        ]),
        fog:true,
        transparent:true,
        depthWrite:false,
        toneMapped:false,
        polygonOffset:true,
        polygonOffsetFactor:-1,
        polygonOffsetUnits:-1,
        vertexShader:`
            attribute vec2 roadPoint;
            attribute vec4 contactPatch;
            attribute float rearContact;
            varying vec2 vRoad;
            varying vec4 vContact;
            varying float vRear;
            #include <fog_pars_vertex>
            void main() {
                vRoad = roadPoint;
                vContact = contactPatch;
                vRear = rearContact;
                vec4 mvPosition = modelViewMatrix * vec4(position,1.0);
                gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }
        `,
        fragmentShader:`
            uniform vec3 groundShade;
            varying vec2 vRoad;
            varying vec4 vContact;
            varying float vRear;
            #include <fog_pars_fragment>

            float softEllipse(vec2 point,vec2 size,float inner) {
                vec2 p = point / size;
                return 1.0-smoothstep(inner,1.0,dot(p,p));
            }

            void main() {
                vec2 size = vContact.xy;
                vec2 center = vec2(0.0,(vContact.w+vRear)*.5);
                float soft = softEllipse(vRoad-vec2(0.0,center.y*.35),size*vec2(.495,.495),.20) * .44;
                float core = softEllipse(vRoad-center,size*vec2(.30,.365),.48) * .72;
                float treadOffset = abs(vRoad.x)-vContact.z;
                float front = softEllipse(vec2(treadOffset,vRoad.y-vContact.w),vec2(.16,.19),.17);
                float rear = softEllipse(vec2(treadOffset,vRoad.y-vRear),vec2(.16,.19),.17);
                float tires = max(front,rear) * .61;
                float shade = 1.0-(1.0-soft)*(1.0-core)*(1.0-tires);
                gl_FragColor = vec4(groundShade,shade);
                #include <colorspace_fragment>
                #include <fog_fragment>
            }
        `,
    });
}

export function measureTireContact(parts, bounds, size) {
    let tireX = 0;
    let frontWeight = 0;
    let frontZ = 0;
    let rearWeight = 0;
    let rearZ = 0;

    for (const { geometry } of parts) {
        const points = geometry.attributes.position;
        for (let i=0;i<points.count;i++) {
            const x = Math.abs(points.getX(i));
            const z = points.getZ(i);
            const clearance = points.getY(i)-bounds.min.y;
            if (clearance < 0 || clearance > .105 || x < size.x * .27 || Math.abs(z) < size.z * .16) continue;
            const weight = 1-clearance*7;
            tireX += x*weight;
            if (z < 0) {
                frontWeight += weight;
                frontZ += z*weight;
            } else {
                rearWeight += weight;
                rearZ += z*weight;
            }
        }
    }
    return {
        x:tireX / (frontWeight+rearWeight) || size.x*.39,
        front:frontWeight ? frontZ/frontWeight : -size.z*.31,
        rear:rearWeight ? rearZ/rearWeight : size.z*.31,
    };
}

// The scan supplies the rubber. Keep the hub and metal rim from the detail
// atlas, whose first tile also contains a fitted sidewall around each rim.
function omitScannedSidewalls(geometry, size) {
    const {index,attributes:{position,uv}} = geometry;
    if (!index || !uv) return;
    const sidewall = i => uv.getX(i) < .25 && uv.getY(i) < .25
        && Math.abs(position.getX(i)) > size.x*.27 && Math.abs(position.getZ(i)) > size.z*.17
        && position.getY(i) < .80;
    const indices = [];
    const remap = new Int32Array(position.count).fill(-1);
    const originals = [];
    for (let i=0;i<index.count;i+=3) {
        const a = index.getX(i), b = index.getX(i+1), c = index.getX(i+2);
        if (sidewall(a) && sidewall(b) && sidewall(c)) continue;
        for (const original of [a,b,c]) {
            if (remap[original] === -1) {
                remap[original] = originals.length;
                originals.push(original);
            }
            indices.push(remap[original]);
        }
    }
    if (indices.length === index.count) return;
    for (const [name,attribute] of Object.entries(geometry.attributes)) {
        const packed = new Float32Array(originals.length*attribute.itemSize);
        for (const [i,original] of originals.entries()) {
            for (let axis=0;axis<attribute.itemSize;axis++) {
                packed[i*attribute.itemSize+axis] = attribute.getComponent(original,axis);
            }
        }
        geometry.setAttribute(name,new THREE.BufferAttribute(packed,attribute.itemSize));
    }
    geometry.setIndex(indices);
    geometry.computeBoundingBox();
}

function describe(model) {
    model.updateWorldMatrix(true,true);
    const fromWorld = new THREE.Matrix4().copy(model.matrixWorld).invert();
    const parts = [];
    const size = new THREE.Box3();
    model.traverse(node => {
        if (!node.isMesh || Array.isArray(node.material)) return;
        const transform = new THREE.Matrix4().multiplyMatrices(fromWorld,node.matrixWorld);
        const geometry = node.geometry.clone().applyMatrix4(transform);
        geometry.computeBoundingBox();
        size.union(geometry.boundingBox);
        parts.push({ geometry, material:node.material });
    });
    const dimensions = size.getSize(new THREE.Vector3());
    const hasScan = parts.some(({material}) => material.name !== 'Parked detail atlas');
    if (hasScan) {
        for (const {geometry, material} of parts) {
            if (material.name === 'Parked detail atlas') omitScannedSidewalls(geometry,dimensions);
        }
    }
    const contact = measureTireContact(parts,size,dimensions);
    for (const part of parts) {
        if (part.material.name === 'Parked detail atlas') {
            part.material = part.material.clone();
            part.material.envMapIntensity = .83;
            if (part.material.map) {
                part.material.map.anisotropy = 8;
                part.material.map.needsUpdate = true;
            }
        } else {
            part.material = makePaint(part.material,dimensions.z,contact);
        }
    }
    return {
        lods:[parts,...[.105,.245].map(cell => parts.map(({geometry,material}) => ({
            geometry:reduceGeometry(geometry,cell),
            material,
        })))],
        size:dimensions,
        center:size.getCenter(new THREE.Vector3()),
        bottom:size.min.y,
        contact,
    };
}

// Cluster positions in model-space metres. Keep independent UVs and normals at
// atlas seams even when their positions merge, so no new maps are required.
function reduceGeometry(source, cell) {
    const position = source.attributes.position;
    const min = source.boundingBox.min;
    const size = source.boundingBox.getSize(new THREE.Vector3());
    const strideY = Math.ceil(size.x/cell)+1;
    const strideZ = strideY*(Math.ceil(size.y/cell)+1);
    const cells = strideZ*(Math.ceil(size.z/cell)+1);
    const cluster = new Uint16Array(position.count);
    const count = new Uint16Array(cells);
    const points = new Float32Array(cells*3);
    const ground = new Float32Array(cells).fill(Infinity);

    for (let i=0;i<position.count;i++) {
        const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
        const id = Math.floor((x-min.x)/cell)
            + Math.floor((y-min.y)/cell)*strideY
            + Math.floor((z-min.z)/cell)*strideZ;
        cluster[i] = id;
        count[id]++;
        points[id*3] += x;
        points[id*3+1] += y;
        points[id*3+2] += z;
        if (y < .012) ground[id] = Math.min(ground[id],y);
    }
    for (let id=0;id<cells;id++) {
        if (!count[id]) continue;
        points[id*3] /= count[id];
        points[id*3+1] = Math.min(ground[id],points[id*3+1]/count[id]);
        points[id*3+2] /= count[id];
    }

    const indices = [];
    const originals = [];
    const remap = new Int32Array(position.count).fill(-1);
    const sourceIndex = source.index;
    const length = sourceIndex?.count ?? position.count;
    for (let i=0;i<length;i+=3) {
        const a = sourceIndex ? sourceIndex.getX(i) : i;
        const b = sourceIndex ? sourceIndex.getX(i+1) : i+1;
        const c = sourceIndex ? sourceIndex.getX(i+2) : i+2;
        if (cluster[a] === cluster[b] || cluster[b] === cluster[c] || cluster[c] === cluster[a]) continue;
        for (const original of [a,b,c]) {
            if (remap[original] === -1) {
                remap[original] = originals.length;
                originals.push(original);
            }
            indices.push(remap[original]);
        }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(indices),1));
    for (const [name,attribute] of Object.entries(source.attributes)) {
        const components = attribute.itemSize;
        const packed = new Float32Array(originals.length*components);
        for (let i=0;i<originals.length;i++) {
            const original = originals[i];
            for (let axis=0;axis<components;axis++) {
                packed[i*components+axis] = name === 'position'
                    ? points[cluster[original]*3+axis]
                    : attribute.getComponent(original,axis);
            }
        }
        geometry.setAttribute(name,new THREE.BufferAttribute(packed,components));
    }
    geometry.boundingBox = source.boundingBox;
    return geometry;
}

function groupSpatially(placements,compact) {
    // On the smaller draw distance, batch the lots on one side of town
    // together. The break south of the square keeps its parking in one row.
    const tileSize = compact ? 288 : 96;
    const south = compact ? 72 : 0;
    const tiles = new Map();
    for (const placement of placements) {
        const {x,z} = placement;
        const key = Math.floor(x/tileSize)+','+Math.floor((z-south)/tileSize);
        if (!tiles.has(key)) tiles.set(key,[]);
        tiles.get(key).push(placement);
    }
    return tiles.values();
}

function instancedGeometry(source) {
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(source.index);
    for (const [name,attribute] of Object.entries(source.attributes)) {
        geometry.setAttribute(name,attribute);
    }
    geometry.boundingBox = source.boundingBox;
    if (source.boundingSphere === null) source.computeBoundingSphere();
    geometry.boundingSphere = source.boundingSphere;
    return geometry;
}

function dentFinish(asset,base) {
    asset.damageMaterials ??= new Map();
    if (!asset.damageMaterials.has(base)) asset.damageMaterials.set(base,damagedVehicleMaterial(base,asset.contact));
    return asset.damageMaterials.get(base);
}

// All rows of a model use the same vertex streams. Its bounds have
// already been measured, and dents change only per-instance attributes.
function uploaded() {
    this.array = null;
}

function buildRow(group, index, placements, asset, damageTargets) {
    const transform = new THREE.Object3D();
    const transformColour = new THREE.Color();
    const row = placements.map(({x,y=0,z,yaw=0,pitch=0,bank=0,colour}) => {
        transform.position.set(x,y,z);
        transform.rotation.set(pitch,yaw,bank,'YXZ');
        transform.updateMatrix();
        return {
            matrix:transform.matrix.clone(),
            center:asset.center.clone().applyMatrix4(transform.matrix),
            color:transformColour.setHex(colour ?? 0xffffff).clone(),
            tint:colour === undefined ? 0 : 1,
            tier:distant,
        };
    });
    const radius = asset.size.length()*.5+.15;
    const sphere = new THREE.Sphere();
    const batches = asset.lods.map((parts,tier) => parts.map(({geometry,material}) => {
        const rendered = instancedGeometry(geometry);
        const canTint = material.name !== 'Parked detail atlas';
        const enabled = canTint ? new THREE.InstancedBufferAttribute(new Float32Array(row.length),1) : null;
        if (enabled) {
            enabled.setUsage(THREE.DynamicDrawUsage);
            rendered.setAttribute('paintEnabled',enabled);
        }
        const fleet = new THREE.InstancedMesh(rendered,material,row.length);
        fleet.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        fleet.name = 'Parked model ' + index + ' LOD ' + tier;
        fleet.receiveShadow = true;
        // The broad sphere includes empty streets between parking lots.
        // Test the cars in this LOD against each camera, including the mirror.
        if (row.length > 1) fleet.intersectsFrustum = frustum => {
            if (!frustum.intersectsObject(fleet)) return false;
            for (const car of row) {
                if (car.tier !== tier) continue;
                sphere.set(car.center,radius).applyMatrix4(fleet.matrixWorld);
                if (frustum.intersectsSphere(sphere)) return true;
            }
            return false;
        };
        if (enabled) {
            fleet.setColorAt(0,row[0].color);
            fleet.instanceColor.setUsage(THREE.DynamicDrawUsage);
        }
        group.add(fleet);
        return {fleet,enabled};
    }));

    function fill() {
        for (const parts of batches) {
            for (const {fleet} of parts) fleet.count = 0;
        }
        for (const car of row) {
            if(car.tier===-1)continue;
            for (const {fleet,enabled} of batches[car.tier]) {
                const i = fleet.count++;
                fleet.setMatrixAt(i,car.matrix);
                if (enabled) {
                    fleet.setColorAt(i,car.color);
                    enabled.setX(i,car.tint);
                }
                const {fleetDentA,fleetDentB} = fleet.geometry.attributes;
                if (fleetDentA) {
                    fleetDentA.set(car.dents?.[0] ?? emptyDent,i*4);
                    fleetDentB.set(car.dents?.[1] ?? emptyDent,i*4);
                }
            }
        }
        for (const parts of batches) {
            for (const {fleet,enabled} of parts) {
                fleet.visible = fleet.count > 0;
                if (!fleet.visible) continue;
                fleet.computeBoundingSphere();
                fleet.instanceMatrix.needsUpdate = true;
                if (enabled) {
                    fleet.instanceColor.needsUpdate = true;
                    enabled.needsUpdate = true;
                }
                const {fleetDentA,fleetDentB} = fleet.geometry.attributes;
                if (fleetDentA) fleetDentA.needsUpdate = fleetDentB.needsUpdate = true;
            }
        }
    }
    fill();

    function enableDamage() {
        for (const parts of batches) for (const {fleet} of parts) {
            fleet.material = dentFinish(asset,fleet.material);
            for (const name of ['fleetDentA','fleetDentB']) {
                const attribute = new THREE.InstancedBufferAttribute(new Float32Array(row.length*4),4);
                attribute.setUsage(THREE.DynamicDrawUsage);
                fleet.geometry.setAttribute(name,attribute);
            }
        }
    }
    let damageEnabled = false;
    for (const [i,{vehicleIndex}] of placements.entries()) damageTargets.set(vehicleIndex,(x,z,speed)=>{
        if (!damageEnabled) {
            enableDamage();
            damageEnabled = true;
        }
        const car = row[i];
        recordDent(car.dents ??= [],x,z,speed,asset.size);
        fill();
    });

    function update(viewer, focal, near, mid, exit, far, landing) {
        // Estimate projected height from the camera lens and distance to each
        // vehicle. Radial distance keeps the choice stable when panning, and
        // keeps nearby cars detailed in the rear mirror as well.
        // Keep the Mini's lamps, badges and trim whole at the café viewpoint,
        // including portrait screens.
        const detailRadius = index === parkedMini.model ? 15 : 0;
        const nearDistance = Math.max(detailRadius, focal*asset.size.y/near)**2;
        const midDistance = (focal*asset.size.y/mid)**2;
        let changed = false;
        for (const car of row) {
            const distance = viewer.distanceToSquared(car.center);
            const range = landing ? landing.distanceToSquared(car.center) : distance;
            const tier = range > far*(car.tier===-1 ? 1 : exit) ? -1
                : batches[detail].length && distance <= nearDistance*(car.tier === detail ? exit : 1) ? detail
                : distance <= midDistance*(car.tier !== distant ? exit : 1) ? reduced : distant;
            if (tier === car.tier) continue;
            car.tier = tier;
            changed = true;
        }
        if (changed) fill();
    }
    return update;
}

// The cached sun shadow map uses the same tiling at both detail settings.
function buildCasters(group, placements, assets, material) {
    const transform = new THREE.Object3D();
    const rows = new Map();
    for (const placement of placements) {
        const key = [placement.model,Math.floor(placement.x/casterTile),Math.floor(placement.z/casterTile)].join();
        if (!rows.has(key)) rows.set(key,[]);
        rows.get(key).push(placement);
    }
    for (const row of rows.values()) for (const {geometry} of assets[row[0].model].lods[distant]) {
        const caster = new THREE.InstancedMesh(geometry,material,row.length);
        caster.name = 'Parked shadow caster';
        caster.layers.set(parkedShadowLayer);
        caster.castShadow = true;
        for (const [i,{x,y=0,z,yaw=0,pitch=0,bank=0}] of row.entries()) {
            transform.position.set(x,y,z);
            transform.rotation.set(pitch,yaw,bank,'YXZ');
            transform.updateMatrix();
            caster.setMatrixAt(i,transform.matrix);
        }
        caster.computeBoundingSphere();
        group.add(caster);
    }
}

// Sample the rendered pavement at each tread. Keep the existing pose as the
// fallback when the sampled surface belongs to an unrelated level or kerb.
function seatOnRoad(placement, asset, ground) {
    if (!ground) return placement;
    const { x,y=0,z,yaw=0,pitch=0,bank=0 } = placement;
    const { x:track,front,rear } = asset.contact;
    const wheel = new THREE.Vector3();
    const rotation = new THREE.Euler(pitch,yaw,bank,'YXZ');
    const footprint = [[-track,front],[track,front],[-track,rear],[track,rear]];
    const supports = () => footprint.map(([u,v]) => {
        wheel.set(u,asset.bottom,v).applyEuler(rotation);
        return ground(x+wheel.x,z+wheel.z).height-wheel.y;
    });
    const [fl,fr,rl,rr] = supports();
    if ([fl,fr,rl,rr].some(level=>!Number.isFinite(level) || Math.abs(level-y)>.24)) return placement;
    const correction = (rise, run) => THREE.MathUtils.clamp(Math.atan2(rise,run),-.115,.115);
    rotation.x += correction((fl+fr-rl-rr)*.5,rear-front);
    rotation.z += correction((fr+rr-fl-rl)*.5,2*track);
    const heights = supports();
    const mean = heights.reduce((sum,height)=>sum+height,0)*.25;
    const support = Math.min(Math.max(...heights)-.004,mean+.032);
    return {...placement,pitch:rotation.x,bank:rotation.z,y:THREE.MathUtils.clamp(support,y-.24,y+.24)};
}

// Bake each tile's contact layer onto the ground mesh when the fleet loads.
// A small grid follows shoulder and driveway grades with one draw per tile.
function addContactShadows(group,tile,assets,material,ground) {
    const columns = 4, rows = 8, stride = columns+1;
    const vertexCount = stride*(rows+1)*tile.length;
    const positions = new Float32Array(vertexCount*3);
    const road = new Float32Array(vertexCount*2);
    const patches = new Float32Array(vertexCount*4);
    const rearAxles = new Float32Array(vertexCount);
    const indices = [];
    const rotation = new THREE.Euler(0,0,0,'YXZ');
    const point = new THREE.Vector3();
    let vertex = 0;
    for (const { x,y=0,z,yaw=0,pitch=0,bank=0,model } of tile) {
        const { size,contact } = assets[model];
        const width = size.x*1.41, length = size.z*1.16;
        rotation.set(pitch,yaw,bank,'YXZ');
        for (let row=0;row<=rows;row++) {
            for (let col=0;col<=columns;col++) {
                const u = (col/columns-.5)*width, v = (row/rows-.5)*length;
                point.set(u,0,v).applyEuler(rotation);
                const px = x+point.x, pz = z+point.z, plane = y+point.y;
                const surface = ground?.(px,pz).height;
                const floor = Number.isFinite(surface)&&Math.abs(surface-plane)<.35 ? surface : plane;
                positions.set([px,floor+.006,pz],vertex*3);
                road.set([u,v],vertex*2);
                patches.set([width,length,contact.x,contact.front],vertex*4);
                rearAxles[vertex] = contact.rear;
                if (row<rows&&col<columns) {
                    indices.push(vertex,vertex+stride,vertex+1,vertex+1,vertex+stride,vertex+stride+1);
                }
                vertex++;
            }
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    geometry.setAttribute('roadPoint',new THREE.BufferAttribute(road,2));
    geometry.setAttribute('contactPatch',new THREE.BufferAttribute(patches,4));
    geometry.setAttribute('rearContact',new THREE.BufferAttribute(rearAxles,1));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();
    const shadow = new THREE.Mesh(geometry,material);
    shadow.name = 'Parked contact shadows';
    group.add(shadow);
    return shadow;
}

export function buildParked(scene, models, placements, compact = false, ground) {
    const group = new THREE.Group();
    group.name = 'Parked vehicles';
    // A filter callback would capture the original models in the same scope
    // as the permanent damage and LOD handlers. Only keep the derived parts.
    const valid = [];
    for (const placement of placements) {
        const {model} = placement;
        if (Number.isInteger(model) && models[model]) valid.push(placement);
    }
    const assets = models.map((model,i)=>model && valid.some(placement=>placement.model===i) ? describe(model) : null);
    if (compact) for (const asset of assets) if (asset) asset.lods[detail] = [];
    const seated = valid.map(placement=>seatOnRoad(placement,assets[placement.model],ground));
    const shadowMaterial = contactMaterial();
    // Keep baked sun shadows independent of the current view and LOD.
    const casterMaterial = new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
    const rows = [];
    const shadows = [];
    const damageTargets = new Map();

    for (const tile of groupSpatially(seated,compact)) {
        const shadow = addContactShadows(group,tile,assets,shadowMaterial,ground);
        if (shadow) shadows.push(shadow);

        const byModel = new Map();
        for (const placement of tile) {
            if (!byModel.has(placement.model)) byModel.set(placement.model,[]);
            byModel.get(placement.model).push(placement);
        }
        for (const [index,row] of byModel) {
            rows.push(buildRow(group,index,row,assets[index],damageTargets));
        }
    }
    // The dynamic paint setting keeps these rows out of the static pass.
    // Leave the distant tier with that pass through its shadow casters.
    if (regional()) for (const asset of assets) if (asset) for (const tier of [detail,reduced]) {
        for (const {geometry,material} of asset.lods[tier]) {
            if (material.name === 'Parked detail atlas') continue;
            for (const attr of Object.values(geometry.attributes)) {
                const stream = attr.isInterleavedBufferAttribute ? attr.data : attr;
                stream.onUpload(uploaded);
            }
            geometry.index?.onUpload(uploaded);
        }
    }
    buildCasters(group,seated,assets,casterMaterial);

    const viewer = new THREE.Vector3(), destination = new THREE.Vector3();
    const near = compact ? .18 : .095;
    const mid = compact ? .045 : .031;
    const hysteresis = 1/.86**2;
    // One instance per finish is enough to link every tile and distance tier.
    // Leave the actual rows and their dent buffers untouched until a hit.
    group.prepareDamage = models => {
        for (const asset of assets) if (asset) for (const {geometry,material} of asset.lods[detail]) {
            const sample = new THREE.InstancedMesh(geometry,dentFinish(asset,material),1);
            if (material.name !== 'Parked detail atlas') sample.setColorAt(0,new THREE.Color());
            models.add(sample);
        }
    };
    group.damage = (index,x,z,speed) => damageTargets.get(index)?.(x,z,speed);
    group.updateLOD = camera => {
        camera.getWorldPosition(viewer);
        group.worldToLocal(viewer);
        const focal = camera.projectionMatrix.elements[5];
        // The flight approaches several lots from beyond the phone's draw
        // distance. Keep the landing view's cars and shadows throughout it.
        // The actual lens and distance still choose each car's mesh detail.
        const landing = camera.userData.flightLanding;
        const origin = landing ? group.worldToLocal(destination.copy(landing.position)) : null;
        const far = ((compact?176:313)*Math.max(1,(landing?.focal ?? focal)*.55))**2;
        for (const update of rows) update(viewer,focal,near,mid,hysteresis,far,origin);
        // A tile whose cars are all beyond their drawing distance has no
        // contact shadow left to ground.
        const reach = Math.sqrt(far*hysteresis);
        for (const shadow of shadows) {
            const {center,radius} = shadow.geometry.boundingSphere;
            shadow.visible = (origin ?? viewer).distanceToSquared(center) < (reach+radius)**2;
        }
    };
    scene.add(group);
    return group;
}
