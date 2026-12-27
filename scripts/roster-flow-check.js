const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../src/app.js'),'utf8');
const flow=source.slice(source.indexOf('let analysisRunning=false;'),source.indexOf('const DEMO_DATA='));
assert(flow.includes('function installEvents()'));
async function scenario(failWorker=false, incomplete=false){
 const nodes=new Map(),nav=[];
 const element=()=>({disabled:false,textContent:'',value:'',className:'',style:{},events:{},addEventListener(name,callback){this.events[name]=callback;},setAttribute(){},append(){},prepend(){},remove(){}});
 for(let i=0;i<8;i++)nav.push(element());
 const one=sel=>{if(sel==='.nav-item')return nav[0];if(!nodes.has(sel))nodes.set(sel,element());return nodes.get(sel);};
 const roster=[{uid:'1',name:'Prueba'}],formation={name:'4-3-3',lineup:roster};
 const context={console:{warn(){},error(){}},$:one,$$:sel=>sel==='.nav-item'?nav:[],document:{createElement:element},players:[],formationResults:[],selectedFormation:'4-3-3',lineupStates:{},currentLineup:null,FORMATIONS:{'4-3-3':[]},normalizePlayer:p=>p,parseRoster:()=>roster,window:{MZSmartParser:{getReport:()=>({complete:!incomplete})}},showImportReport(){},resetLineupStates(){context.lineupStates={};},getFormationResult:name=>context.formationResults.find(f=>f.name===name),renderSquad(){},switchView(name){context.view=name;},renderAll(){context.rendered=true;},savePlayers(){context.saved=true;},notifyRosterChanged(){context.notified=true;},MZEngine:{compareFormations(){context.fallback=true;return [formation];}},requestAnimationFrame:fn=>fn(),setTimeout,clearTimeout,Worker:class{postMessage(){if(failWorker)this.onerror({message:'Worker no disponible'});else{this.onmessage({data:{type:'progress',done:1,total:1,name:'4-3-3'}});this.onmessage({data:{type:'result',results:[formation]}});}}terminate(){}}};
 vm.createContext(context);vm.runInContext(flow+'\ninstallEvents();',context);
 const button=one('#analyze-btn');button.textContent='Analizar plantilla';
 await button.events.click();
 if(incomplete){assert.equal(context.saved,undefined);assert.equal(context.rendered,undefined);assert.match(one('#import-message').textContent,/incompleta/);assert.equal(button.disabled,false);return;}
 assert.equal(context.view,'squad');assert.equal(context.saved,true);assert.equal(context.rendered,true);assert.equal(context.notified,true);assert.equal(button.disabled,false);assert.equal(button.textContent,'Analizar plantilla');assert(nav.every(n=>!n.disabled));assert.equal(vm.runInContext('analysisRunning',context),false);assert.equal(Boolean(context.fallback),failWorker);
 context.saved=false;await button.events.click();assert.equal(context.saved,true,'El botón debe funcionar de nuevo');
}
(async()=>{await scenario();await scenario(true);await scenario(false,true);console.log('✓ Clic de análisis, desbloqueo y recuperación sin worker');})().catch(error=>{console.error(error);process.exitCode=1;});
