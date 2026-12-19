const {chromium}=require('playwright-core'),assert=require('assert/strict');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
const p=await b.newPage({viewport:{width:1440,height:950}}),errors=[]
p.setDefaultTimeout(16000);p.on('pageerror',e=>errors.push(e.message))
await p.goto('http://localhost:3000/');await p.waitForSelector('#promo')
await p.click('#more');assert.equal(await p.locator('#explore button').count(),36)
for(let i=0;i<7;i++){await p.locator('#dots button').nth(i).click();await p.locator('#campaign').evaluate(i=>i.decode())}
const links=await p.locator('#homepart [data-shop],#departments [data-shop]').evaluateAll(a=>a.map(x=>x.dataset.shop))
const names=await p.evaluate(async()=>await (await fetch('/api/categories')).json())
for(const n of links)assert([...Object.keys(names),...Object.values(names).flat()].includes(n),n)
await p.click('#q');await p.locator('#suggest button').first().click();await p.waitForSelector('article')
await p.locator('.heart').first().click();await p.click('#account');await p.click('#saved');await p.waitForSelector('[data-unsave]');await p.click('[data-unsave]');await p.click('#close')
await p.locator('article').nth(0).hover();await p.locator('.compare input').nth(0).check();await p.locator('article').nth(1).hover();await p.locator('.compare input').nth(1).check();await p.click('#review');assert.equal(await p.locator('td img').count(),2);await p.click('#close')
await p.locator('.quick').first().click();await p.click('#period button:last-child');assert((await p.innerText('#stats')).includes('90-day'));await p.click('#close')
assert.deepEqual(errors,[]);console.log('PASS homepage, banners, search suggestions, shortlist, compare, Quick View and price chart')
}finally{await b.close()}})()
