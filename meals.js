'use strict';
/* ═══════════════════════════════════════════════════════════════════════
   JELOVNIK — tjedni plan obroka + jedan zbrojeni popis za kupnju
   state.meals    = { '2026-12-22': [{id, s:'b|l|d', r:receptId | x:'tekst', n:porcije, done}] }
   state.mealShop = { '2026-W52': { ključSastojka: 1 (imam doma) | 0 (ipak treba) } }
   ═══════════════════════════════════════════════════════════════════════ */
Object.assign(ICONS,{
  meal:'<path d="M7 3v7a2.5 2.5 0 0 1-5 0V3M4.5 3v18"/><path d="M20 21v-7h-4V8c0-3 1.5-5 4-5Z"/>',
  plane:'<path d="M21 3 3 10.5l6.5 3L13 20Z"/><path d="m9.5 13.5 4-4"/>',
});
const MSLOT={b:'Doručak',l:'Ručak',d:'Večera'};
const MUI={wk:null};
function mealsOf(iso){const l=(state.meals||{})[iso]||[];return[...l].sort((a,b)=>'bld'.indexOf(a.s)-'bld'.indexOf(b.s));}
function mealRec(m){const r=m.r&&docById(m.r);return r&&r.kind==='recipe'?r:null;}
function mealName(m){const r=mealRec(m);return(r&&r.title)||m.x||'Obrok';}
function findMeal(id){for(const d in state.meals){const i=state.meals[d].findIndex(m=>m.id===id);if(i>=0)return{d,i,list:state.meals[d],m:state.meals[d][i]};}return null;}
function mealsLabel(){const n=getWeekDays(getMonday(today())).reduce((s,d)=>s+mealsOf(localISO(d)).length,0);return n?`${n} ${plural(n,'obrok','obroka','obroka')} ovaj tjedan`:'isplaniraj tjedan';}
function mealSlots(){return state.settings.mealB?['b','l','d']:['l','d'];}
function addMeal(iso,s,o){const m={id:uid('m'),s,...o};(state.meals[iso]||(state.meals[iso]=[])).push(m);justAdded=m.id;return m;}
function kitchenTabs(on){return`<div class="ktabs seg"><a class="${on==='kuharica'?'on':''}" href="#/kuharica">Recepti</a><a class="${on==='jelovnik'?'on':''}" href="#/jelovnik">Jelovnik</a><a class="${on==='smocnica'?'on':''}" href="#/smocnica">Imam doma</a></div>`;}

/* ───────── ZBRAJANJE SASTOJAKA ───────── */
const STEM_FIX={oras:'orah',jajc:'jaj',crijev:'crijev'};
function stem(w){
  w=w.toLowerCase();if(w.length<4)return w;
  for(const e of['ama','ima','oga','eg','og','em','om','im','ih','a','e','i','o','u'])if(w.endsWith(e)&&w.length-e.length>=3){w=w.slice(0,-e.length);break;}
  return STEM_FIX[w]||w;
}
const ING_NOISE=/^(sitno|krupno|fino|na|kockice|kockic\w*|ploške|listiće|ribanje|svježe|(?:na)?sjeck\w*|(?:na)?rezan\w*|(?:na)?riban\w*|oguljen\w*|očišćen\w*|opran\w*|omekšal\w*|otopljen\w*|po|želji|ukusu|cca|oko|malo)$/i;
function ingName(n){
  const base=String(n||'').replace(/\([^)]*\)/g,' ').split(/,|;| - | – |\s\/\s/)[0];
  const w=base.split(/\s+/).filter(x=>x&&!ING_NOISE.test(x));return w.join(' ')||base.trim();
}
function ingKey(n){return ingName(n).split(/\s+/).map(stem).join(' ');}
const U_MASS={g:1,dag:10,dkg:10,kg:1000,mg:.001},U_VOL={ml:1,cl:10,dl:100,l:1000};
function unitOf(u){ // → [skupina, faktor, prikaz]
  u=String(u||'').toLowerCase().replace(/\.$/,'');
  if(U_MASS[u])return['g',U_MASS[u]];if(U_VOL[u])return['ml',U_VOL[u]];
  if(!u||/^kom/.test(u))return['kom',1];
  if(/^(žlic|žl$)/.test(u))return['žlica',1];if(/^(žličic|čž)/.test(u))return['žličica',1];
  if(/^šalic/.test(u))return['šalica',1];if(/^čaš/.test(u))return['čaša',1];
  if(/^(češanj|češnj)/.test(u))return['češanj',1];if(/^(režanj|režnj)/.test(u))return['režanj',1];
  return[u,1];
}
const U_FORMS={žlica:['žlica','žlice','žlica'],žličica:['žličica','žličice','žličica'],šalica:['šalica','šalice','šalica'],čaša:['čaša','čaše','čaša'],češanj:['češanj','češnja','češnjeva'],režanj:['režanj','režnja','režnjeva']};
function dec(n,d=1){const p=10**d;return String(Math.round(n*p)/p).replace('.',',');}
function fmtAmount(g,q){
  if(g==='g')return q>=1000?dec(q/1000,2)+' kg':(q>=20?Math.ceil(q/5)*5:dec(q))+' g';
  if(g==='ml')return q>=1000?dec(q/1000,2)+' l':q>=100&&Math.abs(q/50-Math.round(q/50))<.02?dec(q/100,1)+' dl':(q>=20?Math.ceil(q/5)*5:dec(q))+' ml';
  if(g==='kom')return fmtNum(q,'kom')+' kom';
  const f=U_FORMS[g];return fmtNum(q,g)+' '+(f?(q%1?f[1]:plural(Math.round(q),...f)):g);
}
const AISLES=[
  ['Voće i povrće',/^(krumpir|luk|češnjak|mrkv|rajčic|paprik|zelj|kupus|salat|špinat|blitv|tikvic|patliđan|krastav|jabuk|limun|naranč|banan|krušk|šljiv|grožđ|brokul|cvjetač|por$|celer|peršin|bosil|gljiv|šampinjon|bundev|buč|cikl|poriluk|avokad|đumbir|jagod|malin|borovnic|kopar|matovilac|rikul|poriluk|rotkv|mahun|limet|ment|vlasac|korabic|repa|rep$)/],
  ['Meso i riba',/^(pilet|pile|pil$|meso|mes$|mljeven|svinjet|junet|govedin|telet|puret|slanin|šunk|kobasic|panceta|pancet|čvar|rib|losos|tun|srdel|orad|lignj|škamp|bakalar|batak|batac|prs|file|vrat|but|rebr|buncek|čevap|špek|janjet|patk)/],
  ['Mliječno i jaja',/^(jaj|mlijek|vrhnj|jogurt|sir|maslac|maslač|parmezan|mozzarell|mozarel|ricott|feta|fet$|mascarpon|gaud|skut|kefir)/],
  ['Pekara',/^(kruh|pecivo|peciv|žemlj|toast|tost|tortilj|lepinj|bagett|baget|kor$|lisnat)/],
  ['Smočnica',/^(brašn|šećer|sol$|papar|ulj|ocat|octa|riž|tjesten|špaget|makaron|rezan|njok|grah|leć|slanut|kvas|prašak|vanil|orah|badem|lješnj|čokolad|kaka|med$|džem|pekmez|koncentrat|pasat|pelat|kukuruz|palent|griz|mrvic|kocka|temeljac|začin|lovor|origan|cimet|klinčić|muškat|kim|curry|čili|senf|kečap|majonez|sod|želatin|grožđic|mak$|zob|pahulj|vegeta|vino|vin$)/],
];
function aisleOf(name){const ws=ingName(name).toLowerCase().split(/\s+/);for(const w of ws)for(const[a,re]of AISLES)if(re.test(w)||re.test(stem(w)))return a;return'Ostalo';}
const STAPLE=/^(sol|papar|vod|mlak vod|topl vod|hladn vod|ledn vod|ulj|sol i papar)$/;
function weekShop(mon){
  const wk=getWeekKey(mon);const map=new Map();const t0=localISO(today());
  getWeekDays(mon).forEach(d=>{const iso=localISO(d);if(iso<t0)return; // prošle dane ne kupujemo
    mealsOf(iso).forEach(m=>{const r=mealRec(m);if(!r||m.done)return;const f=r.servings&&m.n?m.n/r.servings:1;
      (r.ing||[]).forEach(i=>{if(i.t==='h'||!(i.n||'').trim())return;const k=ingKey(i.n);if(!k)return;
        let e=map.get(k);if(!e){e={k,n:ingName(i.n),q:{},from:new Set(),free:false};map.set(k,e);}
        e.from.add(r.title);
        if(i.q==null)e.free=true;else{const[g,x]=unitOf(i.u);e.q[g]=(e.q[g]||0)+(i.q2!=null?i.q2:i.q)*x*f;}});});});
  const have=state.mealShop[wk]||{};
  const items=[...map.values()].map(e=>{const am=Object.entries(e.q).map(([g,q])=>fmtAmount(g,q)).join(' + ');
    const staple=STAPLE.test(e.k)||(!am&&e.free)||pantryHas(e.k);
    return{...e,am,a:aisleOf(e.n),have:have[e.k]!=null?!!have[e.k]:staple};});
  items.sort((a,b)=>a.n.localeCompare(b.n,'hr'));return{wk,items};
}

/* ───────── STRANICA ───────── */
function mealCard(m,iso){
  const r=mealRec(m);
  return`<button class="meal${m.done?' done':''}${m.id===justAdded?' anim-in':''}" data-act="mealOpen" data-id="${esc(m.id)}" data-d="${iso}">
    ${r&&r.cover?`<span class="meal-img">${imgTag(r.cover)}</span>`:''}<b>${esc(mealName(m))}</b>
    ${r?`<small>${m.done?'Skuhano':[m.n?`${m.n} ${plural(m.n,'porcija','porcije','porcija')}`:'',fmtMin(rTotal(r))].filter(Boolean).join(', ')}</small>`:''}</button>`;
}
function viewJelovnik(){
  const mon=MUI.wk?mondayFromKey(MUI.wk):getMonday(today());const cur=getMonday(today());const isCur=mon.getTime()===cur.getTime();
  const days=getWeekDays(mon);const slots=mealSlots();const{items}=weekShop(mon);const any=days.some(d=>mealsOf(localISO(d)).length);
  const need=items.filter(i=>!i.have);const groups=[...AISLES.map(a=>a[0]),'Ostalo'].map(a=>[a,items.filter(i=>i.a===a)]).filter(g=>g[1].length);
  const prev=getWeekDays(addDays(mon,-7)).some(d=>mealsOf(localISO(d)).length);const empty=days.filter(d=>d>=today()&&!mealsOf(localISO(d)).length).length;
  return`
  <div class="page-head"><div><a class="crumb" href="#/">${icon('chevL')}Početna</a><h1>Jelovnik</h1><p>${isCur?'Ovaj tjedan, ':''}${formatWeekRange(mon)}</p></div>${kitchenTabs('jelovnik')}</div>
  <div class="meal-tools">
    <div class="week-nav"><button class="ibtn" data-act="mealWk" data-d="-1" aria-label="Prethodni tjedan">${icon('chevL')}</button><button class="btn btn-ghost btn-sm" data-act="mealWk" data-d="0" ${isCur?'disabled':''}>Ovaj tjedan</button><button class="ibtn" data-act="mealWk" data-d="1" aria-label="Sljedeći tjedan">${icon('chevR')}</button></div>
    <span class="spacer"></span>
    ${prev&&!any?`<button class="btn btn-outline btn-sm" data-act="mealCopy">${icon('copy')}Kopiraj prošli tjedan</button>`:''}
    ${empty&&recipes().length?`<button class="btn btn-outline btn-sm" data-act="mealSuggest">${icon('wand')}Popuni prazne dane</button>`:''}
    <button class="fchip${state.settings.mealB?' on':''}" data-act="mealB">Doručak</button>
  </div>
  <div class="mweek" style="--slots:${slots.length}">${days.map(d=>{const iso=localISO(d);const td=isToday(d);
    return`<section class="mday${isCur?' cur':''}${td?' today':''}${isPast(d)&&!td?' past':''}" data-key="${iso}"><header><b>${DAY_NAMES[dayIdx(d)]}</b><span>${formatDayLabel(d)}</span></header>
      ${slots.map(s=>`<div class="mslot"><span class="mslot-l">${MSLOT[s]}</span><div class="mlist" data-key="${iso}${s}" data-date="${iso}" data-slot="${s}">${mealsOf(iso).filter(m=>m.s===s).map(m=>mealCard(m,iso)).join('')}</div>
        <button class="madd" data-act="mealAdd" data-d="${iso}" data-s="${s}" aria-label="Dodaj: ${MSLOT[s]}, ${DAY_NAMES[dayIdx(d)]}">${icon('plus')}</button></div>`).join('')}</section>`;}).join('')}</div>
  <section class="card buy" id="buyCard">
    <div class="card-head"><h2>Za kupiti</h2>${need.length?`<span class="num-tag">${need.length}</span>`:''}<span class="spacer"></span>
      ${need.length?`<button class="btn btn-primary btn-sm" data-act="mealShop">${icon('cart')}Pošalji na popis za dućan</button>`:''}</div>
    <div class="card-body">${items.length?`<p class="hint" style="margin:0 0 12px">Zbrojeno iz svih recepata od danas do kraja tjedna. Prekriži ono što imaš doma.</p>
      <div class="buy-cols">${groups.map(([a,l])=>`<div class="buy-g" data-key="${esc(a)}"><h3>${esc(a)}</h3><ul>${l.map(i=>`<li class="${i.have?'have':''}" data-key="${esc(i.k)}"><button data-act="mealHave" data-k="${esc(i.k)}" data-v="${i.have?0:1}" aria-pressed="${i.have}" title="${esc([...i.from].join(', '))}"><span class="cbx">${icon('check')}</span><span class="n">${i.am?`<b>${esc(i.am)}</b> `:''}${esc(i.n)}</span></button></li>`).join('')}</ul></div>`).join('')}</div>`
      :`<div class="empty">${any?'Obroci od danas do kraja tjedna nemaju recepte sa sastojcima.':'Dodaj recepte u jelovnik, a namirnice će se ovdje same zbrojiti.'}</div>`}</div>
  </section>`;
}
function mealSortables(){
  if(!window.Sortable)return;
  $$('.mlist').forEach(el=>sortables.push(Sortable.create(el,{group:'meals',animation:200,easing:'cubic-bezier(.22,.9,.3,1)',delay:180,delayOnTouchOnly:true,forceFallback:true,fallbackOnBody:true,fallbackTolerance:5,ghostClass:'s-ghost',
    onStart:()=>{dragging=true;vibrate(8);},
    onEnd:e=>{dragging=false;const f=findMeal(e.item.dataset.id);
      if(f&&(e.from!==e.to||e.oldIndex!==e.newIndex)){f.list.splice(f.i,1);f.m.s=e.to.dataset.slot;const iso=e.to.dataset.date;const l=state.meals[iso]||(state.meals[iso]=[]);
        const same=l.filter(m=>m.s===f.m.s);const at=same[e.newIndex];l.splice(at?l.indexOf(at):l.length,0,f.m);if(!f.list.length&&f.d!==iso)delete state.meals[f.d];saveData();}
      renderAll();}})));
}
VIEWS.jelovnik={render:viewJelovnik,after:mealSortables,label:'Jelovnik'};

/* ───────── PROZORI ───────── */
function openMealPick(iso,s){
  const d=fromInputDate(iso);const last={};for(const k in state.meals)state.meals[k].forEach(m=>{if(m.r&&(!last[m.r]||k>last[m.r]))last[m.r]=k;});
  const t0=localISO(today());
  const ago=r=>{const l=last[r.id];if(!l)return'';if(l>=t0)return'već u planu';const n=Math.round((today()-fromInputDate(l))/864e5);return n===1?'jučer':`prije ${n} dana`;};
  // prvo ono što se dugo nije jelo; favoriti i bolje ocijenjeni malo naprijed
  const score=r=>(last[r.id]||'0')+(r.fav?'0':'1')+(5-(r.rating||0));
  const all=recipes().sort((a,b)=>score(a).localeCompare(score(b))||(a.title||'').localeCompare(b.title||'','hr'));
  const row=r=>`<button class="pick" data-r="${esc(r.id)}"><span class="pick-img" style="--h:${hueOf(r.cat||r.title)}">${r.cover?imgTag(r.cover):esc(r.emoji||'🍽️')}</span><span class="pick-t"><b>${esc(r.title||'Bez naslova')}</b><small>${esc([r.cat,fmtMin(rTotal(r)),ago(r)].filter(Boolean).join(', '))}</small></span></button>`;
  openSheet({title:`${MSLOT[s]}, ${DAY_NAMES[dayIdx(d)].toLowerCase()}`,body:`<label class="searchbox" style="max-width:none">${icon('search')}<input class="input" id="mpQ" placeholder="Traži recept ili upiši jelo" autocomplete="off" enterkeyhint="done"></label><div class="picks" id="mpL"></div>`,
    actions:[{label:'Odustani',cls:'btn-ghost',fn:closeSheet},{label:'Dodaj',cls:'btn-primary',primary:true,fn:()=>{const f=$('#mpL [data-r],#mpL [data-x]');if(f&&$('#mpQ').value.trim())f.click();else $('#mpQ').focus();}}],
    onOpen:el=>{const q=$('#mpQ',el),L=$('#mpL',el);
      const paint=()=>{const v=q.value.trim(),lv=v.toLowerCase();const l=(lv?all.filter(r=>[r.title,r.cat,(r.tags||[]).join(' '),(r.ing||[]).map(i=>i.n).join(' ')].join(' ').toLowerCase().includes(lv)):all).slice(0,40);
        L.innerHTML=l.map(row).join('')+(v?`<button class="pick" data-x="1"><span class="pick-img">${icon('plus')}</span><span class="pick-t"><b>${esc(v)}</b><small>Upiši bez recepta</small></span></button>`:'')+(!v&&!all.length?'<div class="empty">Kuharica je prazna. Upiši što se jede, npr. “ostaci” ili “pizza vani”.</div>':'');};
      q.addEventListener('input',paint);paint();if(matchMedia('(hover:hover)').matches)q.focus();
      L.addEventListener('click',e=>{const b=e.target.closest('.pick');if(!b)return;
        if(b.dataset.x)addMeal(iso,s,{x:q.value.trim()});else{const r=docById(b.dataset.r);addMeal(iso,s,{r:r.id,x:r.title,n:state.settings.mealServ||r.servings||4});}
        closeSheet();saveData();renderAll();});}});
}
function openMealPlace(rid){ // iz recepta: odaberi dan i obrok
  const r=docById(rid);if(!r)return;const days=Array.from({length:10},(_,i)=>addDays(today(),i));
  let s='l',n=(COOK[rid]&&COOK[rid].serv)||state.settings.mealServ||r.servings||4;
  openSheet({title:'Stavi na jelovnik',body:`<p class="lead">${esc(r.title)}</p><div class="field"><span class="flabel">Obrok</span><div class="seg" id="plS">${['b','l','d'].map(k=>`<button data-v="${k}" class="${k===s?'on':''}">${MSLOT[k]}</button>`).join('')}</div></div>
    <div class="field"><span class="flabel">Dan</span><div class="day-pick">${days.map(d=>{const iso=localISO(d);const m=mealsOf(iso);return`<button data-iso="${iso}"><b>${esc(shortDay(d))}</b><small>${m.length?esc(m.map(mealName).join(', ')):'slobodno'}</small></button>`;}).join('')}</div></div>`,
    onOpen:el=>{$$('#plS button',el).forEach(b=>b.addEventListener('click',()=>{s=b.dataset.v;$$('#plS button',el).forEach(x=>x.classList.toggle('on',x===b));}));
      $$('.day-pick button',el).forEach(b=>b.addEventListener('click',()=>{addMeal(b.dataset.iso,s,{r:rid,x:r.title,n});if(s==='b')state.settings.mealB=true;closeSheet();saveData();renderAll();
        toast(`${MSLOT[s]}, ${shortDay(fromInputDate(b.dataset.iso)).toLowerCase()}: ${r.title}`,{label:'Jelovnik',fn:()=>{MUI.wk=getWeekKey(fromInputDate(b.dataset.iso));go('#/jelovnik');}});}));}});
}
function openMeal(id){
  const f=findMeal(id);if(!f)return;const m=f.m,r=mealRec(m);let n=m.n||(r&&r.servings)||4;
  openSheet({title:esc(mealName(m)),side:true,body:`<p class="lead">${MSLOT[m.s]}, ${esc(shortDay(fromInputDate(f.d)).toLowerCase())}</p>
    ${r?`<div class="serv-row"><span>Za koliko osoba?</span><span class="stepper"><button data-n="-1" aria-label="Manje">−</button><b id="moN">${n}</b><button data-n="1" aria-label="Više">+</button></span></div>`:`<div class="field"><label for="moX">Jelo</label><input id="moX" value="${esc(m.x||'')}"></div>`}
    <div class="sheet-list">${r?`<a class="row" href="#/kuharica/${encodeURIComponent(r.id)}" data-close>${icon('chef')}Otvori recept</a>`:''}
      ${r&&stepsOf(r).length?`<button class="row" data-m="cook">${icon('play')}Kuhaj korak po korak</button>`:''}
      <button class="row" data-m="done">${icon('check')}${m.done?'Vrati u plan':'Skuhano'}</button>
      <button class="row" data-m="swap">${icon('refresh')}Zamijeni drugim jelom</button>
      <button class="row" data-m="del" style="color:var(--urgent)">${icon('trash')}Makni s jelovnika</button></div>`,
    actions:r?[]:[{label:'Spremi',cls:'btn-primary',primary:true,fn:()=>{const v=$('#moX').value.trim();if(v)m.x=v;closeSheet();saveData();renderAll();}}],
    onOpen:el=>{
      $$('[data-n]',el).forEach(b=>b.addEventListener('click',()=>{n=Math.max(1,n+ +b.dataset.n);$('#moN',el).textContent=n;const x=findMeal(id);if(x){x.m.n=n;state.settings.mealServ=n;cookSt(r.id,r.servings||4).serv=n;saveData();renderAll();}}));
      $$('[data-m]',el).forEach(b=>b.addEventListener('click',()=>{const a=b.dataset.m;const x=findMeal(id);closeSheet();if(!x)return;
        if(a==='cook'){cookSt(r.id,r.servings||4).serv=n;cookMode(r.id);}
        if(a==='done'){x.m.done=!x.m.done;if(r){r.made=Math.max(0,(r.made||0)+(x.m.done?1:-1));if(x.m.done)r.lastMade=Date.now();putDoc(r);}saveData();renderAll();if(x.m.done)toast('Dobar tek!');}
        if(a==='del'||a==='swap'){x.list.splice(x.i,1);if(!x.list.length)delete state.meals[x.d];saveData();renderAll();
          if(a==='swap')openMealPick(x.d,m.s);else toast('Maknuto s jelovnika',{label:'Poništi',fn:()=>{(state.meals[x.d]||(state.meals[x.d]=[])).push(m);saveData();renderAll();}});}
      }));}});
}
// šalje/osvježava stavke ovog tjedna; već kupljeno ostaje, promijenjene količine se ažuriraju
function sendWeekShop(){
  const mon=MUI.wk?mondayFromKey(MUI.wk):getMonday(today());const{wk,items}=weekShop(mon);const need=items.filter(i=>!i.have);const T='🛒 Popis za dućan';
  let n=state.notes.find(x=>(x.title||'').trim()===T);
  if(!n){n={id:uid('n'),title:T,blocks:[],created:Date.now(),updated:Date.now(),hideDone:false};state.notes.push(n);}
  if(n.blocks.length===1&&!n.blocks[0].x.trim())n.blocks=[];
  const tag=k=>wk+'|'+k;const want=new Map(need.map(i=>[tag(i.k),[i.am,i.n].filter(Boolean).join(' ')]));let add=0,upd=0;
  n.blocks=n.blocks.filter(b=>!(b.mp&&b.mp.startsWith(wk+'|')&&!b.d&&!want.has(b.mp)));
  AISLES.map(a=>a[0]).concat('Ostalo').forEach(a=>need.filter(i=>i.a===a).forEach(i=>{const t=tag(i.k),x=want.get(t);const b=n.blocks.find(z=>z.mp===t);
    if(b){if(b.x!==x){b.x=x;b.d=false;upd++;}}else{n.blocks.push({id:uid('b'),t:'c',x,d:false,mp:t});add++;}}));
  n.updated=Date.now();saveData();
  toast(add||upd?[add?`${add} ${plural(add,'namirnica dodana','namirnice dodane','namirnica dodano')}`:'',upd?`${upd} ažurirano`:''].filter(Boolean).join(', '):'Popis je već ažuran',{label:'Otvori popis',fn:()=>go('#/note/'+n.id)});
}
Object.assign(ACT,{
  mealWk:el=>{const k=+el.dataset.d;const m=MUI.wk?mondayFromKey(MUI.wk):getMonday(today());MUI.wk=k?getWeekKey(addDays(m,7*k)):null;if(MUI.wk===getCurrentWeekKey())MUI.wk=null;renderAll();},
  mealAdd:el=>openMealPick(el.dataset.d,el.dataset.s),
  mealOpen:el=>openMeal(el.dataset.id),
  mealPlace:el=>openMealPlace(el.dataset.id),
  mealB:()=>{state.settings.mealB=!state.settings.mealB;saveData();renderAll();},
  mealHave:el=>{const wk=MUI.wk||getCurrentWeekKey();(state.mealShop[wk]||(state.mealShop[wk]={}))[el.dataset.k]=+el.dataset.v;for(const k of Object.keys(state.mealShop).sort().slice(0,-8))delete state.mealShop[k];vibrate(6);saveData();renderAll();},
  mealShop:()=>sendWeekShop(),
  mealCopy:()=>{const mon=MUI.wk?mondayFromKey(MUI.wk):getMonday(today());getWeekDays(mon).forEach(d=>{const src=mealsOf(localISO(addDays(d,-7)));if(src.length)state.meals[localISO(d)]=src.map(m=>({...m,id:uid('m'),done:false}));});saveData();renderAll();toast('Prošli tjedan kopiran',{label:'Poništi',fn:()=>doUndo()});},
  mealSuggest:()=>{
    const mon=MUI.wk?mondayFromKey(MUI.wk):getMonday(today());const skip=/Zimnica|Napitci|Kolači|Prilog|Doručak|Predjelo/;const last={};for(const k in state.meals)state.meals[k].forEach(m=>{if(m.r&&(last[m.r]||'')<k)last[m.r]=k;});
    const pool=recipes().filter(r=>!skip.test(r.cat||''));const src=(pool.length?pool:recipes()).map(r=>({r,k:(last[r.id]||'0')+Math.random()})).sort((a,b)=>a.k<b.k?-1:1).map(x=>x.r);if(!src.length)return;let i=0;
    getWeekDays(mon).forEach(d=>{const iso=localISO(d);if(d<today()||mealsOf(iso).length||i>=src.length)return;const r=src[i++];addMeal(iso,'l',{r:r.id,x:r.title,n:state.settings.mealServ||r.servings||4});});
    saveData();renderAll();toast(`Predloženo ${i} ${plural(i,'jelo','jela','jela')}. Povuci ih na drugi dan ili zamijeni.`,{label:'Poništi',fn:()=>doUndo(),ms:7000});},
});
