// The map and keyboard shortcuts all open the same dialog. Switching tabs
// must never resume the simulation or clear held input a second time.
export function settingsTabs(menu,changed) {
  const bar=menu.querySelector('[role=tablist]');
  const tabs=[...bar.querySelectorAll('[role=tab]')];
  const panels=tabs.map(tab=>document.getElementById(tab.getAttribute('aria-controls')));
  const share=menu.querySelector('#share-weather');
  const positions=new Map();
  for(const panel of panels.filter(panel=>panel.id==='places'||panel.id==='views')){
    positions.set(panel,0);
    panel.addEventListener('scroll',()=>{
      if(menu.open&&!panel.hidden)positions.set(panel,panel.scrollTop);
    });
  }
  function select(index){
    tabs.forEach((tab,i)=>{
      tab.setAttribute('aria-selected',String(index===i));
      tab.tabIndex=index===i?0:-1;
      panels[i].hidden=index!==i;
    });
    const panel=panels[index];
    share.hidden=panel.id!=='conditions';
    if(!menu.open)menu.showModal();
    tabs[index].focus({preventScroll:true});
    changed(panel.id);
    panel.scrollTop=positions.get(panel)??0;
  }
  tabs.forEach((tab,index)=>tab.addEventListener('click',()=>select(index)));
  bar.addEventListener('keydown',e=>{
    const i=tabs.indexOf(e.target);
    if(i===-1||e.altKey||e.ctrlKey||e.metaKey)return;
    const target={Home:0,End:tabs.length-1,ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length}[e.key];
    if(!Number.isInteger(target))return;
    e.preventDefault();
    select(target);
  });
  return id=>select(panels.findIndex(panel=>panel.id===id));
}
