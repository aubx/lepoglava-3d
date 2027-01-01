// The photograph and the ticket that follow a pass over the limit at the speed
// camera by Lidl. The picture is the town itself, drawn once from the lens.
import {PerspectiveCamera,Vector3} from 'three';
import {clockText,dateText} from './climate.js';
import {fittingAnchors,registration} from './fico.js';
import {speedCamera,speedCameraLens} from './speed-camera.js';

const photoSize=[1080,720],insetSize=[330,132];
const numeric='600 1px ui-monospace, "SF Mono", Menlo, Consolas, monospace';

export function plateText(plate=registration){
  const [district,number]=plate.split('-');
  return district+' '+number.replace(/(\d+)(\D+)/,'$1-$2');
}

// The infrared lamp of the real unit leaves a night picture in grey.
function infrared(ctx,w,h,night){
  const image=ctx.getImageData(0,0,w,h),{data}=image;
  for(let i=0;i<data.length;i+=4){
    const grey=.3*data[i]+.59*data[i+1]+.11*data[i+2];
    const bright=255*Math.min(1,1.25*(grey/255)**.62);
    for(let k=0;k<3;k++)data[i+k]+=(bright-data[i+k])*night;
  }
  ctx.putImageData(image,0,0);
}

export function createTrapCamera({renderer,world,finish}){
  const camera=new PerspectiveCamera(17,1,.2,2500);
  const target=new Vector3();
  // Draw on the page's own canvas and copy the middle of it. The caller draws
  // the driver's view over it before the browser shows the frame.
  function shoot(ctx,[x,y,w,h],aim,fov){
    const {width:W,height:H}=renderer.domElement;
    const wide=Math.min(W,H*w/h),high=wide*h/w;
    camera.aspect=W/H;
    camera.fov=2*Math.atan(Math.tan(fov*Math.PI/360)*H/high)*180/Math.PI;
    camera.updateProjectionMatrix();
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    world.prepare(camera,true);
    finish(world.scene,camera);
    ctx.drawImage(renderer.domElement,(W-wide)/2,(H-high)/2,wide,high,x,y,w,h);
  }
  return function photograph(canvas,p,reading,stamp){
    camera.position.set(...speedCameraLens(reading.inbound));
    // Both shots share this viewpoint. Bring in the maximum zoom first,
    // before either shot reaches the page canvas, keeping the driver's
    // buffers in place for the redraw that follows in the same frame.
    if(world.streaming){
      camera.fov=17;
      camera.updateProjectionMatrix();
      const pending=world.prepare(camera,true);
      if(pending)return pending.then(()=>expose(canvas,p,reading,stamp));
    }
    expose(canvas,p,reading,stamp);
  };
  function expose(canvas,p,reading,stamp){
    const {root,exterior,interior}=world.car,shown=[root,exterior,interior].map(part=>part.visible);
    const ctx=canvas.getContext('2d',{willReadFrequently:true}),[w,h]=photoSize;
    canvas.width=w;canvas.height=h;
    ctx.imageSmoothingQuality='high';
    const [iw,ih]=insetSize,inset=[24,h-ih-24,iw,ih],farm=p.vehicle==='tractor';
    root.visible=true;
    if(!farm){exterior.visible=true;interior.visible=false;}
    root.updateMatrixWorld(true);
    try{
      shoot(ctx,[0,0,w,h],root.localToWorld(target.set(0,.95,0)),15.5);
      if(!farm){
        // A second, tight picture of the number plate, as on a real notice.
        root.localToWorld(target.set(...fittingAnchors.frontPlate));
        const high=.27;
        shoot(ctx,inset,target,2*Math.atan(high/2/camera.position.distanceTo(target))*180/Math.PI);
      }
    }finally{
      [root,exterior,interior].forEach((part,i)=>{part.visible=shown[i];});
    }
    const night=Math.min(1,Math.max(0,(world.night-.35)/.4));
    if(night)infrared(ctx,w,h,night);
    if(!farm){
      ctx.strokeStyle='#f4f6f2';ctx.lineWidth=4;
      ctx.strokeRect(...inset);
    }
    // The evidence line that the unit prints across the picture.
    ctx.fillStyle='#0b0e10d9';ctx.fillRect(0,0,w,58);
    ctx.fillStyle='#f3f6f0';ctx.textBaseline='middle';
    ctx.font=numeric.replace('1px','31px');
    ctx.textAlign='left';ctx.fillText(stamp,24,31,w*.56);
    ctx.textAlign='right';ctx.fillText(speedCamera.road+'  '+reading.speed+' km/h',w-24,31,w*.38);
  }
}

export function ticketStamp(now=Date.now()/1000){
  return dateText(now)+'  '+clockText(now);
}

// The dialog holds the drive until it is closed. Keys the driver still holds
// must not close it, so only a fresh press of Enter or the button does.
export function createTicket(dialog){
  const part=name=>dialog.querySelector('[data-ticket='+name+']');
  const button=dialog.querySelector('button'),photo=dialog.querySelector('canvas');
  let count=0,total=0;
  button.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('keydown',event=>{
    if(event.key!=='Enter'||event.target===button)return;
    event.preventDefault();
    if(!event.repeat)dialog.close();
  });
  return {
    photo,
    get open(){return dialog.open;},
    close(){if(dialog.open)dialog.close();},
    show(reading,vehicle,farm,stamp){
      count++;total+=reading.fine;
      const text={
        fine:reading.fine+' €',limit:reading.limit,
        vehicle:vehicle+(farm?'':' · '+plateText()),
        place:speedCamera.place+' ('+speedCamera.road+')',time:stamp.replace('.  ','. u '),
        speed:reading.speed+' km/h',over:'+'+reading.over+' km/h',
        note:count>1?'Opet ti? Već '+count+' kazne, skupa '+total+' €.':'Fićek se zaletel! Polako čez naselje.'
      };
      if(count>4)text.note='Opet ti? Već '+count+' kazni, skupa '+total+' €.';
      for(const [name,value] of Object.entries(text))part(name).textContent=value;
      photo.setAttribute('aria-label','Snimka kamere: '+vehicle+' sprijeda, '+text.speed);
      dialog.showModal();
      dialog.scrollTop=0;
      dialog.focus({preventScroll:true});
    }
  };
}
