(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MZSmartParser = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const KEYS = ['ve','res','intel','pa','rem','ca','at','ctrl','en','pl','bp','exp','ef'];
  const LABELS = ['Edad','Temporada','Velocidad','Resistencia','Inteligencia','Pases cortos','Remates','Cabezazos','Portería','Control de balón','Entradas','Pases largos','Balón parado','Experiencia','Estado físico'];
  const clean = v => String(v ?? '').replace(/&nbsp;|[\u00a0\u202f]/gi,' ')
    .replace(/[\u200b\ufeff]/g,'').replace(/\[([^\]\n]+)\]\([^\n)]*\)/g,'$1')
    .replace(/\*\*|__/g,'').trim();
  const nameKey = v => clean(v).normalize('NFC').toLowerCase().replace(/\s+/g,' ');
  const pidOf = v => String(v ?? '').match(/(?:[?&]|\\&)pid=(\d+)\b/i)?.[1] || '';
  const integer = v => /^\d+$/.test(clean(v)) ? Number(clean(v)) : NaN;
  const currency = /(?:USD|EUR|SEK|\$|€)/i;
  const amount = v => {
    const s=clean(v).replace(/^(?:USD|EUR|SEK|\$|€)\s*|\s*(?:USD|EUR|SEK|\$|€)$/gi,'').trim();
    if (!/^(?:\d+|\d{1,3}(?:[ .,]\d{3})+)$/.test(s)) return NaN;
    return Number(s.replace(/[ .,]/g,''));
  };
  const validName = v => /\p{L}/u.test(clean(v)) && clean(v).length < 150 && !currencyWithDigits(v);
  const currencyWithDigits = v => currency.test(clean(v)) && /\d/.test(clean(v));
  const isHeader = v => /^(?:(?:n[úu]m(?:ero)?|n[°º]?|dorsal)\s+)?nombre(?:\s|$)/i.test(clean(v));
  const cells = (line, sep) => {
    const parts=line.split(sep);
    if(sep==='|') {if(!parts[0].trim()) parts.shift(); if(!parts.at(-1).trim()) parts.pop();}
    // ManagerZone may append an empty action column.
    while(parts.length>19 && !parts.at(-1).trim()) parts.pop();
    return parts;
  };
  let report={strategy:'none',count:0,detected:0,rejected:0,duplicates:0,attributes:0,issues:[],warnings:[],complete:false};
  function parse(text) {
    const lines=String(text??'').replace(/\r\n?/g,'\n').split('\n');
    const records=[], issues=[], formats=new Set();
    const add=(cols,line,format)=>{records.push({cols,line,format});formats.add(format);};
    // Browser clipboard may split a row into a dorsal line, name, value,
    // salary and numeric attributes, or combine the name/value/salary cells.
    // Assemble such logical rows before testing individual physical lines.
    const nextContent = index => {while(index<lines.length && !lines[index].trim())index++;return index;};
    const fragmentCells = raw => raw.includes('\t')?raw.split('\t'):raw.includes('|')?cells(raw,'|'):null;
    const splitName = index => {
      const marker=(fragmentCells(lines[index])||[lines[index]]).map(clean).filter(Boolean);
      if(!marker.length || marker.length>2 || marker.some(v=>!/^\d{1,4}$/.test(v)))return null;
      let n=nextContent(index+1);
      if(n>=lines.length)return null;
      const parts=fragmentCells(lines[n])||[lines[n]];
      while(parts.length && !parts[0].trim())parts.shift();
      // A repeated number or an empty/zero icon cell may precede the name.
      const prefixes=[];
      while(parts.length && /^\d{1,4}$/.test(clean(parts[0])))prefixes.push(clean(parts.shift()));
      if(!validName(parts[0]) || isHeader(parts[0]))return null;
      while(parts.length>1 && !parts.at(-1).trim() && parts.length!==3)parts.pop();
      // Actual ManagerZone clipboard: dorsal + tab, name, value, salary,
      // then 15 numbers + trailing tab. Combine the separate currency lines
      // BEFORE classifying any tabbed line as an independent player.
      while(parts.length<3){
        const k=nextContent(n+1);
        if(k>=lines.length)break;
        const money=fragmentCells(lines[k])||[lines[k]];
        const nonempty=money.filter(v=>clean(v));
        if(nonempty.length!==1 || !currencyWithDigits(nonempty[0]) || !/^[\d\s.$€]|^(?:USD|EUR|SEK)\b/i.test(clean(nonempty[0])))break;
        parts.push(nonempty[0]);n=k;
      }
      if(!parts.slice(1).some(currencyWithDigits))return null;
      while(parts.length>3 && !parts.at(-1).trim())parts.pop();
      // Missing currency must not shift the numeric attributes into its column.
      while(parts.length<3)parts.push('');
      const meaningfulMarker=marker.filter(v=>Number(v)!==0);
      const meaningfulPrefix=prefixes.filter(v=>Number(v)!==0);
      const numbers=[...new Set([...meaningfulMarker,...meaningfulPrefix].map(Number))];
      const dorsal=String(numbers[0]??0);
      // Never silently choose between conflicting nonzero dorsal values.
      return {dorsal:numbers.length>1?'conflicto '+numbers.join('/'):dorsal,n,parts};
    };
    const consumed=new Set();
    for(let i=0;i<lines.length;i++){
      const start=splitName(i);
      if(!start)continue;
      const {dorsal,n,parts}=start;
      const stats=[];
      let j=nextContent(n+1);
      // Incomplete or malformed attributes remain errors for this player;
      // never consume the next player's dorsal or use their data as padding.
      while(j<lines.length && stats.length<15 && !splitName(j)){
        const raw=lines[j];
        if(!/^\s*\d/.test(raw) && !fragmentCells(raw))break;
        const fields=fragmentCells(raw)||raw.trim().split(/\s+/);
        if(fields.length+stats.length>15 && !fields.at(-1).trim())fields.pop();
        if(fields.length+stats.length>15 && !fields[0].trim())fields.shift();
        stats.push(...fields);
        j=nextContent(j+1);
      }
      add([dorsal,...parts,...stats],i+1,'portapapeles fragmentado');
      for(let k=i;k<j;k++)consumed.add(k);
      i=j-1;
    }
    // Delimited rows are recognized independently; never choose the most populous parser.
    const remaining=[];
    for(let i=0;i<lines.length;i++){
      if(consumed.has(i))continue;
      const raw=lines[i],sep=raw.includes('|')?'|':raw.includes('\t')?'\t':null;
      if(sep){
        const c=cells(raw,sep);
        if(/^\d{1,4}$/.test(clean(c[0]))) {add(c,i+1,sep==='|'?'tabla Markdown':'tabulaciones');continue;}
        if(isHeader(c.slice(0,2).join(' ')) || c.every(v=>/^[:\s-]*$/.test(v))) continue;
        // A row with the expected table structure but a missing/invalid dorsal is a rejected candidate.
        if(c.length>=4 && (validName(c[1]) || pidOf(c[1])) && (currencyWithDigits(c[2]) || currencyWithDigits(c[3]) || pidOf(c[1]))) {add(c,i+1,'tabla');continue;}
      }
      if(raw.trim()) remaining.push({raw,line:i+1});
    }
    // Clipboard text can contain one player per line or a block of separate cells.
    const fullRow=/^\s*(\d{1,4})\s+(.+?)\s+((?:\d[\d .,\u00a0\u202f]*)(?:USD|EUR|SEK|\$|€))\s+((?:\d[\d .,\u00a0\u202f]*)(?:USD|EUR|SEK|\$|€))\s*(.*)$/i;
    for(let i=0;i<remaining.length;i++){
      const {raw,line}=remaining[i], full=raw.match(fullRow);
      // A copied screen may include the application's own import summary.
      // This specific status line is not a dorsal/name combination.
      if(/^\d+ detectados · \d+ válidos · \d+ rechazados · \d+ duplicados · \d+\/\d+ atributos$/.test(clean(raw)))continue;
      if(full){add([full[1],full[2],full[3],full[4],...full[5].trim().split(/\s+/)],line,'texto plano');continue;}
      const combo=raw.match(/^\s*(\d{1,4})[.)-]?\s+(.+?)\s*$/);
      const standalone=/^\d{1,4}[.)-]?$/.test(clean(raw));
      let dorsal='', name='', nameIndex=i;
      if(combo && validName(combo[2])) {dorsal=combo[1];name=combo[2];}
      else if(standalone && remaining[i+1] && validName(remaining[i+1].raw) && !isHeader(remaining[i+1].raw)){
        dorsal=clean(raw).match(/^\d+/)[0];name=remaining[++nameIndex].raw;
      } else if(validName(raw) && !isHeader(raw) && currencyWithDigits(remaining[i+1]?.raw) && currencyWithDigits(remaining[i+2]?.raw)){
        name=raw;
      } else continue;
      // Only classify a block if there is a roster-like starting marker or currency pair.
      let j=nameIndex+1;
      const values=[];
      for(;j<remaining.length && values.length<2;j++){
        if(!currencyWithDigits(remaining[j].raw)) break;
        values.push(remaining[j].raw);
      }
      if(!values.length && !pidOf(name) && (!dorsal || isHeader(name))) continue;
      const stats=[];
      for(;j<remaining.length && stats.length<15;j++){
        const s=clean(remaining[j].raw);
        if(!/^\d+(?:\s+\d+)*$/.test(s)) break;
        // A new standalone dorsal followed by a name belongs to the next block.
        if(/^\d{1,4}$/.test(s) && stats.length>0 && validName(remaining[j+1]?.raw) && !currencyWithDigits(remaining[j+1]?.raw)) break;
        stats.push(...s.split(/\s+/));
      }
      add([dorsal,name,...values,...stats],line,'texto plano');
      i=Math.max(i,j-1,nameIndex);
    }
    records.sort((a,b)=>a.line-b.line);
    const players=[],seen=new Map();let duplicates=0,rejected=0;
    for(const {cols,line,format} of records){
      const dorsal=clean(cols[0]),name=clean(cols[1]),pid=pidOf(cols[1]);
      const errors=[];
      if(cols.length!==19) errors.push('se esperaban 19 campos, encontrados '+cols.length);
      if((!dorsal && format!=='texto plano') || (dorsal && !/^\d{1,4}$/.test(dorsal))) errors.push('dorsal inválido');
      if(!validName(name)) errors.push('nombre inválido o ausente');
      const value=amount(cols[2]),salary=amount(cols[3]);
      if(!Number.isSafeInteger(value)) errors.push('valor inválido o ausente');
      if(!Number.isSafeInteger(salary)) errors.push('salario inválido o ausente');
      const stats=Array.from({length:15},(_,i)=>integer(cols[i+4]));
      stats.forEach((v,i)=>{const min=i===0?14:0,max=i===0?60:i===1?100:10;if(!Number.isInteger(v)||v<min||v>max)errors.push(LABELS[i]+' inválido o ausente');});
      const id=pid||dorsal||nameKey(name);
      const identity=pid?'pid:'+pid:'fallback:'+dorsal+':'+nameKey(name);
      if(errors.length){rejected++;issues.push({line,name,dorsal,reason:errors.join('; ')});continue;}
      const p={id,pid,dorsal,name,value,salary,age:stats[0],temp:stats[1],uid:identity};
      KEYS.forEach((k,i)=>p[k]=stats[i+2]);
      const prior=seen.get(identity)||players.find(old=>(!old.pid||!pid) && old.dorsal===dorsal && nameKey(old.name)===nameKey(name));
      if(prior){
        duplicates++;
        const conflict=['name','dorsal','value','salary','age','temp',...KEYS].some(k=>prior[k]!==p[k]);
        issues.push({line,name,dorsal,reason:conflict?'Identificador repetido con datos distintos':'Jugador duplicado'});
        continue;
      }
      seen.set(identity,p);players.push(p);
    }
    const complete=records.length>0 && rejected===0 && duplicates===0;
    report={strategy:[...formats].join(' + ')||'none',count:players.length,detected:records.length,rejected,duplicates,attributes:players.length*KEYS.length,issues,complete,warnings:issues.map(x=>'Fila '+x.line+' · '+(x.name||x.dorsal||'Jugador')+': '+x.reason)};
    if(!records.length)report.warnings.push('No se encontraron filas de jugadores.');
    return players;
  }
  return {parse,getReport:()=>report,KEYS,VERSION:'3.2'};
});
