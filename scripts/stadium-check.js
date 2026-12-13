const assert=require('node:assert/strict');
const E=require('../src/stadium-engine.js');
const raw='| Gradas (4000) | &#x20;(13.47 USD) | | 0 USD |\n| Asientos (1000) | (40.41 USD) |\n| Plazas VIP (0) | (202.06 USD) |\n| Restaurante (0) | (53 883.66 USD) |\n| Puesto de perritos calientes (3) | (2 694.18 USD) |\n| Comida rápida (1) | (40 412.75 USD) |\n| Bar (1) | (40 412.75 USD) |\n| Tienda del club (1) | (6 735.46 USD) |\n| Clínica (0) | (33 677.29 USD) |\n| Hotel (0) | (114 502.79 USD) |\n| Asistencia del estadio disponible [**?**](https://www.managerzone.com/?p=stadium#) | 740 900 USD |\n| Activos del equipo | 1 099 962 USD |';
const data=E.parse(raw);assert(data.valid,data.errors.join('; '));assert.equal(data.aidCents,74090000);assert.equal(data.cashCents,109996200);assert.equal(data.rows.hotdog.costCents,269418);
assert(E.parse(raw.replace(/\|/g,'\t')).valid);assert(E.parse(raw.replace(/53 883\.66/,'53.883,66')).valid);assert(!E.parse(raw.replace(/Hotel \(0\)/,'Otro (0)')).valid);
for(const [country,divisions] of Object.entries(E.REFERENCES))for(const [division,ref] of divisions.entries()){const t=E.targets(country,division,7500);assert.equal(E.capacity(t),ref[0]);assert.equal(t.hotdog,ref[1]);}
for(const n of [1,2,3,49,51,7550,7500,12347])assert.equal(E.capacity(E.targets('Personalizado',0,n)),n);
const target=E.targets('Argentina',6,7500);assert.deepEqual([target.stands,target.seats,target.vip],[5625,1725,150]);
const plan=E.recommend(data,target,{budget:250000});assert(plan.spent<=25000000);assert.equal(plan.ownUsed,0);assert.equal(plan.aidRemaining,data.aidCents-plan.spent);assert.equal(plan.spent,plan.rows.reduce((sum,r)=>sum+r.cost,0));assert(plan.rows.filter(r=>r.add>0).length>=5);assert(plan.futureCapacity>5000);
for(const budget of [0,1,1000,10000,120000,250000,500000,2000000]){const p=E.recommend(data,target,{budget});assert(p.spent<=Math.min(budget*100,data.aidCents));for(const r of p.rows){assert(r.add>=0&&Number.isInteger(r.add));assert(r.final<=Math.max(r.current,r.goal));}}
const poor={...data,aidCents:100000};assert(E.recommend(poor,target,{budget:250000}).spent<=100000);const own=E.recommend(poor,target,{budget:250000,allowOwn:true,ownLimit:30000});assert(own.ownUsed<=3000000);assert.equal(own.cashRemaining,poor.cashCents-own.ownUsed);
console.log('✓ Importación, objetivos por división, equilibrio, presupuesto y asistencia del estadio');
const clipboard=raw.replace(/&#x20;/g,'').replace(/\|/g,'\t').replace(/(\d+) USD\)/g,'$1 USD)').replace(/(asistencia del estadio disponible)[^\n]*/i,'$1\n?\n740 900 USD').replace(/\t\s*\((\d[\d ]*)\s*USD\)/g,'\n($1 USD)');
const split=raw.replace(/&#x20;/g,'').replace(/\|/g,'\n').replace(/\((\d+)\)/g,'\n(\n$1\n)\n').replace(/\(([\d .]+) USD\)/g,'\n(\n$1 USD\n)\n').replace(/asistencia del estadio disponible[^\n]*/i,'Asistencia del estadio disponible\n?\n740 900 USD');
for(const input of [clipboard,split,'Formulario de pedido\n'+raw,raw.replace(/&#x20;/g,'').replace(/\|/g,'\t').replace(/\(([\d .]+ USD)\)/g,'$1')]){
 const p=E.parse(input);assert(p.valid,p.errors.join('; '));assert.deepEqual(p.rows,data.rows);assert.equal(p.aidCents,data.aidCents);assert.equal(p.cashCents,data.cashCents);
}
const noPrice=raw.replace('(13.47 USD)','');assert(!E.parse(noPrice).valid,'No confundir 0 USD ni el precio siguiente con coste de Gradas');
console.log('✓ Portapapeles de navegador, saltos de línea y signo de ayuda');

// View regression: use a minimal DOM with only elements present in the active page.
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../src/stadium-view.js'),'utf8');
function viewHarness(source,engine,assert){
 const storage=new Map(),root={html:'',nodes:new Map()},views={};
 const make=()=>({value:'',textContent:'',className:'',events:{},addEventListener(name,fn){this.events[name]=fn;}});
 const host={get innerHTML(){return root.html;},set innerHTML(html){root.html=html;root.nodes.clear();for(const m of html.matchAll(/id="([^"]+)"/g))root.nodes.set(m[1],make());const input=html.match(/<textarea[^>]*id="st-input"[^>]*>([\s\S]*?)<\/textarea>/);if(input)root.nodes.get('st-input').value=input[1];}};
 const window={MZStadiumEngine:engine},ctx={window,document:{getElementById:id=>id==='view-stadium'?host:root.nodes.get(id)||null},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},registerView:(name,meta,render)=>views[name]=render,registerResetHandler:()=>{},navigator:{clipboard:{writeText:async()=>{}}}};
 vm.runInNewContext(source,ctx);
 const click=id=>root.nodes.get(id).events.click(),change=(id,value)=>root.nodes.get(id).events.change({target:{value}});
 views.stadium();assert(root.html.includes('Página 1 de 4'));assert(root.nodes.has('st-observation'));
 click('st-import-go');assert(root.html.includes('Página 4 de 4'));
 change('st-country','Argentina');change('st-division','6');click('st-example');
 assert(root.html.includes('Debes construir'));assert(root.html.includes('Página 2 de 4'));assert(!root.html.includes('data-build-id="hotel"'));assert(!root.html.includes('data-build-id="clinic"'));
 assert.equal([...root.html.matchAll(/data-build-id="([^"]+)"/g)].length,window.MZStadium.plan().rows.filter(r=>r.add>0).length);
 click('st-prev');assert(root.html.includes('Página 1 de 4'));assert(root.html.includes('Hotel'));assert(!root.html.includes('data-build-id'));
 click('st-next');click('st-next');assert(root.html.includes('Página 3 de 4'));assert(root.html.includes('Impacto económico'));
 click('st-next');assert(root.html.includes('Página 4 de 4'));
 root.nodes.get('st-input').value='Texto incompleto';root.nodes.get('st-input').events.input();click('st-analyze');assert(root.html.includes('Página 4 de 4'));assert(root.nodes.get('st-message').textContent.includes('No se actualizó'));
 assert(window.MZStadium.plan().spent>0);views.stadium();assert(root.html.includes('Página 1 de 4'));
 return true;
}
assert(viewHarness(source,E,assert));
console.log('✓ Paginación, orden de construcción, ocultación de ceros y formulario');
const stadiumRaw="Instalaciones\n| Restaurante | 0 |\n| Puesto de perritos calientes | 3 |\n| Comida rápida | 1 |\n| Bar | 1 |\n| Tienda del club | 1 |\n| Clínica | 0 |\n| Hotel | 0 |\nCapacidad\n| Total | 5000 |\n| Gradas | 4000 |\n| Asientos | 1000 |\n| Plazas VIP | 0 |\nDetalles de ingresos del estadio\n| Gradas | 4000 | 4000 | 4000 | 100.00 % | 32 480 USD | 4 000 USD |\n| Asientos | 1000 | 1000 | 1000 | 100.00 % | 11 600 USD | 7 000 USD |\n| Plazas VIP | 0 | 0 | 0 | - | 0 USD | 0 USD |\n| Restaurante | 0 | 0 | 0 | - | 0 USD | 0 USD |\n| Puesto de perritos calientes | 3 | 450 | 450 | 100.00 % | 1 305 USD | 204 USD |\n| Comida rápida | 1 | 200 | 200 | 100.00 % | 928 USD | 135 USD |\n| Bar | 1 | 300 | 300 | 100.00 % | 1 218 USD | 135 USD |\n| Tienda del club | 1 | 200 | 200 | 100.00 % | 928 USD | 169 USD |\n| Hotel | 0 | 0 | 0 | - | 0 USD | 0 USD |";
const observation=E.parseStadium(stadiumRaw);
assert(observation.valid,observation.errors.join('; '));
assert.equal(observation.rows.stands.usage,100);assert.equal(observation.rows.hotdog.usage,100);assert.equal(observation.rows.vip.usage,null);
assert(E.parseStadium(stadiumRaw.replace(/\|/g,'\t')).valid);
assert(E.parseStadium(stadiumRaw.replace(/\|/g,'\n')).valid);
assert(!E.parseStadium(stadiumRaw.replace('| Clínica | 0 |','')).valid);
assert(E.COUNTRIES.includes('Ecuador'));assert(E.divisions('Ecuador').includes(7));
const ec=E.targets('Ecuador',7,7500),demandPlan=E.recommend(data,ec,{budget:250000,observation});
assert.equal(E.capacity(ec),7500);assert(demandPlan.rows.find(r=>r.id==='stands').add>0);assert(demandPlan.rows.find(r=>r.id==='hotdog').add>0);assert.equal(demandPlan.rows.find(r=>r.id==='clinic').add,0);assert.equal(demandPlan.rows.find(r=>r.id==='hotel').add,0);
const quiet=E.parseStadium(stadiumRaw.replace('450 | 450 | 100.00 %','450 | 225 | 50.00 %'));
assert(quiet.valid);assert.equal(E.recommend(data,ec,{observation:quiet}).rows.find(r=>r.id==='hotdog').add,0);
console.log('✓ Ecuador, ocupación real, saturación y ampliación gradual');
const worksRaw=stadiumRaw+'\nConstrucción en progreso\n| Tipo | Cantidad | Fecha de finalización | Trabajadores |\n| Tienda del club | 1 | 2026-12-15 | 4 |\n| Asientos | 200 | 2026-12-16 | 8 |\n| Puesto de perritos calientes | 2 | 2026-12-16 | 2 |\n| Gradas | 800 | 2026-12-17 | 6 |\n| Clínica | 1 | 2026-12-18 | 15 |\n| Restaurante | 1 | 2026-12-20 | 30 |\n| Comida rápida | 1 | 2026-12-20 | 20 |\n| Bar | 1 | 2026-12-20 | 30 |\n| Hotel | 1 | 2026-12-23 | 50 |\n| Plazas VIP | 100 | 2027-01-02 | 10 |\n| Coste total | 0 USD |\n| Asistencia del estadio disponible | 406 820 USD |\n| Activos del equipo | 1 099 962 USD |';
const works=E.parseStadium(worksRaw);assert(works.valid,works.errors.join('; '));assert.equal(works.projects.length,10);assert.equal(works.aidCents,40682000);assert.equal(works.cashCents,109996200);assert.equal(E.capacity(E.committed(works)),1100);
assert(E.parseStadium(worksRaw.replace(/\|/g,'\t')).valid);assert(E.parseStadium(worksRaw.replace(/\|/g,'\n')).valid);
const combined=E.combine(data,works),next=E.recommend(combined,ec,{budget:250000,minimumAll:true,observation:works});
assert.equal(next.currentCapacity,5000);assert.equal(next.committedCapacity,6100);assert.equal(next.aidRemaining,40682000-next.spent);assert.equal(next.rows.find(r=>r.id==='hotdog').committed,5);assert.equal(next.spent,0);
const partial=E.parseStadium(worksRaw.replace('| Puesto de perritos calientes | 2 | 2026-12-16 | 2 |\n',''));
assert(partial.valid);const partialPlan=E.recommend(E.combine(data,partial),ec,{budget:250000,minimumAll:true,observation:partial});assert.equal(partialPlan.rows.find(r=>r.id==='hotdog').add,2);assert.equal(partialPlan.rows.find(r=>r.id==='hotel').add,0);
const initial=E.recommend(data,ec,{budget:500000,minimumAll:true,observation});assert.equal(initial.rows.find(r=>r.id==='clinic').add,1);assert.equal(initial.rows.find(r=>r.id==='hotel').add,1);
assert(!E.parseStadium(worksRaw.replace('2026-12-15','2026-99-15')).valid);
console.log('✓ Obras pendientes, fondos actualizados, no duplicación y cobertura inicial');
// Regression: the report pasted into Configuración is routed to Mi estadio.
assert.equal(E.inputKind(worksRaw),'stadium');assert.equal(E.inputKind(raw),'costs');
assert(!E.parse(worksRaw).valid,'No usar ingresos como costes unitarios');
function crossImport(){
 const storage=new Map(),nodes=new Map(),views={};let html='';
 const make=()=>({value:'',textContent:'',className:'',events:{},addEventListener(n,f){this.events[n]=f;}});
 const host={get innerHTML(){return html;},set innerHTML(h){html=h;nodes.clear();for(const x of h.matchAll(/id="([^"]+)"/g))nodes.set(x[1],make());}};
 const window={MZStadiumEngine:E},ctx={window,document:{getElementById:id=>id==='view-stadium'?host:nodes.get(id)||null},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},registerView:(n,m,r)=>views[n]=r,registerResetHandler:()=>{}};
 storage.set('mz_tactical_lab_stadium_v1',JSON.stringify({schema2:true,snapshot:data,settings:{country:'Ecuador',division:7}}));
 vm.runInNewContext(source,ctx);
 const click=id=>nodes.get(id).events.click();
 views.stadium();click('st-import-go');nodes.get('st-input').value=worksRaw;click('st-analyze');
 assert(html.includes('Página 1 de 4'));assert(html.includes('Construcción en progreso · 10'));
 assert.equal(window.MZStadium.observation().aidCents,40682000);assert.equal(window.MZStadium.snapshot().rows.stands.costCents,1347);assert.equal(window.MZStadium.plan().aidRemaining,40682000);assert.equal(window.MZStadium.plan().spent,0);
 click('st-import-go');click('st-example');assert.equal(window.MZStadium.plan().aidRemaining,40682000);
 views.stadium();nodes.get('st-observation').value=raw;click('st-observe');assert(html.includes('Página 2 de 4'));
}
crossImport();
console.log('✓ Detección automática de ambos formatos desde cualquier página');

const fullReport=worksRaw.replace('Instalaciones','[image](https://www.managerzone.com/nocache-961/img/soccer/stadium/basic/1_1.png)\n**Instalaciones**\n| **Tipo** | **Cantidad** |\n| --- | --- |').replace('Detalles de ingresos del estadio','## Detalles de ingresos del estadio\n[image](https://www.managerzone.com/nocache-961/img/stadium_league_revenue.png)Abajo puedes ver los detalles de tu [último partido local de Liga](https://www.managerzone.com/?p=match\\&sub=result\\&mid=1635655332).\n| **Tipo** | **Unidades** | **Capacidad** | **Visitantes** | **Uso** | **Ingreso** | **Mantenimiento semanal** |\n| --- | --- | --- | --- | --- | --- | --- |').replace('Construcción en progreso','## Construcción en progreso\n[image](https://www.managerzone.com/nocache-961/img/construction_in_progress.png)Puedes seguir tu construcción.').replace(/\n(\| (?:Tienda del club|Asientos|Puesto de perritos calientes|Gradas|Clínica|Restaurante|Comida rápida|Bar|Hotel|Plazas VIP) \| \d+ \| 20\d\d-\d\d-\d\d)/g,'\n| | | | |\n$1').replace('406 820 USD','406\u00a0820\u00a0USD')+'\n| Asistencia del estadio luego de la transacción | 406 820 USD |\n| Dinero del equipo después de la transacción | 1 099 962 USD |';
const full=E.parseStadium(fullReport);assert(full.valid,full.errors.join('; '));assert.equal(full.projects.length,10);assert.equal(full.aidCents,40682000);
assert(E.parseStadium(fullReport.replace(/\|/g,'\t')).valid);
