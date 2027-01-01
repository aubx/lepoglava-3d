import {leonardPlan} from './kunagora-leonard-grade.js';
import {kunagoraRoads,sideScenery} from './extras.js';
import {plotIndex} from './survey-pads.js';

// DKP Pregrada, checked against DOF 2023–24. The longer farm near
// -580,-109 has two ridges. Colours and eave heights are estimates.
const tile=0xbd6344,red=0xac513e,brown=0x875844,grey=0x675e58;
const white=0xf0ebdf,cream=0xe7d6b7,wood=0x916a4b;
export const ridgeHomes=kunagoraRoads?[
  [-417.61,614.85,2.83,10.54,9.42,4.8,3.8,cream,grey],
  [-378.81,610.71,.5,9.17,8.73,3.3,3.1,white,grey],
  [-398.56,592.59,1.77,5.83,5.81,2.6,2.2,wood,brown],
  [-383,581,.4,9,7,3.7,2.8,cream,tile],
  [-426.5,523.35,-1.79,4.72,3.62,2.4,1.45,wood,brown],
  [-336.75,398.49,-2.47,6.25,3.17,2.5,1.2,cream,tile],
  [-362,396,.51,7.4,4.2,2.5,1.7,wood,brown],
  [-464.23,127.17,-2.3,11.62,10.8,4.2,3.8,white,red],
  [-493.15,80.46,1.38,8.26,5.18,3.1,2.1,cream,tile],
  [-579.33,-99.69,-2.25,7.13,3.51,2.7,1.3,wood,tile],
  [-583.75,-104.28,-2.25,5.2,4.55,2.4,1.9,wood,brown],
  [-582,-114,-.64,16,7.2,4.6,2.6,cream,tile],
  [-575,-108,-.64,10,5.2,2.9,2,white,red],
  [-575,-69,-.38,12,8,3.8,3,cream,tile],
  [-524.76,-177.53,-.98,11.49,3.96,2.5,1.55,wood,red],
  [-533.38,-191.12,-.77,9.64,8.86,3.5,3.1,cream,tile],
  [-540.12,-212.33,-2.08,6.57,6.26,2.8,2,wood,brown],
  [-644.11,-214.31,.78,11.82,7.35,3.7,2.6,white,red],
  [-629.2,-258.57,1.31,7.23,4.22,2.9,1.8,cream,brown],
  [-630.76,-252.64,-1.84,5.18,4.16,2.4,1.5,wood,brown],
  [-595.21,-388.18,-2.5,9.38,6.13,3.8,2.7,white,red],
  [-591.5,-407.92,-2.08,8.4,3.77,3,1.7,cream,grey],
  [-581.49,-400.17,2.5,8.04,6.38,3.1,2.5,white,grey],
  [-583.21,-419.53,-1.24,6.72,5.15,3.4,2.3,cream,brown],
  [-609,-432.18,-.35,7.91,5.55,3,2.2,white,tile],
]:[];
export const cellarPlots=kunagoraRoads?[
  [-432.1,244.3,2.52,10.1,6.2,3.7,2.3,cream,tile],
  [-412.4,302.45,-.41,4.6,3.45,2.52,1.56,wood,red],
  [-418.2,314.7,2.56,8.94,7.57,3.84,2.31,white,red],
  [-449.5,288.6,-.38,4.62,4.34,2.51,1.52,cream,brown],
]:[];
export const nearRidgeHome=plotIndex([...ridgeHomes,...cellarPlots]).near;
export const hutPlan=[-173.1,-381.94,.175,10.28,7.22];
export const shrinePlan=[-173.9,-402.6,.21,7.4,6.1];
// The long white roof on the aerial view sits west of the gravel court.
export const standPlan=[-189.75,-397.6,1.25,12.8,3.9];
export const shelterPlan=[-192.3,-382.1,1.36,4.32,3.9,184.43];
// Centre of the frame on the west lawn and bearing towards Pregrada.
export const photoSpot=[-184.45,-380.98,166.3];
export const summitPlots=kunagoraRoads?[hutPlan,shrinePlan,standPlan,shelterPlan,leonardPlan,...cellarPlots,...ridgeHomes]:[];

// The stems around the west lawn are part of the lookout on every device.
export const summitTrees=kunagoraRoads?[
  [-194.65,-392.65,12,8],[-194.25,-386,15,12],
  // Keep the low branches of the lime beside the photo frame above the camera.
  [-187.86,-380.8,15,10,'tall'],
  ...(sideScenery?[
    [-165,-410,16,11],[-166,-412.8,13,9],[-174,-411,14,9],[-163,-402,13,8],
    [-159,-398,15,9],[-194,-409,13,9],[-161,-421.8,15,10],[-187.3,-406.1,10,6],
    [-161.6,-384.5,15,9],[-159,-376,12,8],
  ]:[]),
]:[];
