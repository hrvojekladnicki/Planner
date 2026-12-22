'use strict';
/* ═══════════════════════════════════════════════════════════════════════
   UX — glatko crtanje i prijelazi
   • morph(): umjesto brisanja cijele stranice mijenja samo ono što je drugačije
     (slike ne trepere, kvačice i trake se animiraju, fokus i scroll ostaju)
   • flip(): stavke koje se pomaknu klize na novo mjesto
   • navigate(): prijelaz između stranica (View Transitions, gdje postoje)
   ═══════════════════════════════════════════════════════════════════════ */
const REDUCED=matchMedia('(prefers-reduced-motion: reduce)');
const HAS_VT=typeof document.startViewTransition==='function';
if(!HAS_VT)document.documentElement.classList.add('no-vt');

/* ───────── MORPH ───────── */
function mKey(n){
  if(n.nodeType!==1)return null;
  if(n.id)return'#'+n.id;
  const d=n.dataset;const k=d.key||d.id||d.bid||d.dk||d.wk||d.tab;
  return k?[n.tagName,k,d.act||'',d.path||'',d.v||'',d.g||'',d.i||'',d.d||'',d.s||'',d.img||''].join('|'):null;
}
function mSame(a,b){return a.nodeType===b.nodeType&&(a.nodeType!==1||(a.tagName===b.tagName&&(a.tagName!=='INPUT'||a.type===b.type)));}
function morphNode(a,b){
  if(a.nodeType!==1){if(a.data!==b.data)a.data=b.data;return;}
  const A=a.dataset,B=b.dataset;
  // dijelovi koje naknadno puni skripta (slike iz baze, fotke s weba) — ne diraj ako su isti
  if(a.tagName==='IMG'&&A.img&&A.img===B.img){if(a.dataset.full!==b.dataset.full)a.dataset.full=b.dataset.full;return;}
  if(A.wiki&&A.wdone&&A.wiki===B.wiki)return;
  if(A.wcredit!==undefined&&B.wcredit!==undefined&&!b.childNodes.length)return;
  for(const at of[...a.attributes])if(!b.hasAttribute(at.name)&&!(a.tagName==='DETAILS'&&at.name==='open'))a.removeAttribute(at.name);
  for(const at of b.attributes)if(a.getAttribute(at.name)!==at.value)a.setAttribute(at.name,at.value);
  if(a.tagName==='TEXTAREA'){if(a.value!==b.value)a.value=b.value;return;}
  if(a.tagName==='INPUT'){
    if(a.type==='checkbox'||a.type==='radio')a.checked=b.checked;
    else if(a.type!=='file'&&a.value!==b.value)a.value=b.value;
    return;
  }
  morphKids(a,b);
  if(a.tagName==='SELECT'&&a.value!==b.value)a.value=b.value;
}
function morphKids(old,nw){
  const pool=new Map();
  for(const c of old.childNodes){const k=mKey(c);if(k){const l=pool.get(k);if(l)l.push(c);else pool.set(k,[c]);}}
  let cur=old.firstChild;
  for(const nn of[...nw.childNodes]){
    const k=mKey(nn);let m=null;
    if(k){const l=pool.get(k);if(l&&l.length&&mSame(l[0],nn))m=l.shift();}
    else{let c=cur;while(c&&(mKey(c)||!mSame(c,nn)))c=c.nextSibling;m=c;}
    if(!m){old.insertBefore(nn,cur);continue;}
    if(m===cur)cur=cur.nextSibling;else old.insertBefore(m,cur);
    morphNode(m,nn);
  }
  while(cur){const nx=cur.nextSibling;cur.remove();cur=nx;}
}
function morph(el,html){const t=document.createElement('template');t.innerHTML=html;morphKids(el,t.content);}

/* ───────── FLIP: pomaknute stavke klize ───────── */
const FLIP_SEL='.task,.pin,.rcard,.dcard,.pcard,.bm,.nb,.meal,.buy li,.note-card';
function flip(root,fn){
  if(REDUCED.matches||document.hidden){fn();return;}
  const H=innerHeight;const pos=new Map();
  const els=root.querySelectorAll(FLIP_SEL);
  if(els.length<400)els.forEach(e=>{const r=e.getBoundingClientRect();if(r.bottom>-200&&r.top<H+200)pos.set(e,r);});
  const y0=scrollY;fn();const dy=scrollY-y0;
  pos.forEach((r,e)=>{
    if(!e.isConnected)return;const n=e.getBoundingClientRect();const x=r.left-n.left,y=r.top-n.top-dy;
    if(Math.abs(x)<2&&Math.abs(y)<2)return;
    e.animate([{transform:`translate(${x}px,${y}px)`},{transform:'none'}],{duration:260,easing:'cubic-bezier(.22,.9,.3,1)'});
  });
}

/* ───────── PRIJELAZI IZMEĐU STRANICA ───────── */
const NAV={stack:[location.hash||'#/'],scroll:{},cur:location.hash||'#/'};
try{history.scrollRestoration='manual';}catch(e){}
addEventListener('scroll',()=>{if((location.hash||'#/')===NAV.cur)NAV.scroll[NAV.cur]=scrollY;},{passive:true});
function heroEl(){return document.querySelector('#view .rhero-img, #view .rhero-ph, #view .dart');}
function cardEl(hash){
  const a=[...document.querySelectorAll('#view .rcard, #view .dcard, #view .pcard')].find(x=>x.getAttribute('href')===hash);
  return a&&a.querySelector('.rcard-img,.dcard-art,.pcard-img');
}
// draw() nacrta novu stranicu; ovdje se bira smjer i vraća scroll
function navigate(draw){
  const to=location.hash||'#/',from=NAV.cur;const S=NAV.stack;
  const back=S.length>1&&S[S.length-2]===to;
  if(back)S.pop();else if(S[S.length-1]!==to){S.push(to);if(S.length>60)S.shift();}
  NAV.cur=to;const y=back?(NAV.scroll[to]||0):0;
  const run=()=>{draw();scrollTo(0,y);};
  if(!HAS_VT||REDUCED.matches||document.hidden){run();return;}
  document.documentElement.dataset.nav=back?'back':'fwd';
  const name=(el,n)=>{if(el)el.style.viewTransitionName=n;};
  const h0=back?heroEl():cardEl(to);name(h0,'hero');
  let h1=null;
  const vt=document.startViewTransition(()=>{name(h0,'');run();if(h0){h1=back?cardEl(from):heroEl();name(h1,'hero');}});
  vt.ready.catch(()=>{});vt.updateCallbackDone.catch(e=>console.error(e));
  vt.finished.catch(()=>{}).then(()=>name(h1,''));
}

/* ───────── TIPKA NATRAG (Android) zatvara prozor umjesto da napusti stranicu ───────── */
let _watch=null;
function watchBack(onClose){
  unwatchBack();if(typeof CloseWatcher!=='function')return;
  try{_watch=new CloseWatcher();_watch.onclose=()=>{_watch=null;onClose();};}catch(e){_watch=null;}
}
function unwatchBack(){if(_watch){const w=_watch;_watch=null;w.onclose=null;w.destroy();}}
