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
