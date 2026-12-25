const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1360,height:970}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url())) errors.push('Unexpected network request');});
    await page.goto(pathToFileURL(path.resolve('payout-review.html')).href);
    assert.equal(await page.locator('#matched').textContent(),'7,983.44');
    assert.equal(await page.locator('#ledger tr').count(),6);
    if (process.env.PREVIEW) await page.screenshot({path:process.env.PREVIEW,fullPage:true});
    await page.click('#load');
    await page.setInputFiles('#shops',['samples/Fern.csv','samples/Linen.csv']);
    await page.setInputFiles('#statement','samples/Deposits.csv');
    await page.selectOption('#currency','EUR');
    await page.click('#run');
    await page.getByText(/Expected EUR/).waitFor({timeout:3000});
    await page.selectOption('#currency','USD');
    await page.click('#run');
    await page.locator('#picker').waitFor({state:'hidden',timeout:3000});
    assert.ok((await page.locator('#mode').textContent()).includes('Your files'));
    await page.locator('#ledger input').first().fill('Check again');
    await page.click('[data-view=All]');
    assert.equal(await page.locator('#ledger tr').count(),15);
    const [download]=await Promise.all([page.waitForEvent('download'), page.click('#download')]);
    const text=require('node:fs').readFileSync(await download.path(),'utf8');
    assert.ok(text.includes('Check again') && text.includes('LOCAL'));
    await page.setViewportSize({width:375,height:800});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),375);
    assert.deepEqual(errors,[]);
    console.log('Browser passed: demo, validation, file import, review, export, mobile width, no HTTP requests.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
