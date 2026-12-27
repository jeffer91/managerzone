(()=>{
'use strict';
const E=window.MZStadiumEngine,KEY='mz_tactical_lab_stadium_v1';
const defaults={country:'Ecuador',division:7,custom:7500,budget:250000,allowOwn:false,ownLimit:0,matches:1,minimumAll:true};
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=c=>Number.isFinite(c)?new Intl.NumberFormat('es-EC',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:2}).format(c/100):'—',count=n=>Number(n).toLocaleString('es-EC');
function read(){try{return JSON.parse(localStorage.getItem(KEY)||'null')||{}}catch{return {}}}
const saved=read();let settings={...defaults,...saved.settings},snapshot=saved.snapshot?.valid?saved.snapshot:null,observation=saved.observation?.valid?saved.observation:null,history=Array.isArray(saved.history)?saved.history:[],draft='',notice='',error=false,page=0;
if(!saved.schema2||!E.COUNTRIES.includes(settings.country)){settings.country='Ecuador';settings.division=7;settings.custom=7500;}
function persist(){try{localStorage.setItem(KEY,JSON.stringify({schema2:true,settings,snapshot,observation,history}));}catch{notice='No se pudo guardar localmente.';error=true;}}
const PAGES=['Construir','Mi estadio','Economía','Actualizar'],ORDER=['stands','seats','vip','restaurant','hotdog','fast','bar','shop','clinic','hotel'];
const ordered=rows=>rows.slice().sort((a,b)=>ORDER.indexOf(a.id)-ORDER.indexOf(b.id));
const target=()=>E.targets(settings.country,settings.division,settings.custom,snapshot?.directive);
const data=()=>E.combine(snapshot,observation);
const getPlan=()=>{const s=data();return s&&observation?.hasWorks&&!observation.needsRefresh?E.recommend(s,target(),{...settings,observation}):null;};
function metric(label,value,detail){return '<div class="st-metric"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong><small>'+esc(detail)+'</small></div>';}
function lines(values){return values.map(([k,v])=>'<div class="st-line"><span>'+esc(k)+'</span><b>'+money(v)+'</b></div>').join('');}
function table(headers,rows){return '<div class="table-wrap"><table class="st-table"><thead><tr>'+headers.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>';}
function button(id,label,primary=false,disabled=false){return '<button id="'+id+'" class="'+(primary?'primary-btn':'ghost-btn')+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>';}
function tabBar(){const label=settings.country==='Personalizado'?'Capacidad manual':settings.country+' · '+(Number(settings.division)===0?'Primera División':'División '+settings.division);return '<div class="st-toolbar"><div class="st-tabs" role="group" aria-label="Páginas de estadio">'+PAGES.map((n,i)=>'<button id="st-tab-'+i+'" class="st-tab'+(page===i?' active':'')+'" aria-pressed="'+(page===i)+'">'+esc(n)+'</button>').join('')+'</div><small>'+esc(label)+' · '+count(E.capacity(target()))+' espectadores · Estadio v2.0</small></div>';}
function footer(){return '<div class="st-pagination">'+button('st-prev','← Anterior',false,page===0)+'<span>Página '+(page+1)+' de 4</span>'+button('st-next','Siguiente →',false,page===3)+'</div>';}
function stadiumHtml(){
 const inv=observation?.inventory||(snapshot?Object.fromEntries(Object.entries(snapshot.rows).map(([id,r])=>[id,r.current])):null);
 if(!inv)return '<article class="panel"><h3>Faltan datos del estadio</h3>'+button('st-import-go','Actualizar datos',true)+'</article>';
 const pending=E.committed(observation),actual=E.capacity(inv),projected=actual+E.capacity(pending),goal=E.capacity(target()),projects=observation?.projects||[],aid=observation?.aidCents??snapshot?.aidCents,cash=observation?.cashCents??snapshot?.cashCents;
 const g=target(),board=snapshot?.directive,official=new Set(['stands','seats','vip',...Object.keys(board?.facilities||{})]);
 const rows=ordered(E.TYPES).map(t=>{const n=inv[t.id],p=pending[t.id],m=observation?.rows[t.id],usage=m?.usage==null?'—':m.usage.toFixed(1)+' %'+(m.units!==n?' *':'');return '<tr><td>'+esc(t.label)+'</td><td>'+count(n)+'</td><td class="st-pending">'+(p?'+'+count(p):'—')+'</td><td><b>'+count(n+p)+'</b></td><td>'+(!board||official.has(t.id)?count(g[t.id]):'—')+'</td><td>'+esc(usage)+'</td></tr>';}).join('');
 const works=projects.map(p=>'<tr><td>'+esc(E.TYPES.find(t=>t.id===p.id).label)+'</td><td class="st-pending">+'+count(p.quantity)+'</td><td>'+esc(p.date)+'</td><td>'+count(p.workers)+'</td></tr>').join('');
 return '<div class="st-metrics">'+metric('Capacidad actual',count(actual),'Construida')+metric('En construcción','+'+count(E.capacity(pending)),'Capacidad final: '+count(projected))+metric('Objetivo',count(goal),'Espectadores')+metric('Asistencia disponible',money(aid),'Activos: '+money(cash))+'</div><div class="st-two"><article class="panel"><h3>Instalaciones y capacidad</h3>'+table(['Tipo','Actual','En obra','Final','Meta','Uso'],rows)+'<p class="help">* Último partido con capacidad anterior.</p></article><article class="panel"><h3>Construcción en progreso · '+projects.length+'</h3>'+(projects.length?table(['Obra','Cantidad','Finalización','Trabajadores'],works):'<p class="help">'+(observation?.hasWorks?'No hay obras en progreso.':'Obras no verificadas: importa el reporte completo.')+'</p>')+'<p class="help">Actualiza Mi estadio después de finalizar cada obra.</p>'+button('st-import-go','Actualizar datos')+'</article></div>';
}
function orderHtml(){
 const p=getPlan();
 if(!p){const missing=!snapshot?'Faltan precios y metas del Mánager de construcción.':!observation?.hasWorks?'Falta Mi estadio con las obras en progreso.':'Los datos de las obras han cambiado: actualiza Mi estadio.';return '<article class="panel st-order"><h3>Calcula qué construir</h3><p class="help">'+esc(missing)+'</p>'+button('st-import-go','Actualizar datos',true)+'</article>';}
 const immediate=ordered(p.rows).filter(r=>r.immediate>0),scheduled=ordered(p.rows).filter(r=>r.scheduled>0);
 const body=immediate.map(r=>'<tr data-build-id="'+r.id+'"><td><b>'+esc(r.label)+'</b><small class="st-row-detail">'+money(r.costCents)+' por unidad · '+esc(r.returnSource)+'</small></td><td class="st-quantity">+'+count(r.immediate)+'</td><td>'+money(r.cost)+'</td><td>'+(r.payback===null?'—':r.payback.toFixed(1)+' sem.')+'</td></tr>').join('');
 const later=scheduled.map(r=>'<tr><td>'+esc(r.label)+'</td><td class="st-pending">+'+count(r.scheduled)+'</td><td>'+money(r.cost)+'</td><td>'+esc(r.afterDate||'Al finalizar')+'</td></tr>').join('');
 const waiting=p.rows.filter(r=>r.deficit>r.add&&r.official&&r.step===0);
 const msg=p.goalsCommitted?'Metas cubiertas por lo construido y contratado. Actualiza el próximo partido y el formulario antes de ampliar.':scheduled.length?'Espera la finalización de las obras de la siguiente etapa.':'No hay ampliaciones inmediatas justificadas con los datos y presupuesto actuales.';
 return '<article class="panel st-order"><div class="st-order-top"><div><h3>Debes construir</h3><p class="help">'+(p.directive?'Metas del club + retorno de cada ampliación.':'Ocupación y retorno estimado. Importa el Mánager completo para sus metas reales.')+'</p></div><div class="st-order-total"><small>Etapa inmediata</small><strong>'+money(p.immediateSpent)+'</strong></div></div>'+(immediate.length?table(['Tipo','Construir','Coste','Retorno*'],body):'<p class="st-empty-message">'+esc(msg)+'</p>')+'<div class="st-actions">'+button('st-copy','Copiar cantidades',true,!immediate.length)+button('st-import-go','Actualizar datos')+'</div>'+(scheduled.length?'<div class="st-next-stage"><h3>Después de las obras actuales</h3>'+table(['Tipo','Cantidad','Coste','Fin previsto'],later)+'<p class="help">Contrata solo después de confirmar que ha terminado la obra y actualizar Mi estadio.</p></div>':'')+(waiting.length?'<p class="help">En espera: '+waiting.map(r=>esc(r.label+' — '+r.reason)).join(' · ')+'</p>':'')+'<div class="st-order-summary"><div><small>Inversión total planificada</small><b>'+money(p.spent)+'</b></div><div><small>Asistencia restante prevista</small><b>'+money(p.aidRemaining)+'</b></div><div><small>Dinero propio planificado</small><b>'+money(p.ownUsed)+'</b></div></div><div class="st-order-summary"><div><small>Capacidad actual</small><b>'+count(p.currentCapacity)+'</b></div><div><small>Capacidad proyectada</small><b>'+count(p.futureCapacity)+'</b></div><div><small>Objetivo</small><b>'+count(p.targetCapacity)+'</b></div></div><p class="help">* Recuperación estimada a plena ocupación, con '+p.matches+' partido(s) local(es) de liga por semana. No garantiza demanda. Importes posteriores sujetos a nueva cotización. Cuando no hay ingresos observados, se usa una referencia histórica.</p></article>';
}
function economyHtml(){
 const actual=observation?Object.values(observation.rows):[],real=actual.length?'<article class="panel"><h3>Último partido real</h3>'+lines([['Ingresos observados',actual.reduce((s,r)=>s+r.incomeCents,0)],['Mantenimiento semanal observado (sin clínica)',actual.reduce((s,r)=>s+r.maintenanceCents,0)]])+'</article>':'';
 const p=getPlan(),d=data();if(!p)return real+'<article class="panel"><p class="help">Actualiza el reporte y los costes para estimar el impacto económico.</p>'+button('st-import-go','Actualizar datos')+'</article>';
 const gain=p.after.weekly-p.before.weekly;
 return real+'<div class="st-two"><article class="panel"><h3>Financiación de la obra</h3>'+lines([['Asistencia disponible',d.aidCents],['Activos del equipo',d.cashCents],['Presupuesto efectivo',p.budget],['Inversión inmediata',p.immediateSpent],['Inversión posterior',p.scheduledSpent],['Asistencia utilizada prevista',p.usedAid],['Dinero propio previsto',p.ownUsed],['Asistencia restante prevista',p.aidRemaining],['Dinero del club restante',p.cashRemaining],['Inversión pendiente no incluida',p.totalNeed-p.spent]])+'</article><article class="panel"><h3>Impacto económico estimado</h3>'+lines([['Ingreso por partido con obras contratadas',p.before.revenue*100],['Ingreso por partido con nuevas obras',p.after.revenue*100],['Mantenimiento con obras contratadas',p.before.maintenance*100],['Mantenimiento con nuevas obras',p.after.maintenance*100],['Cambio neto semanal',gain*100]])+'<div class="st-line"><span>Recuperación de inversión nueva</span><b>'+(gain>0&&p.spent>0?count(Math.ceil(p.spent/100/gain))+' semanas':'—')+'</b></div><p class="help">Escenario con capacidad objetivo, ingresos observados cuando existen y demanda histórica; '+p.matches+' partido(s) de liga local por semana. No son ingresos confirmados.</p></article></div>';
}
function opt(v,l,s){return '<option value="'+esc(v)+'"'+(String(v)===String(s)?' selected':'')+'>'+esc(l)+'</option>';}
function field(id,label,v,min,max){return '<label>'+label+'<input id="'+id+'" type="number" value="'+esc(v)+'" min="'+min+'" max="'+max+'"></label>';}
function configHtml(){
 const divs=E.divisions(settings.country),ready=observation?.hasWorks&&!observation.needsRefresh;
 return '<article class="panel"><h3>Actualizar datos</h3><div class="st-import-state"><div><b>Mi estadio</b><span class="'+(ready?'st-positive':'st-pending')+'">'+(ready?'Guardado':'Pendiente')+'</span></div><div><b>Mánager de construcción</b><span class="'+(snapshot?'st-positive':'st-pending')+'">'+(snapshot?(snapshot.directive?'Precios y metas guardados':'Precios guardados · metas no importadas'):'Pendiente')+'</span></div></div><p class="help">Pega una página completa, pulsa Importar y repite con la otra. Los precios y el reporte se guardan por separado.</p><textarea id="st-input" spellcheck="false" placeholder="Pega Mi estadio o el Mánager de proyectos de construcción completo…">'+esc(draft)+'</textarea><div class="st-actions">'+button('st-analyze','Importar datos',true)+button('st-clear-input','Limpiar texto')+button('st-plan-go','Ver recomendación')+'</div></article><details class="panel st-advanced"><summary>Configuración avanzada</summary><div class="st-settings"><label>País<select id="st-country">'+E.COUNTRIES.map(c=>opt(c,c,settings.country)).join('')+'</select></label><label>División<select id="st-division" '+(!divs.length?'disabled':'')+'>'+divs.map(i=>opt(i,i===0?'Primera División':'División '+i,settings.division)).join('')+'</select></label>'+(!E.REFERENCES[settings.country]?field('st-custom','Capacidad objetivo sin metas',settings.custom,1,100000):'')+field('st-budget','Máximo por proyecto (USD)',settings.budget,0,1e12)+field('st-matches','Liga local por semana',settings.matches,0,7)+'<label class="st-check"><input type="checkbox" id="st-minimum" '+(settings.minimumAll?'checked':'')+'>Una unidad inicial sin metas del club</label><label class="st-check"><input type="checkbox" id="st-own" '+(settings.allowOwn?'checked':'')+'>Permitir dinero propio</label>'+(settings.allowOwn?field('st-own-limit','Máximo dinero propio (USD)',settings.ownLimit,0,1e12):'')+'</div><p class="help">'+(snapshot?.directive?'Metas importadas tienen prioridad sobre la capacidad manual.':'Objetivo editable en Ecuador; España y Argentina usan referencias históricas.')+'</p></details>';
}
function capture(){if($('st-input'))draft=$('st-input').value;}
function render(){const v=$('view-stadium');if(!v)return;try{v.innerHTML='<div class="st-module st-compact">'+tabBar()+'<div id="st-message" role="status" class="st-status '+(error?'st-error':'st-positive')+'">'+esc(notice)+'</div><div class="st-page">'+[orderHtml,stadiumHtml,economyHtml,configHtml][page]()+'</div>'+footer()+'</div>';wire();}catch(e){v.textContent='Error del estadio: '+e.message;}}
function go(n){capture();page=Math.max(0,Math.min(3,n));render();}
function open(){page=0;render();}
function refresh(){capture();persist();render();}
function fail(msg){notice=msg;error=true;const m=$('st-message');if(m){m.textContent=msg;m.className='st-error';}}
function analyze(){capture();if(E.inputKind(draft)==='stadium')saveObservation(draft);else saveCosts(draft);}
function saveObservation(raw){
 const o=E.parseStadium(raw);if(!o.valid){fail(o.errors.join(' · '));return;}
 if(!o.hasWorks){fail('Falta Construcción en progreso. Pega el reporte completo para verificar las obras.');return;}
 observation=o;draft='';notice=snapshot?'Estadio guardado. Recomendación actualizada.':'Estadio guardado. Pega ahora el Mánager de proyectos de construcción.';error=false;persist();page=getPlan()?0:3;render();
}
function saveCosts(raw){
 const s=E.parse(raw);if(!s.valid){fail('No se actualizó el último formulario válido. '+s.errors.join(' · '));return;}
 if(!s.directive&&!s.fullManager&&snapshot?.directive)s.directive=snapshot.directive;
 if(observation){
   const pending=E.committed(observation);
   const changed=Object.entries(s.rows).some(([id,r])=>r.current!==observation.inventory[id])||(s.ongoing||[]).some(id=>!pending[id]);
   observation={...observation,needsRefresh:changed||observation.needsRefresh,aidCents:s.aidCents,cashCents:s.cashCents};
 }
 snapshot=s;draft='';if(!history.length||JSON.stringify(history[0].snapshot)!==JSON.stringify(s))history.unshift({date:Date.now(),snapshot:s});history=history.slice(0,20);
 notice=getPlan()?'Precios guardados. Recomendación actualizada.':'Precios guardados. Pega Mi estadio completo para verificar las obras.';error=false;persist();page=getPlan()?0:3;render();
}
function wire(){
 const on=(id,event,fn)=>$(id)?.addEventListener(event,fn);
 PAGES.forEach((_,i)=>on('st-tab-'+i,'click',()=>go(i)));on('st-prev','click',()=>go(page-1));on('st-next','click',()=>go(page+1));on('st-import-go','click',()=>go(3));on('st-plan-go','click',()=>go(0));
 on('st-input','input',capture);on('st-analyze','click',analyze);on('st-clear-input','click',()=>{draft='';$('st-input').value='';});
 on('st-country','change',e=>{settings.country=e.target.value;const ds=E.divisions(settings.country);settings.division=settings.country==='Ecuador'?7:Math.min(Number(settings.division)||0,Math.max(0,ds.length-1));refresh();});on('st-division','change',e=>{settings.division=Number(e.target.value);refresh();});
 for(const [id,key,min,max] of [['st-custom','custom',1,100000],['st-budget','budget',0,1e12],['st-own-limit','ownLimit',0,1e12],['st-matches','matches',0,7]])on(id,'change',e=>{const v=e.target.valueAsNumber;if(Number.isFinite(v))settings[key]=Math.min(max,Math.max(min,Math.round(v)));refresh();});
 on('st-minimum','change',e=>{settings.minimumAll=e.target.checked;refresh();});on('st-own','change',e=>{settings.allowOwn=e.target.checked;refresh();});
 on('st-copy','click',async()=>{try{const p=getPlan();if(!p)return;await navigator.clipboard.writeText(ordered(p.rows).filter(r=>r.immediate>0).map(r=>r.label+': '+r.immediate).join('\n'));$('st-message').textContent='Cantidades copiadas.';}catch{fail('No se pudo copiar. Usa las cantidades de la tabla.');}});
}
registerView('stadium',['Estadio','Estado real, construcciones contratadas y próxima ampliación.'],open);
registerResetHandler(()=>{settings={...defaults};snapshot=null;observation=null;history=[];draft='';notice='';error=false;page=0;localStorage.removeItem(KEY);});
window.MZStadium={VERSION:'2.0',render:open,snapshot:()=>snapshot,observation:()=>observation,plan:getPlan};
})();
