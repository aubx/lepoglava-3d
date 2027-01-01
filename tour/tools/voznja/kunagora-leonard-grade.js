import {kunagoraRoads} from './extras.js';
import {plotIndex} from './survey-pads.js';
import {accessIndex} from './survey-access.js';

// Across the head of P-39.3 and up P-39.2 to the chapel court.
export const chapelTurn=[-371.91,291.73,94.67];
const levels=kunagoraRoads?[
  chapelTurn,[-376.35,293.55,94.97],[-387.93,298.74,96.13],
  [-397.8,302.94,96.21],[-401.4,303.7,96.36],[-404,302.5,96.59],
  [-405.6,299.6,96.97],[-405,292.18,98.33],[-404.31,279.84,101.26],
  [-403.85,270.5,103.53],[-404.46,264.94,104.91],[-406.86,258.38,106.56],
  [-409.41,254.49,107.67],[-419.3,241.59,111.26],[-424.17,235.14,112.96],
  [-428.5,228.36,114.53],[-434.75,217.69,116.8],[-441.05,204.57,118.84],
  [-443.12,198.56,119.41],[-444,193.56,119.67],[-445,186.5,119.8],
]:[];
export const leonardLane=kunagoraRoads?[{points:levels.map(([x,z])=>[x,z]),width:1.75,level:.034,grit:.31}]:[];
// P-39.2 from the cross on P-39 to the same court. Ease the register
// line past the two farm buildings and smooth the wooded rise, where
// the raw grid and the flat chapel yard would leave a step at the apse.
export const northTurn=[-495.33,20.63,94.34];
const track=kunagoraRoads?[
  northTurn,[-497.62,22.29,94.34],[-498.92,24.3,94.4],[-499.31,27.14,94.48],
  [-498.98,31.42,94.58],[-497.65,35.86,94.69],[-491.32,48.79,95.05],
  [-489,55.02,95.39],[-487.3,61.8,95.91],[-485.35,69.84,96.77],
  [-485.2,76.4,97.67],[-485.68,83.26,98.85],[-485.91,103.61,102.77],
  [-486.1,117.7,105.75],[-486.22,131.96,108.85],[-485.99,141.41,110.96],
  [-483.9,149.08,112.72],[-480.35,156.64,114.56],[-478.03,159.31,115.32],
  [-475.32,160.98,115.97],[-470.76,162.2,116.9],[-465.35,162.76,117.86],
  [-461.1,163.32,118.49],[-457.78,164.76,118.94],[-454.77,166.65,119.3],
  [-452.45,169.65,119.56],[-450.29,173.88,119.72],[-446.56,180.07,119.78],
  [-445.35,184.029,119.8],levels.at(-1),
]:[];
export const leonardTrack=kunagoraRoads?[{name:'Sv. Leonard · P-39.2',points:track.map(([x,z])=>[x,z]),width:1.4}]:[];
export const leonardAccess=accessIndex([{points:levels,width:1.75},{points:track,width:1.4}]);
export const leonardPlan=[-458.8,180.22,.16,12.4,20.2];
export const chapelMargin=(x,z)=>Math.max(Math.abs(x+458)-13,Math.abs(z-181)-16);

// Brick outbuilding on the aerial and the small DKP 6732294 shed.
export const trackPlots=kunagoraRoads?[[-501.55,55.86,2.77,5.55,4.76,95.82],[-489.51,70.03,1.91,3.86,3.8]]:[];
export const trackYards=plotIndex(trackPlots);
