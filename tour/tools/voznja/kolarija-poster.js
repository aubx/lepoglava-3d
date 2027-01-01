// The invitation on the notice board at the Kolarija lawn. The real board is
// 2.1 m tall. It stands here `grown` times as large with the sheet over its
// whole face, so that it can be read from the road, and a click on the board
// opens the same poster across the screen.
import {Vector3} from 'three';
import {frame} from './mesh.js';
import {pageTop} from './page-view.js';
import {elevation} from './site.js';

export const grown=1.7;
// A frame that takes the surveyed sizes of the board.
export function boardFrame([x,y,z]=[-52.758,elevation(-52.758,1260.012)-.03,1260.012],yaw=-2.601){
  const f=frame(x,y,z,yaw),at=(u,v,w)=>f(u*grown,v*grown,w*grown);
  at.yaw=yaw;
  return at;
}
// Width and height of the sheet, its centre above the ground and how far it
// stands in front of the posts.
export const sheet={width:1.3,height:1.444,y:1.066,out:.1};
const reach=95,markerReach=75,finger=48;

export function createPoster({button,dialog,camera,canvas}){
  const f=boardFrame(),centre=new Vector3(...f(0,sheet.y,sheet.out)),ridge=new Vector3(...f(0,2.16,0));
  const front=new Vector3(...f(0,sheet.y,sheet.out+1)).sub(centre).normalize();
  const corners=[-.66,.66].flatMap(u=>[sheet.y-sheet.height/2,2.1].map(y=>new Vector3(...f(u,y,sheet.out))));
  const image=dialog.querySelector('img'),close=dialog.querySelector('button');
  const eye=new Vector3(),point=new Vector3(),box={shown:false};
  let lastX,lastY,opened=0;
  function project(v,width,height){
    point.copy(v).project(camera);
    return point.z<1&&{x:(1+point.x)*width/2,y:pageTop(camera,point.y,height)};
  }
  function locate(width,height){
    eye.subVectors(camera.position,centre);
    const distance=eye.length();
    // The sheet can be read from the road side only, and not edge on.
    if(distance>reach||eye.dot(front)<.12*distance)return Infinity;
    const seen=corners.map(v=>project(v,width,height));
    if(!seen.every(Boolean))return Infinity;
    const xs=seen.map(v=>v.x),ys=seen.map(v=>v.y);
    box.left=Math.min(...xs);box.right=Math.max(...xs);
    box.top=Math.min(...ys);box.bottom=Math.max(...ys);
    return distance;
  }
  function closeOnPress(event){
    // The tap that opened the poster can still send its click here.
    if(event.timeStamp-opened>600)dialog.close();
  }
  close.addEventListener('click',closeOnPress);
  dialog.addEventListener('click',event=>{
    const {left,right,top,bottom}=dialog.getBoundingClientRect();
    if(event.target===dialog&&(event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom))closeOnPress(event);
  });
  // Keys the driver still holds must not close it.
  dialog.addEventListener('keydown',event=>{
    if(event.key!=='Enter'||event.target.closest('a,button'))return;
    event.preventDefault();
    if(!event.repeat)dialog.close();
  });
  return {
    get open(){return dialog.open;},
    close(){if(dialog.open)dialog.close();},
    show(){
      if(dialog.open)return;
      image.src=image.dataset.src;
      opened=performance.now();
      dialog.showModal();
      dialog.focus({preventScroll:true});
    },
    // Follow the board with the marker. Sizes are those of the page.
    update(width,height){
      const distance=locate(width,height);
      box.shown=distance<Infinity;
      const at=distance<markerReach&&project(ridge,width,height);
      const left=at&&Math.round(at.x),top=at&&Math.round(at.y);
      const shown=!!at&&left>=60&&left<=width-60&&top>=118&&top<=height;
      if(shown&&(left!==lastX||top!==lastY)){
        button.style.transform=`translate3d(${left}px,${top}px,0) translate(-50%,-100%)`;
        lastX=left;lastY=top;
      }
      if(button.hidden===shown)button.hidden=!shown;
      // Have the large picture ready before it is asked for.
      if(shown&&!image.src)image.src=image.dataset.src;
    },
    // Whether a pointer is on the board. A distant board keeps the size of a fingertip.
    hit({clientX,clientY}){
      if(!box.shown)return false;
      const {left,top}=canvas.getBoundingClientRect(),view=camera.view;
      const x=clientX-left,y=clientY-top+(view?.enabled?view.offsetY:0);
      const wide=Math.max(0,finger-(box.right-box.left))/2,high=Math.max(0,finger-(box.bottom-box.top))/2;
      return x>=box.left-wide&&x<=box.right+wide&&y>=box.top-high&&y<=box.bottom+high;
    }
  };
}
