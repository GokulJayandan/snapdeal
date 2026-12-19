const {chromium}=require('playwright-core'),assert=require('assert/strict');
(async()=>{let b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});try{
let p=await b.newPage({viewport:{width:1440,height:950}}),errors=[]
p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
p.setDefaultTimeout(16000)
await p.goto('http://localhost:3000/');await p.waitForSelector('#hero');await p.waitForTimeout(400);await p.screenshot({path:'newhome.png'})
await p.click('#promo');await p.waitForSelector('article');await p.screenshot({path:'newlist.png'})
for(let i=0;i<12;i++){
await p.click('#hamburger')
 const btn=p.locator('#pop button').nth(i);const name=await btn.innerText();await btn.click()
 await p.waitForFunction(n=>document.querySelector('#heading').textContent===n,name)
 const count=await p.locator('article').count();console.log(name,count);assert(count>0)
 await p.evaluate(async()=>Promise.all(Array.from(document.querySelectorAll('article img'),a=>a.decode())))
}
for(let term of ['Headphones','Sarees','Shirts for Men']){
 await p.fill('#q',term);await p.press('#q','Enter');await p.waitForFunction(t=>document.querySelector('#heading').textContent===t,term)
 await p.locator('.photo').first().click();await p.waitForSelector('#full .product')
 if(await p.isVisible('#sizes'))await p.locator('#sizes button').first().click()
 await p.click('#add');await p.click('#back')
}
await p.click('#basket');assert.equal(await p.locator('.cartrow').count(),3);await p.click('#checkout');await p.click('#confirm');await p.waitForSelector('#done');await p.click('#done');await p.reload();await p.click('#account');await p.click('#orders');await p.waitForSelector('#cart h3');assert.equal(await p.locator('.cartrow').count(),3);assert.deepEqual(errors,[]);console.log('PASS multi-department cart and saved order')
}finally{await b.close()}})()
