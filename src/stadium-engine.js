(function(root,factory){
'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MZStadiumEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const TYPES=[
 {id:'stands',label:'Gradas',aliases:['gradas','populares','tribunas'],priority:3,maintenance:1,rate:8.12},
 {id:'seats',label:'Asientos',aliases:['asientos','plateas'],priority:4,maintenance:7,rate:11.6},
 {id:'vip',label:'Plazas VIP',aliases:['plazas vip','palcos vip'],priority:5,maintenance:14,rate:59.16},
 {id:'hotdog',label:'Puesto de perritos calientes',aliases:['puesto de perritos calientes','puestos de perritos calientes','hotdogs','hotdog'],priority:1,capacity:150,demand:[.4,.3,.1],maintenance:68,rate:2.9},
 {id:'shop',label:'Tienda del club',aliases:['tienda del club','tiendas del club'],priority:2,capacity:200,demand:[.25,.2,.1],maintenance:169,rate:4.64},
 {id:'bar',label:'Bar',aliases:['bar','bares','pub'],priority:6,capacity:300,demand:[.4,.2,.2],maintenance:135,rate:4.06},
 {id:'fast',label:'Comida rápida',aliases:['comida rapida'],priority:8,capacity:200,demand:[.3,.4,.1],maintenance:135,rate:4.64},
 {id:'restaurant',label:'Restaurante',aliases:['restaurante','restaurantes'],priority:7,capacity:125,demand:[.1,.3,.6],maintenance:102,rate:9.28},
 {id:'hotel',label:'Hotel',aliases:['hotel','hoteles'],priority:9,capacity:60,demand:[.02,.04,.1],maintenance:203,rate:31.32},
 {id:'clinic',label:'Clínica',aliases:['clinica','clinicas'],priority:10,maintenance:1400,rate:0}
];
// Historical community reference: division 0 = top tier. [capacity,hotdog,shop,bar,fast,restaurant,hotel,clinic]
const REFERENCES={
 Argentina:[[11000,27,13,13,18,14,5,1],[9200,23,11,11,15,11,4,1],[8500,21,10,10,14,11,4,1],[8100,20,10,9,13,10,4,1],[7800,19,9,9,12,10,3,1],[7600,19,9,9,12,9,3,1],[7500,19,9,9,12,9,3,1],[7300,18,9,9,12,9,3,1],[7300,18,9,9,12,9,3,1],[7200,18,8,8,11,9,3,1]],
 'España':[[11000,27,13,13,18,14,5,1],[9400,23,11,11,15,12,4,1],[8600,21,10,10,14,11,4,1],[8200,20,10,10,13,10,4,1],[7900,20,9,9,13,10,3,1],[7600,19,9,9,12,9,3,1],[7550,19,9,9,12,9,3,1],[7300,18,9,9,12,9,3,1]]
};
const clean=s=>String(s??'').replace(/&#x([0-9a-f]+);/gi,(_,n)=>{const x=parseInt(n,16);return x<=0x10ffff?String.fromCodePoint(x):' ';}).replace(/&#(\d+);/g,(_,n)=>Number(n)<=0x10ffff?String.fromCodePoint(Number(n)):' ').replace(/&nbsp;/gi,' ').replace(/[\u00a0\u202f]/g,' ').replace(/\[[^\]]*\]\([^)]*\)/g,'').replace(/\*\*|__/g,'').replace(/\r/g,'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function cents(value){
 const s=String(value).replace(/\s/g,'');if(!/^\d+(?:[.,]\d+)*$/.test(s))return null;
 const m=s.match(/[.,](\d{1,2})$/),n=m?Number(s.slice(0,m.index).replace(/[.,]/g,'')+'.'+m[1]):Number(s.replace(/[.,]/g,''));
 return Number.isSafeInteger(Math.round(n*100))?Math.round(n*100):null;
}
// Preserve cell boundaries while tolerating browser clipboard line breaks.
const amount='([0-9][0-9 .,]*?)\\s*usd';
function inputKind(raw){
 const text=clean(raw).replace(/[\u200b-\u200f\u2060\ufeff]/g,'');
 if(/(?:^|\n)\s*(?:#+\s*)?formulario\s+de\s+pedido\b/.test(text))return 'costs';
 if(/detalles\s+de\s+ingresos\s+del\s+estadio|construccion\s+en\s+progreso/.test(text))return 'stadium';
 return 'costs';
}
function parse(raw){
 if(inputKind(raw)==='stadium')return {valid:false,errors:['Es un reporte de Mi estadio, no un formulario de costes unitarios.']};
 const text=clean(raw).replace(/[\u200b-\u200f\u2060\ufeff]/g,'').replace(/[\u2028\u2029]/g,'\n').replace(/\u2212/g,'-');
 const rows={},errors=[];
 // When the entire page is pasted, only inspect the construction order.
 const heading=text.search(/formulario\s+de\s+pedido/);
 const form=heading>=0?text.slice(heading):text;
 const balanceStart=form.search(/asistencia\s+del\s+estadio\s+disponible|activos\s+del\s+equipo/);
 const body=balanceStart>=0?form.slice(0,balanceStart):form;
 const aliases=TYPES.flatMap(t=>t.aliases.map(a=>({a,t}))).sort((a,b)=>b.a.length-a.a.length);
 const patterns=aliases.map(({a})=>a.replace(/ /g,'\\s+')).join('|');
 const rowRe=new RegExp('(?:^|[\\n\\t|])[ \\t|]*(?:[-*]\\s*)?('+patterns+')(?=[\\s|(]|$)','g');
 const markers=[...body.matchAll(rowRe)];
 const found={};
 for(let i=0;i<markers.length;i++){
   const marker=markers[i],alias=marker[1].replace(/\s+/g,' '),type=aliases.find(x=>x.a===alias)?.t;
   if(!type)continue;
   const block=body.slice(marker.index+marker[0].length,markers[i+1]?.index??body.length);
   // Never borrow prices from the next row. A row must include its own count.
   const countMatch=block.match(/^[\s|:*]*(?:\(\s*([\d][\d .,\t]*)\s*\)|([\d][\d .,]*)(?=\s|[|()]|$))/);
   if(!countMatch)continue;
   const current=Number((countMatch[1]??countMatch[2]).replace(/[\s.,]/g,''));
   const tail=block.slice(countMatch[0].length);
   // Prefer the explicit parenthesized unit price. The trailing 0 USD is
   // the order total, never a unit price. Quantity cells may be blank or 0.
   const priced=tail.match(new RegExp('\\(\\s*'+amount+'\\s*\\)'));
   let price=priced?cents(priced[1]):null;
   if(!priced){
     const cells=tail.split(/[\t|\n]+/).map(x=>x.trim()).filter(Boolean);
     const first=cells.find(x=>/\busd\b/.test(x));
     const m=first?.match(new RegExp('^\\(?\\s*'+amount+'\\s*\\)?$'));
     if(m)price=cents(m[1]);
     else{
       const flat=tail.match(new RegExp('^[\\s|]*'+amount+'(?=\\s|[|)]|$)'));
       if(flat)price=cents(flat[1]);
     }
   }
   if(!Number.isSafeInteger(current)||current<0||current>1000000||!Number.isSafeInteger(price)||price<=0||price>1e10)continue;
   (found[type.id]??=[]).push({current,costCents:price});
 }
 for(const t of TYPES){
   const hits=found[t.id]||[],row=hits[0];
   if(!row)errors.push('Falta o es inválido: '+t.label);
   else if(hits.some(h=>h.current!==row.current||h.costCents!==row.costCents))errors.push('Datos contradictorios: '+t.label);
   else rows[t.id]=row;
 }
 function balance(label){
   const re=new RegExp('(?:^|[\\n\\t|])[ \\t|]*'+label.replace(/ /g,'\\s+')+'[\\s|:()?¿]*'+amount);
   const m=form.match(re);return m?cents(m[1]):null;
 }
 const aidCents=balance('asistencia del estadio disponible'),cashCents=balance('activos del equipo');
 if(aidCents===null)errors.push('Falta asistencia del estadio disponible.');
 if(cashCents===null)errors.push('Faltan activos del equipo.');
 return {valid:!errors.length,errors,rows,aidCents,cashCents};
}
// Ecuador has no verified division-by-division table. Use the club's own editable goal.
const COUNTRIES=['Ecuador',...Object.keys(REFERENCES),'Personalizado'];
function divisions(country){return country==='Ecuador'?Array.from({length:10},(_,i)=>i):(REFERENCES[country]||[]).map((_,i)=>i);}
function parseStadium(raw){
 const source=String(raw??''),text=clean(source).replace(/[\u200b-\u200f\u2060\ufeff]/g,'').replace(/[\u2028\u2029]/g,'\n');
 const heading=text.search(/detalles\s+de\s+ingresos\s+del\s+estadio/),errors=[],rows={},inventory={};
 if(heading<0)return {valid:false,errors:['Falta la sección Detalles de ingresos del estadio.']};
 const aliases=TYPES.flatMap(t=>t.aliases.map(a=>({a,t}))).sort((a,b)=>b.a.length-a.a.length);
 const pattern=aliases.map(x=>x.a.replace(/ /g,'\\s+')).join('|');
 function blocks(part){
   const re=new RegExp('(?:^|[\\n\\t|])[ \\t|]*('+pattern+')(?=[\\s|]|$)','g'),markers=[...part.matchAll(re)];
   return markers.map((m,i)=>({id:aliases.find(x=>x.a===m[1].replace(/\s+/g,' '))?.t.id,body:part.slice(m.index+m[0].length,markers[i+1]?.index??part.length)}));
 }
 const integer=s=>/^\d+(?:[ .,\u00a0]\d{3})*$/.test(s.trim())?Number(s.replace(/[ .,]/g,'')):null;
 for(const b of blocks(text.slice(0,heading))){
   const m=b.body.match(/^[\s|]*(\d+(?:[ .,]\d{3})*)(?=[\s|]|$)/);
   const n=m?integer(m[1]):null;
   if(n!==null&&Number.isSafeInteger(n)){if(inventory[b.id]!==undefined&&inventory[b.id]!==n)errors.push('Inventario contradictorio: '+b.id);else inventory[b.id]=n;}
 }
 const constructionIndex=text.search(/construccion\s+en\s+progreso/);
 const hasWorks=constructionIndex>=0;
 for(const b of blocks(text.slice(heading,hasWorks?constructionIndex:undefined))){
   // Currency and usage delimit the row, so dates and prose cannot become a price.
   const moneyMatches=[...b.body.matchAll(/(\d[\d .,]*?)\s*usd/g)];
   if(moneyMatches.length<2)continue;
   const pre=b.body.slice(0,moneyMatches[0].index);
   const usage=pre.match(/(\d+(?:[.,]\d+)?)\s*%[\s|]*$|(-|—|–)[\s|]*$/);
   if(!usage)continue;
   const prefix=pre.slice(0,usage.index).trim().replace(/^\|+|\|+$/g,'').trim();
   let cells=prefix.split(/[\t|\n]+| {2,}/).map(x=>x.trim()).filter(Boolean);
   if(cells.length!==3)cells=prefix.split(/\s+/).filter(Boolean);
   if(cells.length!==3)continue;
   const [units,capacity,visitors]=cells.map(integer),reported=usage[1]===undefined?null:Number(usage[1].replace(',','.'));
   const incomeCents=cents(moneyMatches[0][1]),maintenanceCents=cents(moneyMatches[1][1]);
   if([units,capacity,visitors,incomeCents,maintenanceCents].some(n=>!Number.isSafeInteger(n)||n<0)||visitors>capacity||(capacity===0&&visitors!==0)|| (capacity>0&&(!Number.isFinite(reported)||reported<0||reported>100||Math.abs(reported-100*visitors/capacity)>.11)))continue;
   const row={units,capacity,visitors,usage:capacity?100*visitors/capacity:null,incomeCents,maintenanceCents};
   if(rows[b.id]&&JSON.stringify(rows[b.id])!==JSON.stringify(row))errors.push('Ingresos contradictorios: '+b.id);else rows[b.id]=row;
 }
 for(const t of TYPES){
   if(inventory[t.id]===undefined)errors.push('Falta cantidad actual: '+t.label);
   if(t.id!=='clinic'&&!rows[t.id])errors.push('Faltan ingresos/ocupación: '+t.label);
   // Last match may precede completed works; planner checks comparability.
 }
 const projects=[];
 let aidCents=null,cashCents=null;
 if(hasWorks){
   const section=text.slice(constructionIndex),balanceAt=section.search(/asistencia\s+del\s+estadio\s+disponible|activos\s+del\s+equipo/);
   const worksText=balanceAt>=0?section.slice(0,balanceAt):section;
   for(const b of blocks(worksText)){
     const m=b.body.match(/^[\s|]*(\d+(?:[ .,]\d{3})*)[\s|]+(\d{4}-\d{2}-\d{2})[\s|]+(\d+(?:[ .,]\d{3})*)(?=[\s|]|$)/);
     if(!m){if(/^[\s|]*\d/.test(b.body))errors.push('Obra incompleta: '+b.id);continue;}
     const quantity=integer(m[1]),workers=integer(m[3]),date=m[2],parsedDate=new Date(date+'T00:00:00Z');
     if(!Number.isSafeInteger(quantity)||quantity<=0||quantity>1000000||!Number.isSafeInteger(workers)||workers<0||!Number.isFinite(+parsedDate)||parsedDate.toISOString().slice(0,10)!==date){errors.push('Obra inválida: '+b.id);continue;}
     projects.push({id:b.id,quantity,date,workers});
   }
   if(!projects.length&&!/fecha\s+de\s+finalizacion|no\s+(?:hay|tienes|existen)|ninguna\s+(?:obra|construccion)/.test(worksText))errors.push('No se pudo verificar la tabla de obras.');
   function balance(label){const m=section.match(new RegExp('(?:^|[\\n\\t|])[ \\t|]*'+label.replace(/ /g,'\\s+')+'[\\s|:()?¿]*'+amount));return m?cents(m[1]):null;}
   aidCents=balance('asistencia del estadio disponible');cashCents=balance('activos del equipo');
   if(aidCents===null||cashCents===null)errors.push('Faltan fondos actuales en Construcción en progreso.');
 }
 const match=source.match(/(?:[?&]|\\&)mid=(\d+)/i);
 return {valid:!errors.length,errors,inventory,rows,matchId:match?match[1]:null,hasWorks,projects:projects.sort((a,b)=>a.date.localeCompare(b.date)),aidCents,cashCents};
}
function committed(observation){
 const pending=Object.fromEntries(TYPES.map(t=>[t.id,0]));
 for(const p of observation?.projects||[])if(Object.hasOwn(pending,p.id))pending[p.id]+=p.quantity;
 return pending;
}
function combine(snapshot,observation){
 if(!snapshot?.valid)return null;
 if(!observation?.valid)return snapshot;
 return {...snapshot,rows:Object.fromEntries(TYPES.map(t=>[t.id,{...snapshot.rows[t.id],current:observation.inventory[t.id]}])),aidCents:observation.aidCents??snapshot.aidCents,cashCents:observation.cashCents??snapshot.cashCents};
}
function targets(country,division,custom){
 const ref=REFERENCES[country]?.[Number(division)],n=ref?ref[0]:Number(custom);
 if(!Number.isSafeInteger(n)||n<1||n>100000)throw Error('Capacidad objetivo entre 1 y 100.000.');
 const parts=[.75,.23,.02].map(p=>n*p),s=parts.map(Math.floor),order=[0,1,2].sort((a,b)=>(parts[b]-s[b])-(parts[a]-s[a])||a-b),remaining=n-s.reduce((a,b)=>a+b,0);
 for(let i=0;i<remaining;i++)s[order[i]]++;
 const result={stands:s[0],seats:s[1],vip:s[2]},keys=['hotdog','shop','bar','fast','restaurant','hotel','clinic'];
 if(ref)keys.forEach((k,i)=>result[k]=ref[i+1]);
 else for(const t of TYPES.slice(3))result[t.id]=t.id==='clinic'?1:Math.ceil(t.demand.reduce((v,p,i)=>v+p*s[i],0)/t.capacity);
 return result;
}
function capacity(rows){return ['stands','seats','vip'].reduce((n,k)=>n+(typeof rows[k]==='number'?rows[k]:rows[k]?.current||0),0);}
function estimate(counts,demand,matches){
 const fans=[.75,.23,.02].map((p,i)=>Math.min(counts[TYPES[i].id],demand*p));
 let revenue=0,maintenance=0;
 for(const [i,t] of TYPES.entries()){
   const units=counts[t.id]||0;maintenance+=units*t.maintenance;
   if(i<3)revenue+=fans[i]*t.rate;
   else if(t.demand)revenue+=Math.min(units*t.capacity,t.demand.reduce((v,p,j)=>v+p*fans[j],0))*t.rate;
 }
 return {attendance:fans.reduce((a,b)=>a+b,0),revenue,maintenance,weekly:revenue*matches-maintenance};
}
function recommend(snapshot,target,options={}){
 if(!snapshot?.valid)throw Error('Importa un formulario completo.');
 const cap=Math.round(Number(options.budget??250000)*100),own=Math.round(Number(options.ownLimit??0)*100);
 if(!Number.isSafeInteger(cap)||cap<0||!Number.isSafeInteger(own)||own<0)throw Error('Presupuesto inválido.');
 const budget=Math.min(cap,snapshot.aidCents+(options.allowOwn?Math.min(own,snapshot.cashCents):0));
 const pending=committed(options.observation);
 const rows=TYPES.map(t=>{const x=snapshot.rows[t.id],goal=options.minimumAll&&t.capacity?Math.max(1,target[t.id]):target[t.id],inProgress=pending[t.id],committed=x.current+inProgress;if(!Number.isSafeInteger(goal)||goal<0)throw Error('Objetivo inválido: '+t.label);return {...t,...x,goal,inProgress,committed,deficit:Math.max(0,goal-committed),add:0};});
 const totalNeed=rows.reduce((v,r)=>v+r.deficit*r.costCents,0);
 const obs=options.observation?.valid?options.observation:null;
 const matches=Math.max(0,Math.min(7,Number(options.matches??1)||0));
 // The last game is a lower bound on demand, not an exact forecast. Limit each
 // stage; unsaturated facilities are not enlarged. Never infer clinic demand.
 for(const r of rows){
   const m=obs?.rows[r.id],fresh=m&&m.units===r.current;
   r.usage=fresh?m.usage:null;
   r.observed=Boolean(fresh&&m.capacity>0);
   if(!obs){r.step=r.deficit;continue;}
   if(options.minimumAll&&r.committed===0&&(r.capacity||r.id==='clinic')){r.step=Math.min(r.deficit,1);r.reason='Instalación inicial de prueba';continue;}
   if(r.id==='clinic'){r.step=0;continue;}
   if(fresh&&m.capacity>0){
     const full=m.visitors===m.capacity,near=m.usage>=90;
     r.step=full?Math.min(r.deficit,Math.max(0,Math.max(1,Math.ceil(r.current*(r.capacity ? .5 : .20)))-r.inProgress)):near?Math.min(r.deficit,Math.max(0,Math.max(1,Math.ceil(r.current*.05))-r.inProgress)):0;
     // Near-full is advisory for seats; only expand proven saturated services.
     if(r.capacity&&!full)r.step=0;
     r.reason=full?'Saturado (100%)':near?'Cerca del límite':'Capacidad disponible';
   }else if(fresh&&r.committed===0&&r.id==='vip'){
     const seatsFull=['stands','seats'].some(id=>obs.rows[id]?.usage===100);
     r.step=seatsFull?Math.min(r.deficit,Math.max(1,Math.round(capacity(obs.inventory)*.02))):0;
     r.reason='Sin uso medido: prueba para equilibrar el 2% VIP';
   }else if(fresh&&r.committed===0&&r.id==='restaurant'){
     const seatsFull=['stands','seats'].some(id=>obs.rows[id]?.usage===100);
     r.step=seatsFull&&matches*r.rate*r.capacity>r.maintenance?Math.min(r.deficit,1):0;
     r.reason='Sin uso medido: prueba de una unidad, no demanda confirmada';
   }else{r.step=0;r.reason='Sin ocupación comparable';}
 }
 const stageNeed=rows.reduce((v,r)=>v+r.step*r.costCents,0),costAt=f=>rows.reduce((v,r)=>v+Math.floor(r.step*f+1e-9)*r.costCents,0);
 // Equal proportional progress through remaining deficits, then limited rounding.
 let lo=0,hi=1;if(stageNeed<=budget)lo=1;else for(let i=0;i<48;i++){const mid=(lo+hi)/2;if(costAt(mid)<=budget)lo=mid;else hi=mid;}
 for(const r of rows)r.add=Math.min(r.step,Math.floor(r.step*lo+1e-9));
 let spent=rows.reduce((v,r)=>v+r.add*r.costCents,0);
 for(const r of rows)r.limit=Math.min(r.step,r.add+Math.max(1,Math.ceil(r.step*.05)));
 while(true){
   const candidates=rows.filter(r=>r.add<r.limit&&r.costCents<=budget-spent);
   if(!candidates.length)break;
   candidates.sort((a,b)=>(a.add+1)/a.step-(b.add+1)/b.step||a.priority-b.priority||a.costCents-b.costCents);
   const r=candidates[0];r.add++;spent+=r.costCents;
 }
 const current=Object.fromEntries(rows.map(r=>[r.id,r.current])),already=Object.fromEntries(rows.map(r=>[r.id,r.committed])),future=Object.fromEntries(rows.map(r=>[r.id,r.committed+r.add]));
 const usedAid=Math.min(spent,snapshot.aidCents),ownUsed=spent-usedAid,demand=capacity(target);
 return {rows:rows.map(r=>({...r,cost:r.add*r.costCents,final:r.committed+r.add})),budget,spent,usedAid,ownUsed,aidRemaining:snapshot.aidCents-usedAid,cashRemaining:snapshot.cashCents-ownUsed,unspent:budget-spent,totalNeed,stage:lo,currentCapacity:capacity(current),committedCapacity:capacity(already),futureCapacity:capacity(future),targetCapacity:demand,before:estimate(already,demand,matches),after:estimate(future,demand,matches),matches,demandBased:!!obs,complete:rows.every(r=>r.add===r.deficit)};
}
return {TYPES,REFERENCES,COUNTRIES,divisions,parse,parseStadium,inputKind,committed,combine,targets,recommend,estimate,capacity};
});