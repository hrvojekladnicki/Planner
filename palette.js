'use strict';
/* ═══════════════════════════════════════════════════════════════════════
   JEDNO POLJE ZA SVE — traži po cijelom Planneru ili dodaj običnom rečenicom
   "sutra u 18h nazvati majstora !"  →  zadatak sutra, podsjetnik 18:00, visok prioritet
   ═══════════════════════════════════════════════════════════════════════ */
const QDAYS=[['ponedjelj(?:ak|ka|kom)','pon'],['utor(?:ak|ka|kom)','uto'],['srijed(?:a|u|e|om)','sri'],['četvrt(?:ak|ka|kom)','čet'],['pet(?:ak|ka|kom)','pet'],['subot(?:a|u|e|om)','sub'],['nedjelj(?:a|u|e|om)','ned']];
function parseQuick(text){
  let s=' '+String(text||'').trim()+' ';const o={date:null,time:'',prio:'',hot:false,list:null,shop:false};
  const take=(re,fn)=>{const m=s.match(re);if(m&&fn(m)!==false){s=s.replace(m[0],' ');return true;}return false;};
  const urls=[];s=s.replace(/https?:\/\/\S+/g,u=>{urls.push(u);return'\u0001'+(urls.length-1)+'\u0001';});
  const T=today();const B='(?<=\\s)',E='(?=[\\s,])';
  take(new RegExp(B+'!!+|'+B+'hitno'+E,'i'),()=>{o.hot=true;o.prio='high';})||take(/(?<=\S\s?)!(?=\s)/,()=>{o.prio='high';});
  take(new RegExp(B+'#([\\p{L}\\d-]+)','u'),m=>{const q=m[1].toLowerCase();if(/^(dućan|ducan|kupi)/.test(q)){o.shop=true;return;}
    const t=todoTabs().find(t=>splitName(t.name).label.toLowerCase().replace(/\s+/g,'-').startsWith(q));if(!t)return false;o.list=t.id;});
  const P='(?:do |za |u )?';
  take(new RegExp(B+P+'(prekosutra|sutra|danas|večeras)'+E,'i'),m=>{o.date=addDays(T,{prekosutra:2,sutra:1}[m[1].toLowerCase()]||0);})
  ||take(new RegExp(B+P+'(\\d{1,2})\\.\\s?(\\d{1,2})\\.(?:\\s?(\\d{4})\\.?)?'+E,'i'),m=>{const dd=+m[1],mm=+m[2]-1;let y=m[3]?+m[3]:T.getFullYear();let d=new Date(y,mm,dd);if(d.getDate()!==dd||d.getMonth()!==mm)return false;if(!m[3]&&d<T)d=new Date(y+1,mm,dd);o.date=d;})
  ||QDAYS.some(([f,sh],i)=>take(new RegExp(B+P+f+E,'i'),()=>{setDay(i);})||take(new RegExp(B+'(?:do|za|u) '+sh+'\\.?'+E,'i'),()=>{setDay(i);}));
  function setDay(i){o.date=addDays(T,(i-dayIdx(T)+7)%7||7);if(i===dayIdx(T))o.date=addDays(T,7);}
  take(new RegExp(B+'(?:u |od )?(\\d{1,2}):(\\d{2})(?:\\s?h)?'+E,'i'),m=>setTime(+m[1],+m[2]))||take(new RegExp(B+'(?:u|od) (\\d{1,2})\\s?(?:h|sati|sata)'+E,'i'),m=>setTime(+m[1],0));
  function setTime(h,mi){if(h>23||mi>59)return false;o.time=`${String(h).padStart(2,'0')}:${String(mi).padStart(2,'0')}`;}
  o.text=s.replace(/\u0001(\d+)\u0001/g,(_,i)=>urls[i]).replace(/\s+/g,' ').replace(/\s+([,.])/g,'$1').trim().replace(/^[,.\s]+|[,\s]+$/g,'');
  if(!o.text)o.text=String(text||'').trim();
  o.text=o.text.replace(/^\p{Ll}/u,c=>c.toUpperCase());
  return o;
}
function quickRem(date,time){return time?{on:true,at:`${localISO(date)}T${time}`,seen:false}:undefined;}
// brzi unos u konkretan dan (početna i tjedni plan): dan je zadan, iz teksta se čitaju vrijeme i "!"
function addDaySmart(wk,dk,raw){
  const p=parseQuick(raw);const d=dateFromDk(dk);const o={priority:p.prio||dayPrio[dk]||'',link:extractLink(raw)};
  if(p.date&&formatDateKey(p.date)!==dk){return addDay(wk,dk,raw,o);} // u tekstu je drugi datum — ne diraj ništa
  if(p.time)o.reminder=quickRem(d,p.time);
  return addDay(wk,dk,p.time||p.prio?p.text:raw,o);
}
/* ───────── PRETRAGA ───────── */
function norm(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');}
function searchIndex(){
  const L=[];const add=(t,sub,href,ic,more='',w=0)=>{if(t)L.push({t,sub,href,ic,n:norm(t),m:norm(more),w});};
  [['Početna','#/','home'],['Kuharica','#/kuharica','chef'],['Jelovnik','#/jelovnik','meal'],['Imam doma','#/smocnica','meal'],['Kokteli i napitci','#/kokteli','cocktail'],['DIY','#/diy','hammer'],['Izleti i putovanja','#/izleti','plane'],['Kids','#/kids','kids'],['Notes','#/notes','note'],['Web stranice','#/web','globe'],['Povijest','#/history','history'],['Novi recept','#/kuharica/new','plus'],['Uvezi recept s linka','#/kuharica/new?url=1','link']].forEach(([t,h,i])=>add(t,'Stranica',h,i,'',3));
  todoTabs().forEach(t=>{const n=splitName(t.name);add(n.label,'Lista','#/tab/'+encodeURIComponent(t.id),'list','',2);(state.items[t.id]||[]).forEach(i=>add(i.desc,n.label+(i.done?', gotovo':''),`#/tab/${encodeURIComponent(t.id)}/${encodeURIComponent(i.id)}`,'check',i.info,i.done?-2:0));});
  recipes().forEach(r=>add(r.title,'Recept',"#/kuharica/"+encodeURIComponent(r.id),'chef',[r.cat,(r.tags||[]).join(' '),(r.ing||[]).map(i=>i.n).join(' ')].join(' '),2));
  allDrinks().forEach(d=>add(d.title,'Napitak','#/kokteli/'+encodeURIComponent(d.id),'cocktail','',1));
  state.notes.forEach(n=>add(noteName(n),'Bilješka','#/note/'+encodeURIComponent(n.id),'note',n.blocks.map(b=>b.x).join(' '),2));
  projects().forEach(p=>add(p.title,'Projekt','#/diy/p/'+encodeURIComponent(p.id),'hammer',[(p.materials||[]).map(m=>m.n).join(' '),(p.steps||[]).map(x=>x.x).join(' ')].join(' '),2));
  trips().forEach(t=>add(t.title,'Izlet','#/izleti/'+encodeURIComponent(t.id),'plane','',2));
  kids().forEach(k=>add(k.name,'Kids','#/kids/'+encodeURIComponent(k.id),'kids','',2));
  allTasksIter((t,l)=>{if(l.kind==='hp'||l.kind==='day')add(title(t),(l.kind==='hp'?'Hitno':shortDay(dateFromDk(l.dk)))+(t.done?', gotovo':''),'#/dash/'+encodeURIComponent(t.id),'check',t.note,t.done?-2:0);});
  state.bookmarks.forEach(b=>add(b.name,'Web stranica',safeUrl(b.url),'globe',b.url));
  return L;
}
function searchAll(ix,q){
  const w=norm(q).split(/\s+/).filter(Boolean);if(!w.length)return[];
  return ix.map(x=>{let s=x.w;for(const a of w){const i=x.n.indexOf(a);if(i===0)s+=12;else if(i>0)s+=/\s/.test(x.n[i-1])?8:4;else if(x.m.includes(a))s+=1;else return null;}return{x,s};}).filter(Boolean).sort((a,b)=>b.s-a.s||a.x.t.length-b.x.t.length).slice(0,8).map(r=>r.x);
}
/* ───────── PROZOR ───────── */
let PAL=null;
function openPalette(mode='find'){
  if(!appReady()||PAL)return;if(curSheet)closeSheet();
  const from=document.activeElement;const box=document.createElement('div');box.className='pal';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',mode==='add'?'Dodaj':'Traži ili dodaj');
  box.innerHTML=`<div class="pal-box"><div class="pal-in">${icon(mode==='add'?'plus':'search')}<input id="palQ" autocomplete="off" autocapitalize="sentences" enterkeyhint="${mode==='add'?'done':'go'}" placeholder="${mode==='add'?'Što treba napraviti?':'Traži ili dodaj'}" aria-label="${mode==='add'?'Novi zadatak':'Traži ili dodaj'}" role="combobox" aria-expanded="true" aria-controls="palL"><button class="ibtn" data-x aria-label="Zatvori">${icon('x')}</button></div><div class="pal-added" aria-live="polite"></div><div class="pal-l" id="palL" role="listbox"></div></div>`;
  document.body.appendChild(box);const q=$('#palQ',box),L=$('#palL',box);const ix=searchIndex();let rows=[],sel=0;const r0=route();
  const close=()=>{if(!PAL)return;PAL=null;box.classList.remove('in');unwatchBack();document.removeEventListener('keydown',key,true);setTimeout(()=>box.remove(),180);if(from&&from.isConnected&&from!==document.body)from.focus({preventScroll:true});};
  const target=p=>{ // glavno odredište
    if(p.shop)return{k:'shop'};if(p.hot)return{k:'hp'};if(p.list)return{k:'list',id:p.list};if(p.date)return{k:'day',d:p.date};
    if(r0.v==='tab')return{k:'list',id:r0.id};if(r0.v==='dash'&&selDay)return{k:'day',d:dateFromDk(selDay)};return{k:'day',d:today()};};
  const tLabel=(t,p)=>t.k==='shop'?'Popis za dućan':t.k==='hp'?'Hitno':t.k==='list'?splitName(tabById(t.id).name).label+(p.date?`, rok ${shortDay(p.date).toLowerCase()}`:''):shortDay(t.d);
  const same=(a,b)=>a.k===b.k&&a.id===b.id&&(!a.d||(b.d&&a.d.getTime()===b.d.getTime()));
  const addRow=(t,p)=>({add:true,t:p.text,ic:'plus',sub:tLabel(t,p)+(p.time&&t.k!=='shop'?` u ${p.time}`:'')+(p.prio==='high'&&t.k!=='hp'&&t.k!=='shop'?', važno':''),run:()=>{
    const link=extractLink(p.text);const rem=p.time?quickRem(p.date||(t.d||today()),p.time):undefined;let x=null;
    if(t.k==='shop'){addToShoppingNote(p.text.split(/\s*[,;]\s*/));}
    else if(t.k==='hp')x=addHp(p.text,{link,priority:p.prio,...(rem?{reminder:rem}:{})});
    else if(t.k==='day')x=placeOnDate(t.d,p.text,{link,priority:p.prio,...(rem?{reminder:rem}:{})});
    else{x={id:uid('i'),desc:p.text,link,info:'',priority:p.prio||'medium',done:false,created:Date.now(),...(p.date?{due:localISO(p.date)}:{}),...(rem?{reminder:rem}:{})};state.items[t.id].push(x);justAdded=x.id;}
    if(t.k==='day'&&t.d){const dk=formatDateKey(t.d);if(getWeekKey(t.d)===getCurrentWeekKey())selDay=dk;}
    saveData();renderAll();vibrate(10);q.value='';
    const A=$('.pal-added',box);A.insertAdjacentHTML('afterbegin',`<div>${icon('check')}<span>${esc(p.text)}</span><small>${esc(tLabel(t,p))}</small></div>`);while(A.children.length>3)A.lastChild.remove();
    paint();q.focus();}});
  const openRow=x=>({t:x.t,sub:x.sub,ic:x.ic,run:()=>{close();if(/^https?:/.test(x.href))window.open(x.href,'_blank','noopener');else go(x.href);}});
  function paint(){
    const v=q.value.trim();sel=0;rows=[];
    if(!v){
      if(mode==='add')rows=[];
      else rows=ix.filter(x=>x.sub==='Stranica').slice(0,10).map(openRow);
      L.innerHTML=mode==='add'?`<div class="pal-tips"><p>Napiši kao što bi rekao. Dan, vrijeme i prioritet prepoznaju se sami.</p>${['sutra u 18h nazvati majstora','platiti struju do petka !','mlijeko, jaja, kvasac #dućan',...(todoTabs()[0]?[`zamijeniti žarulju #${splitName(todoTabs()[0].name).label.toLowerCase().replace(/\s+/g,'-')}`]:[])].map(x=>`<button data-tip="${esc(x)}">${esc(x)}</button>`).join('')}<button class="more" data-old>Dodaj s više opcija</button></div>`:html('Otvori',0);
      return;}
    const p=parseQuick(v);const main=target(p);
    const alts=[{k:'day',d:today()},{k:'day',d:addDays(today(),1)},{k:'hp'},{k:'shop'}].filter(t=>!same(t,main)).slice(0,mode==='add'?3:1);
    const adds=[addRow(main,p),...alts.map(t=>addRow(t,t.k==='day'?{...p,date:t.d}:p))];const hits=searchAll(ix,v).map(openRow);
    const addFirst=mode==='add'||!hits.length||p.date||p.time||p.hot||p.list||p.shop;
    rows=addFirst?[...adds,...hits.slice(0,5)]:[...hits,...adds.slice(0,2)];
    const cut=addFirst?adds.length:hits.length;
    L.innerHTML=html(addFirst?'Dodaj':'Otvori',0,cut)+(rows.length>cut?html(addFirst?'Otvori':'Dodaj',cut):'');
  }
  function html(head,a,b=rows.length){return`<div class="pal-h">${head}</div>`+rows.slice(a,b).map((r,i)=>`<button class="pal-r${a+i===sel?' on':''}${r.add?' add':''}" role="option" aria-selected="${a+i===sel}" data-i="${a+i}">${icon(r.ic)}<span>${esc(r.t)}</span><small>${esc(r.sub)}</small></button>`).join('');}
  const mark=()=>{$$('.pal-r',L).forEach((e,i)=>{e.classList.toggle('on',i===sel);e.setAttribute('aria-selected',i===sel);if(i===sel)e.scrollIntoView({block:'nearest'});});};
  function key(e){
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return;}
    if(e.key==='Tab'){const f=$$('button,input',box).filter(x=>x.offsetParent);const a=document.activeElement;if(!box.contains(a)||(e.shiftKey?a===f[0]:a===f[f.length-1])){e.preventDefault();(e.shiftKey?f[f.length-1]:f[0]).focus();}return;}
    if(e.target!==q)return;
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(rows.length){sel=(sel+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length;mark();}}
    if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();if(rows[sel])rows[sel].run();}
  }
  box.addEventListener('click',e=>{if(e.target===box||e.target.closest('[data-x]')){close();return;}
    const tip=e.target.closest('[data-tip]');if(tip){q.value=tip.dataset.tip;paint();q.focus();return;}
    if(e.target.closest('[data-old]')){close();openQuickAdd();return;}
    const r=e.target.closest('.pal-r');if(r){e.stopPropagation();rows[+r.dataset.i].run();}});
  q.addEventListener('input',paint);document.addEventListener('keydown',key,true);
  PAL={close};watchBack(close);paint();q.focus();requestAnimationFrame(()=>box.classList.add('in'));
}
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='k'){e.preventDefault();if(PAL)PAL.close();else openPalette('find');}});
