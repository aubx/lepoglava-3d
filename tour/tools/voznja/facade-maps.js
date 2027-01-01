import * as THREE from 'three';
import {noise,texelHash,untilBuilt} from './texture-noise.js';
import {dataTexture} from './roof-pans.js';

const rand=texelHash(127.1,311.7);

// Each palette keeps its own materials. Identical finishes of the same size
// can use a single texture for painting, upload and sampling.
function finish(sample,baked){
    const sizes=new Map();
    untilBuilt(()=>sizes.clear());
    return size=>{
        if(!sizes.has(size))sizes.set(size,dataTexture(size,sample,true,baked&&baked+size));
        return sizes.get(size);
    };
}

export const stucco=finish(function(u, v, x, y) {
    const chalk = (noise(u * 11, v * 13) - 0.5) * 10;
    const streak = (noise(u * 32, v * 3) - 0.5) * 7;
    const grains = (rand(x, y) - 0.5) * 10;
    return [238 + chalk + streak + grains];
});

export const brick=finish(function(u, v, x, y) {
    const row = Math.floor(v * 15);
    const xCell = u * 4 + (row % 2) * 0.5;
    const bx = Math.floor(xCell);
    const s = xCell - bx;
    const t = v * 15 - row;
    const mortar = Math.min(s, 1 - s) < 0.03 || t < 0.105;
    const variation = rand(bx, row) * 30 + (rand(x, y) - 0.5) * 14;
    return mortar ? [140 + variation, 127 + variation, 112 + variation] : [107 + variation, 56 + variation * 0.64, 42 + variation * 0.54];
});

export const stone=finish(function(u, v, x, y) {
    const a = u * 10;
    const b = v * 6;
    const gx = Math.floor(a);
    const gy = Math.floor(b);
    let lowest = Infinity;
    let second = Infinity;
    let id = 0;
    for (let nx = -1; nx <= 1; nx++) {
        for (let ny = -1; ny <= 1; ny++) {
            const i = gx + nx;
            const j = gy + ny;
            const bi = (i + 10) % 10;
            const bj = (j + 6) % 6;
            const d = Math.hypot(i + 0.20 + rand(bi, bj) * 0.62 - a, j + 0.22 + rand(bi, bj + 20) * 0.57 - b);
            if (d < lowest) {
                second = lowest;
                lowest = d;
                id = rand(bi + 22, bj + 52);
            } else if (d < second) second = d;
        }
    }
    const mortar = 1 - THREE.MathUtils.smoothstep(second - lowest, 0.036, 0.10);
    return [173 + 54 * id - 48 * mortar + (rand(x, y) - 0.5) * 13];
},'facade-stone-');

export const glassMap=finish(function(u, v, x, y) {
    const haze = noise(u * 7.3, v * 8.3 + 25) * 13;
    const sky = THREE.MathUtils.smoothstep(v, 0.22 + 0.15 * noise(u * 13, v * 5), 0.95);
    const diagonal = Math.exp(-Math.abs(u - v * 0.28 - 0.08) * 30) * 9;
    const d = haze + diagonal + rand(x, y) * 3;
    return [24 + 47 * sky + d, 29 + 55 * sky + d, 34 + 59 * sky + d];
});

export const stainedLime=finish(function(u, v, x, y) {
    const smooth = noise(u * 8 + 14, v * 10 + 3);
    const grain = rand(x, y) - 0.5;
    const run = noise(u * 17 + 4, v * 4.6 + 2.9) * 0.44 + noise(u * 23.3, v * 12) * 0.56;
    const stain = THREE.MathUtils.smoothstep(run, .47, .77);
    const abrasion = THREE.MathUtils.smoothstep(noise(u * 47 + 5.2, v * 44.9 - 3.2), .73, .90);
    return [233 + smooth * 18 - stain * 14 - abrasion * 10 + grain * 12];
});
