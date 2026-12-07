document.getElementById('menu').onclick=()=>document.body.classList.toggle('open');
let IDX=null;const q=document.getElementById('q'),qr=document.getElementById('qr');
q.addEventListener('input',async()=>{const v=q.value.trim().toLowerCase();if(!v){qr.innerHTML='';return}
 if(!IDX){IDX=await fetch('search-index.json').then(r=>r.json())}
 const hits=IDX.map(p=>{const i=p.x.toLowerCase().indexOf(v);const t=p.t.toLowerCase().includes(v);return {p,i,t}}).filter(h=>h.t||h.i>=0).slice(0,8);
 qr.innerHTML=hits.length?hits.map(h=>{const s=h.i>=0?h.p.x.substr(Math.max(0,h.i-30),90).replace(/\s+/g,' '):'';return `<li><a href="${h.p.u}">${h.p.t}</a>${s?`<small>…${s.replace(/[<>]/g,'')}…</small>`:''}</li>`}).join(''):'<li><small>No matches</small></li>'});
