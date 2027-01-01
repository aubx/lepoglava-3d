import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const QUARTER_TURN = Math.PI / 2;

function seededRandom(seed) {
    return () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    };
}

function paintedTexture(kind) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d');
    const pixels = context.createImageData(size, size);
    const random = seededRandom(80561);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const n = random();
            let shade;
            if (kind === 'stone') {
                const wide = Math.sin(TAU * x / size * 3) * Math.sin(TAU * y / size);
                const deposits = Math.pow(Math.max(0, Math.sin(TAU * x / size * 15 + Math.cos(y / size * TAU) * .81)),7);
                shade = 192 + wide * 12 - (n < .043 ? 61 : 0) + (n > .95 ? 35 : 0) - 13 * deposits + 15 * n;
            } else if (kind === 'slat') {
                const fiber = Math.sin(TAU * y / size * 19 + .56 * Math.sin(TAU*x/size * 2));
                shade = 216 + fiber * 7 + 11 * n - (n < .038 ? 35 : 0);
            } else {
                const paintChip = Math.sin(TAU * x / size * 5 + Math.cos(TAU * y / size * 7));
                shade = 214 + 16 * n + 4 * paintChip + (n > .985 ? 18 : 0) - (n < .026 ? 22 : 0);
            }
            const i = 4 * (y * size + x);
            pixels.data[i] = shade + (kind === 'slat' ? 8 : 0);
            pixels.data[i + 1] = shade + (kind === 'stone' ? 3 : 0);
            pixels.data[i + 2] = shade - (kind === 'slat' ? 6 : 0);
            pixels.data[i + 3] = 255;
        }
    }
    context.putImageData(pixels, 0, 0);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 4;
    return map;
}

function graniteTexture() {
    const size=512;
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    const context=canvas.getContext('2d');
    const random=seededRandom(505571);
    // Washed river-gravel face of the square's concrete tubs (01-centar-04).
    context.fillStyle='#b9b7b1';
    context.fillRect(0,0,size,size);
    const flecks=['#75736e','#93908a','#a8a59d','#dcd9d0','#ebe8e0','#b9b6ae','#86837c','#64615c','#cbc2b0'];
    for(let i=0;i<19500;i++){
        const x=random()*size,y=random()*size;
        const radius=.5+Math.pow(random(),2.4)*3.1;
        context.fillStyle=flecks[Math.floor(random()*flecks.length)];
        context.globalAlpha=.52+random()*.38;
        context.beginPath();
        context.moveTo(x-radius,y-radius*.29);
        context.lineTo(x-radius*.21,y-radius);
        context.lineTo(x+radius*.79,y-radius*.41);
        context.lineTo(x+radius,y+radius*.49);
        context.lineTo(x+radius*.32,y+radius*.96);
        context.lineTo(x-radius*.64,y+radius*.71);
        context.closePath();
        context.fill();
    }
    context.globalAlpha=1;
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.anisotropy=8;
    return map;
}

function leafAtlas() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size * 4;
    canvas.height = size * 2;
    const context = canvas.getContext('2d');
    const random = seededRandom(630173);
    const leaves = [
        ['#355539','#8a995e','#dedbaa','#54754b'],
        ['#3b5f3b','#8da564','#d1d39c','#647e4a'],
        ['#3e5a38','#849559','#c9c28d','#576f40'],
        ['#3b5344','#829987','#bfccba','#607b66'],
    ];
    function blade(x,y,angle,length,span,palette) {
        const [shadow,bright,cream,center]=palette;
        context.save();
        context.translate(x,y);
        context.rotate(angle);
        const glaze=context.createLinearGradient(-span,0,span,-length*.28);
        glaze.addColorStop(0,cream);
        glaze.addColorStop(.24,bright);
        glaze.addColorStop(.37,center);
        glaze.addColorStop(.56,shadow);
        glaze.addColorStop(.77,center);
        glaze.addColorStop(1,cream);
        context.fillStyle=glaze;
        context.strokeStyle=random()>.36?cream:bright;
        context.lineWidth=.9+random()*1.25;
        context.beginPath();
        context.moveTo(0,0);
        context.bezierCurveTo(-span*.89,-length*.15,-span*1.12,-length*.52,0,-length);
        context.bezierCurveTo(span*.96,-length*.61,span*.98,-length*.22,0,0);
        context.fill();
        context.stroke();
        context.strokeStyle='#e2d9a350';
        context.lineWidth=.64;
        context.beginPath();
        context.moveTo(0,-1);
        context.quadraticCurveTo(-span*.14,-length*.40,0,-length*.89);
        context.stroke();
        context.restore();
    }

    for(const [tile,palette] of leaves.entries()){
        const center=size*(tile+.50);
        context.save();
        context.beginPath();
        context.rect(tile*size+5,4,size-10,size-8);
        context.clip();
        for(let stalk=0;stalk<7;stalk++){
            const startX=center+(random()-.5)*68;
            const startY=206+(random()-.5)*65;
            const heading=(stalk-3)*.255+(random()-.5)*.51;
            const length=75+random()*73;
            const finishX=startX+Math.sin(heading)*length;
            const finishY=startY-Math.cos(heading)*length;
            context.strokeStyle='#53593b';
            context.lineWidth=1.6;
            context.beginPath();context.moveTo(startX,startY);context.lineTo(finishX,finishY);context.stroke();
            for(let i=0;i<8;i++){
                const t=.12+.11*i, side=i%2===0?1:-1;
                blade(startX+(finishX-startX)*t,startY+(finishY-startY)*t,
                    heading+side*(.35+random()*.91),17+random()*26,5+random()*8,palette);
            }
            blade(finishX,finishY,heading,16+random()*17,5+random()*5,palette);
        }
        context.restore();
    }

    const flowers=[
        ['#8a5020','#d29922','#efce40','#745127'],
        ['#6b1a1b','#bc3132','#ee5141','#dfb25d'],
        ['#482450','#94539e','#ce91c8','#f4c864'],
        ['#936c65','#e6b6ad','#fff0d9','#e9bb59'],
    ];
    for(const [i,[deep,middle,light,pollen]] of flowers.entries()){
        const cx=size*(i+.50),cy=383;
        const petals=i===1?6:5;
        for(let j=0;j<petals;j++) {
            const angle=TAU*j/petals+.37*i;
            const tip=62+random()*10;
            const w=30+random()*7;
            context.save();context.translate(cx,cy);context.rotate(angle);
            const glaze=context.createRadialGradient(0,-12,7,0,-34,44);
            glaze.addColorStop(0,deep);
            glaze.addColorStop(.42,middle);
            glaze.addColorStop(1,light);
            context.fillStyle=glaze;
            context.beginPath();
            context.moveTo(0,7);
            context.bezierCurveTo(-w*.54,-12,-w*1.11,-tip*.57,-w*.58,-tip*.94);
            context.quadraticCurveTo(-w*.22,-tip*1.12,0,-tip);
            context.quadraticCurveTo(w*.37,-tip*1.115,w*.71,-tip*.90);
            context.bezierCurveTo(w*1.27,-tip*.54,w*.63,-12,0,7);
            context.fill();
            context.strokeStyle='#ffefd23b';
            context.lineWidth=1.1;
            for(let k=-1;k<=1;k++){
                context.beginPath();context.moveTo(0,-8);context.quadraticCurveTo(k*8,-29,k*11,-tip*.76);context.stroke();
            }
            context.restore();
        }
        for(let j=0;j<14;j++){
            const t=random()*TAU,r=random()*8;
            context.fillStyle=j%3===0?deep:pollen;
            context.beginPath();context.arc(cx+r*Math.cos(t),cy+r*Math.sin(t),1+random()*2.2,0,TAU);context.fill();
        }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
}

let cachedMaterials;
function materials() {
    if (cachedMaterials) return cachedMaterials;
    const stone = paintedTexture('stone');
    const aggregate = graniteTexture();
    const metal = paintedTexture('metal');
    const slat = paintedTexture('slat');
    const leaves = leafAtlas();
    const surface = (color, roughness, options = {}) => new THREE.MeshStandardMaterial({ color, roughness, vertexColors:true, ...options });
    cachedMaterials = {
        black: surface('#333d40', .59, { metalness:.25, map: metal }),
        slate: surface('#6b808b', .66, { metalness:.27, map: metal }),
        steel: surface('#606867', .77, { metalness:.33, map: metal }),
        lens: surface('#d5c9a9', .34, { emissive:'#c4b47d',emissiveIntensity:.065 }),
        granite: surface('#d2cfc8', .95, { map:aggregate,bumpMap:aggregate,bumpScale:.022 }),
        soil: surface('#4d4432', 1, { map:stone,bumpMap:stone,bumpScale:.0018 }),
        bark: surface('#625644', .94, { map:slat }),
        foliage: surface('#ffffff', .89, { side:THREE.DoubleSide }),
        bush: surface('#ffffff', .92, { side:THREE.DoubleSide, map:leaves, alphaTest:.35, alphaToCoverage:true }),
    };
    return cachedMaterials;
}

// Bedding plants are lifted in autumn. The standards keep their bare stems.
export function streetKitSeason(winter) {
    const palette = materials();
    palette.bush.visible = palette.foliage.visible = !winter;
}

function tinted(geometry, tint = 1) {
    const color = tint instanceof THREE.Color ? tint : new THREE.Color().setRGB(tint,tint,tint);
    const length = geometry.attributes.position.count;
    const colors = new Float32Array(length * 3);
    for (let i = 0; i < length; i++) {
        colors[i*3] = color.r;
        colors[i*3+1] = color.g;
        colors[i*3+2] = color.b;
    }
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
    return geometry;
}

function profile(sections, steps = 14, linear = false) {
    const surface = new THREE.LatheGeometry(sections.map(([radius,y]) => new THREE.Vector2(radius,y)), steps);
    const uv = surface.attributes.uv;
    const colors = [];
    const circumference = Math.max(...sections.map(section => section[0])) * TAU;
    for (const [j, [,y,shade = 1]] of sections.entries()) {
        for (let i = 0; i <= steps; i++) {
            const angle = TAU * i / steps;
            const variation = shade * (linear ? 1 : .98 + .032 * Math.sin(2*angle + y*.98) + .022 * Math.sin(5*angle + y*4));
            const offset = i*sections.length + j;
            uv.setXY(offset, i / steps * circumference * 1.39, y * 1.39);
            colors[offset*3] = variation;
            colors[offset*3+1] = variation*.998;
            colors[offset*3+2] = variation*.994;
        }
    }
    surface.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
    return surface;
}

function block(x,y,z,width,height,depth,tint = 1) {
    const geometry = new THREE.BoxGeometry(width,height,depth);
    geometry.translate(x,y,z);
    return tinted(geometry,tint);
}

function bar(a,b,startRadius,endRadius,sides = 7,tint = 1) {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const heading = to.clone().sub(from);
    const geometry = new THREE.CylinderGeometry(endRadius,startRadius,heading.length(),sides,1,true);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),heading.normalize()));
    geometry.translate(...from.lerp(to,.5).toArray());
    return tinted(geometry,tint);
}

function combine(parts) {
    const normalized = parts.map(geometry => geometry.index ? geometry : weldByIndex(geometry));
    const geometry = mergeGeometries(normalized);
    for (const part of new Set([...parts,...normalized])) part.dispose();
    return geometry;
}

function weldByIndex(geometry) {
    const count = geometry.attributes.position.count;
    geometry.setIndex(Array.from({length:count},(_,i) => i));
    return geometry;
}

export function streetLampHeads(tall,single=false,fourWay=false) {
    if (fourWay) return [0,Math.PI/2].flatMap(turn=>
        [-1,1].map(side=>({side,turn,top:5.42,reach:.955,neck:.21})));
    return (single ? [1] : [-1,1]).map(side=>({
        side,turn:0,
        top:tall ? (side > 0 ? 7.47 : 6.4) : (side > 0 ? 5.42 : 4.8),
        reach:tall ? (side > 0 ? 1.15 : .965) : .955,
        neck:tall ? .25 : .21,
    }));
}

function lampShaft(tall) {
    const radius = tall ? .086 : .066;
    const shaftEnd = (tall ? 7.47 : 5.42) - .49;
    const ring = tall ? 2.74 : 1.88;
    return [
        [0,-.013,.74],[radius*1.73,-.013,.77],[radius*1.73,.029,.84],[radius*1.59,.055,.91],
        [radius*1.25,.092,.92],[radius,ring-.075,.97],[radius*1.23,ring-.051,.88],[radius*1.23,ring,.93],
        [radius*.78,ring+.035,1.04],[radius*.68,shaftEnd,1],
        [radius*.83,shaftEnd+.075,.96],[radius*.67,shaftEnd+.143,1.09],[0,shaftEnd+.149,.94],
    ];
}

export function streetLampRadius(tall,height) {
    const shaft=lampShaft(tall);
    const next=shaft.findIndex(([,y])=>y>height);
    if(next<1)return 0;
    const [a,y0]=shaft[next-1], [b,y1]=shaft[next];
    return a+(b-a)*(height-y0)/(y1-y0);
}

function lamp(tall,single=false,fourWay=false) {
    const metal = 'slate';
    const radius = tall ? .086 : .066;
    const shafts = [profile(lampShaft(tall),9)];
    const lenses = [];
    const hardware = [];
    if (tall) {
        const panel = block(-.001,.516,.076,.073,.189,.018,.88);
        hardware.push(panel);
        for (const y of [.446,.579]) hardware.push(block(0,y,.087,.015,.013,.008,1.02));
    }
    if (fourWay) shafts.push(profile([
        [.048,4.96,1],[.044,5.33,1],[.030,5.45,1],[.017,5.56,1],[0,5.59,1],
    ],9));
    for (const {side,turn,top,reach,neck} of streetLampHeads(tall,single,fourWay)) {
        const attachment = top - (tall ? 1.52 : 1.12);
        const x = side * (fourWay ? .116 : radius * .91);
        const endY = top - .477;
        const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(x,fourWay ? attachment-.44 : attachment,0),
            new THREE.Vector3(x,top-.50,0),
            new THREE.Vector3(reach*.11*side,top-.234,0),
            new THREE.Vector3(reach*.324*side,top+.036,0),
            new THREE.Vector3(reach*.592*side,top+.069,0),
            new THREE.Vector3(reach*.847*side,top-.078,0),
            new THREE.Vector3(reach*.993*side,top-.291,0),
            new THREE.Vector3(reach*side,endY+.019,0),
        ]);
        shafts.push(tinted(new THREE.TubeGeometry(curve,19,tall ? .030 : .025,5,false),1.04).rotateY(turn));
        for (const y of (fourWay ? [attachment-.16,top-.58] : [attachment+.09,top-.62])) {
            shafts.push(block(x*.61,y,0,fourWay ? .16 : tall ? .094 : .080,.067,.067,.97).rotateY(turn));
        }
        // From the rim up, so the faces look outward.
        const hood = profile([
            [neck*.80,endY-neck*1.155,.92],
            [neck*1.25,endY-neck*1.09,.88],
            [neck*1.24,endY-neck*.96,.91],[neck*.82,endY-neck*.83,.96],
            [neck*.57,endY-neck*.66,1.02],[.076,endY-neck*.45,1.04],
            [.049,endY-neck*.21,.98],[.025,endY+.04,1.01],
        ],10).translate(reach*side,0,0).rotateY(turn);
        const glass = profile([
            [0,endY-neck*1.42,.97],[neck*.45,endY-neck*1.39,.99],
            [neck*.73,endY-neck*1.32,1.04],[neck*.91,endY-neck*1.13,.85],
        ],9).translate(reach*side,0,0).rotateY(turn);
        shafts.push(hood);
        lenses.push(glass);
    }
    const result = {[metal]:combine(shafts),lens:combine(lenses)};
    if (hardware.length) result.steel = combine(hardware);
    return result;
}

function planterHabit(season,index) {
    return season==='spring' ? 0 : season==='summer' ? 1 : season==='late' ? 2 : index%3;
}

const plantingStyles = [
    {crown:[.63,.65,.61], drift:.071, foliage:0, flowers:[1,1,0,0,3,1]},
    {crown:[.82,.70,.70], drift:-.071, foliage:1, flowers:[1,0,1,2,0,3]},
    {crown:[.71,.58,.77], drift:.052, foliage:2, flowers:[0,0,2,1,3,0]},
];

function bedding(seed, habit) {
    const random=seededRandom(seed);
    const style=plantingStyles[habit];
    const bark = [];
    const buds = [];
    const leaves = [];
    const stemQuads = [];
    const up = new THREE.Vector3(0,1,0);
    const between=(a,b)=>a+(b-a)*random();
    const vec=(x,y,z)=>new THREE.Vector3(x,y,z);
    const base=vec(.023*(habit-1),.491,-.024);
    const fork=vec(style.drift*.56,.79,.023);
    const heart=vec(style.drift,.995,.038);

    function branch(origin,point,root,tip,shade) {
        bark.push(bar(origin.toArray(),point.toArray(),root,tip,5,shade));
    }

    function textureBay(point,width,height,heading,roll,slot,flower=false,shade=1) {
        const plane = tinted(new THREE.PlaneGeometry(width,height),shade);
        const uv=plane.attributes.uv;
        const tileX=slot*.25;
        const tileY=flower?0:.5;
        const pad=flower?.195:.025;
        for(let i=0;i<uv.count;i++){
            uv.setXY(i,tileX+.25*(pad+(1-2*pad)*uv.getX(i)),tileY+.5*(pad+(1-2*pad)*uv.getY(i)));
        }
        plane.rotateX(roll);
        plane.rotateY(heading);
        plane.translate(point.x,point.y,point.z);
        buds.push(plane);
    }

    function blade(center,direction,length,width,shade) {
        const dir=vec(Math.cos(direction),between(.08,.51),Math.sin(direction)).normalize();
        const left=dir.clone().cross(up).normalize();
        const tip=center.clone().addScaledVector(dir,length);
        const middle=center.clone().lerp(tip,.46).addScaledVector(up,length*.115);
        leaves.push([
            center, middle.clone().addScaledVector(left,width),
            tip, middle.clone().addScaledVector(left,-width), shade
        ]);
    }

    const stem=base.clone().lerp(fork,.49).add(vec(-.021,0,.022));
    branch(base,stem,.024,.021,.88);
    branch(stem,fork,.021,.015,1.04);
    branch(fork,heart,.015,.007,1.15);

    for(let i=0;i<11;i++){
        const angle=i*2.39996323+habit*.87;
        const bands=i%3;
        const tier=[.91,1.115,1.243][bands]+between(-.070,.055);
        const [span,rise,depth]=style.crown;
        const radial=(bands===0?.37:bands===1?.44:.40)*(bands===2?.62:1);
        const anchor=vec(heart.x+Math.cos(angle)*span*radial,tier+rise*.08,heart.z+Math.sin(angle)*depth*radial);
        const lower=stem.clone().lerp(fork,.35+.056*i);
        const crotch=lower.clone().lerp(anchor,.54).add(vec(0,.022,0));
        branch(lower,crotch,.010-i*.00040,.0051,between(.83,1.17));
        branch(crotch,anchor,.0051,.0020,between(.84,1.20));
        for(let j=0;j<8;j++){
            const a=j*2.399963+i*.72;
            const r=between(.025,.107);
            const point=anchor.clone().add(vec(Math.cos(a)*r,between(-.050,.075),Math.sin(a)*r));
            // Dense flowering standards in 01-centar-04. Overlap the leaf sprays
            // and keep the pale blooms on the outside of the crown.
            const width=between(.155,.245);
            textureBay(point,width,width*between(.95,1.26),angle+j*1.36,between(-.91,.73),style.foliage,false,between(.52,.84));
            if(j===0){
                const tip=point.clone().add(vec(Math.cos(angle)*.066,.054,Math.sin(angle)*.066));
                textureBay(tip,.062,.060,angle+QUARTER_TURN,-.48,3,true,1.1);
            }
            if(j%2===0){
                // The fine twig is painted on the leaf card. The outer leaf
                // gives it a separate silhouette when seen edge-on.
                blade(point,a,between(.035,.068),between(.013,.023),random()<.22?0xa9b079:0x5e793f);
            }
        }
    }

    for(let i=0;i<33;i++){
        const a=i*2.39996323+habit*.88;
        const tier=i%5;
        const radius=between(.045,.222)*(1-.09*tier);
        const point=heart.clone().add(vec(Math.cos(a)*radius,.032+tier*.065,Math.sin(a)*radius));
        const width=between(.163,.237);
        textureBay(point,width,width*between(.82,1.20),a,between(-.76,.66),style.foliage,false,between(.49,.81));
    }

    // Plants at the soil form uneven low clumps. Greens overlap the cup's
    // opening, and upright blossoms sit above them among a few exposed patches.
    const groundColors=[0x3e613b,0x597c43,0x758844,0x70834a,0x557c56];
    for(let i=0;i<26;i++){
        const a=i*2.39996323+habit;
        const span=between(.25,.447);
        const point=vec(Math.cos(a)*span,between(.522,.583),Math.sin(a)*span);
        const width=between(.148,.240);
        textureBay(point,width,width*.80,a,between(-1.30,-.90),3,false,between(.74,.97));
    }
    for(let i=0;i<8;i++){
        const a=TAU*i/8+habit*.82+between(-.16,.16);
        const r=between(.255,.376);
        const g=vec(Math.cos(a)*r,.551,Math.sin(a)*r);
        for(let j=0;j<9;j++){
            const angle=j*2.399963+between(-.16,.16);
            const rr=between(.002,.12);
            const dot=g.clone().add(vec(Math.cos(angle)*rr,between(-.031,.066),Math.sin(angle)*rr));
            const tone=groundColors[(i+j)%groundColors.length];
            blade(dot,angle,between(.040,.082),between(.012,.029),tone);
            if(j%3===0){
                const width=between(.16,.23);
                textureBay(dot,width,width*between(.65,.94),angle,between(-1.26,-.77),3,false,between(.76,1.02));
            }
            if(j%2!==i%2)continue;
            const blossom=dot.clone().add(vec(between(-.025,.023),between(.025,.077),between(-.020,.023)));
            stemQuads.push([dot,blossom,angle]);
            const size=between(.047,.085);
            const variant=style.flowers[(i+Math.floor(j/4))%style.flowers.length];
            textureBay(blossom,size,size*between(.92,1.13),angle+.52,between(-1.40,-.48),variant,true,between(.84,1.11));
        }
    }

    const positions=[], colors=[], uv=[], indices=[];
    for(const [anchor,side,tip,reverse,shade] of leaves){
        const index=positions.length/3,ink=new THREE.Color(shade);
        for(const [i,point] of [anchor,side,tip,reverse].entries()){
            positions.push(...point.toArray());
            colors.push(ink.r*(i===0?.69:1),ink.g*(i===0?.77:1),ink.b*(i===0?.70:1));
            uv.push(i===1?1:i===3?0:.5,i===2?1:0);
        }
        indices.push(index,index+1,index+2,index+2,index+3,index);
    }
    for(const [a,b,heading] of stemQuads) {
        const d=vec(Math.cos(heading)*.0021,0,Math.sin(heading)*.0021);
        const f=a.clone().add(vec(0,-.045,0));
        const index=positions.length/3,ink=new THREE.Color(0x46603c);
        for(const v of [f.clone().sub(d),f.clone().add(d),b.clone().add(d),b.clone().sub(d)]){
            positions.push(...v.toArray());
            colors.push(ink.r,ink.g,ink.b);
            uv.push(0,0);
        }
        indices.push(index,index+1,index+2,index+2,index+3,index);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return {foliage:geometry,bark:combine(bark),bush:combine(buds)};
}

function planter(habit) {
    const base = profile([
        [.001,.018,.62],[.552,.018,.69],[.592,.045,.77],[.617,.080,.90],
        [.636,.125,.95],[.650,.185,1.02],[.659,.241,1.07],[.659,.273,1.02],
        [.649,.280,.83],[.639,.281,.76],
    ],22);
    const upper = profile([
        [.639,.327,.73],[.654,.329,.90],[.666,.345,1.01],[.673,.374,1.02],
        [.674,.418,1.03],[.669,.479,1.07],[.656,.518,1.12],[.632,.550,1.15],
        [.600,.565,1.14],[.568,.561,1.07],[.544,.545,.96],[.530,.514,.81],
        [.529,.486,.72],[.516,.455,.66],[.001,.447,.53],
    ],22);
    const collar=profile([[.641,.279,.84],[.648,.283,.99],[.647,.322,1.07],[.642,.326,.96]],22,true);
    const collarColor=collar.attributes.color;
    const collarPoints=collar.attributes.position;
    for(let i=0;i<collarColor.count;i++){
        const a=Math.atan2(collarPoints.getZ(i),collarPoints.getX(i));
        const aged=Math.pow(Math.max(0,Math.sin(a*2.0+habit*1.91)),3);
        const n=4.2+.23*Math.sin(a*6.02+habit)-.58*aged;
        const t=collarColor.getX(i);
        collarColor.setXYZ(i,t*n*(1.22+.12*aged),t*n*(1.03-.04*aged),t*n*(.82-.16*aged));
    }
    const feet=[];
    for(let i=0;i<3;i++){
        const a=TAU*i/3+.26;
        feet.push(tinted(new THREE.CylinderGeometry(.066,.055,.039,8).translate(Math.cos(a)*.465,.024,Math.sin(a)*.465),.82));
    }
    const soil=profile([[.528,.491,.906],[.493,.481,.92],[.360,.477,.95],[.19,.485,1],[.001,.489,.96]],16);
    const soilPoints=soil.attributes.position,soilUV=soil.attributes.uv;
    for(let i=0;i<soilUV.count;i++){
        soilUV.setXY(i,.51+soilPoints.getX(i)*3.95,.49+soilPoints.getZ(i)*3.95);
    }
    const parts={granite:combine([base,upper,...feet]),steel:collar,soil,...bedding(63484+337*habit,habit)};
    // The exposed-aggregate tubs are about 1.46 m across and 0.68 m to the rim.
    for(const geometry of Object.values(parts))geometry.scale(1.085,1.20,1.085);
    return parts;
}

// Steel bench (Centar 002 and 006): thirteen slim rails up a gently leaning
// back, more across the seat, on three plate frames with flat splayed legs.
function bench() {
    const parts = [];
    const steel = shade => new THREE.Color().setRGB(1.62*shade,1.42*shade,1.31*shade);
    // Three faces are enough for a rail seen from the front, above and behind.
    const rail = (y,z,shade) => {
        const r = .0135, ring = [[-r,-r],[r,-r],[r,r],[-r,r]];
        const side = new THREE.BufferGeometry(), at = [], normal = [], uv = [];
        for (let i = 0; i < 4; i++) {
            const [a,b] = ring[i], [c,d] = ring[(i+1)%4];
            for (const [x,v,w] of [[-.97,b,a],[.97,b,a],[.97,d,c],[-.97,b,a],[.97,d,c],[-.97,d,c]]) at.push(x,y+v,z+w);
            for (let k = 0; k < 6; k++) { normal.push(0,(b+d)/(2*r),(a+c)/(2*r)); uv.push(k%2,.5); }
        }
        side.setAttribute('position',new THREE.Float32BufferAttribute(at,3));
        side.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
        side.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
        parts.push(tinted(side,steel(shade)));
    };
    for (let i = 0; i < 10; i++) rail(.452-.022*Math.sin(Math.PI*i/9),.275-i*.049,1+.05*(i%2));
    for (let i = 0; i < 11; i++) rail(.500+i*.039,-.205-i*.0145,.95+.05*(i%2));
    const beam = (x,a,b,width,depth,shade) => {
        const [y0,z0] = a, [y1,z1] = b, length = Math.hypot(y1-y0,z1-z0);
        const g = new THREE.BoxGeometry(width,length,depth).rotateX(Math.atan2(z1-z0,y1-y0));
        parts.push(tinted(g.translate(x,(y0+y1)/2,(z0+z1)/2),steel(shade)));
    };
    for (const x of [-.95,0,.95]) {
        beam(x,[.425,.285],[.425,-.2],.05,.03,.82);
        beam(x,[.42,-.18],[.925,-.368],.05,.022,.88);
        if (!x) continue;
        beam(x*.93,[.002,.27],[.425,.225],.075,.03,.9);
        beam(x*.93,[.002,-.27],[.425,-.185],.075,.03,.8);
    }
    return { slate:combine(parts) };
}

function bin() {
    const body = profile([[.159,.152,.74],[.170,.175,.82],[.177,.198,.91],[.190,.814,.95]],24);
    const ribs = Array.from({length:28},(_,i)=>{
        const angle = TAU*i/28;
        const x = Math.sin(angle), z = Math.cos(angle);
        return bar([.169*x,.195,.169*z],[.204*x,.818,.204*z],.009,.009,5,.94+i%3*.065);
    });
    const rim = profile([
        [.202,.810,.87],[.236,.827,1.08],[.244,.841,1.09],[.241,.861,1.16],
        [.222,.877,1.11],[.196,.875,1.00],[.180,.864,.84],[.178,.829,.69],
    ],28);
    const foot = profile([
        [0,.001,.79],[.107,.001,.83],[.108,.029,.87],[.061,.049,.9],
        [.052,.172,.94],[.167,.178,.81],[.167,.193,.86],[0,.195,.84],
    ],11);
    const liner = profile([
        [.186,.855,.94],[.177,.842,1.06],[.173,.665,.56],
        [.162,.579,.52],[.105,.556,.44],[.001,.557,.62],
    ],14);
    for (const g of [liner]) for (let i = 0; i < g.attributes.color.count; i++) g.attributes.color.setXYZ(i,.3,.3,.3);
    return { black:combine([body,rim,foot,liner,...ribs]) };
}

/**
 * Builds the square's street furniture in metres, using +Y as up.
 * A bench faces local +Z, while each lamp extends its arms along local ±X.
 */
export function createStreetKit(items) {
    const group = new THREE.Group();
    group.name = 'Oprema Trga Gospe Kunagorske';
    if (items.length === 0) return group;
    const palette = materials();
    const prototypes = new Map();
    const batches = new Map();
    let planted = 0;
    const transform = new THREE.Matrix4();
    // Bench pitch and roll are sampled in the yawed local frame.
    const rotation = new THREE.Euler(0,0,0,'YXZ');

    for (const item of items) {
        const { type,x,y,z,yaw = 0,pitch = 0,roll = 0,single = false,fourWay = false } = item;
        const habit = type === 'planter' ? planterHabit(item.season,planted++) : 0;
        const key = type === 'planter' ? `planter-${habit}` : fourWay ? `${type} four-way` : single ? `${type} single` : type;
        if (!prototypes.has(key)) {
            const prototype = {
                lamp: () => lamp(false,single,fourWay),
                tallLamp: () => lamp(true,single),
                planter: () => planter(habit),
                bench,
                bin,
            }[type]?.();
            if (!prototype) continue;
            prototypes.set(key,prototype);
        }
        transform.makeRotationFromEuler(rotation.set(pitch,yaw,roll));
        transform.setPosition(x,y,z);
        for (const [material, geometry] of Object.entries(prototypes.get(key))) {
            if (!batches.has(material)) batches.set(material,[]);
            batches.get(material).push(geometry.clone().applyMatrix4(transform));
        }
    }

    for (const prototype of prototypes.values()) {
        for (const geometry of Object.values(prototype)) geometry.dispose();
    }
    for (const [material, geometries] of batches) {
        const geometry = combine(geometries);
        geometry.computeBoundingSphere();
        const mesh = new THREE.Mesh(geometry,palette[material]);
        mesh.name = material;
        mesh.castShadow = ['black','slate','granite','bush'].includes(material);
        mesh.receiveShadow = !['lens'].includes(material);
        group.add(mesh);
    }
    return group;
}
