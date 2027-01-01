import {MathUtils} from 'three';

const min = -16;
const side = 256;
const lattice = new Float64Array(side * side);

function hash(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

for (let y = 0; y < side; y++) {
  for (let x = 0; x < side; x++) {
    lattice[y * side + x] = hash(x + min, y + min);
  }
}

// A repeatable value from 0 to 1 for a place on a painted finish. The painters
// ask for the same whole texels and tiles millions of times, so those answers
// are kept until the town is built, once for all who use the same numbers.
const texels = 512, hashes = new Map();
let building = true;
const forget = [];
export const untilBuilt = drop => {forget.push(drop);};
export function forgetTexels() {
  building = false;
  for (const drop of forget) drop();
}
export function texelHash(a, b, scale = 43758.5453) {
  const key = [a, b, scale].join();
  if (hashes.has(key)) return hashes.get(key);
  let kept = null;
  untilBuilt(() => {kept?.buffer.transfer?.(0); kept = null;});
  const texel = (x, y) => {
    const column = x | 0, row = y | 0, both = column | row;
    const whole = column === x && row === y && both >= 0 && both < texels && building;
    if (whole) {
      kept ??= new Float64Array(texels * texels).fill(-1);
      const value = kept[row * texels + column];
      if (value >= 0) return value;
    }
    const n = Math.sin(x * a + y * b) * scale, value = n - Math.floor(n);
    if (whole) kept[row * texels + column] = value;
    return value;
  };
  hashes.set(key, texel);
  return texel;
}

// Only cache value-noise lattice corners. Per-texel and geometry hashes keep
// their original inputs and evaluation.
export function noise(x, y) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  let s = x - i;
  let t = y - j;
  s *= s * (3 - 2 * s);
  t *= t * (3 - 2 * t);
  const column = i - min;
  const row = j - min;
  if (column < 0 || column >= side - 1 || row < 0 || row >= side - 1) {
    return MathUtils.lerp(MathUtils.lerp(hash(i, j), hash(i + 1, j), s),
      MathUtils.lerp(hash(i, j + 1), hash(i + 1, j + 1), s), t);
  }
  const corner = row * side + column;
  return MathUtils.lerp(MathUtils.lerp(lattice[corner], lattice[corner + 1], s),
    MathUtils.lerp(lattice[corner + side], lattice[corner + side + 1], s), t);
}
