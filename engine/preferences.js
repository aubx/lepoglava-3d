import {storageKey} from '../src/storage-key.js';

// Choices from the settings that carry over to the next visit. They stay in
// this browser. Weather travels in the link instead, and the vehicle, camera
// and tilt steering start fresh with every drive.
const key=storageKey('settings');

export function savedSettings(){
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved&&typeof saved==='object')return saved;
  }catch{}
  return {};
}
// Read again before writing, so two open tabs keep each other's choices.
export function saveSetting(name,value){
  try{localStorage.setItem(key,JSON.stringify({...savedSettings(),[name]:value}));}catch{}
}

// Write before importing the scene. Even if this tab dies during the next
// launch, a fresh tab must not immediately retry the expensive settings.
export function saveSafeGraphics(){
  try{
    localStorage.setItem(key,JSON.stringify({...savedSettings(),safeGraphics:true,
      resolution:'auto',savingResolution:'auto',fps:30,savingFps:30}));
  }catch{}
}
