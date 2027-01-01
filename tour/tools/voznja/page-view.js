// In Safari on an iPhone the picture runs on past the page, under the clock
// and behind the toolbar. The camera still frames the page itself and the
// extra strips only extend that view, so the car stays where it was.
export function framePage(camera,canvas,w,h){
  const extended=document.documentElement.classList.contains('under-bar');
  const above=extended?Math.max(0,-canvas.getBoundingClientRect().top):0;
  const page=extended?Math.min(h-above,innerHeight):h;
  camera.aspect=w/page;
  if(h>page)camera.setViewOffset(w,page,0,-above,w,h);
  else camera.clearViewOffset();
  return page;
}

// The distance down the page of a point projected by that camera.
export function pageTop(camera,y,height){
  const view=camera.view;
  return view?.enabled?(1-y)*view.height/2+view.offsetY:(1-y)*height/2;
}
