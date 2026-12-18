// Run with node test-rotation.cjs. Tests extracted production functions, not a second algorithm.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'app-v41.js'),'utf8');
new Function(src);
const extract=(a,b)=>{const x=src.indexOf(a),y=src.indexOf(b,x);assert(x>=0&&y>x);return src.slice(x,y);};
const body=extract('const DEFAULT=','// Unlock iOS')+extract('function resetClock()','function adjustFormat(')+extract('const ARCHIVE_KEY=','function archiveText(');
const run=new Function('localStorage','document','confirm','notify','positions','render',body+'\nreturn {get:()=>state,schedule,changeMatch,archiveMatch,save};');
function init(p={}){
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const mk=()=>run(storage,{getElementById:()=>({})},()=>true,()=>{},()=>[],()=>{});
 const obj=mk();Object.assign(obj.get(),p);return {obj,storage,mk};
}
let matches=0,rowsTested=0;
for(const format of [6,8,11])for(let n=format;n<=format+6;n++)for(const duration of ['40','60q','60h','70','80','90'])for(const interval of [5,10,15,20,25,30,35,40]){
 const names=Array.from({length:n},(_,i)=>'P'+i),defenders=names.map((_,i)=>i).filter(i=>i<Math.floor(n/2));
 const {obj}=init({format,names,defenders,duration,interval});
 let prev=null;const ks=new Set(),bs=new Set();
 for(let m=1;m<=12;m++){
  const rows=obj.schedule(),start=rows[0];ks.add(start.keeper);start.bench.forEach(j=>bs.add(j));
  for(const row of rows){const all=[row.keeper,...row.field,...row.bench];assert.equal(all.length,n);assert.equal(new Set(all).size,n);assert(all.every(j=>j>=0&&j<n));assert.equal(row.field.length,format-1);rowsTested++;}
  if(prev){assert.notEqual(start.keeper,prev.keeper);assert.equal(start.bench.filter(j=>prev.bench.includes(j)).length,0);}
  prev=start;obj.changeMatch(1);matches++;
 }
 if(n===8&&format===6){assert.equal(ks.size,n);assert.equal(bs.size,n);}
}
const a=init({format:6,names:['Johan','Joe','Jan','Safouane','Levi','Brenn','Kyan','Sem'],manualBench:[6,7],startingKeeper:0,manualMatch:1,interval:10});
let obj=a.obj;assert.equal(JSON.stringify(obj.schedule()[0].bench),'[6,7]');obj.get().elapsed=2400;obj.archiveMatch();
const snapshot=a.storage.getItem('test-v42-voetbalwissel-match-archive-v1');obj.changeMatch(1);assert.equal(obj.get().elapsed,0);assert.equal(obj.get().match,2);const start2=JSON.stringify(obj.schedule()[0]);
assert.notEqual(obj.schedule()[0].keeper,0);assert(obj.schedule()[0].bench.every(j=>![6,7].includes(j)));
obj=a.mk();assert.equal(JSON.stringify(obj.schedule()[0]),start2);obj.changeMatch(-1);assert.equal(JSON.stringify(obj.schedule()[0].bench),'[6,7]');obj.changeMatch(1);assert.equal(JSON.stringify(obj.schedule()[0]),start2);assert.equal(a.storage.getItem('test-v42-voetbalwissel-match-archive-v1'),snapshot);
for(const format of [8,11]){
 const {obj}=init({format,names:Array.from({length:format+2},(_,i)=>'P'+i),fixedKeeper:5,keeperMode:'fixed',interval:15});
 for(let i=0;i<10;i++){assert(obj.schedule().every(r=>r.keeper===5));obj.changeMatch(1);}
}
const pickerBody=extract('const DEFAULT=','// Unlock iOS')+extract('function resetClock()','function adjustFormat(')+extract('function renderBenchPicker(){','// Hold a player name')+'\nfunction render(){renderBenchPicker();} return {state,renderBenchPicker,changeMatch,schedule};';
class El{constructor(){this.options=[];this.children=[];this.events={};this.checked=false;this.disabled=false;this.value='';}set innerHTML(x){this.children=[];this.options=[];}appendChild(x){this.children.push(x);this.options.push(x);}append(...x){this.children.push(...x)}addEventListener(e,fn){this.events[e]=fn;}}
const els={},document={getElementById:id=>els[id]??(els[id]=new El()),createElement:()=>new El(),createTextNode:x=>x};
const map=new Map(),localStorage={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)};
const f=new Function('document','localStorage','alert','notify',pickerBody)(document,localStorage,()=>{},()=>{});
f.renderBenchPicker();const first=f.schedule()[0],checked=()=>els.benchChoices.children.filter(x=>x.children[0].checked).map(x=>Number(x.children[0].value)).sort().join();
assert.equal(checked(),first.bench.slice().sort().join());
const cbs=els.benchChoices.children.map(x=>x.children[0]);cbs[first.bench[0]].checked=false;cbs[first.bench[0]].events.change();const other=first.field[0];cbs[other].checked=true;cbs[other].events.change();assert.equal(f.schedule()[0].bench.join(),first.bench.join());els.applyLineup.events.click();assert(f.schedule()[0].bench.includes(other));f.changeMatch(1);const row=f.schedule()[0];assert.equal(checked(),row.bench.slice().sort().join());assert.equal(Number(els.startingKeeper.value),row.keeper);
console.log('PASS',matches,'matches;',rowsTested,'valid lineup intervals; archive, reload, manual selection, previous/next, fixed keeper and picker.');
