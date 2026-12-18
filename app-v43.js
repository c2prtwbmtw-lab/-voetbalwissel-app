const DEFAULT=['Johan','Joe','Jan','Safouane','Levi','Brenn','Kyan','Sem'];
const KEY='voetbalwissel-v5';
const DURATIONS={'40':{total:40,periods:4,minutes:10,label:'O8 / O9 / O10'},'60q':{total:60,periods:4,minutes:15,label:'O11 / O12'},'60h':{total:60,periods:2,minutes:30,label:'O13'},'70':{total:70,periods:2,minutes:35,label:'O14 / O15'},'80':{total:80,periods:2,minutes:40,label:'O16 / O17'},'90':{total:90,periods:2,minutes:45,label:'O18 / O19 / Senioren'}};
const durationInfo=()=>DURATIONS[String(state.duration)]||DURATIONS['40'];
const totalMinutes=()=>durationInfo().total;
const nextBreak=(elapsed)=>{const d=durationInfo(),segment=d.minutes*60;return Math.floor(elapsed/segment+1)*segment;};
const $=id=>document.getElementById(id);
let state={match:1,elapsed:0,running:false,format:6,interval:5,duration:40,names:[...DEFAULT],sound:true,manualBench:[],startingKeeper:null,fieldOrder:[],history:{},halftime:false,scores:{},defenders:null,keeperMode:'rotate',fixedKeeper:null,manualMatch:null,rotationLedger:[],goalEvents:{},matchVenues:{}};
try{const old=JSON.parse(localStorage.getItem(KEY)||'null');if(old)state={...state,...old};else{const prev=JSON.parse(localStorage.getItem('voetbalwissel-v4')||localStorage.getItem('voetbalwissel-v3')||localStorage.getItem('voetbalwissel-v1')||'null');if(prev){state={...state,...prev,running:false,halftime:false};}}}catch(e){}
const save=()=>localStorage.setItem(KEY,JSON.stringify(state));
if(!Array.isArray(state.rotationLedger))state.rotationLedger=[];
if(state.manualMatch==null&&(state.match===1||(Array.isArray(state.manualBench)&&state.manualBench.length===state.names.length-state.format&&Number.isInteger(state.startingKeeper))))state.manualMatch=state.match;
let beginDraft=null;
if(!state.scores||typeof state.scores!=='object')state.scores={};
if(!state.goalEvents||typeof state.goalEvents!=='object'||Array.isArray(state.goalEvents))state.goalEvents={};
// Older matches always treated our team as home; preserve that interpretation.
if(!state.matchVenues||typeof state.matchVenues!=='object'||Array.isArray(state.matchVenues))state.matchVenues={};
const ownSide=()=>state.matchVenues?.[state.match]==='away'?'away':'home';
const recordOwnSide=rec=>rec.venue==='away'?'away':'home';
const venueLabel=side=>side==='away'?'Uit':'Thuis';
const teamLabel=(side,own)=>venueLabel(side)+' · '+(side===own?'Eigen team':'Tegenstander');
function setMatchVenue(side){
 if(side!=='home'&&side!=='away')return false;
 const previous=ownSide();
 // Scores belong to the teams, so a venue correction swaps their display sides.
 if(side!==previous){
  const score=currentScore();
  state.scores[state.match]={home:score.away,away:score.home};
 }
 if(!state.matchVenues||typeof state.matchVenues!=='object'||Array.isArray(state.matchVenues))state.matchVenues={};
 state.matchVenues[state.match]=side;
 return true;
}
// Names are snapshots; corrections never silently reassign an old goal.
function goalList(){
 const raw=state.goalEvents[state.match],total=Math.min(999,Math.max(0,Math.floor(Number(currentScore()[ownSide()])||0)));
 const list=Array.isArray(raw)?raw.slice(0,total).map(g=>({player:typeof g?.player==='string'?g.player:null,second:Number.isFinite(g?.second)?g.second:null})):[]; 
 while(list.length<total)list.push({player:null,second:null});
 return list;
}
function recordScore(side,delta){
 const score={...currentScore()},old=Math.max(0,Number(score[side])||0);
 const own=ownSide();let goals=side===own?goalList():null;
 score[side]=Math.min(999,Math.max(0,old+delta));state.scores[state.match]=score;
 if(side===own){
  if(score[side]>old)goals.push({player:null,second:state.elapsed});
  else if(score[side]<old)goals.pop();
  state.goalEvents[state.match]=goals;
 }
 return score[side]!==old;
}
function assignGoal(match,index,player){
 if(match!==state.match)return false;
 const goals=goalList();if(index<0||index>=goals.length)return false;
 goals[index].player=typeof player==='string'&&player.trim()?player.trim():null;
 state.goalEvents[match]=goals;return true;
}
function seasonOf(date){
 const d=new Date(date);if(!Number.isFinite(d.getTime()))return 'Onbekend';
 const y=d.getFullYear()-(d.getMonth()<6?1:0);return y+'/'+(y+1);
}
function aggregateStats(records,season='all'){
 const players=new Map();let totalGoals=0,unassigned=0,matches=0;
 const rowFor=nm=>{const name=String(nm??'').trim();if(!name)return null;const k=name.toLocaleLowerCase('nl-NL');if(!players.has(k))players.set(k,{name,goals:0,matches:0,plannedSeconds:0,keeperSeconds:0});return players.get(k);};
 for(const rec of records){
  if(season!=='all'&&seasonOf(rec.date)!==season)continue;
  if(!Array.isArray(rec.names))continue;
  matches++;rec.names.forEach(rowFor);const played=new Set();const schedule=Array.isArray(rec.schedule)?rec.schedule:[],interval=Number(rec.interval)*60,elapsed=Math.max(0,Number(rec.elapsed)||0);
  if(Number.isFinite(interval)&&interval>0)for(let i=0;i<schedule.length;i++){
   const seconds=Math.max(0,Math.min(interval,elapsed-i*interval));if(!seconds)continue;
   const slot=schedule[i],field=Array.isArray(slot.field)?slot.field:[],ids=[...new Set([slot.keeper,...field])];
   for(const id of ids){const p=rowFor(rec.names[id]);if(!p)continue;p.plannedSeconds+=seconds;if(id===slot.keeper)p.keeperSeconds+=seconds;played.add(p);}
  }
  for(const p of played)p.matches++;
  const score=Math.max(0,Number(rec.score?.[recordOwnSide(rec)])||0),events=Array.isArray(rec.goals)?rec.goals.slice(0,score):[];totalGoals+=score;
  let named=0;for(const event of events){const p=rowFor(event?.player);if(p){p.goals++;named++;}}
  unassigned+=Math.max(0,score-named);
 }
 return {matches,totalGoals,unassigned,players:[...players.values()].sort((a,b)=>a.name.localeCompare(b.name,'nl-NL'))};
}
function matchReport(rec,includeNames=false){
 const date=new Date(rec.date),parts=['⚽ De Coaches Wissel App','Wedstrijd '+rec.match+' · '+(Number.isFinite(date.getTime())?date.toLocaleDateString('nl-NL'):'Datum onbekend'),rec.format+' tegen '+rec.format,'Eigen team speelt: '+venueLabel(recordOwnSide(rec)),'Uitslag (thuis – uit): '+rec.score.home+' – '+rec.score.away,'Gespeelde kloktijd: '+time(Math.max(0,Number(rec.elapsed)||0))];
 if(includeNames){const goals=Array.isArray(rec.goals)?rec.goals.slice(0,Number(rec.score[recordOwnSide(rec)])||0):[];const names=goals.map(g=>g?.player).filter(Boolean);parts.push('Doelpuntenmakers: '+(names.length?names.join(', '):'Niet geregistreerd'));}
 return parts.join('\n');
}
if(!Number.isInteger(Number(state.interval))||Number(state.interval)<5||Number(state.interval)>40||Number(state.interval)%5!==0)state.interval=5;else state.interval=Number(state.interval);
const defenders=()=>Array.isArray(state.defenders)?state.defenders.filter(i=>Number.isInteger(i)&&i>=0&&i<count()):state.names.map((nm,i)=>/^(joe|johan|kyan|jan)$/i.test(nm.trim())?i:-1).filter(i=>i>=0);
const currentScore=()=>state.scores[state.match]||{home:0,away:0};
const baseCount=()=>state.format;
const count=()=>state.names.length;
const slots=()=>Math.ceil(totalMinutes()/state.interval);
const validBench=()=>state.manualBench.length===count()-state.format&&new Set(state.manualBench).size===state.manualBench.length&&state.manualBench.every(i=>i>=0&&i<count());
const firstKeeper=()=>Number.isInteger(state.startingKeeper)&&state.startingKeeper>=0&&state.startingKeeper<count()&&!state.manualBench.includes(state.startingKeeper)?state.startingKeeper:null;
const currentSlot=()=>Math.min(slots()-1,Math.floor(state.elapsed/(state.interval*60)));
const name=i=>state.names[i]||`Speler ${i+1}`;
const time=t=>`${String(Math.floor(t/60)).padStart(2,'0')}:${String(t%60).padStart(2,'0')}`;
// Versioned schedules prevent old, uneven cached rotations from being reused.
const scheduleKey=()=>['balanced-v5-roles',state.match,state.format,state.interval,state.duration,state.names.join('|'),state.manualBench.join(','),state.startingKeeper,state.fieldOrder.join(','),defenders().join(','),state.keeperMode,state.fixedKeeper].join(':');
// Rotate from observed previous openings, rather than match-number arithmetic.
const rotationTeam=()=>JSON.stringify([state.format,state.names]);
const rotationConfig=()=>JSON.stringify([String(state.duration),Number(state.interval),defenders(),state.keeperMode,state.fixedKeeper]);
const copyRows=rows=>rows.map(r=>({keeper:r.keeper,bench:[...r.bench],field:[...r.field]}));
function priorStarts(){
 const byMatch=new Map();
 const valid=r=>r&&Number.isInteger(r.keeper)&&r.keeper>=0&&r.keeper<count()&&Array.isArray(r.bench)&&r.bench.length===count()-state.format&&new Set(r.bench).size===r.bench.length&&r.bench.every(j=>Number.isInteger(j)&&j>=0&&j<count()&&j!==r.keeper);
 for(const entry of state.rotationLedger){if(entry.team===rotationTeam()&&entry.match<state.match&&valid(entry.rows?.[0]))byMatch.set(entry.match,entry.rows[0]);}
 try{
  const records=JSON.parse(localStorage.getItem('voetbalwissel-match-archive-v1')||'[]');
  for(const entry of records){if(JSON.stringify([entry.format,entry.names])===rotationTeam()&&entry.match<state.match&&valid(entry.schedule?.[0]))byMatch.set(entry.match,entry.schedule[0]);}
 }catch{}
 return [...byMatch.entries()].sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
}
function rememberOpening(rows=schedule()){
 const team=rotationTeam(),match=state.match,entry={team,match,config:rotationConfig(),rows:copyRows(rows)};
 state.rotationLedger=[...state.rotationLedger.filter(r=>r.team!==team||r.match!==match),entry].slice(-60);
}
function chooseOpening(rotation,def,bs,fixed,chosen){
 const previous=priorStarts(),last=previous.at(-1),n=count();
 const benchCount=Array(n).fill(0),keeperCount=Array(n).fill(0);
 for(const r of previous){keeperCount[r.keeper]++;for(const j of r.bench)benchCount[j]++;}
 const rank=j=>rotation.indexOf(j),oldBench=new Set(last?.bench||[]);
 const benchChoice=keeper=>{
  const candidates=rotation.filter(j=>j!==keeper);
  const defs=candidates.filter(j=>def.has(j)),atts=candidates.filter(j=>!def.has(j));
  const target=bs===2?(def.has(keeper)?0:1):Math.round(bs*defs.length/candidates.length);
  const desired=Math.min(Math.min(bs,defs.length),Math.max(Math.max(0,bs-atts.length),target));
  const order=(a,b)=>Number(oldBench.has(a))-Number(oldBench.has(b))||benchCount[a]-benchCount[b]||rank(a)-rank(b);
  return [...defs.sort(order).slice(0,desired),...atts.sort(order).slice(0,bs-desired)];
 };
 if(state.manualMatch===state.match&&validBench()&&firstKeeper()!==null){
  const keeper=fixed?chosen:firstKeeper();
  if(!state.manualBench.includes(keeper))return {keeper,bench:[...state.manualBench]};
 }
 const fallback=((firstKeeper()??0)+Math.max(0,state.match-1))%n;
 const keepers=fixed?[chosen]:last?rotation.filter(j=>j!==last.keeper):[fallback];
 const choices=keepers.map(keeper=>{
  const bench=benchChoice(keeper);
  return {keeper,bench,priority:[bench.filter(j=>oldBench.has(j)).length,keeperCount[keeper],bench.reduce((sum,j)=>sum+benchCount[j],0),rank(keeper)]};
 });
 choices.sort((a,b)=>{for(let i=0;i<a.priority.length;i++){if(a.priority[i]!==b.priority[i])return a.priority[i]-b.priority[i];}return 0;});
 return choices[0];
}
function build(){
 const n=count(),bs=n-state.format,arr=[],played=Array(n).fill(0),lastBench=Array(n).fill(-99),def=new Set(defenders());
 // A rotating tie-break order supplements the actual opening history.
 const order=Array.from({length:n},(_,i)=>i);
 if(validBench()){
  const initial=[...state.manualBench];
  const rest=order.filter(i=>!initial.includes(i));
  order.splice(0,n,...initial,...rest);
 }else if(n===8&&state.format===6){order.splice(0,n,6,7,0,1,2,3,4,5);}
 const start=(state.match-1)%n;
 const rotation=Array.from({length:n},(_,i)=>order[(start+i)%n]);
 const fixedMode=state.format!==6&&state.keeperMode==='fixed';
 const chosenKeeper=Number.isInteger(state.fixedKeeper)&&state.fixedKeeper>=0&&state.fixedKeeper<n?state.fixedKeeper:(firstKeeper()??0);
 const opening=chooseOpening(rotation,def,bs,fixedMode,chosenKeeper);
 const keeperOrder=Array.from({length:n},(_,i)=>(opening.keeper+i)%n);
 for(let i=0;i<slots();i++){
  const minute=i*state.interval,weight=Math.min(state.interval,totalMinutes()-minute);
  const keeper=fixedMode?chosenKeeper:keeperOrder[Math.floor(minute/10)%n];
  let bench=[];
  if(bs>0){
   const candidates=rotation.filter(j=>j!==keeper);
   const availableDef=candidates.filter(j=>def.has(j));
   const availableAtt=candidates.filter(j=>!def.has(j));
   // Bij 6 tegen 6 met twee wissels: normaal 1 verdediger en 1 aanvaller.
   // Als een verdediger keept: laat twee aanvallers wisselen (als mogelijk).
   // Bij grotere banken: verdeel verdedigers/aanvallers naar verhouding.
   const targetDef=bs===2?(def.has(keeper)?0:1):Math.round(bs*availableDef.length/candidates.length);
   const minDef=Math.max(0,bs-availableAtt.length),maxDef=Math.min(bs,availableDef.length);
   const desiredDef=Math.min(maxDef,Math.max(minDef,targetDef));
   const ranked=(group)=>group.slice().sort((a,b)=>{
    const score=j=>played[j]*100+(lastBench[j]===i-1?-10000:0)+(i===0?rotation.indexOf(j)*2:0);
    return score(b)-score(a)||rotation.indexOf(a)-rotation.indexOf(b);
   });
   if(i===0){
    bench=[...opening.bench];
   }else{
    bench=[...ranked(availableDef).slice(0,desiredDef),...ranked(availableAtt).slice(0,bs-desiredDef)];
   }
   
  }
  const field=Array.from({length:n},(_,j)=>j).filter(j=>j!==keeper&&!bench.includes(j));
  if(i===0&&state.manualMatch===state.match&&state.fieldOrder?.length)field.sort((a,b)=>{const ai=state.fieldOrder.indexOf(a),bi=state.fieldOrder.indexOf(b);return (ai<0?999:ai)-(bi<0?999:bi);});
  // Preserve the formation from the preceding interval: players remaining
  // on the pitch stay in their positions; incoming players fill empty spots.
  if(i>0){
   const prev=arr[i-1].field,ordered=Array(field.length).fill(null);
   const incoming=field.filter(j=>!prev.includes(j));
   prev.forEach((j,pos)=>{if(pos<ordered.length&&field.includes(j))ordered[pos]=j;});
   for(let pos=0;pos<ordered.length;pos++)if(ordered[pos]===null)ordered[pos]=incoming.shift();
   field.splice(0,field.length,...ordered);
  }
  arr.push({keeper,bench,field});
  for(let j=0;j<n;j++){if(!bench.includes(j))played[j]+=weight;else lastBench[j]=i;}
 }
 return arr;
}
function schedule(){
 const k=scheduleKey();
 // An imported/saved lineup is authoritative. Never silently recalculate it.
 if(state.exactLineup && state.exactLineup.key===k && Array.isArray(state.exactLineup.rows))return state.exactLineup.rows;
 if(!state.history[k]){state.history={};state.exactLineup=null;state.history[k]=build();}
 return state.history[k];
}
// Unlock iOS Web Audio from an explicit user gesture before the clock starts.
// iOS requires audio to be resumed by a user gesture. Keep one context alive.
let alarmAudio=null;
async function unlockAlarm(){
 if(!state.sound)return false;
 try{
  const C=window.AudioContext||window.webkitAudioContext;
  if(!C)return false;
  if(!alarmAudio||alarmAudio.state==='closed')alarmAudio=new C();
  if(alarmAudio.state!=='running')await alarmAudio.resume();
  return alarmAudio.state==='running';
 }catch(e){return false;}
}
function playAlarmTones(final=false){
 if(!state.sound||!alarmAudio||alarmAudio.state!=='running')return false;
 try{
  const start=alarmAudio.currentTime+0.06;
  const notes=final?[660,660,880,1046]:[880,880,880];
  notes.forEach((hz,i)=>{
   const at=start+i*0.48;
   const osc=alarmAudio.createOscillator(),gain=alarmAudio.createGain();
   osc.type='square';osc.frequency.setValueAtTime(hz,at);
   gain.gain.setValueAtTime(0.0001,at);
   gain.gain.exponentialRampToValueAtTime(0.28,at+0.025);
   gain.gain.setValueAtTime(0.28,at+0.30);
   gain.gain.exponentialRampToValueAtTime(0.0001,at+0.39);
   osc.connect(gain);gain.connect(alarmAudio.destination);
   osc.start(at);osc.stop(at+0.40);
  });
  return true;
 }catch(e){return false;}
}
function alarmSignal(final=false){
 if(!state.sound)return;
 if(!playAlarmTones(final)){
  // When the page has been suspended, resuming may not be permitted without a tap.
  unlockAlarm().then(ok=>{if(ok)playAlarmTones(final);});
 }
 navigator.vibrate?.(final?[300,150,300,150,500]:[250,100,250,100,250]);
}
function notify(msg,{alarm=false,final=false}={}){
 $('notice').textContent=msg;$('notice').classList.add('show');
 setTimeout(()=>$('notice').classList.remove('show'),alarm?7000:4000);
 if(alarm)alarmSignal(final);
}
function defaultPositions(){const f=state.format;if(f===6)return [{x:50,y:87,r:'K'},{x:17,y:65,r:'V'},{x:50,y:65,r:'V'},{x:83,y:65,r:'V'},{x:33,y:29,r:'A'},{x:67,y:29,r:'A'}];if(f===8)return [{x:50,y:89,r:'K'},{x:18,y:70,r:'V'},{x:50,y:72,r:'V'},{x:82,y:70,r:'V'},{x:30,y:48,r:'M'},{x:70,y:48,r:'M'},{x:32,y:24,r:'A'},{x:68,y:24,r:'A'}];return [{x:50,y:91,r:'K'},{x:12,y:73,r:'V'},{x:37,y:77,r:'V'},{x:63,y:77,r:'V'},{x:88,y:73,r:'V'},{x:25,y:51,r:'M'},{x:50,y:55,r:'M'},{x:75,y:51,r:'M'},{x:18,y:25,r:'A'},{x:50,y:20,r:'A'},{x:82,y:25,r:'A'}];}
// Formation coordinates are separate from the match history and survive updates.
const FORMATION_KEY='coaches-formation-v27';
let customFormations={};
try{customFormations=JSON.parse(localStorage.getItem(FORMATION_KEY)||'{}')||{};}catch(e){}
function positions(){
 const base=defaultPositions(),saved=customFormations[String(state.format)];
 return base.map((p,i)=>saved&&saved[i]&&Number.isFinite(saved[i].x)&&Number.isFinite(saved[i].y)?{...p,x:saved[i].x,y:saved[i].y}:p);
}
function setPosition(index,x,y){
 const key=String(state.format),list=positions().map(v=>({x:v.x,y:v.y}));
 list[index]={x:Math.max(9,Math.min(91,x)),y:Math.max(8,Math.min(92,y))};
 customFormations[key]=list;localStorage.setItem(FORMATION_KEY,JSON.stringify(customFormations));
 render();
}
function renderKeeperMode(){
 const wrap=$('keeperModeSettings');wrap.hidden=state.format===6;
 $('keeperMode').value=state.keeperMode==='fixed'?'fixed':'rotate';
 $('fixedKeeperLabel').hidden=state.format===6||state.keeperMode!=='fixed';
 const sel=$('fixedKeeper'),value=String(state.fixedKeeper??firstKeeper()??0);
 sel.innerHTML='';state.names.forEach((nm,i)=>{const o=document.createElement('option');o.value=i;o.textContent=nm;sel.appendChild(o);});
 sel.value=value;
}
function render(){
 const rows=schedule(),s=rows[currentSlot()];
 $('matchNumber').textContent=state.match;
 const score=currentScore();$('homeScore').textContent=score.home;$('awayScore').textContent=score.away;
 const own=ownSide();
 $('venueHome').setAttribute('aria-pressed',String(own==='home'));
 $('venueAway').setAttribute('aria-pressed',String(own==='away'));
 for(const side of ['home','away']){
  const label=teamLabel(side,own),isOwn=side===own;
  $(side+'Label').textContent=label;
  $(side+'Team').classList.toggle('own-team',isOwn);
  $(side+'Plus').setAttribute('aria-label','Doelpunt erbij: '+label);
  $(side+'Minus').setAttribute('aria-label','Doelpunt eraf: '+label);
 }
 $('groupName').textContent=`${state.format} tegen ${state.format} · ${count()} spelers · ${count()-state.format} wissels`;
 $('clock').textContent=time(state.elapsed);$('secondHalf').hidden=!state.halftime;$('period').textContent=`${currentSlot()*state.interval}–${Math.min(totalMinutes(),(currentSlot()+1)*state.interval)} min`;
 $('play').textContent=state.running?'⏸ Pauze':state.halftime?'Rust — volgende periode starten':'▶ Start';$('progress').style.width=`${state.elapsed/(totalMinutes()*60)*100}%`;
 $('keeperName').textContent=name(s.keeper);$('bench').textContent=s.bench.map(name).join(' · ')||'Geen wisselspelers';
 const ids=[s.keeper,...s.field];$('playersOnField').innerHTML=positions().map((p,i)=>`<div class="player ${i===0?'keeper':''}" data-pos="${i}" data-player="${ids[i]}" style="left:${p.x}%;top:${p.y}%"><span>${p.r}</span><b></b></div>`).join('');
 [...$('playersOnField').children].forEach((el,i)=>el.querySelector('b').textContent=name(ids[i]));
 $('slots').innerHTML=rows.map((r,i)=>`<button class="slot ${i===currentSlot()?'selected':''}" data-slot="${i}">${i*state.interval}–${Math.min(totalMinutes(),(i+1)*state.interval)}</button>`).join('');
 $('tableBody').innerHTML=rows.map((r,i)=>`<tr class="${i===currentSlot()?'active':''}" data-slot="${i}"><td>${i*state.interval}–${Math.min(totalMinutes(),(i+1)*state.interval)}</td><td>${archiveText(name(r.keeper))}</td><td>${r.bench.map(i=>archiveText(name(i))).join(' · ')||'—'} <button type="button" class="edit-slot" data-edit="${i}" aria-label="Wijzig tijdvak ${i+1}">✎ Wijzig</button></td></tr>`).join('');
 $('prevMatch').disabled=state.match===1;$('sound').checked=state.sound;$('format').value=String(state.format);$('interval').value=String(state.interval);
 $('duration').value=String(state.duration);renderBenchPicker();renderDefenderPicker();renderKeeperMode();
 $('playerCount').textContent=`${count()} spelers (minimaal ${state.format}, maximaal ${state.format+6})`;
 $('summary').textContent=`${durationInfo().label}: ${durationInfo().periods} × ${durationInfo().minutes} minuten (${totalMinutes()} minuten), met rust tussen de periodes. Precies ${state.format} spelers op het veld, inclusief keeper. ${state.format!==6&&state.keeperMode==='fixed'?'Vaste keeper voor de hele wedstrijd':'Keeper om de 10 minuten'}; veldspelers om de ${state.interval} minuten.`;
}
function isBreakPoint(t){const d=durationInfo(),segment=d.minutes*60;return t>0&&t<totalMinutes()*60&&t%segment===0;}
function resetClock(){state.elapsed=0;state.running=false;state.halftime=false;state.runAnchor=null;save();render();}
function changeMatch(delta){
 if(state.running){notify('Pauzeer eerst de wedstrijd voordat je wisselt van wedstrijd.');return;}
 const next=state.match+delta;if(next<1)return;
 rememberOpening();
 if(typeof closeGoalPicker==='function')closeGoalPicker();
 state.match=next;state.manualBench=[];state.startingKeeper=null;state.fieldOrder=[];state.manualMatch=null;
 state.exactLineup=null;state.history={};beginDraft=null;
 const known=state.rotationLedger.find(r=>r.team===rotationTeam()&&r.match===next&&r.config===rotationConfig());
 if(known&&Array.isArray(known.rows)&&known.rows.length===slots())state.history[scheduleKey()]=copyRows(known.rows);
 else schedule();
 resetClock();if(typeof renderGoalLog==='function')renderGoalLog();
}
function adjustFormat(f){state.format=f;state.names=state.names.slice(0,f+6);while(state.names.length<f)state.names.push(`Speler ${state.names.length+1}`);state.manualBench=[];state.startingKeeper=null;state.fieldOrder=[];state.defenders=null;state.history={};state.exactLineup=null;resetClock();}
$('format').addEventListener('change',e=>adjustFormat(Number(e.target.value)));
$('keeperMode').addEventListener('change',e=>{state.keeperMode=e.target.value;state.fixedKeeper=Number($('fixedKeeper').value);state.history={};state.exactLineup=null;save();render();});
$('fixedKeeper').addEventListener('change',e=>{state.fixedKeeper=Number(e.target.value);state.history={};state.exactLineup=null;save();render();});
$('resetFormation').addEventListener('click',()=>{delete customFormations[String(state.format)];localStorage.setItem(FORMATION_KEY,JSON.stringify(customFormations));render();});
$('duration').addEventListener('change',e=>{state.duration=e.target.value;state.history={};state.exactLineup=null;resetClock();});
$('interval').addEventListener('change',e=>{const minutes=Number(e.target.value);if(!Number.isInteger(minutes)||minutes<5||minutes>40||minutes%5!==0)return;state.interval=minutes;state.history={};state.exactLineup=null;resetClock();});

$('addPlayer').addEventListener('click',()=>{if(count()>=state.format+6)return alert('Maximaal 6 extra wisselspelers.');state.names.push(`Speler ${count()+1}`);state.manualBench=[];state.startingKeeper=null;state.fieldOrder=[];state.history={};state.exactLineup=null;save();render();openNames();});
$('removePlayer').addEventListener('click',()=>{if(count()<=state.format)return alert('Er moeten genoeg spelers voor het veld zijn.');state.names.pop();state.defenders=defenders().filter(i=>i<state.names.length);state.manualBench=[];state.startingKeeper=null;state.fieldOrder=[];state.history={};state.exactLineup=null;save();render();openNames();});
function openNames(){$('namesPanel').hidden=false;$('nameFields').innerHTML='';state.names.forEach((v,i)=>{const label=document.createElement('label');label.textContent=`Speler ${i+1}`;const inp=document.createElement('input');inp.value=v;inp.maxLength=30;label.appendChild(inp);$('nameFields').appendChild(label);});}
function toggleNames(){if($('namesPanel').hidden){openNames();$('namesPanel').scrollIntoView({behavior:'smooth',block:'center'});}else $('namesPanel').hidden=true;}
$('editNames').addEventListener('click',toggleNames);
$('editNamesNearField').addEventListener('click',()=>{selectTab('team');openNames();$('namesPanel').scrollIntoView({behavior:'smooth',block:'center'});});
$('saveNames').addEventListener('click',()=>{state.names=[...$('nameFields').querySelectorAll('input')].map((x,i)=>x.value.trim()||`Speler ${i+1}`);$('namesPanel').hidden=true;state.history={};state.exactLineup=null;save();render();});
$('slots').addEventListener('click',e=>{const b=e.target.closest('[data-slot]');if(b){state.elapsed=Number(b.dataset.slot)*state.interval*60;state.running=false;state.halftime=isBreakPoint(state.elapsed);save();render();}});
$('tableBody').addEventListener('click',e=>{
 const edit=e.target.closest('[data-edit]');if(edit){openSlotEditor(Number(edit.dataset.edit));return;}
 const b=e.target.closest('[data-slot]');if(b){state.elapsed=Number(b.dataset.slot)*state.interval*60;state.running=false;state.halftime=isBreakPoint(state.elapsed);save();render();}
});
let editingSlot=null;
function openSlotEditor(i){
 editingSlot=i;const r=schedule()[i];
 $('slotEditorTitle').textContent=`Tijdvak ${i*state.interval}–${Math.min(totalMinutes(),(i+1)*state.interval)} minuten`;
 const sel=$('editKeeper');sel.innerHTML='';state.names.forEach((nm,j)=>{const o=document.createElement('option');o.value=j;o.textContent=nm;sel.appendChild(o);});sel.value=String(r.keeper);
 $('editBench').innerHTML='';state.names.forEach((nm,j)=>{const label=document.createElement('label');label.className='bench-option';const cb=document.createElement('input');cb.type='checkbox';cb.value=j;cb.checked=r.bench.includes(j);label.append(cb,document.createTextNode(' '+nm));$('editBench').appendChild(label);});
 $('slotEditor').hidden=false;
}
$('closeSlotEditor').addEventListener('click',()=>{$('slotEditor').hidden=true;editingSlot=null;});
$('saveSlotEditor').addEventListener('click',()=>{
 if(editingSlot===null)return;
 const keeper=Number($('editKeeper').value),bench=[...$('editBench').querySelectorAll('input:checked')].map(x=>Number(x.value));
 if(bench.length!==count()-state.format)return alert(`Kies precies ${count()-state.format} wisselspelers.`);
 if(bench.includes(keeper))return alert('De keeper mag niet op de wisselbank staan.');
 // Handmatige wissels mogen afwijken van de automatische positieverdeling.
 const r=schedule()[editingSlot],oldField=r.field,oldKeeper=r.keeper;
 r.keeper=keeper;r.bench=bench;
 r.field=[...oldField,oldKeeper,...Array.from({length:count()},(_,j)=>j)].filter((j,i,arr)=>j!==keeper&&!bench.includes(j)&&arr.indexOf(j)===i).slice(0,state.format-1);
 state.history[scheduleKey()]=schedule();
 $('slotEditor').hidden=true;editingSlot=null;save();render();
});
$('play').addEventListener('click',()=>{unlockAlarm();if(state.halftime){state.halftime=false;state.running=true;}else{if(state.elapsed>=totalMinutes()*60)state.elapsed=0;state.running=!state.running;}state.runAnchor=state.running?Date.now()-state.elapsed*1000:null;save();render();});
$('secondHalf').addEventListener('click',()=>{unlockAlarm();state.halftime=false;state.running=true;state.runAnchor=Date.now()-state.elapsed*1000;save();render();});
$('reset').addEventListener('click',()=>{if(confirm('Wedstrijdklok opnieuw beginnen?'))resetClock();});
$('nextMatch').addEventListener('click',()=>changeMatch(1));$('prevMatch').addEventListener('click',()=>changeMatch(-1));
function renderDefenderPicker(){
 const selected=new Set(defenders());
 $('defenderChoices').innerHTML='';
 state.names.forEach((nm,i)=>{
  const label=document.createElement('label');label.className='bench-option';
  const cb=document.createElement('input');cb.type='checkbox';cb.checked=selected.has(i);
  cb.addEventListener('change',()=>{
   const next=new Set(defenders());if(cb.checked)next.add(i);else next.delete(i);
   state.defenders=[...next];state.history={};state.exactLineup=null;save();render();
  });
  label.append(cb,document.createTextNode(' '+nm));$('defenderChoices').appendChild(label);
 });
}
let goalTarget=null;
function closeGoalPicker(){goalTarget=null;const panel=$('goalPicker');if(panel)panel.hidden=true;}
function showGoalPicker(index){
 goalTarget={match:state.match,index};const panel=$('goalPicker'),choices=$('goalPlayerChoices');choices.replaceChildren();
 state.names.forEach((nm,i)=>{const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=state.names.filter(x=>x===nm).length>1?nm+' · '+(i+1):nm;b.addEventListener('click',()=>finishGoal(nm));choices.appendChild(b);});
 panel.hidden=false;choices.querySelector('button')?.focus();
}
function finishGoal(player){
 if(goalTarget&&assignGoal(goalTarget.match,goalTarget.index,player))save();
 closeGoalPicker();renderGoalLog();$(ownSide()+'Plus').focus();
}
function renderGoalLog(){
 const el=$('goalLog');if(!el)return;el.replaceChildren();const goals=goalList();
 if(!goals.length){el.textContent='Nog geen doelpuntenmakers.';return;}
 goals.forEach((g,i)=>{const b=document.createElement('button');b.type='button';b.className='secondary goal-log-button';b.textContent=(i+1)+'. '+(g.player||'Onbekend')+(g.second!==null?' · '+time(g.second):'')+' · Wijzig';b.addEventListener('click',()=>showGoalPicker(i));el.appendChild(b);});
}
function changeScore(side,delta){
 const changed=recordScore(side,delta);save();render();if(!changed)return;
 renderGoalLog();
 if(side===ownSide()&&delta>0)showGoalPicker(goalList().length-1);
 else if(side===ownSide()&&delta<0){closeGoalPicker();notify('Laatste doelpunt van je eigen team verwijderd.');}
}
function chooseVenue(side){
 if(side===ownSide())return;
 const score=currentScore();
 if((score.home||score.away)&&!confirm('Speellocatie wijzigen? De stand verhuist mee met je eigen team en de tegenstander.'))return;
 closeGoalPicker();setMatchVenue(side);save();render();renderGoalLog();
}
$('venueHome').addEventListener('click',()=>chooseVenue('home'));
$('venueAway').addEventListener('click',()=>chooseVenue('away'));
$('skipGoal').addEventListener('click',()=>finishGoal(null));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&goalTarget)closeGoalPicker();});
$('homePlus').addEventListener('click',()=>changeScore('home',1));
$('homeMinus').addEventListener('click',()=>changeScore('home',-1));
$('awayPlus').addEventListener('click',()=>changeScore('away',1));
$('awayMinus').addEventListener('click',()=>changeScore('away',-1));
$('sound').addEventListener('change',e=>{state.sound=e.target.checked;save();if(state.sound)unlockAlarm();});
$('testAlarm').addEventListener('click',async()=>{
 if(!state.sound){alert('Zet eerst Wisselsignaal aan onder Instellingen.');return;}
 const ready=await unlockAlarm();
 if(!ready){alert('Geluid kon niet worden gestart. Controleer het volume en probeer opnieuw.');return;}
 const played=playAlarmTones(false);
 $('notice').textContent=played?'🔔 Testalarm wordt afgespeeld':'Audio kon niet worden afgespeeld';
 $('notice').classList.add('show');setTimeout(()=>$('notice').classList.remove('show'),4000);
});
$('copy').addEventListener('click',async()=>{const txt=`Wedstrijd ${state.match} · ${state.format} tegen ${state.format} · ${durationInfo().periods} × ${durationInfo().minutes} minuten\n`+schedule().map((s,i)=>`${i*state.interval}-${Math.min(totalMinutes(),(i+1)*state.interval)} | Keeper: ${name(s.keeper)} | Veld: ${s.field.map(name).join(', ')} | Bank: ${s.bench.map(name).join(', ')}`).join('\n');try{await navigator.clipboard.writeText(txt);notify('Schema gekopieerd');}catch(e){prompt('Kopieer schema',txt);}});

function renderBenchPicker(){
 const bs=count()-state.format,key=JSON.stringify([state.match,rotationTeam(),rotationConfig()]);
 const first=schedule()[0];
 if(!beginDraft||beginDraft.key!==key||!beginDraft.dirty)beginDraft={key,bench:[...first.bench],keeper:first.keeper,dirty:false};
 const fixed=state.format!==6&&state.keeperMode==='fixed';
 const keeper=$('startingKeeper');
 function renderKeeperOptions(){
  keeper.innerHTML='';
  state.names.forEach((nm,i)=>{if(!beginDraft.bench.includes(i)){const opt=document.createElement('option');opt.value=i;opt.textContent=nm;keeper.appendChild(opt);}});
  if(beginDraft.bench.includes(beginDraft.keeper))beginDraft.keeper=Number(keeper.options[0]?.value??0);
  keeper.value=String(beginDraft.keeper);keeper.disabled=fixed;
 }
 $('benchChoices').innerHTML='';
 state.names.forEach((nm,i)=>{
  const label=document.createElement('label');label.className='bench-option';
  const cb=document.createElement('input');cb.type='checkbox';cb.value=i;cb.checked=beginDraft.bench.includes(i);cb.disabled=fixed&&i===first.keeper;
  cb.addEventListener('change',()=>{
   if(cb.checked){if(beginDraft.bench.length>=bs){cb.checked=false;return alert(`Je kunt maximaal ${bs} wisselspelers kiezen.`);}beginDraft.bench.push(i);}
   else beginDraft.bench=beginDraft.bench.filter(x=>x!==i);
   beginDraft.dirty=true;renderKeeperOptions();updatePickerStatus();
  });label.append(cb,document.createTextNode(' '+nm));$('benchChoices').appendChild(label);
 });
 renderKeeperOptions();updatePickerStatus();
}
function updatePickerStatus(){
 const bs=count()-state.format,sel=beginDraft?.bench.length??0;
 $('lineupStatus').textContent=bs===0?'Geen wisselspelers nodig.':`${sel} van ${bs} beginwisselspelers geselecteerd${beginDraft?.dirty?' · Nog niet vastgelegd':''}`;
}
$('startingKeeper').addEventListener('change',()=>{if(beginDraft){beginDraft.keeper=Number($('startingKeeper').value);beginDraft.dirty=true;updatePickerStatus();}});
$('applyLineup').addEventListener('click',()=>{
 const bs=count()-state.format;
 if(!beginDraft||beginDraft.bench.length!==bs)return alert(`Selecteer precies ${bs} wisselspelers.`);
 const keeper=beginDraft.keeper;
 if(beginDraft.bench.includes(keeper))return alert('De keeper mag niet op de wisselbank staan.');
 state.manualBench=[...beginDraft.bench];state.startingKeeper=keeper;state.manualMatch=state.match;
 state.fieldOrder=[];state.history={};state.exactLineup=null;beginDraft=null;resetClock();
});
// Hold a player name for 3 seconds, then tap another name to exchange players.
// Drag a player to move that formation position without changing the player name.
let selectedPosition=null,dragging=null,holdTimer=null,suppressClick=false;
function showSelection(pos){selectedPosition=pos;document.querySelectorAll('#playersOnField .player').forEach(el=>el.classList.toggle('chosen',Number(el.dataset.pos)===pos));$('formationHint').textContent='Speler geselecteerd (geel). Tik op een andere spelersnaam om te ruilen, of tik opnieuw om te annuleren.';}
function exchange(a,b){
 if(a===b){selectedPosition=null;render();return;}
 const rows=schedule(),slot=currentSlot(),current=rows[slot];
 const ids=[current.keeper,...current.field];
 if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0||a>=ids.length||b>=ids.length)return;
 if(state.format!==6&&state.keeperMode==='fixed'&&(a===0||b===0)){
  notify('Bij een vaste keeper kun je de keeper niet omwisselen.');selectedPosition=null;render();return;
 }
 [ids[a],ids[b]]=[ids[b],ids[a]];
 current.keeper=ids[0];current.field=ids.slice(1);
 for(let i=slot+1;i<rows.length;i++){
  const prev=rows[i-1].field,r=rows[i],ordered=Array(r.field.length).fill(null);
  const incoming=r.field.filter(j=>!prev.includes(j));
  prev.forEach((j,pos)=>{if(pos<ordered.length&&r.field.includes(j))ordered[pos]=j;});
  for(let pos=0;pos<ordered.length;pos++)if(ordered[pos]===null)ordered[pos]=incoming.shift();
  r.field=ordered;
 }
 if(slot===0){state.fieldOrder=[...current.field];state.startingKeeper=current.keeper;state.manualBench=[...current.bench];state.manualMatch=state.match;beginDraft=null;}
 state.history={[scheduleKey()]:rows};selectedPosition=null;save();render();
}
function cancelHold(){if(holdTimer!==null){clearTimeout(holdTimer);holdTimer=null;}}
$('playersOnField').addEventListener('pointerdown',e=>{
 const el=e.target.closest('.player');if(!el)return;
 cancelHold();
 dragging={pos:Number(el.dataset.pos),x:e.clientX,y:e.clientY,moved:false,held:false,id:e.pointerId};
 if(e.target.closest('b')){
  holdTimer=setTimeout(()=>{
   if(!dragging||dragging.moved)return;
   dragging.held=true;showSelection(dragging.pos);navigator.vibrate?.(90);
  },3000);
 }
});
$('playersOnField').addEventListener('pointermove',e=>{
 if(!dragging||dragging.id!==e.pointerId)return;
 if(Math.hypot(e.clientX-dragging.x,e.clientY-dragging.y)>12){dragging.moved=true;cancelHold();}
});
$('playersOnField').addEventListener('pointerup',e=>{
 if(!dragging||dragging.id!==e.pointerId)return;
 const d=dragging;cancelHold();dragging=null;
 if(d.moved){
  const rect=$('pitch').getBoundingClientRect();
  setPosition(d.pos,(e.clientX-rect.left)/rect.width*100,(e.clientY-rect.top)/rect.height*100);
  suppressClick=true;setTimeout(()=>suppressClick=false,300);return;
 }
 if(d.held){suppressClick=true;setTimeout(()=>suppressClick=false,300);return;}
});
$('playersOnField').addEventListener('pointercancel',()=>{cancelHold();dragging=null;});
$('playersOnField').addEventListener('click',e=>{
 if(suppressClick)return;
 const el=e.target.closest('.player');if(!el||!e.target.closest('b'))return;
 const pos=Number(el.dataset.pos);
 if(selectedPosition===null){showSelection(pos);return;}
 if(pos===selectedPosition){selectedPosition=null;render();return;}
 exchange(selectedPosition,pos);
 $('formationHint').textContent='Sleep spelers om de opstelling te veranderen. Houd een naam 3 seconden ingedrukt en tik daarna op een andere naam om te wisselen.';
});

// Use actual elapsed wall time, not a count of timer callbacks.
// iOS may suspend callbacks when the screen locks; catch up on return.
if(state.running && !Number.isFinite(state.runAnchor))state.runAnchor=Date.now()-state.elapsed*1000;
function tickMatch(){
 if(!state.running)return;
 const now=Date.now();
 const before=state.elapsed, finish=totalMinutes()*60;
 const boundary=nextBreak(before);
 const actual=Math.max(before,Math.floor((now-state.runAnchor)/1000));
 state.elapsed=Math.min(finish,boundary,actual);
 if(state.elapsed>before && isBreakPoint(state.elapsed)){
  state.running=false;state.halftime=true;state.runAnchor=null;
  const period=Math.round(state.elapsed/(durationInfo().minutes*60));
  notify(`🔔 RUST – Periode ${period} afgelopen!`,{alarm:true});
 }else if(state.elapsed>=finish){
  state.running=false;state.runAnchor=null;
  notify('🏁 EINDE WEDSTRIJD!',{alarm:true,final:true});
 }
 if(state.elapsed!==before||!state.running){save();render();}
}
setInterval(tickMatch,250);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tickMatch();});
window.addEventListener('pageshow',tickMatch);
window.addEventListener('pagehide',()=>{save();});
render();


// Separate immutable match snapshots; these are never loaded into the live match.
const ARCHIVE_KEY='voetbalwissel-match-archive-v1';
function getArchive(){try{const data=JSON.parse(localStorage.getItem(ARCHIVE_KEY)||'[]');return Array.isArray(data)?data:[];}catch(e){return [];}}
function archiveMatch(){
 if(state.running){notify('Pauzeer eerst de wedstrijd om op te slaan');return;}
 const records=getArchive();
 if(records.some(r=>r.match===state.match)){notify('Deze wedstrijd staat al in de historie');return;}
 if(!confirm(`Wedstrijd ${state.match} definitief opslaan in de historie?`))return;
 const snapshot={
  id:Date.now(),match:state.match,date:new Date().toISOString(),
  format:state.format,interval:state.interval,duration:String(state.duration),
  elapsed:state.elapsed,venue:ownSide(),score:{...currentScore()},goals:goalList().map(g=>({...g})),names:[...state.names],
  schedule:schedule().map(r=>({keeper:r.keeper,field:[...r.field],bench:[...r.bench]})),
  defenders:[...defenders()],keeperMode:state.keeperMode,fixedKeeper:state.fixedKeeper,startingKeeper:state.startingKeeper,manualBench:[...state.manualBench],fieldOrder:[...state.fieldOrder],coords:positions().map(p=>({x:p.x,y:p.y}))
 };
 records.unshift(snapshot);
 try{localStorage.setItem(ARCHIVE_KEY,JSON.stringify(records));}
 catch(e){notify('Opslaan mislukt: onvoldoende opslagruimte');return;}
 rememberOpening();save();
 $('archiveStatus').textContent='Wedstrijd '+state.match+' opgeslagen in historie.';
 notify('Wedstrijd opgeslagen in historie');
}
function archiveText(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function renderArchive(){
 const records=getArchive();
 $('historyDetail').hidden=true;
 $('historyList').hidden=false;
 $('historyList').innerHTML=records.length?records.map((r,i)=>{
  const dt=new Date(r.date);const date=Number.isNaN(dt.getTime())?'Onbekende datum':dt.toLocaleDateString('nl-NL',{day:'numeric',month:'long',year:'numeric'});
  return `<button class="archive-entry secondary" data-archive="${i}"><span>Wedstrijd ${archiveText(r.match)} · ${archiveText(date)} · ${venueLabel(recordOwnSide(r))}</span><strong>${archiveText(r.score.home)} – ${archiveText(r.score.away)}</strong><small>${archiveText(r.format)} tegen ${archiveText(r.format)} · Bekijken ›</small></button>`;
 }).join(''):'<p class="hint">Er zijn nog geen wedstrijden opgeslagen.</p>';
}
function openArchiveDetail(index){
 const r=getArchive()[index];if(!r)return;
 const n=i=>archiveText(r.names[i]||`Speler ${i+1}`);
 const d=DURATIONS[r.duration]||DURATIONS['40'];
 $('historyList').hidden=true;$('historyDetail').hidden=false;
 $('historyDetail').innerHTML=`<button id="archiveListBack" class="secondary">← Alle wedstrijden</button>
  <h3>Wedstrijd ${archiveText(r.match)} · ${archiveText(new Date(r.date).toLocaleDateString('nl-NL'))}</h3>
  <p class="hint">Eigen team: ${venueLabel(recordOwnSide(r))} · uitslag thuis – uit</p><div class="archive-score">${archiveText(r.score.home)} – ${archiveText(r.score.away)}</div>
  <p>${archiveText(r.format)} tegen ${archiveText(r.format)} · ${archiveText(d.label)} · Wisselen om de ${archiveText(r.interval)} minuten</p>
  <p class="hint">Deze wedstrijd blijft in de historie bewaard. Je kunt een bewerkbare kopie openen, aanpassen, opnieuw opslaan en delen.</p>
  <button id="editArchivedLineup" type="button">✎ Als opstelling bewerken</button>
  <div class="report-panel"><h3>Wedstrijdverslag delen</h3><p class="hint">Uitslag en wedstrijdinformatie. Spelersnamen worden alleen toegevoegd als je dat kiest.</p><label class="toggle"><input id="reportNames" type="checkbox"/> Doelpuntenmakers toevoegen</label><button id="shareArchivedReport" type="button">↗ Deel wedstrijdverslag</button><button id="copyArchivedReport" class="secondary" type="button">Kopieer verslag</button></div>
  <p class="hint">Doelpuntenmakers: ${archiveText((Array.isArray(r.goals)?r.goals:[]).map(g=>g?.player).filter(Boolean).join(', ')||'Niet geregistreerd')}</p>
  <div class="table-wrap"><table><thead><tr><th>Min.</th><th>Keeper</th><th>Wisselbank</th></tr></thead><tbody>${r.schedule.map((s,i)=>`<tr><td>${i*r.interval}–${Math.min(d.total,(i+1)*r.interval)}</td><td>${n(s.keeper)}</td><td>${s.bench.map(n).join(' · ')||'—'}</td></tr>`).join('')}</tbody></table></div>`;
 $('archiveListBack').addEventListener('click',renderArchive);
 $('editArchivedLineup').addEventListener('click',()=>editArchivedLineup(r));
 $('shareArchivedReport').addEventListener('click',async()=>{const text=matchReport(r,$('reportNames').checked);if(navigator.share){try{await navigator.share({text});}catch(e){if(e.name!=='AbortError')notify('Delen is niet gelukt; gebruik Kopieer verslag.');}}else window.open('https://wa.me/?text='+encodeURIComponent(text),'_blank','noopener');});
 $('copyArchivedReport').addEventListener('click',async()=>{const text=matchReport(r,$('reportNames').checked);try{await navigator.clipboard.writeText(text);notify('Wedstrijdverslag gekopieerd');}catch{prompt('Kopieer het verslag',text);}});
}
function editArchivedLineup(r){
 if(state.running){alert('Pauzeer eerst de wedstrijd.');return;}
 const item={id:'archive-'+r.id,title:`Wedstrijd ${r.match} · bewerkbare kopie`,date:new Date().toISOString(),
  format:Number(r.format),interval:Number(r.interval),duration:String(r.duration),names:[...r.names],
  defenders:Array.isArray(r.defenders)?r.defenders:null,keeperMode:r.keeperMode||'rotate',
  fixedKeeper:r.fixedKeeper??null,startingKeeper:r.startingKeeper??null,
  manualBench:Array.isArray(r.manualBench)?r.manualBench:[],fieldOrder:Array.isArray(r.fieldOrder)?r.fieldOrder:[],
  rows:r.schedule.map(v=>({keeper:v.keeper,field:[...v.field],bench:[...v.bench]})),coords:r.coords||null};
 if(!confirm('Een bewerkbare kopie van deze wedstrijd openen? De oorspronkelijke wedstrijdhistorie blijft ongewijzigd.'))return;
 openSavedLineup(item,true);
}
function renderStats(){
 const el=$('statsRows'),sel=$('statsSeason');if(!el||!sel)return;
 const records=getArchive(),seasons=[...new Set(records.map(r=>seasonOf(r.date)))].sort().reverse(),value=sel.value||'all';
 sel.replaceChildren();for(const key of ['all',...seasons]){const opt=document.createElement('option');opt.value=key;opt.textContent=key==='all'?'Alle seizoenen':key;sel.appendChild(opt);}sel.value=seasons.includes(value)?value:'all';
 const stats=aggregateStats(records,sel.value);
 $('statsSummary').textContent=stats.matches+' opgeslagen wedstrijden · '+stats.totalGoals+' doelpunten eigen team · '+stats.unassigned+' onbekend';
 el.replaceChildren();
 for(const p of stats.players){const tr=document.createElement('tr');for(const v of [p.name,p.matches,p.goals,Math.round(p.plannedSeconds/60),Math.round(p.keeperSeconds/60)]){const td=document.createElement('td');td.textContent=v;tr.appendChild(td);}el.appendChild(tr);}
 if(!stats.players.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=5;td.textContent='Nog geen spelersstatistieken.';tr.appendChild(td);el.appendChild(tr);}
}
$('statsSeason').addEventListener('change',renderStats);
function selectTab(tab){
 showScreen('home');if(tab==='stats'){renderStats();renderGoalLog();}
 document.querySelectorAll('#mainView > [data-page]').forEach(el=>el.hidden=el.dataset.page!==tab);
 document.querySelectorAll('#bottomNav button').forEach(el=>el.setAttribute('aria-current',el.dataset.tab===tab?'page':'false'));
 window.scrollTo(0,0);
}
document.getElementById('bottomNav').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b)selectTab(b.dataset.tab);});
function showScreen(screen){
 if(screen==='home'){document.querySelectorAll('#mainView > [data-page]').forEach(el=>el.hidden=el.dataset.page!=='home');document.querySelectorAll('#bottomNav button').forEach(el=>el.setAttribute('aria-current',el.dataset.tab==='home'?'page':'false'));}else{document.querySelectorAll('#bottomNav button').forEach(el=>el.setAttribute('aria-current','false'));}
 $('mainView').hidden=screen!=='home';
 $('historyView').hidden=screen!=='history';
 $('savedLineupsView').hidden=screen!=='savedLineups';
 if(screen==='savedLineups')renderSavedLineups();
 if(screen==='history')renderArchive();
 $('mainMenu').hidden=true;$('menuToggle').setAttribute('aria-expanded','false');
 window.scrollTo(0,0);
}
$('menuToggle').addEventListener('click',()=>{
 const opening=$('mainMenu').hidden;$('mainMenu').hidden=!opening;
 $('menuToggle').setAttribute('aria-expanded',String(opening));
});
$('menuHome').addEventListener('click',()=>showScreen('home'));
$('menuHistory').addEventListener('click',()=>showScreen('history'));
$('historyBack').addEventListener('click',()=>showScreen('home'));
$('archiveMatch').addEventListener('click',archiveMatch);
$('historyList').addEventListener('click',e=>{
 const b=e.target.closest('[data-archive]');if(b)openArchiveDetail(Number(b.dataset.archive));
});


// V29: independently stored reusable lineup snapshots; no changes to match archive.
const SAVED_LINEUPS_KEY='coaches-saved-lineups-v1';
function readSavedLineups(){
 try{const v=JSON.parse(localStorage.getItem(SAVED_LINEUPS_KEY)||'[]');return Array.isArray(v)?v:[];}
 catch(e){return [];}
}
function writeSavedLineups(list){
 try{localStorage.setItem(SAVED_LINEUPS_KEY,JSON.stringify(list));return true;}
 catch(e){alert('Opslaan mislukt. Controleer de opslagruimte op dit toestel.');return false;}
}
function saveCurrentLineup(){
 if(state.running){alert('Pauzeer eerst de wedstrijd voordat je een opstelling opslaat.');return;}
 const rows=schedule();const active=rows[currentSlot()];
 const suggested=`${state.format} tegen ${state.format} · ${new Date().toLocaleDateString('nl-NL')}`;
 const label=prompt('Naam voor deze opstelling:',suggested);
 if(label===null)return;
 const title=label.trim().slice(0,80)||suggested;
 const snapshot={id:Date.now()+'-'+Math.random().toString(36).slice(2,7),title,date:new Date().toISOString(),
  format:state.format,interval:state.interval,duration:state.duration,names:[...state.names],
  defenders:Array.isArray(state.defenders)?[...state.defenders]:null,
  keeperMode:state.keeperMode,fixedKeeper:state.fixedKeeper,
  startingKeeper:rows[0].keeper,manualBench:[...rows[0].bench],fieldOrder:[...rows[0].field],
  match:state.match,slot:currentSlot(),
  rows:rows.map(r=>({keeper:r.keeper,field:[...r.field],bench:[...r.bench]})),
  coords:positions().map(p=>({x:p.x,y:p.y}))};
 const list=readSavedLineups();list.unshift(snapshot);
 if(writeSavedLineups(list))notify('Opstelling opgeslagen onder ☰ Menu');
}
function renderSavedLineups(){
 const list=readSavedLineups(),target=$('savedLineupsList');target.replaceChildren();
 if(!list.length){const p=document.createElement('p');p.className='hint';p.textContent='Nog geen opstellingen opgeslagen. Gebruik de knop Opstelling opslaan boven het veld.';target.append(p);return;}
 list.forEach(item=>{
  const wrap=document.createElement('div');wrap.className='saved-lineup-entry';
  const info=document.createElement('div');
  const nameEl=document.createElement('strong');nameEl.textContent=item.title||'Opstelling';
  const details=document.createElement('small');details.textContent=`${new Date(item.date).toLocaleString('nl-NL',{dateStyle:'medium',timeStyle:'short'})} · ${item.format} tegen ${item.format} · ${item.names?.length||'?'} spelers`;
  info.append(nameEl,details);
  const actions=document.createElement('div');actions.className='saved-lineup-actions';
  const open=document.createElement('button');open.textContent='Openen';open.addEventListener('click',()=>openSavedLineup(item));
  const del=document.createElement('button');del.className='secondary';del.textContent='Verwijderen';del.addEventListener('click',()=>{
   if(!confirm(`Opstelling "${item.title}" verwijderen?`))return;
   if(writeSavedLineups(readSavedLineups().filter(v=>v.id!==item.id)))renderSavedLineups();
  });
  const share=document.createElement('button');share.className='secondary';share.textContent='↗ WhatsApp delen';share.addEventListener('click',()=>shareSavedLineup(item));
  actions.append(open,share,del);wrap.append(info,actions);target.append(wrap);
 });
}
// Repair older shared schedules: each time slot must have exactly format-1
// outfield players, one goalkeeper, and the remaining players on the bench.
// Prefer the explicitly saved on-field players; never interpret the entire
// saved bench list as authoritative when it contains too many players.
function normalizeSharedRows(item){
 const n=item.names.length, f=item.format;
 return item.rows.map((r,slot)=>{
  const valid=i=>Number.isInteger(i)&&i>=0&&i<n;
  let keeper=valid(r.keeper)?r.keeper:(valid(item.startingKeeper)?item.startingKeeper:0);
  const unique=arr=>[...new Set((Array.isArray(arr)?arr:[]).filter(valid))];
  const field=unique(r.field).filter(i=>i!==keeper);
  const bench=unique(r.bench).filter(i=>i!==keeper&&!field.includes(i));
  // If a legacy share put too many players on the bench, reconstruct from
  // known pitch positions, then use the saved bench as the last resort.
  const preferred=slot===0?unique(item.fieldOrder):[];
  for(const i of preferred)if(i!==keeper&&!field.includes(i)&&field.length<f-1)field.push(i);
  for(let i=0;i<n&&field.length<f-1;i++)if(i!==keeper&&!field.includes(i)&&!bench.includes(i))field.push(i);
  for(let i=0;i<n&&field.length<f-1;i++)if(i!==keeper&&!field.includes(i))field.push(i);
  const pitch=field.slice(0,f-1);
  return {keeper,field:pitch,bench:Array.from({length:n},(_,i)=>i).filter(i=>i!==keeper&&!pitch.includes(i))};
 });
}
function openSavedLineup(item,confirmed=false){
 if(state.running){alert('Pauzeer eerst de wedstrijd voordat je een opstelling opent.');return;}
 if(!Array.isArray(item.names)||!Array.isArray(item.rows)||![6,8,11].includes(item.format)){
  alert('Deze opstelling kan niet worden geopend.');return;
 }
 if(!confirmed&&!confirm(`Opstelling "${item.title}" openen? De huidige niet-opgeslagen opstelling wordt vervangen. Je wedstrijdhistorie blijft bewaard.`))return;
 const backup=JSON.parse(JSON.stringify(state));
 try{
  state.format=item.format;state.interval=item.interval;state.duration=item.duration;
  state.names=[...item.names];state.defenders=Array.isArray(item.defenders)?[...item.defenders]:null;
  state.keeperMode=item.keeperMode||'rotate';state.fixedKeeper=item.fixedKeeper??null;
  // The saved schedule is authoritative. Metadata from older versions can
  // contradict it (e.g. the goalkeeper also listed on the bench).
  const rows=item.rows.map(r=>({keeper:r.keeper,field:[...r.field],bench:[...r.bench]}));
  state.startingKeeper=rows[0].keeper;
  state.manualMatch=state.match;beginDraft=null;
  state.manualBench=[...rows[0].bench];
  state.fieldOrder=[...rows[0].field];
  // Start at the beginning of the loaded lineup; do not overwrite scores or match archive.
  state.elapsed=0;state.running=false;state.halftime=false;
  // Reuse the stored schedule for this match under its new key.
  state.history={[scheduleKey()]:rows};
  state.exactLineup={key:scheduleKey(),rows};
  if(Array.isArray(item.coords)&&item.coords.length===item.format){
   customFormations[String(item.format)]=item.coords.map(p=>({x:p.x,y:p.y}));
   localStorage.setItem(FORMATION_KEY,JSON.stringify(customFormations));
  }
  save();showScreen('home');render();notify('Opstelling geopend');
 }catch(e){state=backup;save();alert('Opstelling openen mislukt. De vorige instellingen zijn hersteld.');}
}
// V38: Share the exact currently displayed schedule, without rebuilding it.
async function shareLiveLineup(){
 if(state.running){alert('Pauzeer eerst de wedstrijd om de opstelling te delen.');return;}
 const rows=schedule().map(r=>({keeper:r.keeper,field:[...r.field],bench:[...r.bench]}));
 const item={id:'live-'+Date.now(),title:`${state.format} tegen ${state.format} · ${new Date().toLocaleDateString('nl-NL')}`,
 date:new Date().toISOString(),format:state.format,interval:state.interval,duration:state.duration,
 names:[...state.names],defenders:[...defenders()],keeperMode:state.keeperMode,fixedKeeper:state.fixedKeeper,
 startingKeeper:rows[0].keeper,manualBench:[...rows[0].bench],fieldOrder:[...rows[0].field],
 match:state.match,slot:currentSlot(),rows,coords:positions().map(p=>({x:p.x,y:p.y}))};
 await shareSavedLineup(item);
}
$('shareLiveLineup').addEventListener('click',shareLiveLineup);
$('saveCurrentLineup').addEventListener('click',saveCurrentLineup);
$('menuSavedLineups').addEventListener('click',()=>showScreen('savedLineups'));
$('savedLineupsBack').addEventListener('click',()=>showScreen('home'));


// V35: direct WhatsApp links; the lineup is embedded in the URL, no server/account.
function safeShareName(title){return String(title||'opstelling').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9_-]+/g,'-').slice(0,55)||'opstelling';}
function bytesToBase64Url(bytes){
 let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function base64UrlToBytes(encoded){
 if(!/^[A-Za-z0-9_-]+$/.test(encoded)||encoded.length>30000)throw Error('invalid link');
 const binary=atob(encoded.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-encoded.length%4)%4));
 return Uint8Array.from(binary,c=>c.charCodeAt(0));
}
async function packSharedLineup(item){
 const bytes=new TextEncoder().encode(JSON.stringify({type:'coaches-wissel-opstelling',version:1,lineup:item}));
 if(bytes.length>250000)throw Error('too large');
 if(typeof CompressionStream==='function'){
  const stream=new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
  return 'gz.'+bytesToBase64Url(new Uint8Array(await new Response(stream).arrayBuffer()));
 }
 return 'raw.'+bytesToBase64Url(bytes);
}
async function unpackSharedLineup(encoded){
 const separator=encoded.indexOf('.');if(separator<0)throw Error('invalid');
 const kind=encoded.slice(0,separator),bytes=base64UrlToBytes(encoded.slice(separator+1));
 let output=bytes;
 if(kind==='gz'){
  if(typeof DecompressionStream!=='function')throw Error('unsupported');
  output=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 }else if(kind!=='raw')throw Error('invalid');
 if(output.length>250000)throw Error('too large');
 const payload=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(output));
 if(payload.type!=='coaches-wissel-opstelling'||payload.version!==1||!validSharedLineup(payload.lineup))throw Error('invalid');
 return payload.lineup;
}
function exactSnapshot(item){
 const rows=item.rows.map(r=>({keeper:r.keeper,field:[...r.field],bench:[...r.bench]}));
 const n=item.names.length, f=item.format;
 if(!rows.length||rows.some(r=>r.field.length!==f-1||r.bench.length!==n-f||
  new Set([r.keeper,...r.field,...r.bench]).size!==n||
  [r.keeper,...r.field,...r.bench].some(i=>!Number.isInteger(i)||i<0||i>=n)))throw Error('Invalid lineup');
 return {...item,rows,startingKeeper:rows[0].keeper,manualBench:[...rows[0].bench],fieldOrder:[...rows[0].field]};
}
function sameSharedSnapshot(a,b){
 const keys=['format','interval','duration','names','rows','coords'];
 return keys.every(k=>JSON.stringify(a[k]??null)===JSON.stringify(b[k]??null));
}
async function shareSavedLineup(item){
 try{
  const fixedRows=item.rows.map(r=>({keeper:r.keeper,field:[...r.field],bench:[...r.bench]}));
  const expectedBench=item.names.length-item.format;
  const coherent=fixedRows.every(r=>new Set([r.keeper,...r.field,...r.bench]).size===item.names.length&&r.field.length===item.format-1&&r.bench.length===expectedBench);
  if(!coherent){alert('Deze opgeslagen opstelling bevat een onjuist wisselschema. Open de juiste opstelling en gebruik de knop Deel huidige opstelling onder het veld.');return;}
  const snapshot=exactSnapshot(item);
  const packed=await packSharedLineup(snapshot);
  const decoded=await unpackSharedLineup(packed);
  if(!sameSharedSnapshot(snapshot,decoded))throw Error('Roundtrip mismatch');
  const url=new URL('./open.html',location.href);
  url.hash='opstelling='+packed;
  if(url.href.length>14000){
   alert('Deze opstelling maakt de WhatsApp-link te lang. Gebruik de knop Gedeelde opstelling openen om een bestand te importeren; voor delen is dan een bestand nodig.');return;
  }
  const message=`⚽ Opstelling (V40): ${item.title}\nOpen de link om de opstelling rechtstreeks in De Coaches Wissel App te bekijken en op te slaan:\n${url.href}`;
  if(navigator.share){
   try{await navigator.share({title:`Opstelling: ${item.title}`,text:message});return;}
   catch(e){if(e.name==='AbortError')return;}
  }
  window.open('https://wa.me/?text='+encodeURIComponent(message),'_blank','noopener');
 }catch(e){alert('Delen gestopt: de opstelling kon niet exact worden gecontroleerd. '+(e?.message||''));}
}
function addImportedLineup(shared){
 const coherent=shared.rows.every(r=>r.field.length===shared.format-1&&r.bench.length===shared.names.length-shared.format&&new Set([r.keeper,...r.field,...r.bench]).size===shared.names.length);
 if(!coherent){alert('Deze link bevat een oude of onjuiste opstelling. Vraag de coach om de opstelling opnieuw te delen vanuit V38.');return false;}
 const normalized=exactSnapshot(shared).rows;
 const item={...shared,rows:normalized,startingKeeper:normalized[0].keeper,manualBench:[...normalized[0].bench],fieldOrder:[...normalized[0].field],id:Date.now()+'-'+Math.random().toString(36).slice(2,8),title:shared.title.slice(0,80),date:new Date().toISOString()};
 const list=readSavedLineups();list.unshift(item);
 if(!writeSavedLineups(list))return false;
 showScreen('savedLineups');renderSavedLineups();
 if(confirm(`Opstelling "${item.title}" is opgeslagen. Wil je hem nu direct openen?`))openSavedLineup(item,true);
 else notify('Opstelling opgeslagen onder ☰ Menu → Opgeslagen opstellingen');
 return true;
}
async function handleSharedLink(){
 const match=location.hash.match(/^#opstelling=(.+)$/);
 if(!match)return;
 // Clear the fragment so it is not imported again after every reload.
 history.replaceState(null,'',location.pathname+location.search);
 try{
  const item=await unpackSharedLineup(match[1]);
  if(!confirm(`Gedeelde opstelling "${item.title}" ontvangen. Wil je deze toevoegen aan jouw opgeslagen opstellingen?`))return;
  addImportedLineup(item);
 }catch(e){alert('Deze gedeelde opstellingslink kan niet worden geopend. Vraag de coach om een nieuwe link te sturen.');}
}
// V40: Import handoff from independent open.html, never recompute received rows.
function handleV40Handoff(){
 const match=location.hash.match(/^#open-shared=([a-zA-Z0-9_-]+)$/);
 if(!match)return;
 const id=match[1];
 const item=readSavedLineups().find(x=>x.id===id);
 if(!item){alert('De gedeelde opstelling is niet gevonden. Open de WhatsApp-link opnieuw.');return;}
 try{
  const rows=exactSnapshot(item).rows;
  openSavedLineup(item,true);
  history.replaceState(null,'',location.pathname+location.search);
  const actual=schedule()[0];
  if(JSON.stringify(actual)!==JSON.stringify(rows[0])||state.names.length!==item.names.length){
   alert('Let op: de opstelling wijkt af. Gebruik de ontvangen link opnieuw en meld dit.');
  }
 }catch(e){alert('De gedeelde opstelling kon niet worden geopend: '+e.message);}
}
window.addEventListener('hashchange',()=>{handleV40Handoff();handleSharedLink();});
if(location.hash.startsWith('#open-shared='))handleV40Handoff();
window.addEventListener('hashchange',handleSharedLink);
if(location.hash.startsWith('#opstelling='))handleSharedLink();
function validSharedLineup(item){
 return item&&typeof item==='object'&&typeof item.title==='string'&&item.title.length<=200&&
 [6,8,11].includes(item.format)&&Array.isArray(item.names)&&item.names.length>=item.format&&item.names.length<=40&&
 item.names.every(n=>typeof n==='string'&&n.length<=120)&&
 Number.isInteger(item.interval)&&item.interval>=5&&item.interval<=45&&
 ['40','60q','60h','70','80','90',40,70,80,90].includes(item.duration)&&
 Array.isArray(item.rows)&&item.rows.length>0&&item.rows.length<=25&&item.rows.every(r=>r&&
 Number.isInteger(r.keeper)&&r.keeper>=0&&r.keeper<item.names.length&&
 Array.isArray(r.field)&&Array.isArray(r.bench)&&
 [...r.field,...r.bench].every(n=>Number.isInteger(n)&&n>=0&&n<item.names.length))&&
 (!item.coords||(Array.isArray(item.coords)&&item.coords.length===item.format&&item.coords.every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y))));
}
$('importSharedLineup').addEventListener('click',()=>$('sharedLineupFile').click());
$('sharedLineupFile').addEventListener('change',async e=>{
 const file=e.target.files?.[0];e.target.value='';if(!file)return;
 if(file.size>250000){alert('Bestand is te groot voor een opstelling.');return;}
 try{
  const payload=JSON.parse(await file.text());
  if(payload.type!=='coaches-wissel-opstelling'||payload.version!==1||!validSharedLineup(payload.lineup))throw Error('invalid');
  if(!confirm(`Gedeelde opstelling "${payload.lineup.title}" toevoegen aan jouw opgeslagen opstellingen?`))return;
  addImportedLineup(payload.lineup);
 }catch(err){alert('Dit bestand is geen geldige gedeelde opstelling van De Coaches Wissel App.');}
});

if(!document.getElementById('mainView').hidden)selectTab('home');renderGoalLog();

