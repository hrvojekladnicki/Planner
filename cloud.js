'use strict';
/* ═══════════════════════════════════════════════════════════════════════
   VEZA SA SERVEROM (Cloudflare Worker, mapa server/)
   • obavijesti i kad je Planner zatvoren  • recept iz slike  • čitanje stranice recepta
   Server prima samo popis nadolazećih podsjetnika, i to tek kad su obavijesti uključene.
   ═══════════════════════════════════════════════════════════════════════ */
const SRV=/^https:\/\/[\w.-]+\.workers\.dev$/.test(String(window.PLANNER_SERVER||'').trim().replace(/\/+$/,''))?String(window.PLANNER_SERVER).trim().replace(/\/+$/,''):'';
function srvOn(){return!!SRV&&!LOCAL_MODE&&typeof window._fbIdToken==='function';}
async function srv(method,path,{body,as='json',timeout=20000}={}){
  if(!navigator.onLine)throw new Error('Nema interneta');
  const tok=await window._fbIdToken();if(!tok)throw new Error('Prijavi se u Planner');
  const data=body==null?undefined:typeof body==='string'?body:JSON.stringify(body);
  let r;try{r=await fetch(SRV+path,{method,headers:{authorization:'Bearer '+tok},body:data,keepalive:!!data&&data.length<50000,credentials:'omit',signal:AbortSignal.timeout(timeout)});}
  catch(e){throw new Error(e.name==='TimeoutError'?'Server predugo ne odgovara':'Server nije dostupan');}
  if(!r.ok){let m='';try{m=(await r.json()).error;}catch(e){}throw new Error(m||'Greška servera '+r.status);}
  return as==='json'?r.json():r[as]();
}

/* ───────── OBAVIJESTI KAD JE PLANNER ZATVOREN ───────── */
const PUSH_OK='serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
const PUSH={on:false,busy:false};
function pushKeyBytes(s){return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));}
async function pushSub(){if(!PUSH_OK)return null;const reg=await navigator.serviceWorker.ready;return reg.pushManager.getSubscription();}
async function pushEnable(){
  const perm=await Notification.requestPermission();if(perm!=='granted')throw new Error('Obavijesti su blokirane. Dopusti ih u postavkama preglednika za ovu stranicu.');
  const reg=await navigator.serviceWorker.ready;const{key}=await srv('GET','/push/key');
  const old=await reg.pushManager.getSubscription();
  let s=old;if(!s){try{s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:pushKeyBytes(key)});}catch(e){throw new Error('Preglednik nije dopustio obavijesti ('+(e.message||e.name)+')');}}
  await srv('POST','/push/subscribe',{body:s.toJSON()});
  lsSet('planner.push','1');lsSet('planner.push.at',String(Date.now()));PUSH.on=true;
  if(!state.settings.push){state.settings.push=true;saveData();}
  await sendReminders(true);
}
async function pushDisable(){const s=await pushSub();if(s){try{await srv('POST','/push/unsubscribe',{body:{endpoint:s.endpoint}});}catch(e){}await s.unsubscribe();}lsSet('planner.push','');PUSH.on=false;}
// kod otvaranja: provjeri vrijedi li pretplata još i povremeno je obnovi
async function pushCheck(){
  if(!srvOn()||!PUSH_OK||lsGet('planner.push','')!=='1'||Notification.permission!=='granted')return;
  try{const s=await pushSub();PUSH.on=!!s;if(!s||Date.now()-+lsGet('planner.push.at','0')>3*864e5)await pushEnable();}catch(e){console.warn('push',e);}
}
function reminderList(){
  const now=Date.now(),out=[];
  allTasksIter((t,l)=>{const r=t.reminder;if(t.done||!r||!r.on||r.seen)return;const at=new Date(r.at).getTime();if(isNaN(at)||at<now-3e5)return;
    let ti=title(t);if(l.kind==='pin'){const x=resolvePin(t);ti=(x&&x.title)||ti;}
    const tab=l.kind==='item'?tabById(l.tabId):null;
    out.push({id:String(t.id),at,title:(ti||'Podsjetnik').slice(0,150),body:[r.at.slice(11,16),tab?splitName(tab.name).label:l.kind==='hp'?'Hitno':''].filter(Boolean).join(', '),url:tab?`#/tab/${encodeURIComponent(l.tabId)}/${encodeURIComponent(t.id)}`:l.kind==='pin'?'#/':'#/dash/'+encodeURIComponent(t.id)});});
  return out.sort((a,b)=>a.at-b.at).slice(0,200);
}
let remTimer=null,seenSynced=false; // seenSynced: podaci su barem jednom usklađeni s oblakom, pa popis nije zastario
function queueReminders(ms=1200){clearTimeout(remTimer);remTimer=setTimeout(()=>{remTimer=null;sendReminders().catch(e=>console.warn('podsjetnici',e.message));},ms);}
async function sendReminders(force){
  if(!srvOn()||!cloudReady||!state.settings.push||!plannerMeta.own)return;
  if(syncState.type==='synced')seenSynced=true;if(!seenSynced){queueReminders(3000);return;}
  const list=reminderList();const sig=localISO(new Date())+JSON.stringify(list);if(!force&&sig===lsGet('planner.push.sig',''))return;
  await srv('PUT','/reminders',{body:{list}});lsSet('planner.push.sig',sig);
}
{const _sd=saveData;saveData=function(){const r=_sd.apply(this,arguments);queueReminders();return r;};
 const _rs=window.onRemoteState;window.onRemoteState=function(d){_rs(d);queueReminders();};
 const _cr=window.onCloudReady;let first=true;window.onCloudReady=function(){_cr();if(first){first=false;setTimeout(pushCheck,1500);queueReminders(4000);}};
 addEventListener('offline',()=>{seenSynced=false;});addEventListener('online',()=>queueReminders(4000));
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&remTimer){clearTimeout(remTimer);remTimer=null;sendReminders().catch(()=>{});}});}
function pushHTML(){
  const ios=/iP(hone|ad)/.test(navigator.userAgent),alone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  if(LOCAL_MODE)return'';
  if(!srvOn())return`<p class="hint">Obavijesti kad je Planner zatvoren rade nakon postavljanja servera. Upute su u datoteci server/UPUTE.md.</p>`;
  if(!PUSH_OK)return`<p class="hint">${ios&&!alone?'Na iPhoneu prvo dodaj Planner na početni zaslon (Dijeli, pa Dodaj na početni zaslon) i otvori ga odande.':'Ovaj preglednik ne podržava obavijesti kad je Planner zatvoren.'}</p>`;
  return`<label class="switch"><input type="checkbox" id="pushSw" ${PUSH.on?'checked':''}><span class="track"></span>Javi mi i kad je Planner zatvoren</label>
    ${PUSH.on?`<div><button class="btn btn-ghost btn-sm" id="pushTest">${icon('bell')}Pošalji probnu obavijest</button></div>`:'<p class="hint" style="margin:0">Uključi na svakom uređaju na kojem želiš obavijesti.</p>'}
    ${plannerMeta.own?'':'<p class="hint" style="margin:0">Stižu samo podsjetnici iz tvog plannera, ne iz ovog dijeljenog.</p>'}`;
}
function pushBind(el){
  const sw=$('#pushSw',el);if(sw)sw.addEventListener('change',async()=>{sw.disabled=true;try{if(sw.checked){await pushEnable();toast('Obavijesti su uključene na ovom uređaju');}else{await pushDisable();toast('Obavijesti su isključene na ovom uređaju');}}catch(e){PUSH.on=false;toast(e.message,{ms:6000});}if(curSheet)openNotifications();});
  const t=$('#pushTest',el);if(t)t.addEventListener('click',async()=>{t.disabled=true;try{await srv('POST','/push/test');toast('Poslano. Stiže za nekoliko sekundi.');}catch(e){toast(e.message,{ms:6000});}t.disabled=false;});
}

/* ───────── RECEPT IZ SLIKE ───────── */
async function scanRecipe(files){
  files=files.filter(f=>/^image\//.test(f.type)).slice(0,4);if(!files.length)return;
  if(!srvOn()){openSheet({title:'Recept iz slike',body:`<p>${LOCAL_MODE?'Čitanje slike radi samo kad si prijavljen.':'Za čitanje recepta sa slike treba postaviti server. Korak po korak piše u datoteci server/UPUTE.md.'}</p>`,actions:[{label:'U redu',cls:'btn-primary',primary:true,fn:closeSheet}]});return;}
  const editing=draft&&draft.kind==='recipe'&&$('#e_title');if(editing)readDraftForm();
  const urls=files.map(f=>URL.createObjectURL(f));let stop=false;
  openSheet({title:'Čitam recept',body:`<div class="scan">${urls.map(u=>`<span><img src="${u}" alt=""></span>`).join('')}</div><p class="lead" id="scanT" aria-live="polite">Prepisujem sastojke i korake. To traje do pola minute.</p>`,actions:[{label:'Odustani',cls:'btn-ghost',fn:()=>{stop=true;closeSheet();}}]});
  const mine=curSheet;
  try{
    const b64=[];for(const f of files){const d=await compressImage(f,1800,.82);b64.push(d.slice(d.indexOf(',')+1));}
    if(stop||curSheet!==mine)return;
    const o=await srv('POST','/recipe',{body:b64.join('\n'),timeout:90000});
    if(stop||curSheet!==mine)return; // korisnik je u međuvremenu zatvorio prozor
    const ids=[];for(const f of files){try{ids.push(await imgUpload(f));}catch(e){console.warn(e);}}
    if(!editing||!draft){draft=null;startDraft('recipe','new');}
    const d=draft.doc;const lines=a=>(Array.isArray(a)?a:[]).map(x=>String(x).trim()).filter(Boolean);
    if(o.naslov)d.title=String(o.naslov).slice(0,100);if(o.kategorija&&!d.cat)d.cat=RCATS.find(c=>c.toLowerCase()===String(o.kategorija).toLowerCase())||'';
    if(o.porcije>0)d.servings=o.porcije;if(o.priprema_min>0)d.prep=o.priprema_min;if(o.kuhanje_min>0)d.cook=o.kuhanje_min;
    d.ing=lines(o.sastojci).map(parseIngLine).filter(Boolean);d.steps=lines(o.koraci).map(x=>({id:uid('s'),x}));
    if(o.biljeske)d.notes=[d.notes,String(o.biljeske)].filter(Boolean).join('\n\n');
    d.images=[...(d.images||[]),...ids];d.scan=[...(d.scan||[]),...ids];draft.newImgs.push(...ids);
    draft.check=lines(o.nejasno);draft.skipRead=true;closeSheet();
    if(editing)renderAll();else go('#/kuharica/new');
    toast(`Pročitano: ${d.ing.filter(i=>i.t!=='h').length} sastojaka i ${d.steps.length} koraka. Provjeri i spremi.`,{ms:5000});
  }catch(e){if(!stop&&curSheet===mine){closeSheet();toast(e.message,{ms:7000});}}
  finally{setTimeout(()=>urls.forEach(u=>URL.revokeObjectURL(u)),500);}
}
FILE_ACT.recScan=files=>scanRecipe(files);
function scanBtn(cls='btn btn-outline'){return`<label class="${cls} file-btn">${icon('camera')}Slikaj recept<input type="file" accept="image/*" multiple data-file="recScan" data-id="scan" hidden></label>`;}
Object.assign(ICONS,{camera:'<path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z"/><circle cx="12" cy="12.5" r="3.5"/>'});
