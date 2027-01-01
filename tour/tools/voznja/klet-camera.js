import {Vector3} from 'three';
import {frame} from './mesh.js';
import {elevation} from './site.js';
import {pageTop} from './page-view.js';

export function kletCamera(link,camera){
  // Centre of the gardenHouse ridge in vineyard-homes.js.
  const x=1151.99,z=573.17;
  const house=frame(x,elevation(x,z)+.07,z,.065);
  const ridge=new Vector3(...house(0,6.23,-4.77/2)),point=new Vector3();
  let lastX,lastY;
  return (width,height)=>{
    if(camera.position.distanceToSquared(ridge)<=65*65){
      point.copy(ridge).project(camera);
      const left=Math.round((1+point.x)*width/2),top=Math.round(pageTop(camera,point.y,height));
      if(point.z>=-1&&point.z<=1&&left>=26&&left<=width-26&&top>=62&&top<=height){
        if(left!==lastX||top!==lastY){
          link.style.transform=`translate3d(${left-23}px,${top-58}px,0)`;
          link.style.setProperty('--label-shift',Math.max(96-left,Math.min(0,width-96-left))+'px');
          lastX=left;
          lastY=top;
          link.classList.toggle('label-above',top>height-42);
        }
        if(link.hidden)link.hidden=false;
        return;
      }
    }
    if(!link.hidden)link.hidden=true;
  };
}
