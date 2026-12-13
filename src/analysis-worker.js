'use strict';
// Same engine stack as index.html; no DOM or Node access needed.
importScripts('engine.js','spatial-engine.js','team-engine.js','team-engine-tuning.js');

self.onmessage=({data})=>{
  try{
    const {formations,roster}=data,order=Object.keys(formations),results=[];
    for(const name of order){
      results.push(...MZEngine.compareFormations({[name]:formations[name]},roster));
      self.postMessage({type:'progress',done:results.length,total:order.length,name});
    }
    // Keep the final renderer's tie-breaking order (slot-integration-sync.js).
    results.sort((a,b)=>{
      if(a.complete!==b.complete)return a.complete?-1:1;
      const sa=Number.isFinite(a.score)?a.score:-Infinity,sb=Number.isFinite(b.score)?b.score:-Infinity;
      if(Math.abs(sb-sa)>(MZEngine.CONFIG?.TIE_EPSILON||1e-9))return sb-sa;
      if(Math.abs((b.weakest||0)-(a.weakest||0))>1e-9)return (b.weakest||0)-(a.weakest||0);
      if(Math.abs((b.bottom3||0)-(a.bottom3||0))>1e-9)return (b.bottom3||0)-(a.bottom3||0);
      if(Math.abs((b.bench||0)-(a.bench||0))>1e-9)return (b.bench||0)-(a.bench||0);
      return order.indexOf(a.name)-order.indexOf(b.name);
    });
    self.postMessage({type:'result',results});
  }catch(error){self.postMessage({type:'error',message:error?.message||String(error)});}
};
