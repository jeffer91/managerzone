'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const parser=require('../src/parser-patch');
const engine=require('../src/engine');
const original=fs.readFileSync(path.join(__dirname,'fixtures/roster-16.md'),'utf8');
const rows=original.split('\n').filter(l=>/^\|\s*\d+\s*\|/.test(l)).map(l=>l.split('|').slice(1,-1).map(s=>s.trim()).slice(0,19));
assert.equal(rows.length,16);
const keys=['ve','res','intel','pa','rem','ca','at','ctrl','en','pl','bp','exp','ef'];
// Verify every value against the original cells, independently of the parser.
const expected=rows.map(c=>({dorsal:c[0],name:c[1].match(/^\[([^\]]+)\]/)[1],pid:c[1].match(/pid=(\d+)/)[1],value:Number(c[2].replace(/\D/g,'')),salary:Number(c[3].replace(/\D/g,'')),age:Number(c[4]),temp:Number(c[5]),...Object.fromEntries(keys.map((k,i)=>[k,Number(c[i+6])]))}));
function verify(raw,label){
  const actual=parser.parse(raw);
  assert.equal(actual.length,16,label);assert.equal(parser.getReport().complete,true,label);
  assert.equal(parser.getReport().attributes,208);
  actual.forEach((p,i)=>{for(const [k,v] of Object.entries(expected[i]))assert.equal(p[k],v,label+' '+p.name+' '+k);assert.equal(p.id,p.pid);});
  assert.equal(new Set(actual.map(p=>p.uid)).size,16);
  return actual;
}
const roster=verify(original,'Markdown sin salto final');
verify(original.replace(/\n/g,'\r\n')+'\r\n','CRLF');
verify(rows.map(c=>c.join('\t')).join('\n'),'TSV');
verify(rows.map(c=>[...c.slice(0,4),c.slice(4).join(' ')].join('\n')).join('\n'),'bloques');
verify(rows.map(c=>c.join('\n')).join('\n'),'celdas verticales');
verify(rows.map(c=>c.join(' ')).join('\n'),'filas planas');
// ManagerZone browser clipboard sometimes emits 3 fragments per player:
// dorsal + tab, name/value/salary, then age/season/13 attributes + trailing tab.
const fragmented=(source,repeatDorsal=false)=>'Núm\tNombre\tValor\tSalario\tEdad\tNacido\n'+source.map(c=>
  c[0]+'\t\n'+(repeatDorsal?c[0]:'')+'\t'+c.slice(1,4).join('\t')+'\n\n\n'+c.slice(4).join('\t')+'\t'
).join('\n');
verify(fragmented(rows),'portapapeles fragmentado (48 fragmentos anteriores)');
verify(fragmented(rows,true),'portapapeles con dorsal repetido');
// Extra numeric/empty marker cells reproduce the exact 2/4/16-cell rejection pattern.
const decorated=(source,sep='\t',zeroIcon=false)=>'Núm'+sep+'Nombre'+sep+'Valor'+sep+'Salario\n'+source.map(c=>
  [c[0],c[0]].join(sep)+'\n'+[zeroIcon?'0':c[0],...c.slice(1,4)].join(sep)+'\n\n\n'+c.slice(4).concat('').join(sep)
).join('\n');
verify(decorated(rows),'fragmentos 2/4/16 que reproducen las 48 incidencias del usuario');
verify(decorated(rows,'\t',true),'fragmentos con dorsal doble e icono 0');
verify(decorated(rows,'|'),'fragmentos con barras verticales');
const noLinks=rows.map((c,i)=>[c[0],expected[i].name,...c.slice(2)]);
// Exact clipboard extracted from the user's real failing v3.1 screen.
const clipboard=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/roster-16-clipboard.json'),'utf8'));
function verifyClipboard(raw,label){
  const players=parser.parse(raw);
  assert.equal(players.length,16,label);
  assert.deepEqual({detected:parser.getReport().detected,rejected:parser.getReport().rejected,duplicates:parser.getReport().duplicates,attributes:parser.getReport().attributes,complete:parser.getReport().complete},{detected:16,rejected:0,duplicates:0,attributes:208,complete:true},label);
  players.forEach((p,i)=>{for(const [k,v] of Object.entries(expected[i]))if(k!=='pid')assert.equal(p[k],v,label+' '+p.name+' '+k);assert.equal(p.pid,'','Clipboard contains no PID');});
}
verifyClipboard(clipboard,'portapapeles real de Windows');
verifyClipboard(clipboard.replace(/\n/g,'\r\n')+'\r\n','portapapeles real CRLF');
verifyClipboard('PASO 1\nPega la plantilla de ManagerZone\n'+clipboard+'\nLectura incompleta. Revisa las filas indicadas antes de analizar.\n48 detectados · 0 válidos · 48 rechazados · 0 duplicados · 0/624 atributos\nAnalizar plantilla','pantalla copiada con diagnóstico anterior');
const clipboardBroken=clipboard.replace('10 237 USD\n','');
assert.equal(parser.parse(clipboardBroken).length,15);
assert.equal(parser.getReport().detected,16);
assert.equal(parser.getReport().rejected,1);
assert.match(parser.getReport().issues[0].reason,/salario/);
const clipboardLast=clipboard.replace(/\t4\t$/,'\t');
assert.equal(parser.parse(clipboardLast).length,15);
assert.equal(parser.getReport().detected,16);
assert.equal(parser.getReport().issues[0].name,'胡雄晨');
const plainPlayers=parser.parse(fragmented(noLinks));
assert.equal(plainPlayers.length,16);assert.equal(parser.getReport().attributes,208);assert.equal(parser.getReport().complete,true);
plainPlayers.forEach((p,i)=>{for(const [k,v] of Object.entries(expected[i]))if(k!=='pid')assert.equal(p[k],v);assert.equal(p.pid,'');});
const broken=rows.map(c=>c.slice());broken[4][9]='';
assert.equal(parser.parse(fragmented(broken)).length,15);
assert.equal(parser.getReport().detected,16);
assert.equal(parser.getReport().rejected,1);
assert.match(parser.getReport().issues[0].reason,/Pases cortos/);
const lastShort=rows.map(c=>c.slice());lastShort[15].pop();
assert.equal(parser.parse(fragmented(lastShort)).length,15);
assert.equal(parser.getReport().detected,16);
assert.equal(parser.getReport().issues[0].name,'胡雄晨');
const player=roster.at(-1);
assert.equal(player.name,'胡雄晨');assert.equal(player.pid,'232728041');assert.equal(player.at,10);assert.equal(player.pa,0);assert.equal(player.ef,4);
assert.equal(JSON.parse(JSON.stringify(roster)).at(-1).name,player.name);
const line=c=>'| '+c.join(' | ')+' |';
const variant=(name,dorsal)=>{const c=rows[15].slice();c[0]=String(dorsal);c[1]=name;return c;};
const languages=['胡雄晨','齐峰迪','山田太郎','김민준','Александр Иванов','محمد أحمد','Paúl Orue','Jose-Antonio Pedraza','Łukasz Żółć'];
const international=languages.map((n,i)=>variant(n,i+1));
assert.deepEqual(parser.parse(international.map(line).join('\n')).map(p=>p.name),languages);
assert.equal(parser.getReport().complete,true);
for(const bad of ['', '11','-1','NaN','2foo']){
  const c=rows[15].slice();c[9]=bad;
  assert.equal(parser.parse(rows.slice(0,15).map(line).concat(line(c)).join('\n')).length,15);
  const r=parser.getReport();assert.equal(r.detected,16);assert.equal(r.rejected,1);assert.equal(r.complete,false);assert.match(r.issues[0].reason,/Pases cortos/);assert.equal(r.issues[0].name,'胡雄晨');
}
assert.equal(parser.parse(original+'\n'+line(rows[15])).length,16);
assert.equal(parser.getReport().duplicates,1);assert.equal(parser.getReport().complete,false);
assert.equal(parser.parse(original+'\n'+line(variant('胡雄晨',21))).length,16);
assert.equal(parser.getReport().duplicates,1);
const conflicting=rows[15].slice();conflicting[9]='1';
parser.parse(original+'\n'+line(conflicting));assert.match(parser.getReport().issues[0].reason,/datos distintos/);
const truncated=rows[15].slice(0,-1);
parser.parse(rows.slice(0,15).map(line).concat(line(truncated)).join('\n'));assert.equal(parser.getReport().rejected,1);
const plainMissing=rows[15].slice(0,-1).join('\n');
parser.parse(plainMissing);assert.equal(parser.getReport().rejected,1);
const app=fs.readFileSync(path.join(__dirname,'../src/app.js'),'utf8');
const context={window:{MZSmartParser:parser},normalizePlayer:p=>({...p,ratings:engine.ratePlayer(p)}),raw:original};
vm.createContext(context);
vm.runInContext(app.slice(app.indexOf('function parseRoster('),app.indexOf('function showImportReport(')),context);
const imported=vm.runInContext('parseRoster(raw)',context);
assert.equal(imported.length,16);assert.equal(imported.at(-1).ratings.bestRole,'POR');
const formations=vm.runInNewContext('('+app.match(/const FORMATIONS\s*=\s*({[\s\S]*?});\s*\n\s*let players/)[1]+')');
const results=engine.compareFormations(formations,imported);
assert.equal(results.length,6);
for(const f of results){assert.equal(f.lineup.length,11);assert.equal(new Set(f.lineup.map(p=>p.uid)).size,11);assert(Number.isFinite(f.score));assert.equal(f.lineup[f.slots.findIndex(s=>s.role==='POR')].pid,player.pid);}
console.log('✓ Plantilla real: 16 jugadores, 208 atributos, clipboard fragmentado, 14 variantes, Unicode, PID, ceros, errores, duplicados, persistencia JSON y 6 formaciones');
