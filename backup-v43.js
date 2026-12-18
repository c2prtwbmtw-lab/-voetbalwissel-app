/* V43: local file backup. No account data, no license, no payment information. */
(function(root){
'use strict';
const keys={state:'voetbalwissel-v5',archive:'voetbalwissel-match-archive-v1',lineups:'coaches-saved-lineups-v1',formations:'coaches-formation-v27',theme:'coaches-wissel-theme-v1',customTheme:'coaches-own-theme-v1'};
const maxBytes=3*1024*1024;
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const validNames=a=>Array.isArray(a)&&a.length>=6&&a.length<=17&&a.every(n=>typeof n==='string'&&n.length<=120);
const scoreOK=v=>plain(v)&&['home','away'].every(k=>Number.isInteger(v[k])&&v[k]>=0&&v[k]<=999);
const validFormat=(f,n)=>[6,8,11].includes(f)&&n>=f&&n<=f+6;
const validDuration=d=>['40','60q','60h','70','80','90'].includes(String(d));
const validInterval=i=>Number.isInteger(Number(i))&&Number(i)>=5&&Number(i)<=40&&Number(i)%5===0;
const validRows=(rows,n,f)=>Array.isArray(rows)&&rows.length>0&&rows.length<=25&&rows.every(r=>{
 if(!plain(r)||!Array.isArray(r.bench)||!Array.isArray(r.field)||r.field.length!==f-1||r.bench.length!==n-f)return false;
 const ids=[r.keeper,...r.field,...r.bench];return ids.length===n&&new Set(ids).size===n&&ids.every(i=>Number.isInteger(i)&&i>=0&&i<n);
});
const validCoords=a=>Array.isArray(a)&&a.length<=11&&a.every(x=>plain(x)&&Number.isFinite(x.x)&&Number.isFinite(x.y)&&x.x>=0&&x.x<=100&&x.y>=0&&x.y<=100);
function safeJSON(x,depth=0){
 if(depth>32)return false;
 if(!x||typeof x!=='object')return typeof x!=='number'||Number.isFinite(x);
 return Object.keys(x).every(k=>!['__proto__','prototype','constructor'].includes(k)&&safeJSON(x[k],depth+1));
}
function validate(payload){
 if(!plain(payload)||payload.type!=='coaches-wissel-backup'||payload.version!==1||!plain(payload.data)||!safeJSON(payload.data))throw Error('Dit is geen geldige back-up.');
 if(Object.keys(payload.data).some(k=>!Object.hasOwn(keys,k)))throw Error('Onbekende gegevens in back-up.');
 const d=payload.data,st=d.state;
 if(!plain(st)||!validNames(st.names)||!validFormat(st.format,st.names.length)||!validDuration(st.duration)||!validInterval(st.interval)||!Number.isInteger(st.match)||st.match<1||!Number.isFinite(st.elapsed)||st.elapsed<0||st.elapsed>5400||!plain(st.history)||!plain(st.scores)||!Object.values(st.scores).every(scoreOK)||!Array.isArray(st.manualBench)||!Array.isArray(st.fieldOrder))throw Error('Wedstrijdgegevens zijn ongeldig.');
 if(!Object.values(st.history).every(r=>validRows(r,st.names.length,st.format)))throw Error('Wisselschema is ongeldig.');
 if(st.exactLineup&&(!plain(st.exactLineup)||!validRows(st.exactLineup.rows,st.names.length,st.format)))throw Error('Opstelling is ongeldig.');
 if(st.rotationLedger!==undefined&&(!Array.isArray(st.rotationLedger)||st.rotationLedger.length>60||!st.rotationLedger.every(e=>{try{const [f,names]=JSON.parse(e.team);return validNames(names)&&validFormat(f,names.length)&&Number.isInteger(e.match)&&e.match>=1&&validRows(e.rows,names.length,f);}catch{return false;}})))throw Error('Rotatiehistorie is ongeldig.');
 const validGoals=g=>Array.isArray(g)&&g.length<=999&&g.every(e=>plain(e)&&(e.player===null||(typeof e.player==='string'&&e.player.length<=120))&&(e.second===null||(Number.isFinite(e.second)&&e.second>=0&&e.second<=5400)));
 if(st.goalEvents!==undefined&&(!plain(st.goalEvents)||!Object.values(st.goalEvents).every(validGoals)))throw Error('Doelpuntenregistratie is ongeldig.');
 const validVenue=v=>v==='home'||v==='away';
 if(st.matchVenues!==undefined&&(!plain(st.matchVenues)||!Object.values(st.matchVenues).every(validVenue)))throw Error('Thuis/uit-instellingen zijn ongeldig.');
 const validRecord=(rec,field)=>plain(rec)&&validNames(rec.names)&&validFormat(rec.format,rec.names.length)&&validDuration(rec.duration)&&validInterval(rec.interval)&&validRows(rec[field],rec.names.length,rec.format)&&(!rec.coords||validCoords(rec.coords));
 if(d.archive!==undefined&&(!Array.isArray(d.archive)||!d.archive.every(a=>validRecord(a,'schedule')&&scoreOK(a.score)&&(a.venue===undefined||validVenue(a.venue))&&(!a.goals||validGoals(a.goals)))))throw Error('Wedstrijdhistorie is ongeldig.');
 if(d.lineups!==undefined&&(!Array.isArray(d.lineups)||!d.lineups.every(a=>validRecord(a,'rows'))))throw Error('Opgeslagen opstellingen zijn ongeldig.');
 if(d.formations!==undefined&&(!plain(d.formations)||!Object.values(d.formations).every(validCoords)))throw Error('Veldposities zijn ongeldig.');
 if(d.theme!==undefined&&(typeof d.theme!=='string'||!/^[-a-z0-9]{1,40}$/.test(d.theme)))throw Error('Kleurthema is ongeldig.');
 if(d.customTheme!==undefined&&(!plain(d.customTheme)||!/^#[0-9a-f]{6}$/i.test(d.customTheme.primary)||!/^#[0-9a-f]{6}$/i.test(d.customTheme.secondary)))throw Error('Eigen kleuren zijn ongeldig.');
 return JSON.parse(JSON.stringify(d));
}
function write(storage,data){
 const old={};for(const k of Object.keys(keys))old[k]=storage.getItem(keys[k]);
 try{for(const [k,key] of Object.entries(keys)){if(Object.hasOwn(data,k))storage.setItem(key,k==='theme'?data[k]:JSON.stringify(data[k]));else storage.removeItem(key);}}
 catch(e){for(const [k,key] of Object.entries(keys)){try{if(old[k]===null)storage.removeItem(key);else storage.setItem(key,old[k]);}catch{}}throw e;}
}
root.CoachesBackup={keys,maxBytes,validate,write};
if(typeof document==='undefined')return;
const $=id=>document.getElementById(id),report=t=>{$('backupNotice').textContent=t;};
$('backupExport').addEventListener('click',async()=>{
 try{
  save();const data={};
  for(const [k,key] of Object.entries(keys)){const value=localStorage.getItem(key);if(value!==null)data[k]=k==='theme'?value:JSON.parse(value);}
  const payload={type:'coaches-wissel-backup',version:1,createdAt:new Date().toISOString(),data};validate(payload);
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});if(blob.size>maxBytes)throw Error('Back-up is te groot.');
  const filename='Coaches-Wissel-backup-'+new Date().toISOString().slice(0,10)+'.json';
  if(typeof File==='function'&&navigator.canShare){const file=new File([blob],filename,{type:'application/json'});if(navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:'Privé-back-up Coaches Wissel App'});report('Deelvenster afgerond. Controleer waar je het bestand hebt bewaard.');return;}catch(e){if(e.name==='AbortError')return;}}}
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);report('Back-up aangeboden als bestand. Bewaar dit privé.');
 }catch(e){report('Back-up niet gemaakt: '+e.message);}
});
$('backupImport').addEventListener('click',()=>{if(state.running){report('Pauzeer eerst de wedstrijd.');return;}$('backupFile').click();});
$('backupFile').addEventListener('change',async e=>{
 const file=e.target.files?.[0];e.target.value='';if(!file)return;
 if(state.running){report('Pauzeer eerst de wedstrijd.');return;}
 try{
  if(file.size>maxBytes)throw Error('Back-up is te groot.');
  const data=validate(JSON.parse(await file.text()));
  if(!confirm('Wedstrijdgegevens en instellingen vervangen door deze back-up? Maak zo nodig eerst een nieuwe back-up.'))return;
  data.state.running=false;data.state.runAnchor=null;write(localStorage,data);
  // pagehide saves state; use restored state before reloading so it cannot overwrite the import.
  state={...data.state,goalEvents:data.state.goalEvents||{},matchVenues:data.state.matchVenues||{},rotationLedger:data.state.rotationLedger||[],manualMatch:data.state.manualMatch??null,exactLineup:data.state.exactLineup??null};location.reload();
 }catch(e){report('Herstellen niet gelukt: '+e.message);}
});
})(typeof globalThis!=='undefined'?globalThis:this);

