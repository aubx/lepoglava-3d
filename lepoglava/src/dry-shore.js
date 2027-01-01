// The shared wheel, cutaway and tyre-spray code still asks about water.
// This street has no mapped water, ice or footbridge in its driving area.
export const bankDistance = () => Infinity;
export const islandDistance = () => -Infinity;
export const lakeLevel = -Infinity;
export const frozen = () => false;
export const footbridge = { from: [1000, 1000], to: [1000, 1001], half: 0, rise: 0 };
