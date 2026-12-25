'use strict';
// Each input record is represented exactly once in the output. Only a unique,
// identical reference may join two records. Candidate hints never consume cash.
function parseCSV(text) {
  const rows = [];
  let row = [], field = '', quoted = false, closed = false;
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (/[\u0000\ufffd]/.test(text)) throw Error('Use UTF-8 CSV files.');
  for (let i = 0; i <= text.length; i++) {
    const ch = text[i] ?? '\n';
    if (quoted) {
      if (ch !== '"') field += ch;
      else if (text[i+1] === '"') { field += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (ch === ',' || ch === '\n') {
      row.push(field.trim());
      field = ''; closed = false;
      if (ch === '\n') {
        if (row.length > 1 || row[0]) rows.push(row);
        row = [];
      }
    } else if (closed) throw Error('Unexpected character after quoted field.');
    else if (ch === '"' && field === '') quoted = true;
    else if (ch === '"') throw Error('Unexpected quote in field.');
    else field += ch;
  }
  if (quoted) throw Error('Unclosed quote.');
  if (rows.length > 50001) throw Error('Use at most 50,000 records per file.');
  if (rows.length < 2) throw Error('Include column headers and at least one record.');
  const keys = rows.shift().map(x => x.toLowerCase());
  if (keys.includes('') || new Set(keys).size !== keys.length) throw Error('Missing or duplicate header.');
  return rows.map((values,i) => {
    if (values.length !== keys.length) throw Error('Wrong field count in record '+(i+2));
    return Object.fromEntries(keys.map((k,j)=>[k, values[j]]));
  });
}
function cents(s) {
  if (!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(s)) throw Error('Expected decimal amount, e.g. 1234.56');
  const [whole, fraction = ''] = s.replace(/,/g,'').split('.');
  return BigInt(whole + fraction.padEnd(2,'0'));
}
function decimal(c) {
  const s = (c < 0n ? -c : c).toString().padStart(3,'0');
  return (c < 0n ? '-' : '') + s.slice(0,-2) + '.' + s.slice(-2);
}
function readSource(source, bank, currency) {
  try {
    const rows = parseCSV(source.text);
    const [date,amt,ref] = bank ? ['date','amount','reference'] : ['payout date','total','bank reference'];
    for (const name of [date,amt,'currency',...(bank ? [] : ['status'])]) {
      if (!(name in rows[0])) throw Error('Missing header “'+name+'”.');
    }
    return rows.map((r,i) => {
      try {
        const d = r[date], epoch = Date.parse(d+'T00:00:00Z');
        if (!/^\d{4}-\d\d-\d\d$/.test(d) || !Number.isFinite(epoch) ||
            new Date(epoch).toISOString().slice(0,10)!==d) throw Error('Use a valid YYYY-MM-DD date.');
        if (r.currency.toUpperCase() !== currency) throw Error('Expected '+currency+' only. Split currency batches first.');
        const amount = cents(r[amt]);
        if (bank && amount <= 0n) throw Error('Use positive bank credits only.');
        return {file:source.name, line:i+2, date:d, day:epoch/86400000, amount,
                status:bank ? 'credit' : r.status.toLowerCase(), ref:r[ref] || ''};
      } catch (e) { throw Error('Record '+(i+2)+' — '+e.message); }
    });
  } catch (e) { throw Error(source.name+' — '+e.message); }
}
function indexBy(rows, key) {
  const m = new Map();
  for (const r of rows) {
    const k = key(r);
    if (!m.has(k)) m.set(k,[]);
    m.get(k).push(r);
  }
  return m;
}
function reconcile(files, statement, currency='USD', days=5) {
  if (!files.length || !statement) throw Error('Choose both inputs.');
  if (new Set(files.map(f=>f.name)).size !== files.length) throw Error('Give every payout file a distinct store name.');
  if (!['USD','CAD','EUR','AUD','GBP','NZD'].includes(currency)) throw Error('Unsupported currency.');
  if (!Number.isInteger(days) || days < 0 || days > 31) throw Error('Use a window of 0 to 31 days.');
  const payouts = files.flatMap(f=>readSource(f,false,currency));
  const bank = readSource(statement,true,currency);
  const pRefs=indexBy(payouts,r=>r.ref), bRefs=indexBy(bank,r=>r.ref);
  const used = new Set(), results = [], loose = [];
  const add = (kind, reason, p, b, hint='') => results.push({kind,reason,p,b,hint,note:''});
  const duplicate = r => r.ref && (pRefs.get(r.ref)?.length>1 || bRefs.get(r.ref)?.length>1);
  for (const p of payouts) {
    if (p.status!=='paid' || p.amount<=0n) {
      add('Excluded',p.status!=='paid' ? 'Status is '+(p.status||'blank') : 'Non-positive payout',p);
    } else if (duplicate(p)) add('Duplicate','Repeated reference',p);
    else if (p.ref && bRefs.has(p.ref)) {
      const b=bRefs.get(p.ref)[0], lag=b.day-p.day;
      used.add(b);
      if (p.amount!==b.amount) add('Variance','Same reference, different amount',p,b);
      else if (lag<0 || lag>days) add('Timing','Outside date window',p,b);
      else add('Matched','Unique reference, amount and date',p,b);
    } else loose.push(p);
  }
  const unpaired=bank.filter(b=>!used.has(b));
  // Group equivalent requests and retain at most six examples per request.
  // Even a statement made of repeated identical credits uses linear space.
  const key=r=>[r.amount,r.day,Boolean(r.ref)].join('/');
  const byDay = indexBy(unpaired.filter(b=>!duplicate(b) && !(b.ref && pRefs.has(b.ref))),key);
  const claimed = new Map(), hints = new Map();
  for (const [k,group] of indexBy(loose,key)) {
    const p=group[0], choices=[];
    for (let d=0; d<=days; d++) {
      for (const hasRef of (p.ref ? [false] : [false,true])) {
        for (const b of byDay.get([p.amount,p.day+d,hasRef].join('/')) || []) {
          if (choices.length<6) choices.push(b);
          claimed.set(b,(claimed.get(b)||0)+group.length);
        }
      }
    }
    hints.set(k,choices);
  }
  loose.forEach(p=>{
    const choices=hints.get(key(p));
    const hint=choices.slice(0,5).map(b=>'B'+b.line).join(', ')+(choices.length>5?' …':'');
    if (!choices.length) add('Unlinked','No eligible bank credit',p);
    else if (choices.length>1 || claimed.get(choices[0])>1) add('Ambiguous','Competing claims',p,undefined,hint);
    else add('Candidate','Amount and date only',p,undefined,hint);
  });
  for (const b of unpaired) {
    if (duplicate(b)) add('Duplicate','Repeated reference',undefined,b);
    else add('Bank only',claimed.has(b)?'Possible payout link':'Unassigned credit',undefined,b);
  }
  const sum = rows=>rows.reduce((s,r)=>s+r.amount,0n);
  return {results,currency,days,paid:sum(payouts.filter(p=>p.status==='paid'&&p.amount>0n)),
    bank:sum(bank), matched:sum(results.filter(r=>r.kind==='Matched').map(r=>r.p)),
    payoutCount:payouts.length, bankCount:bank.length};
}
function reportCSV(batch,mode) {
  const quote = (x,number=false) => {
    let s=String(x??'');
    if (!number && /^[\s\uFEFF]*[=+@-]/.test(s)) s="'"+s;
    return '"'+s.replace(/"/g,'""')+'"';
  };
  const lines = [['Run','Currency','Window (calendar days)','Result','Reason','Store file','Payout record','Payout date','Status','Payout reference','Payout total','Bank file','Bank record','Bank date','Bank reference','Bank amount','Bank less payout','Possible bank records','Review note'].join(',')];
  for (const {kind,reason,p,b,hint,note} of batch.results) {
    const row=[mode,batch.currency,batch.days,kind,reason,p?.file,p?.line,p?.date,p?.status,p?.ref,p&&decimal(p.amount),
      b?.file,b?.line,b?.date,b?.ref,b&&decimal(b.amount),p&&b&&decimal(b.amount-p.amount),hint,note];
    lines.push(row.map((v,i)=>quote(v,[10,15,16].includes(i))).join(','));
  }
  return lines.join('\r\n')+'\r\n';
}
if (typeof module!=='undefined') module.exports={parseCSV,cents,decimal,reconcile,reportCSV};
