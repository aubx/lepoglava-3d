// The Kostel and Plemenšćina extensions can be left out of the phone scene.
// opening.js sets these switches before the town loads.
export const sideRoads=globalThis.__sideRoads!==false;
export const kunagoraRoads=globalThis.__kunagoraRoads??sideRoads;
// Dense roadside scenery is left out on iPhone, even with ?sporedne=da.
export const sideScenery=sideRoads&&globalThis.__sideScenery!==false;
