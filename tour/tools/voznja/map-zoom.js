// The driving minimap follows the car independently of this paused view.
export function mapZoom(el,navigation,car,showPins,jump){
  const canvas=el('overview'),plus=el('zoom-in'),minus=el('zoom-out'),reset=el('zoom-reset');
  const map=el('jumps'),marker=el('map-point'),level=el('zoom-level');
  const full=navigation.fullView,limit=16;
  const touches=new Map();
  let view=full,zoom=1,drag,pinch,frame;
  const bounded=next=>Math.max(1,Math.min(limit,next));
  const span=()=>navigation.mapSize/view.scale;
  function offset(e,rect){
    return {x:(e.clientX-rect.left)/rect.width-.5,z:(e.clientY-rect.top)/rect.height-.5};
  }
  function worldAt(e,rect){
    const at=offset(e,rect);
    return {x:view.x+at.x*span(),z:view.z+at.z*span()};
  }
  function pointAt(e,rect){
    const {x,z}=worldAt(e,rect);
    return {x,z,pose:zoom>1?navigation.roadPoint(view,x,z,span()/rect.width*(e.pointerType==='touch'?8:5)):null};
  }
  function mark(pose){
    marker.hidden=!pose;
    canvas.classList.toggle('road-target',!!pose);
    if(!pose)return;
    marker.style.left=50+100*(pose.x-view.x)/span()+'%';
    marker.style.top=50+100*(pose.z-view.z)/span()+'%';
  }
  function redraw(){
    mark(null);
    showPins(navigation.overview(car,view));
  }
  function show(next,x,z){
    zoom=bounded(next);
    const scale=full.scale*zoom;
    const margin=navigation.mapSize/2*(1/full.scale-1/scale);
    const bound=(v,c)=>Math.max(c-margin,Math.min(c+margin,v));
    view=zoom===1?full:{scale,x:bound(x,full.x),z:bound(z,full.z)};
    redraw();
    plus.disabled=zoom===limit;
    minus.disabled=reset.disabled=zoom===1;
    level.textContent=Number(zoom.toFixed(2))+'×';
    canvas.classList.toggle('zoomed',zoom>1);
  }
  function change(factor){
    const focus=zoom===1?car:view;
    show(zoom*factor,focus.x,focus.z);
  }
  function home(){show(1,full.x,full.z);}
  function zoomAt(next,anchor,position,rect){
    const at=offset(position,rect),size=navigation.mapSize/(full.scale*bounded(next));
    show(next,anchor.x-at.x*size,anchor.z-at.z*size);
  }
  map.addEventListener('wheel',e=>{
    // Leave ordinary wheel and trackpad gestures to the scrollable panel.
    if(!e.altKey||!e.deltaY||e.ctrlKey||e.metaKey||drag||touches.size)return;
    e.preventDefault();
    const rect=canvas.getBoundingClientRect();
    const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?rect.height:1);
    const next=bounded(zoom*Math.exp(-pixels*.0025));
    if(next!==zoom)zoomAt(next,worldAt(e,rect),e,rect);
    if(e.target===canvas)mark(pointAt(e,rect).pose);
  },{passive:false});
  plus.addEventListener('click',()=>change(2));
  minus.addEventListener('click',()=>change(.5));
  reset.addEventListener('click',home);
  canvas.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    const move={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(move&&zoom>1)show(zoom,view.x+span()*move[0]/4,view.z+span()*move[1]/4);
    else if(e.key==='+'||e.key==='=')change(2);
    else if(e.key==='-')change(.5);
    else if(e.key==='Home')home();
    else return;
    e.preventDefault();
  });
  function pinchPosition(){
    const [a,b]=touches.values();
    return {
      clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2,
      distance:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)),
    };
  }
  function startPinch(){
    const position=pinchPosition();
    pinch={zoom,distance:position.distance,anchor:worldAt(position,canvas.getBoundingClientRect())};
  }
  // An overview swipe scrolls the panel, including when it starts on a pin.
  // Once two fingers are on the map, reserve the gesture for map zoom.
  map.addEventListener('touchstart',e=>{
    if(zoom!==1||e.touches.length<2)return;
    const mapTouches=Array.from(e.touches).filter(touch=>map.contains(touch.target));
    if(mapTouches.length>1)e.preventDefault();
  },{passive:false});
  map.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch'){
      touches.set(e.pointerId,e);
      if(touches.size>1){
        if(frame!==undefined)cancelAnimationFrame(frame);
        frame=drag=undefined;
        mark(null);
        for(const id of touches.keys())map.setPointerCapture(id);
        if(touches.size===2)startPinch();
        return;
      }
    }
    if(e.target!==canvas||!e.isPrimary||e.button!==0)return;
    const rect=canvas.getBoundingClientRect();
    map.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:view,scale:span()/rect.width,rect};
    mark(pointAt(e,rect).pose);
  });
  function moveMap(){
    frame=undefined;
    if(pinch){
      const position=pinchPosition();
      zoomAt(pinch.zoom*position.distance/pinch.distance,pinch.anchor,position,canvas.getBoundingClientRect());
    }else if(drag?.moved)show(zoom,drag.start.x-drag.dx*drag.scale,drag.start.z-drag.dy*drag.scale);
  }
  map.addEventListener('pointermove',e=>{
    if(touches.has(e.pointerId)){
      touches.set(e.pointerId,e);
      if(pinch)frame??=requestAnimationFrame(moveMap);
    }
    if(!drag){
      if(e.isPrimary&&e.pointerType!=='touch')mark(pointAt(e,canvas.getBoundingClientRect()).pose);
      return;
    }
    if(drag.id!==e.pointerId)return;
    drag.dx=e.clientX-drag.x;drag.dy=e.clientY-drag.y;
    if(Math.hypot(drag.dx,drag.dy)>5)drag.moved=true;
    if(zoom>1&&drag.moved){
      mark(null);
      frame??=requestAnimationFrame(moveMap);
    }
  });
  function end(e,commit){
    if(!touches.has(e.pointerId)&&drag?.id!==e.pointerId)return;
    if(frame!==undefined){
      cancelAnimationFrame(frame);
      frame=undefined;
      if(commit)moveMap();
    }
    touches.delete(e.pointerId);
    if(pinch){
      pinch=undefined;
      if(touches.size>1)startPinch();
    }
    if(drag?.id!==e.pointerId)return;
    const {rect,moved}=drag;
    drag=undefined;
    mark(null);
    if(commit&&!moved){
      const {x,z,pose}=pointAt(e,rect);
      if(pose)jump(pose);
      else show(zoom*2,x,z);
    }
  }
  map.addEventListener('pointerup',e=>end(e,true));
  map.addEventListener('pointercancel',e=>end(e,false));
  map.addEventListener('lostpointercapture',e=>{if(e.target===map)end(e,false);});
  canvas.addEventListener('pointerleave',()=>mark(null));
  return {redraw,focus:({x,z})=>show(4,x,z)};
}
