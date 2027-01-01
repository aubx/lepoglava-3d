import {storageKey} from '../src/storage-key.js';

export const appleTouch=/iPhone|iPad|iPod/.test(navigator.userAgent)||
  (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);

export const recoveryKey=storageKey('graphics-retry');

// A deliberate saving launch can prepare the drive in advance. A retry
// after a crash must still use the smallest possible launch, even on that URL.
export function launchProfile({saving,previous,away,contextLost}){
  if(contextLost)return 'recovery';
  if(previous){
    if(away&&(previous==='normal'||previous==='saving'))return previous;
    return 'recovery';
  }
  return saving?'saving':'normal';
}
