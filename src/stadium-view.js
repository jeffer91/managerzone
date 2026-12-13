(()=>{
'use strict';
const E=window.MZStadiumEngine,KEY='mz_tactical_lab_stadium_v1';
if(!E)throw Error('Motor de estadio no disponible');
const defaults={country:'Ecuador',division:7,custom:7500,budget:250000,allowOwn:false,ownLimit:0,matches:1};
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=c=>Number.isFinite(c)?new Intl.NumberFormat('es-EC',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:2}).format(c/100):'—',count=n=>Number(n).toLocaleString('es-EC');
function read(){try{return JSON.parse(localStorage.getItem(KEY)||'null')||{}}catch{return {}}}
let saved=read(),settings={...defaults,...saved.settings},snapshot=saved.snapshot?.valid?saved.snapshot:null,history=Array.isArray(saved.history)?saved.history:[],draft='',stadiumDraft='',observation=saved.observation?.valid?saved.observation:null,notice='',error=false;
if(!saved.schema2){settings.country='Ecuador';settings.division=7;settings.custom=7500;}
if(!E.COUNTRIES.includes(settings.country))settings.country='Ecuador';
function persist(){try{localStorage.setItem(KEY,JSON.stringify({schema2:true,settings,snapshot,history,observation}));}catch{notice='No se pudo guardar localmente; datos disponibles en esta sesión.';error=true;}}
function option(value,label,selected){return '<option value="'+esc(value)+'"'+(String(value)===String(selected)?' selected':'')+'>'+esc(label)+'</option>';}
function field(id,label,value,attrs=''){return '<label>'+label+'<input id="'+id+'" type="number" value="'+esc(value)+'" '+attrs+'></label>';}
function metric(label,value,detail){return '<div class="st-metric"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong><small>'+esc(detail)+'</small></div>';}
function lines(values){return values.map(([k,v])=>'<div class="st-line"><span>'+esc(k)+'</span><b>'+money(v)+'</b></div>').join('');}
const PAGES=['Construcción','Mi estadio','Economía','Configuración'];
const ORDER=['stands','seats','vip','restaurant','hotdog','fast','bar','shop','clinic','hotel'];
let page=0;
const ordered=rows=>rows.slice().sort((a,b)=>ORDER.indexOf(a.id)-ORDER.indexOf(b.id));
function getPlan(){if(!snapshot)return null;const data=observation?{...snapshot,rows:Object.fromEntries(Object.entries(snapshot.rows).map(([id,r])=>[id,{...r,current:observation.inventory[id]}]))}:snapshot;return E.recommend(data,E.targets(settings.country,settings.division,settings.custom),{...settings,observation});}
function tabBar(){
 const target=E.targets(settings.country,settings.division,settings.custom);
 const label=settings.country==='Personalizado'?'Capacidad manual':settings.country+' · '+(Number(settings.division)===0?'Primera División':'División '+settings.division);
 return '<div class="st-toolbar"><div class="st-tabs" role="group" aria-label="Páginas de estadio">'+PAGES.map((name,i)=>'<button type="button" id="st-tab-'+i+'" class="st-tab'+(page===i?' active':'')+'" aria-pressed="'+(page===i)+'">'+esc(name)+'</button>').join('')+'</div><small>'+esc(label)+' · '+count(E.capacity(target))+' espectadores</small></div>';
}
function footer(){return '<div class="st-pagination"><button id="st-prev" class="ghost-btn" '+(page===0?'disabled':'')+'>← Anterior</button><span>Página '+(page+1)+' de '+PAGES.length+'</span><button id="st-next" class="ghost-btn" '+(page===PAGES.length-1?'disabled':'')+'>Siguiente →</button></div>';}
function empty(){return '<article class="panel st-empty"><h3>Importa tu estadio</h3><p class="help">Pega Mi estadio y sus ingresos. Para calcular costes y fondos, importa también el formulario de pedido al menos una vez.</p><button id="st-import-go" class="primary-btn">Cargar formulario</button></article>';}
function panel(){
 let plan;try{plan=getPlan();}catch(e){return '<article class="panel st-error">'+esc(e.message)+'</article>';}
 if(!plan)return empty();
 const active=ordered(plan.rows).filter(r=>r.add>0),hasObservation=!!observation;
 if(page===0){
   const rows=active.map(r=>'<tr data-build-id="'+r.id+'"><td>'+esc(r.label)+'</td><td class="st-quantity">+'+count(r.add)+'</td></tr>').join('');
   return '<article class="panel st-order"><div class="st-order-top"><div><span class="eyebrow">'+(hasObservation?'ORDEN SEGÚN OCUPACIÓN':'ORDEN PROVISIONAL · SIN OCUPACIÓN')+'</span><h3>Debes construir</h3></div><div class="st-order-total"><small>Inversión total</small><strong>'+money(plan.spent)+'</strong></div></div>'+
   (active.length?'<div class="table-wrap"><table class="st-table st-build-table"><thead><tr><th>Tipo</th><th>Cantidad a construir</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<p class="st-empty-message">'+(plan.complete?'Estadio objetivo alcanzado. No construyas nada.':'No hay ampliaciones justificadas por los datos y el presupuesto.')+'</p>')+
   '<div class="st-order-summary"><div><small>Dinero propio</small><b>'+money(plan.ownUsed)+'</b></div><div><small>Asistencia restante</small><b>'+money(plan.aidRemaining)+'</b></div><div><small>Capacidad resultante</small><b>'+count(plan.futureCapacity)+'</b></div></div>'+
   '<div class="st-actions"><button id="st-copy" class="primary-btn" '+(!active.length?'disabled':'')+'>Copiar orden de construcción</button><button id="st-import-go" class="ghost-btn">Actualizar formulario</button></div><p class="help st-note">'+(hasObservation?'Basado en el último partido importado. La asistencia y los costes provienen del último formulario de pedido.':'Importa Mi estadio para ajustar la orden a la demanda real.')+' Comprueba fondos y obras en curso antes de contratar.</p></article>';
 }
 if(page===1){
   const rows=ordered(plan.rows).map(r=>{const actual=r.goal?Math.min(100,100*r.current/r.goal):100,added=r.goal?Math.min(100-actual,100*r.add/r.goal):0;return '<tr><td><b>'+esc(r.label)+'</b><div class="st-track"><i style="width:'+actual+'%"></i><em style="width:'+added+'%"></em></div></td><td>'+count(r.current)+'</td><td>'+count(r.goal)+'</td><td>'+count(r.final)+'</td><td>'+ (r.usage==null?'—':r.usage.toFixed(1)+' %')+'</td></tr>';}).join('');
   return '<article class="panel"><div class="panel-head"><h3>Capacidad e instalaciones</h3><strong class="st-total">'+count(plan.currentCapacity)+' / '+count(plan.targetCapacity)+'</strong></div><div class="table-wrap"><table class="st-table"><thead><tr><th>Tipo / progreso</th><th>Actual</th><th>Objetivo</th><th>Proyectado</th><th>Uso real</th></tr></thead><tbody>'+rows+'</tbody></table></div><div class="st-legend"><span>Actual</span><span>Propuesta</span> · No se demuelen excesos.</div></article>';
 }
 const actual=observation?Object.values(observation.rows):[],actualHtml=actual.length?'<article class="panel"><h3>Último partido real</h3>'+lines([['Ingresos observados',actual.reduce((s,r)=>s+r.incomeCents,0)],['Mantenimiento observado (sin clínica)',actual.reduce((s,r)=>s+r.maintenanceCents,0)]])+'</article>':'',gain=plan.after.weekly-plan.before.weekly,roi=gain>0?count(Math.ceil(plan.spent/100/gain))+' semanas':'No estimable';
 return actualHtml+'<div class="st-two"><article class="panel"><span class="eyebrow">PRESUPUESTO</span><h3>Financiación de la obra</h3>'+lines([['Asistencia disponible',snapshot.aidCents],['Activos del equipo',snapshot.cashCents],['Presupuesto efectivo',plan.budget],['Inversión total',plan.spent],['Asistencia utilizada',plan.usedAid],['Dinero propio utilizado',plan.ownUsed],['Asistencia restante',plan.aidRemaining],['Dinero del club restante',plan.cashRemaining],['Presupuesto no utilizado',plan.unspent],['Inversión pendiente total',plan.totalNeed-plan.spent]])+'<p class="help">Simulación sin movimientos reales de fondos.</p></article>'+
 '<article class="panel"><span class="eyebrow">RENTABILIDAD ESTIMADA</span><h3>Impacto económico</h3>'+lines([['Ingreso por partido · actual',plan.before.revenue*100],['Ingreso por partido · proyectado',plan.after.revenue*100],['Mantenimiento semanal · actual',plan.before.maintenance*100],['Mantenimiento semanal · proyectado',plan.after.maintenance*100],['Cambio neto semanal',gain*100]])+'<div class="st-line"><span>Recuperación inversión total</span><b>'+esc(roi)+'</b></div><p class="help">Escenario de '+plan.matches+' partido(s) de liga local por semana. Tarifas de referencia históricas, no ingresos confirmados. Clínica sin ingreso directo estimado.</p></article></div>';
}
function historyHtml(){if(!history.length)return '';return '<article class="panel"><div class="panel-head"><h3>Historial de formularios</h3><button id="st-clear-history" class="text-btn">Borrar historial</button></div>'+history.slice(0,5).map(h=>'<div class="st-line"><span>'+esc(new Date(h.date).toLocaleString('es-EC'))+' · '+count(E.capacity(h.snapshot.rows))+' espectadores</span><b>'+money(h.snapshot.aidCents)+'</b></div>').join('')+'</article>';}
function configHtml(){
 const divisions=E.divisions(settings.country);
 return '<article class="panel"><div class="panel-head"><div><span class="eyebrow">ESTADIO IDEAL</span><h3>Configurar proyecto</h3></div></div><div class="st-settings"><label>País<select id="st-country">'+E.COUNTRIES.map(c=>option(c,c==='Personalizado'?'Otro país / personalizado':c,settings.country)).join('')+'</select></label><label>División<select id="st-division" '+(!divisions.length?'disabled':'')+'>'+(!divisions.length?option('','Capacidad manual',''):divisions.map(i=>option(i,i===0?'Primera División':'División '+i,settings.division)).join(''))+'</select></label>'+
 (!E.REFERENCES[settings.country]?field('st-custom','Capacidad objetivo',settings.custom,'min="1" max="100000" step="50"'):'')+field('st-budget','Máximo por proyecto (USD)',settings.budget,'min="0" step="1000"')+field('st-matches','Liga local por semana',settings.matches,'min="0" max="7" step="1"')+
 '<label class="st-check"><input type="checkbox" id="st-own" '+(settings.allowOwn?'checked':'')+'>Permitir usar dinero propio</label>'+(settings.allowOwn?field('st-own-limit','Máximo dinero propio (USD)',settings.ownLimit,'min="0" step="1000"'):'')+'</div><p class="help">75% gradas · 23% asientos · 2% VIP. Ecuador: objetivo editable de tu club (7.500 inicial); no hay tabla verificada por división. España y Argentina: guía histórica. Límite inicial de 250.000 USD configurable; no se obliga a gastar un mínimo.</p></article>'+
 '<article class="panel"><div class="panel-head"><div><span class="eyebrow">OCUPACIÓN REAL</span><h3>Mi estadio + Detalles de ingresos</h3></div></div><textarea id="st-observation" spellcheck="false" placeholder="Pega Instalaciones, Capacidad y Detalles de ingresos del estadio...">'+esc(stadiumDraft)+'</textarea><div class="st-actions"><button id="st-observe" class="primary-btn">Analizar ocupación</button><small class="help">'+(observation?'Último partido guardado.':'Sin partido importado.')+'</small></div></article><article class="panel"><div class="panel-head"><div><span class="eyebrow">COSTES Y FONDOS</span><h3>Formulario de pedido de ManagerZone</h3></div><button class="text-btn" id="st-example">Usar ejemplo</button></div><textarea id="st-input" spellcheck="false" placeholder="Pega el Formulario de pedido completo (capacidades, costes, asistencia y activos)...">'+esc(draft)+'</textarea><div class="st-actions"><button id="st-analyze" class="primary-btn">Analizar estadio</button><button id="st-clear-input" class="ghost-btn">Limpiar texto</button></div></article>'+historyHtml();
}
function capture(){if($('st-input'))draft=$('st-input').value;if($('st-observation'))stadiumDraft=$('st-observation').value;}
function render(){
 const v=$('view-stadium');if(!v)return;
 v.innerHTML='<div class="st-module st-compact">'+tabBar()+'<div id="st-message" role="status" class="st-status '+(error?'st-error':'st-positive')+'">'+esc(notice)+'</div><div class="st-page">'+(page===3?configHtml():panel())+'</div>'+footer()+'</div>';
 wire();
}
function open(){page=0;render();}
function go(next){capture();page=Math.max(0,Math.min(PAGES.length-1,next));render();}
function refresh(){capture();persist();render();}
function analyze(){
 capture();const data=E.parse(draft);
 if(!data.valid){error=true;notice='No se actualizó el último formulario válido. '+data.errors.join(' · ');$('st-message').textContent=notice;$('st-message').className='st-error';return;}
 if(observation&&Object.entries(data.rows).some(([id,r])=>r.current!==observation.inventory[id]))observation=null;
 snapshot=data;if(!history.length||JSON.stringify(history[0].snapshot)!==JSON.stringify(data))history.unshift({date:Date.now(),snapshot:data});
 history=history.slice(0,20);notice='Formulario validado. Orden de construcción actualizada.';error=false;persist();page=0;render();
}
function analyzeObservation(){
 capture();const data=E.parseStadium(stadiumDraft);
 if(!data.valid){notice=data.errors.join(' · ');error=true;$('st-message').textContent=notice;$('st-message').className='st-error';return;}
 observation=data;notice=snapshot?'Ocupación actualizada. Orden recalculada con los últimos costes guardados.':'Ocupación guardada. Importa el formulario de pedido para calcular el coste.';
 error=false;persist();page=snapshot?0:3;render();
}
function wire(){
 $('st-observation')?.addEventListener('input',capture);
 $('st-observe')?.addEventListener('click',analyzeObservation);
 PAGES.forEach((_,i)=>$('st-tab-'+i)?.addEventListener('click',()=>go(i)));
 $('st-prev')?.addEventListener('click',()=>go(page-1));
 $('st-next')?.addEventListener('click',()=>go(page+1));
 $('st-import-go')?.addEventListener('click',()=>go(3));
 $('st-country')?.addEventListener('change',e=>{settings.country=e.target.value;const list=E.divisions(settings.country);if(settings.country==='Ecuador')settings.division=7;else if(list.length)settings.division=Math.min(Math.max(0,Number(settings.division)||0),list.length-1);refresh();});
 $('st-division')?.addEventListener('change',e=>{settings.division=Number(e.target.value);refresh();});
 for(const [id,key,min,max] of [['st-custom','custom',1,100000],['st-budget','budget',0,1e12],['st-own-limit','ownLimit',0,1e12],['st-matches','matches',0,7]])$(id)?.addEventListener('change',e=>{const v=e.target.valueAsNumber;if(Number.isFinite(v))settings[key]=Math.min(max,Math.max(min,Math.round(v)));refresh();});
 $('st-own')?.addEventListener('change',e=>{settings.allowOwn=e.target.checked;refresh();});
 $('st-input')?.addEventListener('input',capture);$('st-analyze')?.addEventListener('click',analyze);
 $('st-example')?.addEventListener('click',()=>{$('st-input').value=EXAMPLE;analyze();});
 $('st-clear-input')?.addEventListener('click',()=>{draft='';$('st-input').value='';notice='';$('st-message').textContent='';});
 $('st-clear-history')?.addEventListener('click',()=>{if(confirm('¿Borrar historial de estadio? Se conserva el último formulario.')){history=[];refresh();}});
 $('st-copy')?.addEventListener('click',async()=>{try{const p=getPlan();await navigator.clipboard.writeText(ordered(p.rows).filter(r=>r.add>0).map(r=>r.label+': '+r.add).join('\n'));$('st-message').textContent='Cantidades copiadas.';}catch{$('st-message').textContent='No se pudo copiar. Usa las cantidades de la tabla.';}});
}
const EXAMPLE='Gradas (4000) (13.47 USD)\nAsientos (1000) (40.41 USD)\nPlazas VIP (0) (202.06 USD)\nRestaurante (0) (53 883.66 USD)\nPuesto de perritos calientes (3) (2 694.18 USD)\nComida rápida (1) (40 412.75 USD)\nBar (1) (40 412.75 USD)\nTienda del club (1) (6 735.46 USD)\nClínica (0) (33 677.29 USD)\nHotel (0) (114 502.79 USD)\nAsistencia del estadio disponible 740 900 USD\nActivos del equipo 1 099 962 USD';
registerView('stadium',['Estadio','Amplía capacidad e instalaciones de forma equilibrada, usando primero la asistencia.'],open);
registerResetHandler(()=>{settings={...defaults};snapshot=null;history=[];draft='';stadiumDraft='';observation=null;notice='';error=false;page=0;localStorage.removeItem(KEY);});
window.MZStadium={render:open,snapshot:()=>snapshot,observation:()=>observation,plan:getPlan};
})();