/* V42 TEST — local simulation only, never use as a production entitlement service. */
(function(root){
  'use strict';
  const DAY=86400000, PRICE=499;
  function fresh(){return {version:1,profile:null,request:null,outbox:[],offsetDays:0};}
  function now(db,real=Date.now()){return real+db.offsetDays*DAY;}
  function status(db,real=Date.now()){
    if(!db.profile)return {kind:'new',days:30,allowed:false};
    if(db.profile.license==='legacy'||db.profile.license==='paid')return {kind:db.profile.license,allowed:true,days:null};
    const remaining=db.profile.startedAt+30*DAY-now(db,real);
    return remaining>0?{kind:'trial',allowed:true,days:Math.ceil(remaining/DAY)}:{kind:'expired',allowed:false,days:0};
  }
  function start(db,real=Date.now(),contact={name:"Testtrainer",email:"trainer@example.test"}){
    if(db.profile)return db;
    const name=String(contact.name||'').trim(),email=String(contact.email||'').trim().toLowerCase();
    if(!name||name.length>80||email.length>120||!/^\S+@[^\s@]+\.test$/.test(email))return db;
    return {...db,profile:{name,email,license:'trial',startedAt:now(db,real)}};
  }
  function mail(db,subject,body,recipient){return [...db.outbox,{subject,body,recipient}];}
  function request(db,real=Date.now()){
    if(!db.profile||status(db,real).kind!=='expired'||db.request)return db;
    const r={id:'TEST-'+String(now(db,real)),amountCents:PRICE,state:'requested',createdAt:now(db,real)};
    return {...db,request:r,outbox:mail(db,'TEST: nieuw betaalverzoek',r.id+' | '+db.profile.name+' | '+db.profile.email+' | € 4,99','Beheerder (simulatie)')};
  }
  function sendLink(db){
    if(db.request?.state!=='requested')return db;
    return {...db,request:{...db.request,state:'link_sent'},outbox:mail(db,'TEST: betaalverzoek verstuurd','Gesimuleerde Tikkie-link — er wordt geen geld gevraagd.',db.profile.email)};
  }
  function activate(db){
    if(db.request?.state!=='link_sent')return db;
    return {...db,profile:{...db.profile,license:'paid'},request:{...db.request,state:'paid'},outbox:mail(db,'TEST: licentie geactiveerd','Je testlicentie is onbeperkt actief.',db.profile.email)};
  }
  function legacy(db,real=Date.now()){
    if(db.profile||db.request)return db;
    return {...db,profile:{name:'Bestaande testtrainer',email:'bestaand@example.test',license:'legacy',startedAt:now(db,real)}};
  }
  function advance(db,days){if(!Number.isInteger(days)||days<0||days>365)return db;return {...db,offsetDays:db.offsetDays+days};}
  root.CoachesLicenseTest=Object.freeze({DAY,PRICE,fresh,now,status,start,request,sendLink,activate,legacy,advance});
})(typeof globalThis!=='undefined'?globalThis:this);
