import {storageKey} from '../src/storage-key.js';

// The last step a launch reached, written where it survives the browser
// ending the page. After an interrupted launch the opening screen shows it,
// so a driver can report where the launch stopped: the option, the loading
// share, the step and the seconds since the town's code began. The steps
// before it are kept as a list for the same screen to copy, each with what
// the page then held on the graphics card where that is counted.
const key=storageKey('trail'),listKey=storageKey('trail-list'),began=Date.now(),list=[];
let mode='',share=0,last='',facts=null;
function write(text){
  const at=Math.round((Date.now()-began)/1000);
  let held='';
  try{held=facts?.()??'';}catch{}
  // The launch's first steps and its latest ones tell the most.
  list.push(`${mode}${share}-${text}@${at}${held&&' '+held}`);
  if(list.length>56)list.splice(12,list.length-56);
  try{
    sessionStorage.setItem(key,`${mode}${share}-${text}-${at}s`);
    sessionStorage.setItem(listKey,list.join('\n'));
  }catch{}
}
export function trailStart(profile){
  mode=profile==='saving'?'S':profile==='recovery'?'L':'N';
  share=0;
  list.length=0;
  trail('a');
}
// A function that says in a few words what the page holds.
export function trailFacts(tell){
  facts=tell;
}
export function trailShare(progress){
  const next=Math.round(progress*100);
  if(next===share)return;
  share=next;
  trail('p');
}
export function trail(step){
  last=step;
  write(step);
}
// A note beside the step, such as a lost graphics context.
export function trailNote(note){
  write(last+note);
}
