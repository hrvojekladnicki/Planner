// Zamjena za Firebase u testovima: "oblak" i lokalni keš su u localStorageu, pa se može glumiti rad bez interneta.
// oblak: __cloud, keš na uređaju: __cache, promjene koje čekaju mrežu: __pending
module.exports.app = `export const initializeApp=()=>({});`;
module.exports.auth = `
const U={uid:'u1',displayName:'Hrc Test',email:'test@example.com',emailVerified:true,photoURL:'',getIdToken:async()=>'t'};
export class GoogleAuthProvider{setCustomParameters(){}}
export const getAuth=()=>({currentUser:U});export const signInWithPopup=async()=>{},signInWithRedirect=async()=>{},getRedirectResult=async()=>null,signOut=async()=>{};
export const onAuthStateChanged=(a,cb)=>{setTimeout(()=>cb(U),0);return()=>{};};`;
module.exports.firestore = `
const rd=k=>JSON.parse(localStorage.getItem(k)||'{}'),wr=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const off=()=>localStorage.getItem('__off')==='1';const subs=new Set();
export const initializeFirestore=()=>({}),getFirestore=()=>({}),persistentLocalCache=()=>({}),persistentMultipleTabManager=()=>({});
export const doc=(db,...p)=>({p:p.join('/')}),collection=(db,...p)=>({c:p.join('/')}),where=()=>({}),query=c=>({...c,q:1}),serverTimestamp=()=>1;
function view(){const c={...rd('__cache')};Object.assign(c,rd('__pending'));return c;}
const mk=(id,d,pend,fc)=>({id,exists:()=>d!==undefined&&d!==null,data:()=>d,get:k=>d&&d[k],metadata:{hasPendingWrites:!!pend,fromCache:!!fc}});
function emitDoc(s,fc){const v=view(),P=rd('__pending');s.cb(mk(s.r.p.split('/').pop(),v[s.r.p],P[s.r.p],fc));}
function emitCol(s,fc){const v=view(),P=rd('__pending');const pre=s.r.c+'/';const now={};for(const k in v)if(k.startsWith(pre)&&!k.slice(pre.length).includes('/')&&v[k])now[k]=JSON.stringify(v[k]);
  const ch=[];for(const k in now)if(s.last[k]!==now[k])ch.push({type:'added',doc:mk(k.slice(pre.length),v[k],P[k],fc)});for(const k in s.last)if(!now[k])ch.push({type:'removed',doc:mk(k.slice(pre.length),null,0,fc)});
  s.last=now;s.cb({docs:[],docChanges:()=>ch,metadata:{fromCache:!!fc}});}
const emit=(s,fc)=>s.r.c?emitCol(s,fc):emitDoc(s,fc);
export function onSnapshot(r,o,cb){if(typeof o==='function')cb=o;const s={r,cb,last:{}};subs.add(s);if(r.q){setTimeout(()=>cb({docs:[]}),0);return()=>{};}
  setTimeout(()=>{if(off()){emit(s,true);}else{wr('__cache',{...rd('__cloud')});emit(s,false);}},window.__delay||20);return()=>subs.delete(s);}
async function put(p,d){if(off()){const P=rd('__pending');P[p]=d;wr('__pending',P);subs.forEach(s=>s.r.p===p&&emit(s,true));return new Promise(()=>{});}
  const c=rd('__cloud');if(d===null)delete c[p];else c[p]=d;wr('__cloud',c);wr('__cache',c);subs.forEach(s=>(s.r.p===p||(s.r.c&&p.startsWith(s.r.c+'/')))&&emit(s,false));}
export const setDoc=(r,d,o)=>put(r.p,o&&o.merge?{...(view()[r.p]||{}),...d}:d),updateDoc=(r,d)=>put(r.p,{...(view()[r.p]||{}),...d}),deleteDoc=r=>put(r.p,null),getDoc=async r=>mk('',view()[r.p]);
window.__remote=(p,d)=>put(p,d);`;
