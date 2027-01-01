const normalize=text=>text.toLowerCase().normalize('NFD')
  .replace(/\p{M}/gu,'').replaceAll('đ','d').replace(/[^a-z0-9]+/g,' ').trim();

function ranked(entries,query){
  const words=query.split(' ');
  return entries.filter(({name,alias})=>words.every(word=>name.includes(word)||alias.includes(word)))
    .map(entry=>{
      const {name,alias}=entry;
      const rank=name===query||alias===query?0:name.startsWith(query)||alias.startsWith(query)?1:2;
      return {entry,rank};
    })
    .sort((a,b)=>a.rank-b.rank||a.entry.label.localeCompare(b.entry.label,'hr'))
    .slice(0,5).map(({entry})=>entry);
}

export function mapSearch(el,entries,arrive){
  const input=el('map-search-input'),clear=el('map-search-clear');
  const results=el('map-search-results'),status=el('map-search-status');
  let index;

  function choose(entry){
    input.value=entry.label;
    results.replaceChildren();
    status.textContent='';
    arrive(entry);
  }

  function update(){
    clear.hidden=!input.value;
    results.replaceChildren();
    const query=normalize(input.value);
    if(!query){
      status.textContent='';
      return;
    }
    if(!index){
      const locations=new Map();
      for(const entry of entries()){
        const name=normalize(entry.label);
        if(!locations.has(name))locations.set(name,{...entry,name,alias:normalize(entry.alias??'')});
      }
      index=[...locations.values()];
    }
    const matches=ranked(index,query);
    status.textContent=matches.length?'':'Nema rezultata.';
    for(const entry of matches){
      const button=document.createElement('button');
      button.type='button';
      button.textContent=entry.label;
      button.addEventListener('click',()=>choose(entry));
      results.append(button);
    }
  }

  input.addEventListener('input',update);
  input.addEventListener('keydown',event=>{
    const first=results.firstElementChild;
    if(!first||event.isComposing)return;
    if(event.key==='Enter'){
      event.preventDefault();
      first.click();
    }else if(event.key==='ArrowDown'){
      event.preventDefault();
      first.focus();
    }
  });
  results.addEventListener('keydown',event=>{
    if(event.key!=='ArrowDown'&&event.key!=='ArrowUp')return;
    event.preventDefault();
    const next=event.key==='ArrowDown'?event.target.nextElementSibling:event.target.previousElementSibling??input;
    next?.focus();
  });
  clear.addEventListener('click',()=>{
    input.value='';
    update();
    input.focus();
  });
}
