import fs from 'fs';
const files = fs.readdirSync('oneills').filter(f=>f.endsWith('.abc')).sort();
const tunes=[];
for (const f of files){
  const txt=fs.readFileSync('oneills/'+f,'utf8').replace(/\r/g,'');
  for (const block of txt.split(/\n(?=X:)/)){
    if(!/^X:/m.test(block)) continue;
    const lines=block.trim().split('\n');
    const h={}; let body=[]; let inBody=false;
    for(const l of lines){
      if(!inBody && /^[A-Za-z]:/.test(l)){ const k=l[0]; (h[k] ||= []).push(l.slice(2).trim()); if(k==='K') inBody=true; }
      else if(inBody) body.push(l);
    }
    tunes.push({file:f,X:h.X?.[0],T:h.T||[],R:h.R?.[0]||'',M:h.M?.[0],L:h.L?.[0],K:h.K?.[0],B:h.B?.[0]||'',Z:h.Z||[],N:h.N||[],abc:block.trim()});
  }
}
fs.writeFileSync('all.json',JSON.stringify(tunes,null,1));
const c={}; tunes.forEach(t=>c[t.R.toLowerCase()]=(c[t.R.toLowerCase()]||0)+1); console.log(c);
const z={}; tunes.forEach(t=>t.Z.forEach(x=>z[x]=(z[x]||0)+1)); console.log(z);
