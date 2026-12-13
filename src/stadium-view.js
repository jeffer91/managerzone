(()=>{
'use strict';
const E=window.MZStadiumEngine,KEY='mz_tactical_lab_stadium_v1';
if(!E)throw Error('Motor de estadio no disponible');
const defaults={country:'Personalizado',division:6,custom:7500,budget:250000,allowOwn:false,ownLimit:0,matches:1};
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=c=>Number.isFinite(c)?new Intl.NumberFormat('es-EC',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:2}).format(c/100):'—',count=n=>Number(n).toLocaleString('es-EC');
function read(){try{return JSON.parse(localStorage.getItem(KEY)||'null')||{}}catch{return {}}}
let saved=read(),settings={...defaults,...saved.settings},snapshot=saved.snapshot?.valid?saved.snapshot:null,history=Array.isArray(saved.history)?saved.history:[],draft='',notice='',error=false;
if(!['Personalizado',...Object.keys(E.REFERENCES)].includes(settings.country))settings.country='Personalizado';
function persist(){try{localStorage.setItem(KEY,JSON.stringify({settings,snapshot,history}));}catch{notice='No se pudo guardar localmente; datos disponibles en esta sesión.';error=true;}}
function option(value,label,selected){return '<option value="'+esc(value)+'"'+(String(value)===String(selected)?' selected':'')+'>'+esc(label)+'</option>';}
function field(id,label,value,attrs=''){return '<label>'+label+'<input id="'+id+'" type="number" value="'+esc(value)+'" '+attrs+'></label>';}
function metric(label,value,detail){return '<div class="st-metric"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong><small>'+esc(detail)+'</small></div>';}
function lines(values){return values.map(([k,v])=>'<div class="st-line"><span>'+esc(k)+'</span><b>'+money(v)+'</b></div>').join('');}
function panel(){
 let target,plan;try{target=E.targets(settings.country,settings.division,settings.custom);if(snapshot)plan=E.recommend(snapshot,target,settings);}catch(e){return '<div class="st-error">'+esc(e.message)+'</div>';}
 const targetText=count(E.capacity(target))+' espectadores';
 if(!plan)return '<article class="panel"><h3>Objetivo: '+targetText+'</h3><p class="help">Importa el formulario para calcular el siguiente proyecto.</p></article>';
 const rows=plan.rows.map(r=>{const actual=r.goal?Math.min(100,100*r.current/r.goal):100,added=r.goal?Math.min(100-actual,100*r.add/r.goal):0;return '<tr><td><b>'+esc(r.label)+'</b><div class="st-track"><i style="width:'+actual+'%"></i><em style="width:'+added+'%"></em></div></td><td>'+count(r.current)+'</td><td>'+count(r.goal)+'</td><td class="'+(r.add?'st-positive':'')+'">'+(r.add?'+'+count(r.add):'—')+'</td><td>'+count(r.final)+'</td><td>'+money(r.costCents)+'</td><td>'+money(r.cost)+'</td></tr>';}).join('');
 const active=plan.rows.filter(r=>r.add>0),summary=plan.complete?'El proyecto alcanza todos los objetivos pendientes.':!active.length?'No hay obras que encajen con el presupuesto disponible.':'Avance repartido entre '+active.length+' categorías, sin superar objetivos ni presupuesto.';
 const gain=plan.after.weekly-plan.before.weekly,roi=gain>0?count(Math.ceil(plan.spent/100/gain))+' semanas':'No estimable';
 return '<div class="st-metrics">'+metric('Capacidad actual',count(plan.currentCapacity),'Objetivo: '+targetText)+metric('Capacidad proyectada',count(plan.futureCapacity),'Sin demoliciones')+metric('Asistencia disponible',money(snapshot.aidCents),'Solo para construcción')+metric('Activos del equipo',money(snapshot.cashCents),'Último formulario importado')+'</div>'+
 '<article class="panel st-plan"><div class="panel-head"><div><span class="eyebrow">SIGUIENTE PROYECTO</span><h3>Construcción equilibrada</h3></div><strong class="st-total">'+money(plan.spent)+'</strong></div><p class="help">'+esc(summary)+'</p><div class="table-wrap"><table class="st-table"><thead><tr><th>Tipo / progreso</th><th>Actual</th><th>Objetivo</th><th>Construir</th><th>Resultado</th><th>Coste unidad</th><th>Inversión</th></tr></thead><tbody>'+rows+'</tbody></table></div><div class="st-legend"><span>Actual</span><span>Propuesta</span> · No se demuelen excesos.</div><div class="st-actions"><button id="st-copy" class="ghost-btn" '+(!active.length?'disabled':'')+'>Copiar cantidades para ManagerZone</button></div></article>'+
 '<div class="st-two"><article class="panel"><span class="eyebrow">PRESUPUESTO</span><h3>Financiación de la obra</h3>'+lines([['Presupuesto efectivo',plan.budget],['Asistencia utilizada',plan.usedAid],['Dinero propio utilizado',plan.ownUsed],['Asistencia restante',plan.aidRemaining],['Dinero del club restante',plan.cashRemaining],['Presupuesto no utilizado',plan.unspent],['Inversión pendiente total',plan.totalNeed-plan.spent]])+'<p class="help">Simulación: no solicita contratos ni descuenta fondos reales. Comprueba cargos adicionales y obras en curso en ManagerZone.</p></article>'+
 '<article class="panel"><span class="eyebrow">RENTABILIDAD ESTIMADA</span><h3>Impacto económico</h3>'+lines([['Ingreso por partido · actual',plan.before.revenue*100],['Ingreso por partido · proyectado',plan.after.revenue*100],['Mantenimiento semanal · actual',plan.before.maintenance*100],['Mantenimiento semanal · proyectado',plan.after.maintenance*100],['Cambio neto semanal',gain*100]])+'<div class="st-line"><span>Recuperación inversión total</span><b>'+esc(roi)+'</b></div><p class="help">Escenario de demanda según capacidad objetivo, '+plan.matches+' partido(s) de liga local por semana. Tarifas y mantenimiento de la guía y del ejemplo importado anteriormente; no son ingresos confirmados. Clínica sin ingreso directo estimado.</p></article></div>';
}
function historyHtml(){if(!history.length)return '';return '<article class="panel"><div class="panel-head"><h3>Historial de formularios</h3><button id="st-clear-history" class="text-btn">Borrar historial</button></div>'+history.slice(0,5).map(h=>'<div class="st-line"><span>'+esc(new Date(h.date).toLocaleString('es-EC'))+' · '+count(E.capacity(h.snapshot.rows))+' espectadores</span><b>'+money(h.snapshot.aidCents)+'</b></div>').join('')+'</article>';}
function render(){
 const v=$('view-stadium');if(!v)return;const divisions=E.REFERENCES[settings.country]||[];
 v.innerHTML='<div class="st-module"><article class="panel"><div class="panel-head"><div><span class="eyebrow">ESTADIO IDEAL</span><h3>Configurar proyecto</h3></div></div><div class="st-settings"><label>País<select id="st-country">'+['Personalizado',...Object.keys(E.REFERENCES)].map(c=>option(c,c==='Personalizado'?'Otro país / personalizado':c,settings.country)).join('')+'</select></label><label>División<select id="st-division" '+(!divisions.length?'disabled':'')+'>'+(!divisions.length?option('','Capacidad manual',''):divisions.map((_,i)=>option(i,i===0?'Primera División':'División '+i,settings.division)).join(''))+'</select></label>'+
 (!divisions.length?field('st-custom','Capacidad objetivo',settings.custom,'min="1" max="100000" step="50"'):'')+field('st-budget','Máximo por proyecto (USD)',settings.budget,'min="0" step="1000"')+field('st-matches','Liga local por semana',settings.matches,'min="0" max="7" step="1"')+
 '<label class="st-check"><input type="checkbox" id="st-own" '+(settings.allowOwn?'checked':'')+'>Permitir usar dinero propio</label>'+(settings.allowOwn?field('st-own-limit','Máximo dinero propio (USD)',settings.ownLimit,'min="0" step="1000"'):'')+'</div><p class="help">75% gradas · 23% asientos · 2% VIP. España y Argentina: guía comunitaria histórica. Otros países: capacidad manual. Límite inicial de 250.000 USD configurable; no se obliga a gastar un mínimo.</p></article>'+
 '<article class="panel"><div class="panel-head"><div><span class="eyebrow">DATOS REALES</span><h3>Formulario de pedido de ManagerZone</h3></div><button class="text-btn" id="st-example">Usar ejemplo</button></div><textarea id="st-input" spellcheck="false" placeholder="Pega el Formulario de pedido completo (capacidades, costes, asistencia y activos)...">'+esc(draft)+'</textarea><div class="st-actions"><button id="st-analyze" class="primary-btn">Analizar estadio</button><button id="st-clear-input" class="ghost-btn">Limpiar texto</button><span id="st-message" role="status" class="'+(error?'st-error':'st-positive')+'">'+esc(notice)+'</span></div></article><div id="st-results">'+panel()+'</div>'+historyHtml()+'</div>';wire();
}
function capture(){draft=$('st-input')?.value||'';}
function refresh(){capture();persist();render();}
function analyze(){
 capture();const data=E.parse(draft);
 if(!data.valid){error=true;notice='No se actualizó el último formulario válido. '+data.errors.join(' · ');$('st-message').textContent=notice;$('st-message').className='st-error';return;}
 snapshot=data;if(!history.length||JSON.stringify(history[0].snapshot)!==JSON.stringify(data))history.unshift({date:Date.now(),snapshot:data});
 history=history.slice(0,20);notice='Formulario validado: 10 categorías. Recomendación actualizada.';error=false;persist();render();
}
function wire(){
 $('st-country').addEventListener('change',e=>{settings.country=e.target.value;const list=E.REFERENCES[settings.country];if(list)settings.division=Math.min(Math.max(0,Number(settings.division)||0),list.length-1);refresh();});
 $('st-division').addEventListener('change',e=>{settings.division=Number(e.target.value);refresh();});
 for(const [id,key,min,max] of [['st-custom','custom',1,100000],['st-budget','budget',0,1e12],['st-own-limit','ownLimit',0,1e12],['st-matches','matches',0,7]])$(id)?.addEventListener('change',e=>{const v=e.target.valueAsNumber;if(Number.isFinite(v))settings[key]=Math.min(max,Math.max(min,Math.round(v)));refresh();});
 $('st-own').addEventListener('change',e=>{settings.allowOwn=e.target.checked;refresh();});
 $('st-input').addEventListener('input',capture);$('st-analyze').addEventListener('click',analyze);
 $('st-example').addEventListener('click',()=>{$('st-input').value=EXAMPLE;analyze();});
 $('st-clear-input').addEventListener('click',()=>{draft='';$('st-input').value='';notice='';$('st-message').textContent='';});
 $('st-clear-history')?.addEventListener('click',()=>{if(confirm('¿Borrar historial de estadio? Se conserva el último formulario.')){history=[];refresh();}});
 $('st-copy')?.addEventListener('click',async()=>{try{const p=E.recommend(snapshot,E.targets(settings.country,settings.division,settings.custom),settings);await navigator.clipboard.writeText(p.rows.filter(r=>r.add).map(r=>r.label+': +'+r.add).join('\n'));$('st-message').textContent='Cantidades copiadas.';}catch{$('st-message').textContent='No se pudo copiar. Usa las cantidades de la tabla.';}});
}
const EXAMPLE='Gradas (4000) (13.47 USD)\nAsientos (1000) (40.41 USD)\nPlazas VIP (0) (202.06 USD)\nRestaurante (0) (53 883.66 USD)\nPuesto de perritos calientes (3) (2 694.18 USD)\nComida rápida (1) (40 412.75 USD)\nBar (1) (40 412.75 USD)\nTienda del club (1) (6 735.46 USD)\nClínica (0) (33 677.29 USD)\nHotel (0) (114 502.79 USD)\nAsistencia del estadio disponible 740 900 USD\nActivos del equipo 1 099 962 USD';
registerView('stadium',['Estadio','Amplía capacidad e instalaciones de forma equilibrada, usando primero la asistencia.'],render);
registerResetHandler(()=>{settings={...defaults};snapshot=null;history=[];draft='';notice='';error=false;localStorage.removeItem(KEY);});
window.MZStadium={render,snapshot:()=>snapshot,plan:()=>snapshot?E.recommend(snapshot,E.targets(settings.country,settings.division,settings.custom),settings):null};
})();