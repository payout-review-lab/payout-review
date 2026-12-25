const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs');
const {reconcile,parseCSV,decimal,cents,reportCSV}=require('../src/core.js');
const p=(values,name='Store')=>({name,text:'Payout Date,Total,Currency,Status,Bank Reference\n'+values});
const b=values=>({name:'Bank',text:'Date,Amount,Currency,Reference\n'+values});
const run=(a,c)=>reconcile([p(a)],b(c)).results;
const payout='2026-11-01,3.05,USD,paid,', bank='2026-11-02,3.05,USD,';
const fixture=name=>({name,text:fs.readFileSync('samples/'+name+'.csv','utf8')});
test('two stores cannot claim the same bank row',()=>{
  const batch=reconcile(['Fern','Linen'].map(fixture),fixture('Deposits'));
  const rr=batch.results;
  assert.equal(rr.length,15);
  assert.deepEqual([batch.paid,batch.bank,batch.matched],[1045560n,877348n,798344n]);
  assert.deepEqual(rr.filter(r=>r.kind==='Ambiguous').map(r=>r.hint),['B6','B6']);
  assert.equal(rr.filter(r=>r.kind==='Excluded').length,1);
  const v=rr.find(r=>r.kind==='Variance');
  assert.equal(v.b.amount-v.p.amount,-800n);
  assert.equal(new Set(rr.filter(r=>r.p).map(r=>r.p.file+r.p.line)).size,13);
  assert.equal(new Set(rr.filter(r=>r.b).map(r=>r.b.line)).size,11);
});
test('money is exact across large and negative values',()=>{
  for(const s of ['0.01','-0.01','-500.05','9007199254740999.35']) assert.equal(decimal(cents(s)),s);
  for(const s of ['1.345','4,5','','1e3','3,000,00']) assert.throws(()=>cents(s));
});
test('UTF8 BOM, CRLF, escaped quotes and quoted newlines',()=>{
  assert.deepEqual(parseCSV('\ufeffX,Y\r\n"foo,\nbar","a""b"'),[{x:'foo,\nbar',y:'a"b'}]);
  for (const s of ['X,x\n1,2','x\n"no','x,y\na','x\n"a"b']) assert.throws(()=>parseCSV(s));
});
test('invalid dates, currencies, bank debits and repeated filenames abort',()=>{
  for(const s of [bank.replace('11-02','02-30'),bank.replace('USD','EUR'),bank.replace('3.05','-3.05')]) assert.throws(()=>run(payout,s));
  assert.throws(()=>reconcile([p(payout),p(payout)],b(bank)));
});
test('repeated reference on either side prevents assignment',()=>{
  for(const rr of [run(payout+'x\n'+payout+'x',bank+'x'),run(payout+'x',bank+'x\n'+bank+'x')])
    assert.ok(rr.length===3 && rr.every(r=>r.kind==='Duplicate'));
});
test('a missing reference can only suggest, a conflicting one cannot',()=>{
  assert.deepEqual(run(payout,bank+'xx').map(r=>r.kind),['Candidate','Bank only']);
  assert.equal(run(payout+'X',bank+'x')[0].kind,'Unlinked');
  assert.equal(run(payout+'X',bank+'X')[0].kind,'Matched');
  assert.equal(run(payout,bank+'\n'+bank)[0].kind,'Ambiguous');
});
test('date checks include both endpoints',()=>{
  for (const [d,k] of [['10-31','Timing'],['11-01','Matched'],['11-06','Matched'],['11-07','Timing']])
    assert.equal(run(payout+'X',bank.replace('11-02',d)+'X')[0].kind,k);
});
test('pending and negative payouts stay outside paid total',()=>{
  const x=reconcile([p(payout.replace('paid','pending')+'X\n'+payout.replace('3.05','-3.05')+'Y')],b(bank+'X'));
  assert.equal(x.paid,0n);
  assert.deepEqual(x.results.map(r=>r.kind),['Excluded','Excluded','Bank only']);
});
test('export preserves notes, quotes fields and protects formula-like text',()=>{
  const x=reconcile([p(payout+'=SUM(1)','@file')],b(bank+'=SUM(1)'));
  x.results[0].note=' +2,"hello"';
  const [row]=parseCSV(reportCSV(x,'SYNTHETIC'));
  assert.equal(row['review note'],"' +2,\"hello\"");
  assert.equal(row['store file'],"'@file");
  assert.equal(row['bank reference'],"'=SUM(1)");
});
test('many identical payments have bounded hints and no assignments',()=>{
  const n=5000;
  const rr=run((payout+'\n').repeat(n),(bank+'\n').repeat(n));
  assert.equal(rr.length,n*2);
  assert.equal(rr[0].kind,'Ambiguous');
  assert.ok(rr[0].hint.endsWith('…'));
});
