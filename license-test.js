/* Local test sandbox: no network requests, no real payments, no real mail. */
(function(){
'use strict';
const M=globalThis.CoachesLicenseTest, KEY='coaches-test-v42-license-simulation';
const $=id=>document.getElementById(id);
let db=M.fresh();
try{const saved=JSON.parse(localStorage.getItem(KEY)||'null');if(saved?.version===1&&Array.isArray(saved.outbox))db=saved;}catch{}
let storageError=false;
function persist(){try{localStorage.setItem(KEY,JSON.stringify(db));storageError=false;}catch{storageError=true;}}
function set(next){db=next;persist();render();}
const statusText={requested:'Aangevraagd',link_sent:'Tikkie gesimuleerd',paid:'Betaald / geactiveerd'};
const label={new:'Proefperiode nog niet gestart',trial:'Gratis proefperiode',expired:'Proefperiode afgelopen',legacy:'Bestaande gebruiker — gratis',paid:'Geactiveerd — onbeperkt'};
function running(){return typeof state!=='undefined'&&state.running===true;}
function matchInProgress(){return typeof state!=='undefined'&&(running()||(state.elapsed>0&&state.elapsed<totalMinutes()*60));}
function render(){
 const s=M.status(db),activeMatch=s.kind==='expired'&&matchInProgress(),gate=!s.allowed&&!activeMatch;
 $('license-status').textContent=label[s.kind]+(s.kind==='trial'?' · '+s.days+(s.days===1?' dag over':' dagen over'):'');
 $('license-banner').hidden=s.kind==='new'||gate;
 $('license-gate').hidden=!gate;
 $('license-running').hidden=s.allowed||!activeMatch;
 $('license-start').hidden=s.kind!=='new';
 $('license-expired').hidden=s.kind!=='expired';
 $('license-new').hidden=s.kind!=='new';
 $('license-contact').textContent=db.profile?db.profile.name+' · '+db.profile.email:'';
 $('license-request').disabled=!!db.request;
 $('license-request-state').textContent=db.request?'Status: '+statusText[db.request.state]+' · '+db.request.id:'Geen verzoek verstuurd.';
 for(const id of ['license-app','bottomNav','slotEditor','updateBanner']){const el=$(id);if(el){el.inert=gate;if(id==='license-app'||id==='bottomNav')el.classList.toggle('license-locked',gate);}}
 $('license-storage').hidden=!storageError;
 $('license-admin-profile').textContent=db.profile?db.profile.name+' · '+db.profile.email+' · '+label[s.kind]:'Nog geen testgebruiker';
 $('license-admin-days').textContent=s.days===null?'Onbeperkt':String(s.days);
 $('license-admin-request').textContent=db.request?db.request.id+' · '+statusText[db.request.state]+' · € 4,99':'Geen openstaand verzoek';
 $('license-send').disabled=db.request?.state!=='requested';
 $('license-activate').disabled=db.request?.state!=='link_sent';
 $('license-legacy').disabled=!!db.profile;
 $('license-advance').disabled=!db.profile;
 $('license-advance29').disabled=!db.profile;
 const out=$('license-outbox');out.replaceChildren();
 for(const mail of [...db.outbox].reverse()){const li=document.createElement('li'),head=document.createElement('strong'),p=document.createElement('p');head.textContent=mail.subject;p.textContent='Aan: '+mail.recipient+' — '+mail.body;li.append(head,p);out.append(li);}
 if(!db.outbox.length){const li=document.createElement('li');li.textContent='Nog geen gesimuleerde e-mails.';out.append(li);}
}
$('license-start').onclick=()=>{const next=M.start(db,Date.now(),{name:$('license-name').value,email:$('license-email').value});if(next===db){$('license-form-error').textContent='Gebruik een testnaam en een fictief e-mailadres dat eindigt op .test.';return;}$('license-form-error').textContent='';set(next);};
$('license-request').onclick=()=>set(M.request(db));
$('license-send').onclick=()=>set(M.sendLink(db));
$('license-activate').onclick=()=>set(M.activate(db));
$('license-legacy').onclick=()=>set(M.legacy(db));
$('license-advance').onclick=()=>set(M.advance(db,31));
$('license-advance29').onclick=()=>set(M.advance(db,29));
$('license-reset').onclick=()=>{if(matchInProgress()){alert('Rond de testwedstrijd af of reset de wedstrijdklok.');return;}if(confirm('Alleen de gesimuleerde licentie en betaalverzoeken wissen? Testopstellingen blijven bewaard.'))set(M.fresh());};
$('license-admin-toggle').onclick=()=>{const panel=$('license-admin');panel.hidden=!panel.hidden;$('license-admin-toggle').setAttribute('aria-expanded',String(!panel.hidden));if(!panel.hidden)panel.scrollIntoView({block:'start'});};
window.addEventListener('focus',render);
document.addEventListener('visibilitychange',render);
setInterval(render,1000);
render();
})();
