// Local metres, +u toward the church and +w away from the street.
// The October 2025 photos show a much longer lower flight than the
// equal flights on sheet 1.01. Count the landing as the final rise.
// The inside wall, planter and locker positions are photo estimates.
const front = -4.9, depth = 4.8, tread = .30, landingWidth = 1.55;
const start = 7.5, upper = 6, lower = 12;
// Terrace elevation relative to the hall origin, above the sloping walk.
const deck = 2.72, riser = .17;
const landing = deck - upper*riser, bottom = landing - lower*riser;
const second = start + (upper-1)*tread + landingWidth;
const foot = second + (lower-1)*tread;
export const hallStairs = {
  front, depth, tread, landingWidth, start, upper, lower, second, foot,
  deck, riser, landing, bottom, postRadius:.122, lockerWidth:2.36, lockerDepth:.74,
  inner:-.97, lockerX:foot+1.48, lockerZ:-2.52,
  postX:foot+.153, postZ:-2.69,
};
