'use strict';
/* ═══════════════════════════════════════════════════════════════════════
   IMAM DOMA — označi namirnice i vidi što možeš skuhati odmah
   state.pantry = { ključSastojka: naziv }   (isti ključ kao u jelovniku, padeži nisu bitni)
   ═══════════════════════════════════════════════════════════════════════ */
function pantryHas(key){ // "brašno" u smočnici vrijedi i za "glatko brašno" u receptu
  const P=state.pantry||{};if(P[key])return true;const w=key.split(' ');
  return Object.keys(P).some(k=>k.split(' ').every(x=>w.includes(x)));
}
function recipeMissing(r){
  const seen=new Set();return(r.ing||[]).filter(i=>i.t!=='h'&&(i.n||'').trim()).filter(i=>{const k=ingKey(i.n);if(!k||seen.has(k)||STAPLE.test(k)&&!/^ulj/.test(k)||pantryHas(k))return false;seen.add(k);return true;});
}
function pantryCatalog(){const m=new Map();const add=(k,n)=>{const o=m.get(k);if(k&&(!o||n.length<o.length))m.set(k,n);};
  recipes().forEach(r=>(r.ing||[]).forEach(i=>{if(i.t==='h'||!(i.n||'').trim())return;const k=ingKey(i.n);if(!STAPLE.test(k)||/^ulj/.test(k))add(k,ingName(i.n));}));
  Object.entries(state.pantry||{}).forEach(([k,n])=>m.set(k,n));return[...m].map(([k,n])=>({k,n,on:!!(state.pantry||{})[k]})).filter(c=>c.on||!pantryHas(c.k)).sort((a,b)=>a.n.localeCompare(b.n,'hr'));}
function viewPantry(){
  const cat=pantryCatalog();const have=cat.filter(c=>c.on);
  const list=recipes().filter(r=>(r.ing||[]).some(i=>i.t!=='h')).map(r=>{const m=recipeMissing(r);const n=new Set(r.ing.filter(i=>i.t!=='h').map(i=>ingKey(i.n))).size;return{r,m,n};}).filter(x=>!x.m.length||x.m.length<x.n).sort((a,b)=>a.m.length-b.m.length||(b.r.rating||0)-(a.r.rating||0)||(a.r.title||'').localeCompare(b.r.title||'','hr'));
  const full=list.filter(x=>!x.m.length),near=list.filter(x=>x.m.length&&x.m.length<=3).slice(0,20);
  const chip=c=>`<button class="fchip${c.on?' on':''}" data-act="panTog" data-k="${esc(c.k)}" data-n="${esc(c.n)}" data-v="${esc(c.k)}" aria-pressed="${c.on}">${esc(c.n)}</button>`;
  const groups=[...AISLES.map(a=>a[0]),'Ostalo'].map(a=>[a,cat.filter(c=>aisleOf(c.n)===a)]).filter(g=>g[1].length);
  return`
  <div class="page-head"><div><a class="crumb" href="#/">${icon('chevL')}Početna</a><h1>Imam doma</h1><p>Označi što imaš i vidi što možeš skuhati.</p></div>${kitchenTabs('smocnica')}</div>
  <div class="pan-grid">
    <section class="card"><div class="card-head"><h2>Namirnice</h2>${have.length?`<span class="num-tag">${have.length}</span><span class="spacer"></span><button class="link-btn" data-act="panClear">Odznači sve</button>`:''}</div>
      <div class="card-body"><div class="add-line" style="margin:4px 0 14px">${icon('plus')}<input id="panIn" data-enter="panAdd" placeholder="npr. jaja, brašno, mlijeko" autocomplete="off" enterkeyhint="done" aria-label="Dodaj namirnice"><button class="go" data-act="panAdd" aria-label="Dodaj">${icon('arrowR')}</button></div>
        ${groups.map(([a,l])=>`<h3 class="pan-h">${esc(a)}</h3><div class="pan-c">${l.map(chip).join('')}</div>`).join('')||'<p class="hint">Upiši što imaš. Kad dodaš recepte, ovdje će se pojaviti i njihove namirnice.</p>'}</div></section>
    <div class="pan-r">
      <section class="card"><div class="card-head"><h2>Možeš odmah</h2>${full.length?`<span class="num-tag">${full.length}</span>`:''}</div><div class="card-body">${full.length?`<div class="picks" style="min-height:0">${full.map(x=>panRow(x)).join('')}</div>`:`<p class="hint" style="margin:0">${have.length?'Za nijedan recept još nemaš sve. Pogledaj čemu fali najmanje.':'Označi namirnice pa će se ovdje pojaviti recepti.'}</p>`}</div></section>
      ${near.length?`<section class="card"><div class="card-head"><h2>Fali još malo</h2></div><div class="card-body"><div class="picks" style="min-height:0">${near.map(x=>panRow(x)).join('')}</div></div></section>`:''}
    </div>
  </div>`;
}
function panRow({r,m}){
  return`<div class="pan-row" data-key="${esc(r.id)}"><a class="pick" href="#/kuharica/${encodeURIComponent(r.id)}"><span class="pick-img">${r.cover?imgTag(r.cover):esc(r.emoji||'🍽️')}</span><span class="pick-t"><b>${esc(r.title||'Bez naslova')}</b><small>${m.length?'Fali: '+esc(m.map(i=>ingName(i.n)).join(', ')):esc([r.cat,fmtMin(rTotal(r))].filter(Boolean).join(', '))}</small></span></a>
    ${m.length?`<button class="ibtn" data-act="panBuy" data-id="${esc(r.id)}" title="Što fali na popis za dućan" aria-label="Što fali na popis za dućan">${icon('cart')}</button>`:`<button class="ibtn" data-act="mealPlace" data-id="${esc(r.id)}" title="Stavi na jelovnik" aria-label="Stavi na jelovnik">${icon('calendar')}</button>`}</div>`;
}
VIEWS.smocnica={render:viewPantry,label:'Imam doma'};
Object.assign(ACT,{
  panTog:el=>{const k=el.dataset.k;if(state.pantry[k])delete state.pantry[k];else state.pantry[k]=el.dataset.n;vibrate(6);saveData();renderAll();},
  panAdd:()=>{const i=$('#panIn');const l=i.value.split(/[,;\n]/).map(x=>ingName((parseIngLine(x)||{}).n||'')).filter(Boolean);if(!l.length){i.focus();return;}l.forEach(n=>{state.pantry[ingKey(n)]=n.toLowerCase().slice(0,40);});i.value='';saveData();renderAll();$('#panIn').focus();},
  panClear:()=>{state.pantry={};saveData();renderAll();toast('Sve odznačeno',{label:'Poništi',fn:()=>doUndo()});},
  panBuy:el=>{const r=docById(el.dataset.id);if(r)addToShoppingNote(recipeMissing(r).map(i=>[fmtQty(i),i.n].filter(Boolean).join(' ')));},
});
