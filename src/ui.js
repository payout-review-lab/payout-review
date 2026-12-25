const el=id=>document.getElementById(id);
const put=(id,value)=>{el(id).textContent=value;};
const review=r=>!['Matched','Excluded'].includes(r.kind);
let batch, sample, view, page;
const grouped=c=>decimal(c).replace(/\B(?=(\d{3})+\.)/g,',');
function show(data, isSample) {
  batch=data; sample=isSample;
  const {results,paid,bank,matched,currency,bankCount,payoutCount,days}=data;
  const stores=indexBy(results.filter(r=>r.p),r=>r.p.file);
  put('mode',(sample?'Example · Synthetic records':'Your files')+' / '+currency+' / 0–'+days+' days');
  el('demo').hidden=sample;
  for (const [id,value] of Object.entries({paid,bank,matched,open:paid-matched})) put(id,grouped(value));
  put('stores',stores.size+' store files · '+payoutCount+' total rows');
  put('creditCount',bankCount+' bank records');
  put('pairCount',results.filter(r=>r.kind==='Matched').length+' unique pairs');
  put('pending',results.filter(r=>review(r)&&r.p).length+' payouts · '+results.filter(r=>!r.p).length+' unpaired credits');
  el('breakdown').replaceChildren();
  for (const [store,items] of stores) {
    const span=document.createElement('span');
    span.textContent=store+'  ·  '+items.filter(review).length+' to review';
    span.style.overflowWrap='anywhere';
    el('breakdown').append(span);
  }
  selectView('Review');
}
function selectView(v) {
  view=v; page=0;
  for (const b of el('tabs').children) b.setAttribute('aria-pressed',String(b.dataset.view===v));
  put('guide',v==='Review'?'A hint never assigns a credit. Review amounts are open items, not losses. Export notes before changing files.':'P = payout record, B = bank record. The header counts as record 1. Export notes before changing files.');
  render();
}
function render() {
  const items=batch.results.filter(r=>view==='All'||(view==='Review'?review(r):r.kind===view));
  const offset=page*40;
  el('ledger').replaceChildren();
  for (const r of items.slice(offset,offset+40)) {
    const tr=el('ledger').insertRow();
    const {p,b,kind,hint,reason}=r;
    function cell(top,more,cls='') {
      const td=tr.insertCell();
      td.className=cls; td.textContent=top;
      if (more) {
        const small=document.createElement('small');
        small.textContent=more; td.append(small);
      }
      return td;
    }
    const ids=[p&&'P'+p.line,b&&'B'+b.line].filter(Boolean).join(' ↔ ');
    cell((p||b).file,ids);
    const tag=document.createElement('span');
    tag.className='tag '+kind; tag.textContent=kind; cell('').append(tag);
    for (const record of [p,b]) cell(record?grouped(record.amount):'—',record?.date,'num');
    const ref=(p||b).ref;
    const detail=kind==='Variance'?'Bank less payout '+grouped(b.amount-p.amount):reason;
    cell(detail,[ref,hint&&'Check '+hint].filter(Boolean).join(' · '));
    const note=document.createElement('input');
    note.value=r.note; note.placeholder='Add a note'; note.maxLength=500;
    note.setAttribute('aria-label','Note for '+(p||b).file+' '+ids);
    note.oninput=()=>{r.note=note.value;}; cell('').append(note);
  }
  put('count',items.length?(offset+1)+'–'+Math.min(offset+40,items.length)+' of '+items.length:'No records in this view');
  el('prev').disabled=!page;
  el('next').disabled=offset+40>=items.length;
}
el('prev').onclick=()=>{page--;render();};
el('next').onclick=()=>{page++;render();};
for (const tab of el('tabs').children) tab.onclick=()=>selectView(tab.dataset.view);
const safeToReplace=()=>!batch.results.some(r=>r.note)||confirm('Replace this batch and discard the current notes?');
el('load').onclick=()=>{put('error','');el('picker').showModal();};
el('cancel').onclick=()=>el('picker').close();
el('importer').onsubmit=async event=>{
  event.preventDefault(); put('error',''); el('run').disabled=true;
  try {
    const files=[...el('shops').files], bank=el('statement').files[0];
    if (files.reduce((total,f)=>total+f.size,bank.size)>5000000) throw Error('Use a smaller batch (5 MB maximum).');
    const read=async f=>({name:f.name,text:await f.text()});
    const data=reconcile(await Promise.all(files.map(read)),await read(bank),el('currency').value,Number(el('days').value));
    if (el('picker').open && safeToReplace()) {
      show(data,false); el('picker').close(); el('importer').reset();
    }
  } catch(e) { put('error',e.message); }
  finally { el('run').disabled=false; }
};
function saveCSV(filename,text) {
  const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url; link.download=filename;
  link.click(); setTimeout(()=>URL.revokeObjectURL(url),30000);
}
el('download').onclick=()=>saveCSV((sample?'sample-':'')+'payout-review-'+batch.currency+'.csv',reportCSV(batch,sample?'SYNTHETIC':'LOCAL'));
// Always download the built-in examples, even when a private batch is open.
el('sampleBank').onclick=()=>saveCSV('example-bank-USD.csv',example.at(-1).text);
el('sampleStore').onclick=()=>saveCSV('example-Fern-USD.csv',example[0].text);
el('sampleStore2').onclick=()=>saveCSV('example-Linen-USD.csv',example[1].text);
function demo(){show(reconcile(example.slice(0,-1),example.at(-1)),true);}
el('demo').onclick=()=>{if(safeToReplace()) demo();};
demo();
